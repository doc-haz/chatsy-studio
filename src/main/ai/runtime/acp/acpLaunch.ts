import type { ChildProcess } from 'node:child_process'

import { application } from '@application'
import { acpGatewayPath } from '@cherrystudio/agent-runtime-acp/profile'
import type { AcpLaunch, AcpModelSelection, AcpModelSelectionContext } from '@cherrystudio/agent-runtime-acp/profile'
import type { AgentPermissionMode } from '@cherrystudio/agent-runtime/cli'
import { providerService } from '@data/services/ProviderService'
import { loggerService } from '@logger'
import { CLI_BROKER_TOKEN_PREFIX } from '@main/features/apiGateway/cliLeaseRegistry'
import { t } from '@main/i18n'
import { assertCliCredentialMigrationNotInProgress } from '@main/services/cliHost'
import { getLocalAgentPreset, type LocalAgentConfiguration } from '@shared/ai/localAgent'
import { parseUniqueModelId } from '@shared/data/types/model'

import { resolveCliProgram } from '../cli/cliProgram'
import { resolveGatewayModel } from '../cli/launchBinding'
import { getAcpLaunchBypassArgs } from './acpPermissionPolicy'
import { acpPreset, type AcpChatGateway } from './acpPresets'

const logger = loggerService.withContext('acpLaunch')

async function ensureLegacyMigrationComplete(): Promise<void> {
  const codeCliService = application.getExisting?.('CodeCliService')
  if (codeCliService && typeof codeCliService.ensureLegacyCredentialsRetired === 'function') {
    await codeCliService.ensureLegacyCredentialsRetired()
  }
  assertCliCredentialMigrationNotInProgress()
}

export function resolveAcpLaunch(
  config: LocalAgentConfiguration,
  signal?: AbortSignal,
  purpose: 'chat' | 'session' | 'models' | 'account' | 'terminal-account' = 'chat',
  options?: { sessionId?: string; bindModel?: boolean }
) {
  return resolveCliProgram(config, purpose, signal, acpPreset(config.presetId), options)
}

export function resolveAcpModelLaunch(config: LocalAgentConfiguration, signal?: AbortSignal) {
  return resolveAcpLaunch(config, signal, 'models')
}

