import { application } from '@application'
import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { localAiIsCredentialKeyBoundToOrigin } from '@main/features/localAi/settings'
import {
  getAdapter,
  isFileConfiguredCli,
  sanitizeCliConfigBlob,
  validateCliConfigDraftForWrite,
  type CliConfigFileReader,
  type CliConfigReadFiles,
  type CliConfigTarget
} from '@shared/cliConfig'
import type { CliConfigFileDraft, ResolvedCliConfigContext } from '@shared/cliConfig'
import type { Model, UniqueModelId } from '@shared/data/types/model'
import { isUniqueModelId, parseUniqueModelId } from '@shared/data/types/model'
import type { ApiKeyEntry, Provider } from '@shared/data/types/provider'
import { CodeCli } from '@shared/types/codeCli'
import { OLLAMA_PLACEHOLDER_AUTH_TOKEN, isOllamaProvider } from '@shared/utils/provider'

import { tryCanonicalizeHttpOrigin } from './originPolicy'

const OLLAMA_FALLBACK_TOOLS = new Set<string>([
  CodeCli.CLAUDE_CODE,
  CodeCli.OPEN_CODE,
  CodeCli.PI,
  CodeCli.OMP,
  CodeCli.MINIMAX_CODE
])

export interface ApplyManagedModelConfigInput {
  readonly cliTool: string
  readonly modelId: string
  readonly configBlob?: Record<string, unknown>
  readonly writePrimaryModel?: boolean
}

function collectProviderAuthorizedOrigins(provider: Provider, cliTool: string): Set<string> {
  const origins = new Set<string>()
  for (const endpoint of Object.values(provider.endpointConfigs ?? {})) {
    const baseUrl = endpoint?.baseUrl
    if (!baseUrl) continue
    const origin = tryCanonicalizeHttpOrigin(baseUrl.trim(), 'provider endpoint')
    if (origin) origins.add(origin)
  }
  try {
    const adapter = getAdapter(cliTool)
    for (const baseUrl of adapter?.providerBaseUrls(provider) ?? []) {
      const origin = tryCanonicalizeHttpOrigin(baseUrl.trim(), 'provider endpoint')
      if (origin) origins.add(origin)
    }
  } catch {
    // Adapter URL resolution failures are reported by the draft builder.
  }
  return origins
}

function parseHttpOrigin(baseUrl: string | undefined): string | null {
  if (!baseUrl) return null
  return tryCanonicalizeHttpOrigin(baseUrl, 'CLI configuration destination') ?? null
}

function selectProviderApiKey(provider: Provider, allowedOrigins: ReadonlySet<string>): ApiKeyEntry | undefined {
  let enabledKeys: ApiKeyEntry[]
  try {
    enabledKeys = providerService.getApiKeys(provider.id, { enabled: true }).filter((entry) => entry.key.trim())
  } catch {
    throw new Error('The selected stored API key is not available')
  }
  if (enabledKeys.length === 0) return undefined

  if (provider.settings?.localAi) {
    const bound = enabledKeys.find((entry) =>
      [...allowedOrigins].some((origin) => localAiIsCredentialKeyBoundToOrigin(provider.settings, entry.id, origin))
    )
    if (!bound) {
      throw new Error('The stored credential is not bound to this destination; re-enter it to authorize')
    }
    return bound
  }

  return enabledKeys[0]
}

function effectiveApiKeyFor(provider: Provider, cliTool: string, selectedKey: ApiKeyEntry | undefined): string {
  if (selectedKey?.key) return selectedKey.key
  if (provider.authOptional === true) return provider.presetProviderId ?? provider.id
  if (OLLAMA_FALLBACK_TOOLS.has(cliTool) && isOllamaProvider(provider)) return OLLAMA_PLACEHOLDER_AUTH_TOKEN
  return ''
}

interface MainCliConfigReadFile {
  readonly target: CliConfigTarget
  readonly path: string
  readonly content: string | null
}

function readerForFiles(readFiles: readonly MainCliConfigReadFile[]): CliConfigFileReader {
  const byTarget = new Map<string, MainCliConfigReadFile>(readFiles.map((file) => [file.target, file]))
  return async (targets) => {
    const read: CliConfigReadFiles = new Map()
    for (const target of targets) {
      const entry = byTarget.get(target)
      if (!entry) continue
      read.set(target, { path: entry.path, content: entry.content })
    }
    return read
  }
}

/**
 * Main-owned CLI config application: resolves provider/model/credential in
 * main, binds the credential to the provider's authorized destination, and
 * builds/writes the files without trusting renderer-supplied helper content.
 */
export async function applyManagedModelConfig(input: ApplyManagedModelConfigInput): Promise<void> {
  if (!isUniqueModelId(input.modelId)) {
    throw new Error(`Invalid model id: ${input.modelId}`)
  }
  const uniqueModelId: UniqueModelId = input.modelId
  const { providerId, modelId: rawModelId } = parseUniqueModelId(uniqueModelId)
  if (!isFileConfiguredCli(input.cliTool)) {
    throw new Error(`${input.cliTool} does not use config files`)
  }
  const adapter = getAdapter(input.cliTool)
  if (!adapter) {
    throw new Error(`No CLI config adapter for ${input.cliTool}`)
  }

  const provider = providerService.getByProviderId(providerId)
  let modelRecord: Model | null = null
  try {
    modelRecord = modelService.getByKey(providerId, rawModelId)
  } catch {
    modelRecord = null
  }

  const authorizedOrigins = collectProviderAuthorizedOrigins(provider, input.cliTool)
  const selectedKey = selectProviderApiKey(provider, authorizedOrigins)
  const configBlob = sanitizeCliConfigBlob(input.cliTool, input.configBlob)
  const context: ResolvedCliConfigContext = {
    provider,
    apiKey: effectiveApiKeyFor(provider, input.cliTool, selectedKey),
    model: modelRecord?.apiModelId ?? rawModelId,
    modelLabel: modelRecord?.name ?? rawModelId,
    modelRecord,
    configBlob
  }

  adapter.assertCredentials(context)

  const codeCliService = application.get('CodeCliService')
  const diskFiles = await codeCliService.readConfigFiles(adapter.targets)
  const reader = readerForFiles(
    diskFiles.map((file) => ({ target: file.target, path: file.path, content: file.content }))
  )

  const draft: CliConfigFileDraft[] = await adapter.buildDraft(
    {
      cliTool: input.cliTool,
      modelId: uniqueModelId,
      configBlob,
      writePrimaryModel: input.writePrimaryModel
    },
    context,
    reader
  )
  validateCliConfigDraftForWrite(draft)

  if (selectedKey) {
    const connection = adapter.extractConnection(draft)
    const destinationOrigin = parseHttpOrigin(connection?.baseUrl)
    if (!destinationOrigin) {
      throw new Error('The CLI configuration destination could not be verified')
    }
    if (provider.settings?.localAi) {
      if (!localAiIsCredentialKeyBoundToOrigin(provider.settings, selectedKey.id, destinationOrigin)) {
        throw new Error('The stored credential is not bound to this destination; re-enter it to authorize')
      }
    } else if (!authorizedOrigins.has(destinationOrigin)) {
      throw new Error('The CLI configuration destination does not match the selected provider')
    }
  }

  await codeCliService.writeConfigFiles({
    cliTool: input.cliTool,
    files: draft.map(({ target, content }) => ({ target, content }))
  })
}
