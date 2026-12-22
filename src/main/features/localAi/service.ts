import { createHash, randomBytes, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { eq } from 'drizzle-orm'

import { application } from '@application'
import { localAiCapabilityEvidenceTable } from '@data/db/schemas/localAiCapabilityEvidence'
import { userProviderTable } from '@data/db/schemas/userProvider'
import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { noopProviderAttemptObserver, type ProviderAttemptObserver } from '@main/ai/provider/attemptObserver'
import { localAiAuthContractToAuthConfig, isValidLocalAiHeaderName } from '@shared/data/localAi/authMapping'
import { resolveLocalAiTimeouts, type LocalAiEngineHint } from '@shared/data/localAi/localAiDefaults'
import { LOCAL_AI_FEATURE_FLAGS, type LocalAiError, type LocalAiAuthMode } from '@shared/data/types/localAiContract'
import { ENDPOINT_TYPE, MODALITY, MODEL_CAPABILITY, type ModelCapability } from '@shared/data/types/model'
import type { NetworkGrant } from '@shared/data/types/networkPolicy'
import type { AuthConfig, ProviderSettings } from '@shared/data/types/provider'
import type {
  LocalAiAuthInputDto,
  LocalAiEndpointTypeDto,
  LocalAiModelDescriptorDto
} from '@shared/ipc/schemas/localAi'

import { buildLocalAiAttemptFact, emitLocalAiAttemptFact } from './attemptFacts'
import { computeEndpointFingerprint, listCapabilityEvidence, recordCapabilityEvidence } from './capabilityEvidence'
import { issueLocalAiCredentialOriginAuthorization } from './credentialOriginAuthorization'
import { discoverLocalAiModels, type LocalAiModelDescriptor } from './discovery'
import { LocalAiTransportError, toLocalAiError } from './errors'
import {
  migrateChatsyHomeProvider,
  inspectChatsyHomeMigration,
  type ChatsyHomeMigrationInspection,
  type ChatsyHomeMigrationReport
} from './migration/chatsyHomeMigration'
import { createLocalAiFetch } from './security/localAiFetch'
import { authorizeLocalAiUrl, classifyLocalAiEndpointUrl, createNetworkGrant } from './security/networkPolicy'
import {
  isLocalAiProvider,
  localAiHasCredentialBindingForOrigin,
  localAiHasLegacySecretHeaders,
  LocalAiValidationError,
  parseLocalAiOrigin,
  validateAuthConfigForLocalAi,
  validateLocalAiEndpointUrl,
  validateLocalAiTimeoutOverrides
} from './settings'

export interface LocalAiFeatureFlags {
  readonly master: boolean
  readonly wizard: boolean
  readonly diagnostics: boolean
  readonly capabilityProbes: boolean
  readonly chatsyHomeMigration: boolean
  readonly legacyChatsyHomeSeed: boolean
}

function readPreferenceFlag(key: string): boolean {
  try {
    return application.get('PreferenceService').get(key as never) === true
  } catch {
    return false
  }
}

export function readLocalAiFeatureFlags(): LocalAiFeatureFlags {
  return {
    master: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.master),
    wizard: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.wizard),
    diagnostics: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.diagnostics),
    capabilityProbes: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.capabilityProbes),
    chatsyHomeMigration: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.chatsyHomeMigration),
    legacyChatsyHomeSeed: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.legacyChatsyHomeSeed)
  }
}

function getDb() {
  return application.get('DbService').getDb()
}

function sanitizedError(
  code: LocalAiError['code'],
  phase: LocalAiError['phase'],
  message: string,
  extras: Partial<{
    retriable: boolean
    origin: string
    transportClass: NonNullable<LocalAiTransportError['transportClass']>
    decision: NonNullable<LocalAiTransportError['decision']>
  }> = {}
): {
  ok: false
  error: LocalAiError
  origin?: string
  transportClass?: NonNullable<LocalAiTransportError['transportClass']>
  decision?: NonNullable<LocalAiTransportError['decision']>
} {
  const error: LocalAiError = {
    code,
    phase,
    message,
    ...(extras.retriable !== undefined ? { retriable: extras.retriable } : {})
  }
  return {
    ok: false,
    error,
    ...(extras.origin ? { origin: extras.origin } : {}),
    ...(extras.transportClass ? { transportClass: extras.transportClass } : {}),
    ...(extras.decision ? { decision: extras.decision } : {})
  }
}

function errorResult(
  error: unknown,
  fallbackMessage = 'No fue posible completar la operación LOCAL AI'
): {
  ok: false
  error: LocalAiError
  origin?: string
  transportClass?: NonNullable<LocalAiTransportError['transportClass']>
  decision?: NonNullable<LocalAiTransportError['decision']>
} {
  if (error instanceof LocalAiTransportError) {
    return {
      ok: false,
      error: toLocalAiError(error),
      ...(error.transportClass ? { transportClass: error.transportClass } : {}),
      ...(error.decision ? { decision: error.decision } : {})
    }
  }
  if (error instanceof LocalAiValidationError) {
    return sanitizedError('POLICY_BLOCKED', 'policy', error.message)
  }
  const code = typeof (error as { code?: unknown })?.code === 'string' ? (error as { code: string }).code : ''
  if (code.startsWith('VAULT_')) {
    return sanitizedError(
      code === 'VAULT_LOCKED' || code === 'VAULT_UNINITIALIZED' ? 'AUTH_REQUIRED' : 'AUTH_FAILED',
      'auth',
      'El almacén de credenciales no está disponible; desbloquéalo e inténtalo de nuevo'
    )
  }
  return sanitizedError('UNKNOWN', 'unknown', fallbackMessage)
}