export async function prepareAcpChatLaunch(
  config: LocalAgentConfiguration,
  sessionId: string,
  signal: AbortSignal,
  bypass = false,
  permissionMode?: AgentPermissionMode,
  sessionModelOverride?: boolean
) {
  await ensureLegacyMigrationComplete()
  const preset = acpPreset(config.presetId)
  const bypassArgs = bypass && getAcpLaunchBypassArgs(config)
  const endpoint = getLocalAgentPreset(config.presetId)?.gatewayModelEndpoint
  const agentEndpoint = config.sourceModelViaGateway && config.sourceModelId && endpoint
  const presetManagedGateway = Boolean(
    config.sourceModelViaGateway && config.sourceModelId && preset?.supportsManagedGateway
  )
  const { modelBinding, ...launch } = await resolveAcpLaunch(
    bypassArgs ? { ...config, args: [...bypassArgs] } : config,
    signal,
    'session',
    { sessionId, bindModel: !agentEndpoint && !presetManagedGateway }
  )
  if (agentEndpoint && config.sourceModelId) {
    if (!preset?.applyGatewayModel || config.executableOverride) throw new Error(t('code_cli.model.unsupported'))
    const { model, address } = resolveGatewayModel(config.sourceModelId)
    const { providerId } = parseUniqueModelId(config.sourceModelId)
    const provider = providerService.getByProviderId(providerId)
    const endpointType = provider.defaultChatEndpoint ?? 'openai-chat-completions'
    const rawEndpointUrl = provider.endpointConfigs?.[endpointType]?.baseUrl
    let canonicalOrigin = ''
    if (rawEndpointUrl) {
      canonicalOrigin = new URL(rawEndpointUrl).origin
    }
    const gateway = application.get('ApiGatewayService')
    if (typeof gateway.issueCliLease !== 'function') {
      throw new Error('CHATSY Credential Broker is unavailable for ACP launch (fail-closed)')
    }
    const lease = (await gateway.issueCliLease({
      sessionId,
      cliTool: config.presetId ?? 'acp',
      providerId,
      uniqueModelId: config.sourceModelId,
      modelAddress: address,
      endpointType,
      allowedPaths: [acpGatewayPath(endpoint)],
      canonicalOrigin,
      launchKind: 'managed-child',
      limits: {
        maxRequests: 256,
        maxConcurrent: 4,
        maxRequestBytes: 8 * 1024 * 1024,
        maxResponseBytes: 32 * 1024 * 1024
      }
    })) as {
      leaseId?: string
      baseUrl: string
      apiKey: string
      revoke?: (reason: string) => void
      dispose?: () => void
      attachChildProcess?: (child: Pick<ChildProcess, 'pid' | 'once' | 'off' | 'exitCode' | 'signalCode'>) => void
    }
    if (!lease || typeof lease.apiKey !== 'string' || !lease.apiKey.startsWith(CLI_BROKER_TOKEN_PREFIX)) {
      lease?.revoke?.('invalid-issued-token')
      lease?.dispose?.()
      throw new Error('CHATSY Credential Broker returned an invalid lease token for ACP launch (fail-closed)')
    }
    const releaseLease = () => {
      if (typeof lease.revoke === 'function') lease.revoke('acp-launch-disposed')
      else lease.dispose?.()
    }
    try {
      signal.throwIfAborted()
      const configured = await preset.applyGatewayModel(launch, {
        baseUrl: lease.baseUrl,
        apiKey: lease.apiKey,
        model: address
      })
      const acpGateway: AcpChatGateway = {
        attachChildProcess(child) {
          if (typeof lease.attachChildProcess === 'function') {
            lease.attachChildProcess(child)
          } else if (lease.leaseId && typeof gateway.attachChildProcessToCliLease === 'function') {
            gateway.attachChildProcessToCliLease(lease.leaseId, child)
          }
        },
        async dispose() {
          releaseLease()
          await configured
            ?.dispose()
            .catch((error: unknown) => logger.warn('Failed to remove ACP gateway configuration', { error }))
        }
      }
      return { launch, gateway: acpGateway, contextWindow: model.contextWindow }
    } catch (error) {
      releaseLease()
      throw error
    }
  }
  const prepared = await Promise.resolve(
    preset?.prepareChat?.(config, launch, sessionId, permissionMode, sessionModelOverride)
  ).catch(async (error) => {
    await modelBinding?.dispose()
    throw error
  })
  const leases = [prepared?.gateway, modelBinding].filter((lease) => lease !== undefined)
  const gateway: AcpChatGateway | undefined = leases.length
    ? {
        // R06-N2: preserve attachChildProcess across aggregated ACP leases so the real spawned
        // child handle is delivered to every participating lease.
        attachChildProcess(child) {
          for (const lease of leases) {
            lease.attachChildProcess?.(child)
          }
        },
        dispose: async () => void (await Promise.all(leases.map((lease) => lease.dispose()))),
        modelSwitch: prepared?.gateway?.modelSwitch
      }
    : undefined
  return {
    launch,
    gateway,
    contextWindow: prepared?.gateway?.contextWindow ?? modelBinding?.contextWindow,
    mode: prepared?.mode
  }
}

export function acpModelSelection(
  config: LocalAgentConfiguration,
  launch: AcpLaunch,
  context?: AcpModelSelectionContext
): AcpModelSelection {
  return (
    acpPreset(config.presetId)?.selectModel?.(config.nativeModel, launch, context) ?? {
      model: config.nativeModel ?? launch.nativeModel
    }
  )
}

/** Resolves a config-file default against the IDs advertised by the ACP session. */
export function resolveConfiguredAcpModel(presetId: string | undefined, model: string, available: string[]): string {
  if (available.includes(model)) return model
  const candidate = acpPreset(presetId)?.catalogId?.(model, available)
  return candidate && available.includes(candidate) ? candidate : model
}