const GENERATION_RECEIPT_TTL_MS = 10 * 60 * 1000
const MAX_GENERATION_RECEIPTS = 128
const GENERATION_PROBE_ID = 'local-ai-wizard-generation'
const GENERATION_PROBE_VERSION = '1'

interface GenerationReceipt {
  readonly modelId: string
  readonly baseUrl: string
  readonly endpointType: LocalAiEndpointTypeDto
  readonly origin: string
  readonly endpointFingerprint: string
  readonly authFingerprint: string
  readonly streamingObserved: boolean
  readonly testedAt: string
  readonly expiresAtMs: number
}

/**
 * In-memory, main-owned receipts for generation tests that actually ran in
 * main. Tokens are random, single-use, short-lived and bound to endpoint,
 * model and auth headers, so a renderer cannot forge VERIFIED evidence.
 */
const generationReceipts = new Map<string, GenerationReceipt>()

function normalizeReceiptBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
}

function fingerprintAuthHeaders(headers: Record<string, string>): string {
  const canonical = Object.entries(headers)
    .map(([name, value]) => [name.toLowerCase(), value] as const)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex')
}

function purgeExpiredGenerationReceipts(nowMs: number): void {
  for (const [token, receipt] of generationReceipts) {
    if (receipt.expiresAtMs <= nowMs) generationReceipts.delete(token)
  }
}

function issueOriginAuthorizationForExplicitSecret(input: {
  readonly providerId?: string
  readonly origin: string
  readonly secret?: string
}): string | undefined {
  if (!input.providerId || !input.secret) return undefined
  try {
    const storedEntry = providerService.getApiKeys(input.providerId).find((entry) => entry.key === input.secret)
    if (!storedEntry) return undefined
    return issueLocalAiCredentialOriginAuthorization({
      providerId: input.providerId,
      keyId: storedEntry.id,
      origins: [input.origin],
      secret: input.secret
    })
  } catch {
    return undefined
  }
}

function issueGenerationReceipt(input: {
  modelId: string
  baseUrl: string
  endpointType: LocalAiEndpointTypeDto
  origin: string
  endpointFingerprint: string
  authFingerprint: string
  streamingObserved: boolean
}): string {
  const nowMs = Date.now()
  purgeExpiredGenerationReceipts(nowMs)
  while (generationReceipts.size >= MAX_GENERATION_RECEIPTS) {
    const oldest = generationReceipts.keys().next()
    if (oldest.done) break
    generationReceipts.delete(oldest.value)
  }
  const token = randomBytes(32).toString('base64url')
  generationReceipts.set(token, {
    modelId: input.modelId,
    baseUrl: normalizeReceiptBaseUrl(input.baseUrl),
    endpointType: input.endpointType,
    origin: input.origin,
    endpointFingerprint: input.endpointFingerprint,
    authFingerprint: input.authFingerprint,
    streamingObserved: input.streamingObserved,
    testedAt: new Date(nowMs).toISOString(),
    expiresAtMs: nowMs + GENERATION_RECEIPT_TTL_MS
  })
  return token
}

function consumeGenerationReceipt(
  token: string,
  expected: {
    readonly modelIds: readonly string[]
    readonly baseUrl: string
    readonly endpointType: LocalAiEndpointTypeDto
    readonly origin: string
    readonly endpointFingerprint: string
    readonly authFingerprint: string
  }
): GenerationReceipt {
  const nowMs = Date.now()
  purgeExpiredGenerationReceipts(nowMs)
  const receipt = generationReceipts.get(token)
  if (!receipt) {
    throw new LocalAiValidationError(
      'generationReceipt',
      'La prueba de generación no es válida o expiró; vuelve a probarla'
    )
  }
  generationReceipts.delete(token)
  if (receipt.expiresAtMs <= nowMs) {
    throw new LocalAiValidationError(
      'generationReceipt',
      'La prueba de generación no es válida o expiró; vuelve a probarla'
    )
  }
  if (
    !expected.modelIds.includes(receipt.modelId) ||
    receipt.baseUrl !== normalizeReceiptBaseUrl(expected.baseUrl) ||
    receipt.endpointType !== expected.endpointType ||
    receipt.origin !== expected.origin ||
    receipt.endpointFingerprint !== expected.endpointFingerprint ||
    receipt.authFingerprint !== expected.authFingerprint
  ) {
    throw new LocalAiValidationError(
      'generationReceipt',
      'La prueba de generación no corresponde a este proveedor, modelo o destino; vuelve a probarla'
    )
  }
  return receipt
}

/**
 * Stored credentials may only be reused when the target is an existing LOCAL
 * AI provider and the requested origin is part of the main-owned per-key
 * binding. Mutable renderer fields (endpointConfigs, lastProbe) never authorize
 * an origin. This check runs before any credential read or network call.
 */
function assertExistingLocalAiProviderOrigin(existingProviderId: string, baseUrl: string): string {
  const urlError = validateLocalAiEndpointUrl(baseUrl)
  if (urlError) throw new LocalAiValidationError('baseUrl', urlError)
  const requestedOrigin = parseLocalAiOrigin(baseUrl)
  if (!requestedOrigin) {
    throw new LocalAiValidationError('baseUrl', 'La dirección no es una URL válida')
  }
  let provider: ReturnType<typeof providerService.getByProviderId>
  try {
    provider = providerService.getByProviderId(existingProviderId)
  } catch {
    throw new LocalAiValidationError('existingProviderId', 'El proveedor guardado no está disponible')
  }
  if (!isLocalAiProvider(provider)) {
    throw new LocalAiValidationError(
      'existingProviderId',
      'La credencial almacenada solo puede reutilizarse para un proveedor LOCAL AI'
    )
  }
  if (localAiHasLegacySecretHeaders(provider.settings)) {
    throw new LocalAiValidationError(
      'existingProviderId',
      'El proveedor guardado tiene cabeceras sensibles fuera del almacén de credenciales; migra la credencial antes de continuar'
    )
  }
  if (!localAiHasCredentialBindingForOrigin(provider.settings, requestedOrigin)) {
    throw new LocalAiValidationError(
      'existingProviderId',
      'La credencial guardada no está vinculada a este destino; vuelve a introducirla para autorizarlo'
    )
  }
  return requestedOrigin
}

function resolveDraftAuthHeaders(
  auth: LocalAiAuthInputDto,
  target: { readonly baseUrl: string; readonly existingProviderId?: string }
): { readonly headers: Record<string, string>; readonly authConfig: AuthConfig; readonly secret?: string } {
  if (auth.mode === 'none') {
    if (auth.headerName !== undefined || auth.prefix !== undefined) {
      throw new LocalAiValidationError('auth', 'El modo sin autenticación no admite cabecera ni prefijo')
    }
    return { headers: {}, authConfig: { type: 'api-key', required: false } }
  }

  if (auth.mode === 'custom_header') {
    if (!auth.headerName || !isValidLocalAiHeaderName(auth.headerName)) {
      throw new LocalAiValidationError('auth.headerName', 'La cabecera de autenticación no es válida')
    }
  }

  const secret = auth.secret?.trim()
  if (secret) {
    const authConfig = localAiAuthContractToAuthConfig(
      auth.mode === 'bearer'
        ? { mode: 'bearer' }
        : { mode: 'custom_header', headerName: auth.headerName!, prefix: auth.prefix ?? '' }
    )
    validateAuthConfigForLocalAi(authConfig)
    if (auth.mode === 'bearer') {
      return { headers: { Authorization: `Bearer ${secret}` }, authConfig, secret }
    }
    return {
      headers: { [auth.headerName!]: `${auth.prefix ?? ''}${secret}` },
      authConfig,
      secret
    }
  }

  if (target.existingProviderId) {
    const existingProviderId = target.existingProviderId
    const requestedOrigin = assertExistingLocalAiProviderOrigin(existingProviderId, target.baseUrl)
    const storedAuthConfig = providerService.getAuthConfig(existingProviderId)
    const mode = auth.mode as LocalAiAuthMode
    const storedIsNone = storedAuthConfig?.type === 'api-key' && storedAuthConfig.required === false
    if (mode === 'none') {
      return { headers: {}, authConfig: { type: 'api-key', required: false } }
    }
    if (storedIsNone) {
      throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'No hay una credencial guardada para este proveedor', {
        retriable: false
      })
    }
    const storedHeaderName = storedAuthConfig?.type === 'api-key' ? storedAuthConfig.headerName?.trim() : undefined
    const storedPrefix = storedAuthConfig?.type === 'api-key' ? (storedAuthConfig.prefix ?? '') : ''
    if (storedHeaderName && !isValidLocalAiHeaderName(storedHeaderName)) {
      throw new LocalAiTransportError('POLICY_BLOCKED', 'auth', 'La cabecera de autenticación guardada no es válida')
    }
    const apiKey = providerService.resolveApiKey(existingProviderId, undefined, {
      requiredOrigin: requestedOrigin
    }).value
    if (!apiKey) {
      throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'No hay una credencial guardada para este proveedor', {
        retriable: false
      })
    }
    const headers: Record<string, string> = {}
    if (storedHeaderName && storedHeaderName.toLowerCase() !== 'authorization') {
      headers[storedHeaderName] = `${storedPrefix}${apiKey}`
    } else {
      headers.Authorization = `Bearer ${apiKey}`
    }
    return {
      headers,
      authConfig: storedAuthConfig ?? {
        type: 'api-key',
        required: true,
        headerName: 'Authorization',
        prefix: 'Bearer '
      }
    }
  }

  throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'Se requiere una credencial para este proveedor', {
    retriable: false
  })
}

function toPublicDescriptor(descriptor: LocalAiModelDescriptor): LocalAiModelDescriptorDto {
  const isValidSource = (
    value: string
  ): value is NonNullable<LocalAiModelDescriptor['capabilities']>[number]['source'] =>
    value === 'probe' ||
    value === 'operator_declared' ||
    value === 'provider_metadata' ||
    value === 'registry_declared' ||
    value === 'legacy_unverified'
  return {
    wireModelId: descriptor.wireModelId,
    ...(descriptor.displayName ? { displayName: descriptor.displayName } : {}),
    ...(descriptor.contextWindow ? { contextWindow: descriptor.contextWindow } : {}),
    ...(descriptor.supportsStreaming !== undefined ? { supportsStreaming: descriptor.supportsStreaming } : {}),
    ...(descriptor.inputModalities ? { inputModalities: [...descriptor.inputModalities] } : {}),
    ...(descriptor.outputModalities ? { outputModalities: [...descriptor.outputModalities] } : {}),
    ...(descriptor.capabilities
      ? {
          capabilities: descriptor.capabilities
            .filter(
              (declaration) =>
                declaration.state !== 'VERIFIED' &&
                (declaration.state !== 'UNKNOWN' || (declaration.note && declaration.note.length > 0))
            )
            .map((declaration) => ({
              capability: declaration.capability,
              state: declaration.state === 'UNKNOWN' ? 'UNKNOWN' : declaration.state,
              ...(declaration.value !== undefined ? { value: declaration.value } : {}),
              source: isValidSource(declaration.source) ? declaration.source : 'provider_metadata',
              ...(declaration.note ? { note: declaration.note } : {})
            }))
        }
      : {}),
    ...(descriptor.metadataVersion ? { metadataVersion: descriptor.metadataVersion } : {})
  }
}

export const localAiService = {
  async getStatusAsync(): Promise<{
    flags: LocalAiFeatureFlags
    migration: { enabled: boolean; inspection: ChatsyHomeMigrationInspection }
  }> {
    const flags = readLocalAiFeatureFlags()
    const inspection = await inspectChatsyHomeMigration(getDb())
    return { flags, migration: { enabled: flags.chatsyHomeMigration, inspection } }
  },

  async getMigrationStatus(): Promise<{ enabled: boolean; inspection: ChatsyHomeMigrationInspection }> {
    return {
      enabled: readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.chatsyHomeMigration),
      inspection: await inspectChatsyHomeMigration(getDb())
    }
  },

  async runMigration(): Promise<ChatsyHomeMigrationReport> {
    const enabled = readPreferenceFlag(LOCAL_AI_FEATURE_FLAGS.chatsyHomeMigration)
    if (!enabled) {
      return { classification: 'AUSENTE', migrated: false, idempotent: false, errorCode: 'DISABLED' }
    }
    try {
      return await migrateChatsyHomeProvider(getDb(), {
        enabled: true,
        writeSnapshot: ({ fileName, content }) => {
          const dir = path.join(application.getPath('app.userdata.data'), 'local-ai', 'migration-snapshots')
          fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
          const targetPath = path.join(dir, fileName)
          fs.writeFileSync(targetPath, content, { mode: 0o600, flag: 'wx' })
          try {
            fs.chmodSync(targetPath, 0o600)
          } catch {
            // best effort on filesystems without POSIX modes
          }
        }
      })
    } catch {
      return {
        classification: 'AMBIGUA',
        migrated: false,
        idempotent: false,
        providerId: 'chatsy-home',
        errorCode: 'SNAPSHOT_FAILED'
      }
    }
  },

  async classifyEndpoint(baseUrl: string) {
    try {
      const classification = await classifyLocalAiEndpointUrl(baseUrl)
      return { ok: true as const, ...classification }
    } catch (error) {
      const failure = errorResult(error, 'No fue posible clasificar el endpoint')
      return { ok: false as const, error: failure.error }
    }
  },

  async probe(input: {
    baseUrl: string
    engineHint?: LocalAiEngineHint
    auth: LocalAiAuthInputDto
    timeouts?: Record<string, number | undefined>
    consentPrivateNetwork?: boolean
    existingProviderId?: string
    observer?: ProviderAttemptObserver
  }) {
    let origin: string | undefined
    let probeTransportClass: 'same_device' | 'lan' | 'remote' | 'unknown' | undefined
    const probeAttemptStartedAt = new Date().toISOString()
    try {
      const validatedTimeouts = validateLocalAiTimeoutOverrides(input.timeouts)
      const timeouts = resolveLocalAiTimeouts(validatedTimeouts)
      const auth = resolveDraftAuthHeaders(input.auth, {
        baseUrl: input.baseUrl,
        existingProviderId: input.existingProviderId
      })
      const classification = await classifyLocalAiEndpointUrl(input.baseUrl)
      origin = classification.origin
      probeTransportClass = classification.transportClass
      const providerId = input.existingProviderId ?? 'local-ai-draft'
      const transientGrants: NetworkGrant[] = []
      if (classification.transportClass === 'lan') {
        if (!input.consentPrivateNetwork) {
          return sanitizedError(
            'POLICY_BLOCKED',
            'policy',
            'Se requiere consentimiento explícito para acceder a esta red privada',
            {
              origin: classification.origin,
              transportClass: classification.transportClass,
              decision: 'requires_user_consent'
            }
          )
        }
        transientGrants.push(
          createNetworkGrant({
            providerId,
            origin: classification.origin,
            transportClass: 'lan'
          })
        )
      }
      if (classification.decision === 'blocked_remote_http') {
        return sanitizedError('POLICY_BLOCKED', 'policy', 'Los destinos remotos requieren HTTPS', {
          origin: classification.origin,
          transportClass: classification.transportClass,
          decision: 'blocked_remote_http'
        })
      }
      const fetchImpl = createLocalAiFetch({
        providerId,
        timeouts,
        transientGrants,
        discovery: true
      })
      const startedAt = performance.now()
      const descriptors = await discoverLocalAiModels({
        baseUrl: input.baseUrl,
        engineHint: input.engineHint,
        headers: auth.headers,
        fetchImpl,
        maxBytes: 4 * 1024 * 1024
      })
      const latencyMs = Math.max(0, Math.round(performance.now() - startedAt))
      const suggestedProtocol: LocalAiEndpointTypeDto =
        input.engineHint === 'ollama' ? 'ollama-chat' : 'openai-chat-completions'
      emitLocalAiAttemptFact(
        buildLocalAiAttemptFact({
          providerInstanceAlias: providerId,
          engineHint: input.engineHint,
          origin: classification.origin,
          transportClass: classification.transportClass,
          operation: 'other',
          outcome: 'success',
          startedAt: probeAttemptStartedAt,
          endedAt: new Date().toISOString()
        }),
        input.observer ?? noopProviderAttemptObserver
      )
      const credentialOriginAuthorization = issueOriginAuthorizationForExplicitSecret({
        providerId: input.existingProviderId,
        origin: classification.origin,
        secret: auth.secret
      })
      return {
        ok: true as const,
        origin: classification.origin,
        transportClass: classification.transportClass,
        decision:
          classification.transportClass === 'lan' ? ('allowed_granted_origin' as const) : classification.decision,
        latencyMs,
        models: descriptors.map(toPublicDescriptor),
        ...(credentialOriginAuthorization ? { credentialOriginAuthorization } : {}),
        protocolCandidates: [
          {
            protocol: suggestedProtocol,
            state: 'NOT_TESTED' as const,
            note: 'Sugerencia editable basada en la plantilla; confirma el protocolo tras probar.'
          }
        ]
      }
    } catch (error) {
      const failure = errorResult(error, 'No fue posible probar la conexión LOCAL AI')
      if (origin && probeTransportClass) {
        emitLocalAiAttemptFact(
          buildLocalAiAttemptFact({
            providerInstanceAlias: input.existingProviderId ?? 'local-ai-draft',
            engineHint: input.engineHint,
            origin,
            transportClass: probeTransportClass,
            operation: 'other',
            outcome: 'failure',
            errorCode: failure.error.code,
            startedAt: probeAttemptStartedAt,
            endedAt: new Date().toISOString()
          }),
          input.observer ?? noopProviderAttemptObserver
        )
      }
      return {
        ...failure,
        ...(origin && !failure.origin ? { origin } : {})
      }
    }
  },

  async testGeneration(input: {
    baseUrl: string
    engineHint?: LocalAiEngineHint
    endpointType: LocalAiEndpointTypeDto
    modelId: string
    auth: LocalAiAuthInputDto
    timeouts?: Record<string, number | undefined>
    consentPrivateNetwork?: boolean
    consentRemoteCost?: boolean
    stream?: boolean
    existingProviderId?: string
    observer?: ProviderAttemptObserver
  }) {
    let origin: string | undefined
    let transportClass: 'same_device' | 'lan' | 'remote' | 'unknown' | undefined
    const attemptStartedAt = new Date().toISOString()
    const observer = input.observer ?? noopProviderAttemptObserver
    try {
      const validatedTimeouts = validateLocalAiTimeoutOverrides(input.timeouts)
      const timeouts = resolveLocalAiTimeouts(validatedTimeouts)
      const auth = resolveDraftAuthHeaders(input.auth, {
        baseUrl: input.baseUrl,
        existingProviderId: input.existingProviderId
      })
      const classification = await classifyLocalAiEndpointUrl(input.baseUrl)
      origin = classification.origin
      transportClass = classification.transportClass
      const providerId = input.existingProviderId ?? 'local-ai-draft'
      const transientGrants: NetworkGrant[] = []
      if (classification.transportClass === 'lan') {
        if (!input.consentPrivateNetwork) {
          return sanitizedError(
            'POLICY_BLOCKED',
            'policy',
            'Se requiere consentimiento explícito para acceder a esta red privada',
            {
              origin: classification.origin,
              transportClass: classification.transportClass,
              decision: 'requires_user_consent'
            }
          )
        }
        transientGrants.push(createNetworkGrant({ providerId, origin: classification.origin, transportClass: 'lan' }))
      }
      if (classification.decision === 'blocked_remote_http') {
        return sanitizedError('POLICY_BLOCKED', 'policy', 'Los destinos remotos requieren HTTPS', {
          origin: classification.origin,
          transportClass: classification.transportClass,
          decision: 'blocked_remote_http'
        })
      }
      if (classification.transportClass === 'remote' && !input.consentRemoteCost) {
        return sanitizedError(
          'POLICY_BLOCKED',
          'policy',
          'Confirma explícitamente el envío de una prueba de generación al destino remoto',
          {
            origin: classification.origin,
            transportClass: classification.transportClass,
            decision: 'requires_user_consent'
          }
        )
      }
      const fetchImpl = createLocalAiFetch({
        providerId,
        timeouts,
        transientGrants,
        maxBytes: 4 * 1024 * 1024
      })
      const stream = input.stream === true
      const prompt = 'Responde únicamente con la palabra OK.'
      const headers: Record<string, string> = {
        Accept: stream ? 'text/event-stream' : 'application/json',
        'Content-Type': 'application/json',
        ...auth.headers
      }
      let url: string
      let body: Record<string, unknown>
      const base = input.baseUrl.replace(/\/+$/, '')
      if (input.endpointType === 'ollama-chat') {
        const root = base.replace(/\/(?:v1|api)$/i, '')
        url = `${root}/api/chat`
        body = { model: input.modelId, messages: [{ role: 'user', content: prompt }], stream }
      } else if (input.endpointType === 'openai-responses') {
        url = `${base}/responses`
        body = { model: input.modelId, input: prompt, stream }
      } else if (input.endpointType === 'anthropic-messages') {
        url = `${base}/messages`
        if (!Object.keys(headers).some((name) => name.toLowerCase() === 'anthropic-version')) {
          headers['anthropic-version'] = '2023-06-01'
        }
        body = { model: input.modelId, max_tokens: 16, messages: [{ role: 'user', content: prompt }], stream }
      } else {
        url = `${base}/chat/completions`
        body = { model: input.modelId, messages: [{ role: 'user', content: prompt }], stream }
      }
      const startedAt = performance.now()
      const response = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      })
      if (response.status === 401) {
        throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'El servidor requiere autenticación', {
          statusCode: 401,
          retriable: false
        })
      }
      if (response.status === 403) {
        throw new LocalAiTransportError('AUTH_FAILED', 'auth', 'El servidor rechazó la credencial', {
          statusCode: 403,
          retriable: false
        })
      }
      if (response.status < 200 || response.status >= 300) {
        throw new LocalAiTransportError('HTTP_STATUS', 'http', `El servidor respondió HTTP ${response.status}`, {
          statusCode: response.status
        })
      }
      const reader = response.body?.getReader()
      if (!reader) {
        throw new LocalAiTransportError('INVALID_RESPONSE', 'http', 'La respuesta no incluyó contenido')
      }
      const decoder = new TextDecoder()
      let fullText = ''
      let rawChunks = 0
      let contentChunks = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        rawChunks += 1
        if (chunk.trim().length > 0) fullText += chunk
        if (stream && hasEffectiveContentChunk(chunk)) contentChunks += 1
      }
      fullText += decoder.decode()
      const completed = stream
        ? contentChunks > 0 && rawChunks > 0
        : hasNonEmptyGenerationResult(input.endpointType, fullText)
      const streamingObserved = stream && contentChunks > 0
      const generationReceipt = completed
        ? issueGenerationReceipt({
            modelId: input.modelId,
            baseUrl: input.baseUrl,
            endpointType: input.endpointType,
            origin: classification.origin,
            endpointFingerprint: computeEndpointFingerprint(classification.origin, input.endpointType),
            authFingerprint: fingerprintAuthHeaders(auth.headers),
            streamingObserved
          })
        : undefined
      const credentialOriginAuthorization = completed
        ? issueOriginAuthorizationForExplicitSecret({
            providerId: input.existingProviderId,
            origin: classification.origin,
            secret: auth.secret
          })
        : undefined
      emitLocalAiAttemptFact(
        buildLocalAiAttemptFact({
          providerInstanceAlias: input.existingProviderId ?? 'local-ai-draft',
          engineHint: input.engineHint,
          origin: classification.origin,
          transportClass: classification.transportClass,
          operation: stream ? 'stream' : 'chat',
          outcome: 'success',
          modelId: input.modelId,
          startedAt: attemptStartedAt,
          endedAt: new Date().toISOString()
        }),
        observer
      )
      return {
        ok: true as const,
        completed,
        streamingObserved,
        latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
        origin: classification.origin,
        transportClass: classification.transportClass,
        decision:
          classification.transportClass === 'same_device'
            ? ('allowed_loopback' as const)
            : ('allowed_granted_origin' as const),
        ...(generationReceipt ? { generationReceipt } : {}),
        ...(credentialOriginAuthorization ? { credentialOriginAuthorization } : {})
      }
    } catch (error) {
      const failure = errorResult(error, 'No fue posible completar la prueba de generación')
      if (origin && transportClass) {
        emitLocalAiAttemptFact(
          buildLocalAiAttemptFact({
            providerInstanceAlias: input.existingProviderId ?? 'local-ai-draft',
            engineHint: input.engineHint,
            origin,
            transportClass,
            operation: input.stream ? 'stream' : 'chat',
            outcome: failure.error.code === 'CANCELLED' ? 'cancelled' : 'failure',
            modelId: input.modelId,
            errorCode: failure.error.code,
            startedAt: attemptStartedAt,
            endedAt: new Date().toISOString()
          }),
          observer
        )
      }
      return {
        ...failure,
        ...(origin && !failure.origin ? { origin } : {}),
        ...(transportClass && !failure.transportClass ? { transportClass } : {})
      }
    }
  },

  async saveProvider(input: {
    name: string
    engineHint?: LocalAiEngineHint
    endpointType: LocalAiEndpointTypeDto
    adapterFamily?: string
    baseUrl: string
    auth: LocalAiAuthInputDto
    timeouts?: Record<string, number | undefined>
    localOnly?: boolean
    networkConsent?: boolean
    models: LocalAiModelDescriptorDto[]
    /** Main-issued receipt from a generation test executed by main. */
    generationReceipt?: string
    enabled?: boolean
  }) {
    let providerCreatedId: string | null = null
    try {
      const name = input.name.trim()
      if (name.length === 0) throw new LocalAiValidationError('name', 'El nombre es obligatorio')
      const urlError = validateLocalAiEndpointUrl(input.baseUrl)
      if (urlError) throw new LocalAiValidationError('baseUrl', urlError)
      const validatedTimeouts = validateLocalAiTimeoutOverrides(input.timeouts)
      if (input.models.length === 0) throw new LocalAiValidationError('models', 'Selecciona al menos un modelo')
      const seenModelIds = new Set<string>()
      for (const model of input.models) {
        if (!model.wireModelId || model.wireModelId.trim().length === 0) {
          throw new LocalAiValidationError('models', 'El identificador de modelo no puede estar vacío')
        }
        if (seenModelIds.has(model.wireModelId)) {
          throw new LocalAiValidationError('models', 'La lista contiene un modelo duplicado')
        }
        seenModelIds.add(model.wireModelId)
      }

      const auth = resolveDraftAuthHeaders(input.auth, { baseUrl: input.baseUrl })
      if (input.auth.mode !== 'none' && !auth.secret) {
        throw new LocalAiTransportError('AUTH_REQUIRED', 'auth', 'Se requiere una credencial para este proveedor', {
          retriable: false
        })
      }

      const providerId = randomUUID()
      const classification = await classifyLocalAiEndpointUrl(input.baseUrl)
      if (classification.transportClass === 'lan' && !input.networkConsent) {
        return sanitizedError(
          'POLICY_BLOCKED',
          'policy',
          'Se requiere consentimiento explícito para acceder a esta red privada',
          {
            origin: classification.origin,
            transportClass: classification.transportClass,
            decision: 'requires_user_consent'
          }
        )
      }
      if (classification.decision === 'blocked_remote_http') {
        return sanitizedError('POLICY_BLOCKED', 'policy', 'Los destinos remotos requieren HTTPS', {
          origin: classification.origin,
          transportClass: classification.transportClass,
          decision: 'blocked_remote_http'
        })
      }
      const grant =
        classification.transportClass === 'lan'
          ? createNetworkGrant({ providerId, origin: classification.origin, transportClass: 'lan' })
          : undefined
      const authorized = await authorizeLocalAiUrl(input.baseUrl, {
        providerId,
        transientGrants: grant ? [grant] : []
      })

      const endpointFingerprint = computeEndpointFingerprint(authorized.origin, input.endpointType)
      let consumedReceipt: GenerationReceipt | undefined
      if (input.generationReceipt !== undefined) {
        consumedReceipt = consumeGenerationReceipt(input.generationReceipt.trim(), {
          modelIds: input.models.map((model) => model.wireModelId),
          baseUrl: input.baseUrl,
          endpointType: input.endpointType,
          origin: authorized.origin,
          endpointFingerprint,
          authFingerprint: fingerprintAuthHeaders(auth.headers)
        })
      }
      if (input.enabled === true && !consumedReceipt) {
        throw new LocalAiValidationError(
          'enabled',
          'No se puede habilitar el proveedor sin una prueba de generación verificada por la aplicación'
        )
      }

      const adapterFamily =
        input.endpointType === 'ollama-chat'
          ? 'ollama'
          : input.endpointType === 'anthropic-messages'
            ? 'anthropic'
            : input.endpointType === 'openai-chat-completions'
              ? 'openai-compatible'
              : undefined
      const endpointConfigs = { [input.endpointType]: { baseUrl: input.baseUrl.trim() } }
      const apiKeys =
        input.auth.mode !== 'none' && auth.secret
          ? [
              {
                id: randomUUID(),
                key: auth.secret,
                label: input.auth.mode === 'bearer' ? 'Bearer' : 'Cabecera personalizada',
                isEnabled: true
              }
            ]
          : []
      const localAiSettings: NonNullable<ProviderSettings['localAi']> = {
        ...(input.engineHint ? { engineHint: input.engineHint } : {}),
        createdBy: 'local-ai-wizard',
        ...(Object.keys(validatedTimeouts).length > 0 ? { timeouts: validatedTimeouts } : {}),
        localOnly: input.localOnly ?? true,
        ...(grant ? { networkGrants: [grant] } : {}),
        ...(apiKeys.length > 0
          ? {
              credentialOriginBindings: Object.fromEntries(apiKeys.map((entry) => [entry.id, [authorized.origin]]))
            }
          : {}),
        lastProbe: {
          at: new Date().toISOString(),
          origin: authorized.origin,
          transportClass: authorized.transportClass,
          ok: true
        }
      }

      const created = providerService.create({
        providerId,
        name,
        endpointConfigs,
        defaultChatEndpoint: input.endpointType,
        authConfig: auth.authConfig,
        apiKeys,
        providerSettings: { localAi: localAiSettings }
      })
      providerCreatedId = created.id

      // Persist main-owned LOCAL AI metadata (migration-free grants, last probe,
      // adapter family) directly; renderer Data API payloads cannot set these.
      const db = getDb()
      db.update(userProviderTable)
        .set({
          ...(adapterFamily
            ? {
                endpointConfigs: {
                  [input.endpointType]: { baseUrl: input.baseUrl.trim(), adapterFamily }
                }
              }
            : {}),
          providerSettings: { localAi: localAiSettings },
          updatedAt: Date.now()
        })
        .where(eq(userProviderTable.providerId, providerId))
        .run()

      const capabilityMap: Record<string, ModelCapability> = {
        reasoning: MODEL_CAPABILITY.REASONING,
        tool_calling: MODEL_CAPABILITY.FUNCTION_CALL,
        structured_output: MODEL_CAPABILITY.STRUCTURED_OUTPUT,
        vision: MODEL_CAPABILITY.IMAGE_RECOGNITION,
        embeddings: MODEL_CAPABILITY.EMBEDDING
      }
      const modalityMap: Record<string, (typeof MODALITY)[keyof typeof MODALITY]> = {
        text: MODALITY.TEXT,
        image: MODALITY.IMAGE,
        audio: MODALITY.AUDIO,
        video: MODALITY.VIDEO,
        vector: MODALITY.VECTOR
      }
      const modelDtos = input.models.map((descriptor) => {
        const capabilities = [
          ...new Set(
            (descriptor.capabilities ?? [])
              .map((declaration) => capabilityMap[declaration.capability])
              .filter((capability): capability is ModelCapability => Boolean(capability))
          )
        ]
        const inputModalities = [
          ...new Set(
            (descriptor.inputModalities ?? [])
              .map((modality) => modalityMap[modality.toLowerCase()])
              .filter((modality): modality is (typeof MODALITY)[keyof typeof MODALITY] => Boolean(modality))
          )
        ]
        return {
          providerId,
          modelId: descriptor.wireModelId,
          name: descriptor.displayName ?? descriptor.wireModelId,
          capabilities,
          supportsStreaming: descriptor.supportsStreaming ?? false,
          endpointTypes: [input.endpointType as never],
          ...(inputModalities.length > 0 ? { inputModalities } : {}),
          ...(descriptor.contextWindow ? { contextWindow: descriptor.contextWindow } : {})
        }
      })
      modelService.create(modelDtos.map((dto) => ({ dto })))

      let evidenceCount = 0
      for (const descriptor of input.models) {
        const declarations = [...(descriptor.capabilities ?? [])]
        const hasContextDeclaration = declarations.some((entry) => entry.capability === 'context_window')
        if (descriptor.contextWindow && !hasContextDeclaration) {
          declarations.push({
            capability: 'context_window',
            state: 'DECLARED',
            value: { tokens: descriptor.contextWindow },
            source: 'operator_declared'
          })
        }
        const hasStreamingDeclaration = declarations.some((entry) => entry.capability === 'streaming')
        if (descriptor.supportsStreaming !== undefined && !hasStreamingDeclaration) {
          declarations.push({
            capability: 'streaming',
            state: 'DECLARED',
            value: descriptor.supportsStreaming,
            source: 'operator_declared'
          })
        }
        for (const declaration of declarations) {
          const state =
            declaration.state === 'UNSUPPORTED'
              ? 'UNSUPPORTED'
              : declaration.state === 'UNKNOWN' && declaration.note
                ? 'UNKNOWN'
                : declaration.state === 'NOT_TESTED'
                  ? 'NOT_TESTED'
                  : 'DECLARED'
          if (state === 'UNKNOWN' && !declaration.note) continue
          const source =
            declaration.source === 'probe'
              ? 'operator_declared'
              : declaration.source === 'provider_metadata' ||
                  declaration.source === 'operator_declared' ||
                  declaration.source === 'registry_declared' ||
                  declaration.source === 'legacy_unverified'
                ? declaration.source
                : 'provider_metadata'
          recordCapabilityEvidence(getDb(), {
            providerId,
            modelId: descriptor.wireModelId,
            capability: declaration.capability,
            state,
            ...(declaration.value !== undefined ? { value: declaration.value } : {}),
            source,
            ...(declaration.note ? { note: declaration.note } : {}),
            endpointFingerprint
          })
          evidenceCount += 1
        }
      }

      if (consumedReceipt) {
        recordCapabilityEvidence(getDb(), {
          providerId,
          modelId: consumedReceipt.modelId,
          capability: 'chat',
          state: 'VERIFIED',
          source: 'probe',
          probeId: GENERATION_PROBE_ID,
          probeVersion: GENERATION_PROBE_VERSION,
          testedAt: consumedReceipt.testedAt,
          endpointFingerprint
        })
        evidenceCount += 1
        if (consumedReceipt.streamingObserved) {
          recordCapabilityEvidence(getDb(), {
            providerId,
            modelId: consumedReceipt.modelId,
            capability: 'streaming',
            state: 'VERIFIED',
            value: true,
            source: 'probe',
            probeId: GENERATION_PROBE_ID,
            probeVersion: GENERATION_PROBE_VERSION,
            testedAt: consumedReceipt.testedAt,
            endpointFingerprint
          })
          evidenceCount += 1
        }
        if (input.enabled === true) {
          providerService.update(providerId, { isEnabled: true })
        }
      }

      return {
        ok: true as const,
        providerId,
        models: input.models.map((model) => model.wireModelId),
        evidenceCount
      }
    } catch (error) {
      if (providerCreatedId) {
        try {
          getDb()
            .delete(localAiCapabilityEvidenceTable)
            .where(eq(localAiCapabilityEvidenceTable.providerId, providerCreatedId))
            .run()
        } catch {
          // best effort rollback
        }
        try {
          providerService.delete(providerCreatedId)
        } catch {
          // best effort rollback
        }
      }
      const failure = errorResult(error, 'No fue posible guardar el proveedor LOCAL AI')
      return { ok: false as const, error: failure.error }
    }
  },

  listCapabilityEvidence(filters: { providerId?: string; modelId?: string; includeSuperseded?: boolean }) {
    return listCapabilityEvidence(getDb(), filters)
  }
}

export const LOCAL_AI_ENDPOINT_TYPE_MAP = {
  'openai-chat-completions': ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS,
  'ollama-chat': ENDPOINT_TYPE.OLLAMA_CHAT,
  'openai-responses': ENDPOINT_TYPE.OPENAI_RESPONSES,
  'anthropic-messages': ENDPOINT_TYPE.ANTHROPIC_MESSAGES
} as const

function hasNonEmptyGenerationResult(endpointType: LocalAiEndpointTypeDto, text: string): boolean {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return false
  }
  if (!parsed || typeof parsed !== 'object') return false
  if (endpointType === 'ollama-chat') {
    const message = (parsed as { message?: { content?: unknown } }).message
    return typeof message?.content === 'string' && message.content.trim().length > 0
  }
  if (endpointType === 'openai-responses') {
    const outputText = (parsed as { output_text?: unknown }).output_text
    if (typeof outputText === 'string' && outputText.trim().length > 0) return true
    const output = (parsed as { output?: unknown }).output
    return Array.isArray(output) && JSON.stringify(output).includes('"text"')
  }
  if (endpointType === 'anthropic-messages') {
    const content = (parsed as { content?: unknown }).content
    return (
      Array.isArray(content) &&
      content.some(
        (block) =>
          block &&
          typeof block === 'object' &&
          typeof (block as { text?: unknown }).text === 'string' &&
          (block as { text: string }).text.trim().length > 0
      )
    )
  }
  const choices = (parsed as { choices?: Array<{ message?: { content?: unknown } }> }).choices
  const content = choices?.[0]?.message?.content
  return typeof content === 'string' && content.trim().length > 0
}

function hasEffectiveContentChunk(chunk: string): boolean {
  for (const line of chunk.split(/\r\n|\r|\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (trimmed.startsWith(':')) continue
    if (/^data:\s*:?\s*keepalive\s*$/i.test(trimmed)) continue
    if (/^data:\s*\[DONE\]\s*$/i.test(trimmed)) continue
    if (/^data:\s*$/i.test(trimmed)) continue
    return true
  }
  return false
}
