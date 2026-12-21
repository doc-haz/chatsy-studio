import { ArrowLeft, ArrowRight, Check, Plus, RefreshCw, Save, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Badge,
  Button,
  Checkbox,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@cherrystudio/ui'
import { ipcApi } from '@renderer/ipc'
import {
  LOCAL_AI_DEFAULT_TIMEOUTS,
  LOCAL_AI_TEMPLATES,
  type LocalAiEngineHint,
  type LocalAiTemplate
} from '@shared/data/localAi/localAiDefaults'
import {
  LOCAL_AI_CAPABILITIES,
  TRANSPORT_TIMEOUT_FIELDS,
  type LocalAiCapability,
  type LocalAiCapabilityState,
  type LocalAiError,
  type TransportTimeouts
} from '@shared/data/types/localAiContract'
import type {
  LocalAiAuthInputDto,
  LocalAiEndpointTypeDto,
  LocalAiModelDescriptorDto
} from '@shared/ipc/schemas/localAi'
import type { InputFor, OutputFor } from '@shared/ipc/types'

import {
  AUTH_MODE_LABEL_KEYS,
  CAPABILITY_LABEL_KEYS,
  CAPABILITY_STATE_LABEL_KEYS,
  DECISION_LABEL_KEYS,
  ERROR_CODE_KEYS,
  PROTOCOL_LABEL_KEYS,
  TIMEOUT_FIELD_LABEL_KEYS,
  TRANSPORT_LABEL_KEYS,
  WIZARD_STEP_DESCRIPTION_KEYS,
  WIZARD_STEP_TITLE_KEYS
} from './labels'

type ProbeOutput = OutputFor<'local_ai.probe'>
type ProbeSuccess = Extract<ProbeOutput, { ok: true }>
type GenerationOutput = OutputFor<'local_ai.test_generation'>
type GenerationSuccess = Extract<GenerationOutput, { ok: true }>
type ClassifyOutput = OutputFor<'local_ai.classify_endpoint'>
type SaveInput = InputFor<'local_ai.save_provider'>
type AuthMode = LocalAiAuthInputDto['mode']

const TOTAL_STEPS = 10
const ENDPOINT_TYPES: readonly LocalAiEndpointTypeDto[] = [
  'openai-chat-completions',
  'ollama-chat',
  'openai-responses',
  'anthropic-messages'
]
const DECLARABLE_CAPABILITIES: readonly LocalAiCapability[] = [
  'tool_calling',
  'vision',
  'reasoning',
  'structured_output',
  'embeddings'
]

interface TimeoutDraft {
  connectMs: string
  firstByteMs: string
  idleMs: string
  totalMs: string
  discoveryMs: string
}

const DEFAULT_TIMEOUT_DRAFT: TimeoutDraft = {
  connectMs: String(LOCAL_AI_DEFAULT_TIMEOUTS.connectMs),
  firstByteMs: String(LOCAL_AI_DEFAULT_TIMEOUTS.firstByteMs),
  idleMs: String(LOCAL_AI_DEFAULT_TIMEOUTS.idleMs),
  totalMs: String(LOCAL_AI_DEFAULT_TIMEOUTS.totalMs),
  discoveryMs: String(LOCAL_AI_DEFAULT_TIMEOUTS.discoveryMs)
}

function parseTimeouts(draft: TimeoutDraft): Partial<TransportTimeouts> | null {
  const result: Partial<TransportTimeouts> = {}
  for (const field of TRANSPORT_TIMEOUT_FIELDS) {
    const value = Number(draft[field])
    if (!Number.isInteger(value) || value <= 0) return null
    result[field] = value
  }
  return result
}

function parseOptionalTimeouts(draft: TimeoutDraft): Partial<TransportTimeouts> | undefined {
  const parsed = parseTimeouts(draft)
  if (!parsed) return undefined
  const defaults = LOCAL_AI_DEFAULT_TIMEOUTS
  const result: Partial<TransportTimeouts> = {}
  for (const field of TRANSPORT_TIMEOUT_FIELDS) {
    if (parsed[field] !== defaults[field]) result[field] = parsed[field]
  }
  return Object.keys(result).length > 0 ? result : undefined
}

function localizeError(t: (key: string, options?: Record<string, unknown>) => string, error: LocalAiError): string {
  const fallback = error.message ?? error.code
  const key: string = ERROR_CODE_KEYS[error.code] ?? ERROR_CODE_KEYS.UNKNOWN
  return t(key, { defaultValue: fallback })
}

function defaultTemplate(): LocalAiTemplate {
  return LOCAL_AI_TEMPLATES.find((template) => template.id === 'openai_compatible') ?? LOCAL_AI_TEMPLATES[0]
}

export interface LocalAiWizardProps {
  readonly onCancel: () => void
  readonly onSaved: (providerId: string, modelCount: number) => void
}

export function LocalAiWizard({ onCancel, onSaved }: LocalAiWizardProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState(1)
  const [template, setTemplate] = useState<LocalAiTemplate>(defaultTemplate)
  const [name, setName] = useState('Mi IA local')
  const [baseUrl, setBaseUrl] = useState(defaultTemplate().suggestedBaseUrl ?? '')
  const [authMode, setAuthMode] = useState<AuthMode>('none')
  const [secret, setSecret] = useState('')
  const [headerName, setHeaderName] = useState('X-API-Key')
  const [prefix, setPrefix] = useState('')
  const [timeoutDraft, setTimeoutDraft] = useState<TimeoutDraft>(DEFAULT_TIMEOUT_DRAFT)
  const [consentLan, setConsentLan] = useState(false)
  const [consentRemoteCost, setConsentRemoteCost] = useState(false)
  const [endpointType, setEndpointType] = useState<LocalAiEndpointTypeDto>(template.defaultEndpointType)
  const [classification, setClassification] = useState<ClassifyOutput | null>(null)
  const [policyTransportClass, setPolicyTransportClass] = useState<
    'same_device' | 'lan' | 'remote' | 'unknown' | undefined
  >()
  const [probeResult, setProbeResult] = useState<ProbeSuccess | null>(null)
  const [models, setModels] = useState<LocalAiModelDescriptorDto[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [manualModelId, setManualModelId] = useState('')
  const [manualModelName, setManualModelName] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)
  const [generationModelId, setGenerationModelId] = useState<string | null>(null)
  const [generationResult, setGenerationResult] = useState<GenerationSuccess | null>(null)
  const [generationError, setGenerationError] = useState<LocalAiError | null>(null)
  const [enableAfterSave, setEnableAfterSave] = useState(false)
  const [busy, setBusy] = useState<'classify' | 'probe' | 'generate' | 'save' | null>(null)
  const [error, setError] = useState<LocalAiError | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)

  const selectedModels = useMemo(
    () => models.filter((model) => selectedIds.has(model.wireModelId)),
    [models, selectedIds]
  )
  const effectiveGenerationModelId = generationModelId ?? selectedModels[0]?.wireModelId ?? null
  const transportClass =
    probeResult?.transportClass ??
    policyTransportClass ??
    (classification?.ok ? classification.transportClass : undefined)
  const parsedTimeouts = parseTimeouts(timeoutDraft)
  const authInput = useMemo<LocalAiAuthInputDto>(() => {
    if (authMode === 'none') return { mode: 'none' }
    if (authMode === 'bearer') return { mode: 'bearer', ...(secret ? { secret } : {}) }
    return {
      mode: 'custom_header',
      headerName: headerName.trim(),
      prefix,
      ...(secret ? { secret } : {})
    }
  }, [authMode, headerName, prefix, secret])

  const resetSecret = () => {
    setSecret('')
  }

  const cancel = () => {
    resetSecret()
    onCancel()
  }

  const selectTemplate = (next: LocalAiTemplate) => {
    setTemplate(next)
    setEndpointType(next.defaultEndpointType)
    if (next.suggestedBaseUrl) setBaseUrl(next.suggestedBaseUrl)
    setProbeResult(null)
    setClassification(null)
    setModels([])
    setSelectedIds(new Set())
    setGenerationResult(null)
    setGenerationError(null)
  }

  const classify = async () => {
    if (!baseUrl.trim()) {
      setGeneralError(t('localAi.wizard.endpoint.required'))
      return
    }
    setBusy('classify')
    setError(null)
    setGeneralError(null)
    try {
      const result = await ipcApi.request('local_ai.classify_endpoint', { baseUrl: baseUrl.trim() })
      setClassification(result)
      if (result.ok) setPolicyTransportClass(result.transportClass)
      if (!result.ok) setError(result.error)
    } catch {
      setGeneralError(t('localAi.errors.UNKNOWN'))
    } finally {
      setBusy(null)
    }
  }

  const probe = async () => {
    const timeouts = parseTimeouts(timeoutDraft)
    if (!timeouts) {
      setGeneralError(t('localAi.timeouts.invalid'))
      return
    }
    setBusy('probe')
    setError(null)
    setGeneralError(null)
    setProbeResult(null)
    try {
      const result = await ipcApi.request('local_ai.probe', {
        baseUrl: baseUrl.trim(),
        engineHint: template.id,
        auth: authInput,
        timeouts: parseOptionalTimeouts(timeoutDraft),
        consentPrivateNetwork: consentLan
      })
      if (!result.ok) {
        setError(result.error)
        if (result.transportClass) {
          setPolicyTransportClass(result.transportClass)
        }
        return
      }
      setProbeResult(result)
      setPolicyTransportClass(result.transportClass)
      setModels(result.models)
      setSelectedIds(new Set(result.models.map((model) => model.wireModelId)))
      const suggestion = result.protocolCandidates[0]?.protocol
      if (suggestion) setEndpointType(suggestion)
    } catch {
      setGeneralError(t('localAi.errors.UNKNOWN'))
    } finally {
      setBusy(null)
    }
  }

  const addManualModel = () => {
    const wireModelId = manualModelId
    if (!wireModelId || wireModelId.trim().length === 0) {
      setManualError(t('localAi.wizard.models.manual.required'))
      return
    }
    if (models.some((model) => model.wireModelId === wireModelId)) {
      setManualError(t('localAi.wizard.models.manual.duplicate'))
      return
    }
    const descriptor: LocalAiModelDescriptorDto = {
      wireModelId,
      ...(manualModelName.trim() ? { displayName: manualModelName.trim() } : {})
    }
    setModels((current) => [...current, descriptor])
    setSelectedIds((current) => new Set([...current, wireModelId]))
    setManualModelId('')
    setManualModelName('')
    setManualError(null)
  }

  const toggleModel = (wireModelId: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(wireModelId)
      else next.delete(wireModelId)
      return next
    })
  }

  const runGenerationTest = async () => {
    if (!effectiveGenerationModelId) {
      setGeneralError(t('localAi.wizard.models.manual.required'))
      return
    }
    const timeouts = parseTimeouts(timeoutDraft)
    if (!timeouts) {
      setGeneralError(t('localAi.timeouts.invalid'))
      return
    }
    setBusy('generate')
    setGenerationError(null)
    setGenerationResult(null)
    setGeneralError(null)
    try {
      const result = await ipcApi.request('local_ai.test_generation', {
        baseUrl: baseUrl.trim(),
        engineHint: template.id,
        endpointType,
        modelId: effectiveGenerationModelId,
        auth: authInput,
        timeouts: parseOptionalTimeouts(timeoutDraft),
        consentPrivateNetwork: consentLan,
        consentRemoteCost,
        stream: true
      })
      if (!result.ok) {
        setGenerationError(result.error)
        return
      }
      if (!result.completed || !result.generationReceipt) {
        setGenerationError({ code: 'INVALID_RESPONSE', phase: 'protocol' })
        return
      }
      setGenerationResult(result)
    } catch {
      setGeneralError(t('localAi.errors.UNKNOWN'))
    } finally {
      setBusy(null)
    }
  }

  const toggleDeclaration = (wireModelId: string, capability: LocalAiCapability) => {
    setModels((current) =>
      current.map((model) => {
        if (model.wireModelId !== wireModelId) return model
        const capabilities = [...(model.capabilities ?? [])]
        const existingIndex = capabilities.findIndex(
          (entry) => entry.capability === capability && entry.source === 'operator_declared'
        )
        if (existingIndex >= 0) {
          capabilities.splice(existingIndex, 1)
        } else {
          const filtered = capabilities.filter((entry) => entry.capability !== capability)
          filtered.push({
            capability,
            state: 'DECLARED',
            source: 'operator_declared'
          })
          capabilities.length = 0
          capabilities.push(...filtered)
        }
        return { ...model, capabilities: capabilities.length > 0 ? capabilities : undefined }
      })
    )
  }

  const stateFor = (model: LocalAiModelDescriptorDto, capability: LocalAiCapability): LocalAiCapabilityState => {
    if (capability === 'chat' && generationResult?.completed && effectiveGenerationModelId === model.wireModelId) {
      return 'VERIFIED'
    }
    if (
      capability === 'streaming' &&
      generationResult?.completed &&
      generationResult.streamingObserved &&
      effectiveGenerationModelId === model.wireModelId
    ) {
      return 'VERIFIED'
    }
    const declaration = model.capabilities?.find((entry) => entry.capability === capability)
    if (declaration) return declaration.state
    return 'UNKNOWN'
  }

  const save = async () => {
    const timeouts = parseOptionalTimeouts(timeoutDraft)
    if (parseTimeouts(timeoutDraft) === null) {
      setGeneralError(t('localAi.timeouts.invalid'))
      return
    }
    if (selectedModels.length === 0) {
      setGeneralError(t('localAi.wizard.models.manual.required'))
      return
    }
    setBusy('save')
    setError(null)
    setGeneralError(null)
    const payload: SaveInput = {
      name: name.trim(),
      engineHint: template.id,
      endpointType,
      baseUrl: baseUrl.trim(),
      auth: authInput,
      ...(timeouts ? { timeouts } : {}),
      localOnly: true,
      networkConsent: consentLan,
      models: selectedModels.map((model) => ({
        wireModelId: model.wireModelId,
        ...(model.displayName ? { displayName: model.displayName } : {}),
        ...(model.contextWindow ? { contextWindow: model.contextWindow } : {}),
        ...(model.supportsStreaming !== undefined ? { supportsStreaming: model.supportsStreaming } : {}),
        ...(model.inputModalities ? { inputModalities: model.inputModalities } : {}),
        ...(model.outputModalities ? { outputModalities: model.outputModalities } : {}),
        ...(model.capabilities
          ? {
              capabilities: model.capabilities.map((entry) => ({
                capability: entry.capability,
                state: entry.state,
                ...(entry.value !== undefined ? { value: entry.value } : {}),
                source: entry.source,
                ...(entry.note ? { note: entry.note } : {})
              }))
            }
          : {})
      })),
      ...(generationResult?.completed && generationResult.generationReceipt
        ? { generationReceipt: generationResult.generationReceipt }
        : {}),
      enabled: enableAfterSave && Boolean(generationResult?.completed && generationResult.generationReceipt)
    }
    try {
      const result = await ipcApi.request('local_ai.save_provider', payload)
      if (!result.ok) {
        setError(result.error)
        return
      }
      resetSecret()
      onSaved(result.providerId, result.models.length)
    } catch {
      setGeneralError(t('localAi.errors.UNKNOWN'))
    } finally {
      setBusy(null)
    }
  }

  const canGoNext = (() => {
    if (step === 2) return name.trim().length > 0
    if (step === 3) return baseUrl.trim().length > 0
    if (step === 4) {
      if (authMode === 'none') return true
      if (authMode === 'custom_header') return headerName.trim().length > 0
      return true
    }
    if (step === 5) return Boolean(probeResult)
    if (step === 7) return selectedModels.length > 0
    return true
  })()

  const engineHintLabel = (engineHint: LocalAiEngineHint | undefined) => {
    const found = LOCAL_AI_TEMPLATES.find((entry) => entry.id === engineHint)
    return found ? t(found.nameKey) : t('localAi.templates.custom.name')
  }

  return (
    <section
      data-testid="local-ai-wizard"
      className="mt-6 flex flex-col gap-4 rounded-lg border border-border bg-background-subtle/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-base font-semibold">{t('localAi.wizard.title')}</h2>
          <p className="mt-1 mb-0 text-xs text-muted-foreground">
            {t('localAi.wizard.stepOf', { current: step, total: TOTAL_STEPS })}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={cancel} aria-label={t('localAi.actions.cancel')}>
          <X aria-hidden="true" className="size-4" />
          {t('localAi.actions.cancel')}
        </Button>
      </div>

      <div className="rounded-md border border-border bg-background p-4">
        <h3 className="m-0 text-sm font-semibold">{t(WIZARD_STEP_TITLE_KEYS[step - 1])}</h3>
        <p className="mt-1 mb-4 text-xs leading-5 text-muted-foreground">{t(WIZARD_STEP_DESCRIPTION_KEYS[step - 1])}</p>

        {step === 1 && (
          <div
            className="flex flex-col gap-2"
            role="radiogroup"
            aria-label={t('localAi.wizard.steps.selectEngine.title')}>
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.templatesNote')}</p>
            <div className="grid gap-2 @xl/settings:grid-cols-2">
              {LOCAL_AI_TEMPLATES.map((entry) => {
                const selected = entry.id === template.id
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectTemplate(entry)}
                    className={`flex flex-col gap-1 rounded-md border p-3 text-left text-sm transition-colors ${
                      selected ? 'border-foreground bg-accent/40' : 'border-border hover:bg-accent/20'
                    }`}>
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {t(entry.nameKey)}
                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                        {t('localAi.compatibility.notVerified')}
                      </Badge>
                    </span>
                    <span className="text-xs leading-4 text-muted-foreground">{t(entry.hintKey)}</span>
                    {entry.suggestedBaseUrl ? (
                      <span className="font-mono text-[11px] text-muted-foreground">{entry.suggestedBaseUrl}</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="local-ai-wizard-name">{t('localAi.wizard.name.label')}</Label>
            <Input
              id="local-ai-wizard-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('localAi.wizard.name.placeholder')}
              maxLength={120}
            />
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.name.hint')}</p>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-3">
            <div className="flex max-w-2xl flex-col gap-2">
              <Label htmlFor="local-ai-wizard-endpoint">{t('localAi.wizard.endpoint.label')}</Label>
              <div className="flex flex-wrap gap-2">
                <Input
                  id="local-ai-wizard-endpoint"
                  className="min-w-64 flex-1 font-mono text-sm"
                  value={baseUrl}
                  onChange={(event) => {
                    setBaseUrl(event.target.value)
                    setProbeResult(null)
                    setClassification(null)
                  }}
                  placeholder={t('localAi.wizard.endpoint.placeholder')}
                  spellCheck={false}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy !== null || !baseUrl.trim()}
                  onClick={() => void classify()}>
                  {busy === 'classify' ? t('localAi.actions.classifying') : t('localAi.actions.classify')}
                </Button>
              </div>
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.endpoint.hint')}</p>
            </div>
            {classification?.ok && (
              <div className="flex flex-col gap-1 rounded-md border border-border p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t('localAi.wizard.classification.title')}</span>
                  <Badge variant="secondary">{t(TRANSPORT_LABEL_KEYS[classification.transportClass])}</Badge>
                </div>
                <span className="font-mono break-all text-muted-foreground">{classification.origin}</span>
                <span className="text-muted-foreground">{t(DECISION_LABEL_KEYS[classification.decision])}</span>
                {classification.transportClass === 'same_device' && (
                  <span className="text-muted-foreground">{t('localAi.wizard.endpoint.loopbackNote')}</span>
                )}
                {classification.transportClass === 'remote' && (
                  <span className="text-destructive">{t('localAi.wizard.endpoint.remotePrivacyWarning')}</span>
                )}
                {classification.decision === 'blocked_remote_http' && (
                  <span className="text-destructive">{t('localAi.wizard.endpoint.remoteHttpsRequired')}</span>
                )}
                {classification.transportClass === 'lan' && (
                  <label className="mt-1 flex items-start gap-2 text-foreground">
                    <Checkbox
                      checked={consentLan}
                      onCheckedChange={(checked) => setConsentLan(checked === true)}
                      aria-label={t('localAi.wizard.endpoint.consentLanLabel')}
                    />
                    <span>{t('localAi.wizard.endpoint.consentLanWarning')}</span>
                  </label>
                )}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="flex max-w-xl flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="local-ai-wizard-auth-mode">{t('localAi.auth.mode.label')}</Label>
              <Select value={authMode} onValueChange={(value) => setAuthMode(value as AuthMode)}>
                <SelectTrigger id="local-ai-wizard-auth-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('localAi.auth.mode.none')}</SelectItem>
                  <SelectItem value="bearer">{t('localAi.auth.mode.bearer')}</SelectItem>
                  <SelectItem value="custom_header">{t('localAi.auth.mode.custom_header')}</SelectItem>
                </SelectContent>
              </Select>
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.auth.hint')}</p>
            </div>
            {authMode === 'custom_header' && (
              <div className="grid gap-3 @xl/settings:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="local-ai-wizard-header-name">{t('localAi.auth.headerName.label')}</Label>
                  <Input
                    id="local-ai-wizard-header-name"
                    value={headerName}
                    onChange={(event) => setHeaderName(event.target.value)}
                    placeholder={t('localAi.auth.headerName.placeholder')}
                    spellCheck={false}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="local-ai-wizard-prefix">{t('localAi.auth.prefix.label')}</Label>
                  <Input
                    id="local-ai-wizard-prefix"
                    value={prefix}
                    onChange={(event) => setPrefix(event.target.value)}
                    placeholder={t('localAi.auth.prefix.placeholder')}
                    spellCheck={false}
                  />
                </div>
              </div>
            )}
            {authMode !== 'none' && (
              <div className="flex max-w-md flex-col gap-2">
                <Label htmlFor="local-ai-wizard-secret">{t('localAi.auth.secret.label')}</Label>
                <Input
                  id="local-ai-wizard-secret"
                  type="password"
                  autoComplete="off"
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                  placeholder={t('localAi.auth.secret.placeholder')}
                  spellCheck={false}
                />
                <p className="m-0 text-xs text-muted-foreground">{t('localAi.auth.secretNote')}</p>
              </div>
            )}
            {authMode === 'none' && <p className="m-0 text-xs text-muted-foreground">{t('localAi.auth.noneNote')}</p>}
            {transportClass && transportClass !== 'same_device' && authMode === 'none' && (
              <p className="m-0 text-xs text-destructive">{t('localAi.auth.warning.nonLoopback')}</p>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null || !baseUrl.trim()}
                onClick={() => void probe()}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {busy === 'probe' ? t('localAi.actions.testing') : t('localAi.actions.testConnection')}
              </Button>
              <span className="text-xs text-muted-foreground">{t('localAi.wizard.connectivity.noInstallNote')}</span>
            </div>
            {probeResult && (
              <div className="flex flex-col gap-1 rounded-md border border-positive-border bg-positive-subtle/20 p-3 text-xs">
                <span className="flex items-center gap-1 font-medium text-positive">
                  <Check aria-hidden="true" className="size-4" />
                  {t('localAi.wizard.connectivity.success')}
                </span>
                <span>
                  {t('localAi.wizard.connectivity.origin')}:{' '}
                  <span className="font-mono break-all">{probeResult.origin}</span>
                </span>
                <span>
                  {t('localAi.wizard.connectivity.transportClass')}:{' '}
                  {t(TRANSPORT_LABEL_KEYS[probeResult.transportClass])}
                </span>
                <span>{t('localAi.wizard.connectivity.latency', { ms: probeResult.latencyMs })}</span>
                <span>{t('localAi.wizard.connectivity.modelsFound', { count: probeResult.models.length })}</span>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t('localAi.timeouts.title')}</span>
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.timeouts.hint')}</p>
              <div className="grid gap-3 @xl/settings:grid-cols-2">
                {TRANSPORT_TIMEOUT_FIELDS.map((field) => (
                  <div key={field} className="flex flex-col gap-1">
                    <Label htmlFor={`local-ai-timeout-${field}`}>{t(TIMEOUT_FIELD_LABEL_KEYS[field])}</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id={`local-ai-timeout-${field}`}
                        type="number"
                        min={1}
                        step={100}
                        value={timeoutDraft[field]}
                        onChange={(event) =>
                          setTimeoutDraft((current) => ({ ...current, [field]: event.target.value }))
                        }
                      />
                      <span className="text-xs text-muted-foreground">{t('localAi.timeouts.unit')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {transportClass === 'lan' && (
              <label className="flex items-start gap-2 text-xs">
                <Checkbox
                  checked={consentLan}
                  onCheckedChange={(checked) => setConsentLan(checked === true)}
                  aria-label={t('localAi.wizard.endpoint.consentLanLabel')}
                />
                <span>{t('localAi.wizard.endpoint.consentLanWarning')}</span>
              </label>
            )}
            {classification?.ok && classification.decision === 'requires_user_consent' && !consentLan && (
              <p className="m-0 text-xs text-destructive">{t('localAi.wizard.endpoint.consentRequired')}</p>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="local-ai-wizard-protocol">{t('localAi.wizard.protocol.label')}</Label>
            <Select value={endpointType} onValueChange={(value) => setEndpointType(value as LocalAiEndpointTypeDto)}>
              <SelectTrigger id="local-ai-wizard-protocol">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENDPOINT_TYPES.map((protocol) => (
                  <SelectItem key={protocol} value={protocol}>
                    {t(PROTOCOL_LABEL_KEYS[protocol])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.protocol.hint')}</p>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <Badge variant="outline">{t('localAi.capabilityState.NOT_TESTED')}</Badge>
              <span className="text-muted-foreground">{t('localAi.wizard.protocol.notDetected')}</span>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {t('localAi.wizard.models.selectedCount', { count: selectedModels.length })}
              </span>
            </div>
            {models.length === 0 ? (
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.models.discovered.empty')}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {models.map((model) => {
                  const checked = selectedIds.has(model.wireModelId)
                  return (
                    <li
                      key={model.wireModelId}
                      className="flex items-start justify-between gap-3 rounded-md border border-border p-2">
                      <label className="flex min-w-0 flex-1 items-start gap-2 text-sm">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) => toggleModel(model.wireModelId, value === true)}
                          aria-label={model.wireModelId}
                        />
                        <span className="min-w-0">
                          <span className="block font-mono break-all text-xs">{model.wireModelId}</span>
                          {model.displayName && model.displayName !== model.wireModelId ? (
                            <span className="block text-xs text-muted-foreground">{model.displayName}</span>
                          ) : null}
                          <span className="mt-1 flex flex-wrap gap-1">
                            {model.contextWindow ? (
                              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                {t('localAi.wizard.models.contextWindow', { tokens: model.contextWindow })}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                {t('localAi.capabilities.context_window')}: {t('localAi.capabilityState.UNKNOWN')}
                              </Badge>
                            )}
                            {(model.capabilities ?? []).map((declaration) => (
                              <Badge
                                key={`${model.wireModelId}-${declaration.capability}-${declaration.source}`}
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]">
                                {t(CAPABILITY_LABEL_KEYS[declaration.capability])}:{' '}
                                {t(CAPABILITY_STATE_LABEL_KEYS[declaration.state])}
                              </Badge>
                            ))}
                          </span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3">
              <span className="text-sm font-medium">{t('localAi.wizard.models.manual.title')}</span>
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.models.manual.hint')}</p>
              <div className="grid gap-2 @xl/settings:grid-cols-[1fr_1fr_auto]">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="local-ai-manual-model-id">{t('localAi.wizard.models.manual.idLabel')}</Label>
                  <Input
                    id="local-ai-manual-model-id"
                    value={manualModelId}
                    onChange={(event) => setManualModelId(event.target.value)}
                    placeholder={t('localAi.wizard.models.manual.idPlaceholder')}
                    spellCheck={false}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="local-ai-manual-model-name">{t('localAi.wizard.models.manual.nameLabel')}</Label>
                  <Input
                    id="local-ai-manual-model-name"
                    value={manualModelName}
                    onChange={(event) => setManualModelName(event.target.value)}
                    spellCheck={false}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="button" variant="outline" size="sm" onClick={addManualModel}>
                    <Plus aria-hidden="true" className="size-4" />
                    {t('localAi.actions.addModel')}
                  </Button>
                </div>
              </div>
              {manualError && <p className="m-0 text-xs text-destructive">{manualError}</p>}
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="flex max-w-xl flex-col gap-3">
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.generation.note')}</p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="local-ai-generation-model">{t('localAi.wizard.generation.modelLabel')}</Label>
              <Select
                value={effectiveGenerationModelId ?? undefined}
                onValueChange={(value) => {
                  setGenerationModelId(value)
                  setGenerationResult(null)
                  setGenerationError(null)
                }}>
                <SelectTrigger id="local-ai-generation-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {selectedModels.map((model) => (
                    <SelectItem key={model.wireModelId} value={model.wireModelId}>
                      {model.wireModelId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {transportClass === 'remote' && (
              <label className="flex items-start gap-2 text-xs">
                <Checkbox
                  checked={consentRemoteCost}
                  onCheckedChange={(checked) => setConsentRemoteCost(checked === true)}
                  aria-label={t('localAi.wizard.generation.remoteConsentLabel')}
                />
                <span>{t('localAi.wizard.generation.remoteConsentLabel')}</span>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null || !effectiveGenerationModelId}
                onClick={() => void runGenerationTest()}>
                {busy === 'generate' ? t('localAi.actions.testingGeneration') : t('localAi.actions.testGeneration')}
              </Button>
              <span className="text-xs text-muted-foreground">{t('localAi.wizard.generation.skipNote')}</span>
            </div>
            {generationError && <p className="m-0 text-xs text-destructive">{localizeError(t, generationError)}</p>}
            {generationResult && (
              <div className="flex flex-col gap-1 rounded-md border border-positive-border bg-positive-subtle/20 p-3 text-xs">
                <span className="font-medium text-positive">{t('localAi.wizard.generation.completed')}</span>
                <span>
                  {t('localAi.wizard.generation.streaming')}:{' '}
                  {generationResult.streamingObserved
                    ? t('localAi.wizard.generation.observed')
                    : t('localAi.wizard.generation.notObserved')}
                </span>
                <span>{t('localAi.wizard.connectivity.latency', { ms: generationResult.latencyMs })}</span>
              </div>
            )}
          </div>
        )}

        {step === 9 && (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.capabilities.note')}</p>
            {selectedModels.length === 0 ? (
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.models.discovered.empty')}</p>
            ) : (
              <div className="flex flex-col gap-3">
                {selectedModels.map((model) => (
                  <div key={model.wireModelId} className="rounded-md border border-border p-3">
                    <div className="font-mono text-xs break-all">{model.wireModelId}</div>
                    <div className="mt-2 grid gap-2 @xl/settings:grid-cols-2">
                      {LOCAL_AI_CAPABILITIES.filter((capability) => capability !== 'chat').map((capability) => {
                        const state = stateFor(model, capability)
                        if (capability === 'context_window') {
                          return (
                            <div key={capability} className="flex items-center justify-between gap-2 text-xs">
                              <span>{t(CAPABILITY_LABEL_KEYS[capability])}</span>
                              <Badge variant="secondary">
                                {model.contextWindow
                                  ? `${t('localAi.wizard.capabilities.tokens', { tokens: model.contextWindow })} (${t(CAPABILITY_STATE_LABEL_KEYS.DECLARED)})`
                                  : t(CAPABILITY_STATE_LABEL_KEYS.UNKNOWN)}
                              </Badge>
                            </div>
                          )
                        }
                        const declarable = DECLARABLE_CAPABILITIES.includes(capability)
                        return (
                          <div key={capability} className="flex items-center justify-between gap-2 text-xs">
                            <span>{t(CAPABILITY_LABEL_KEYS[capability])}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary">{t(CAPABILITY_STATE_LABEL_KEYS[state])}</Badge>
                              {declarable && (
                                <label className="flex items-center gap-1 text-muted-foreground">
                                  <Checkbox
                                    checked={Boolean(
                                      model.capabilities?.some(
                                        (entry) =>
                                          entry.capability === capability && entry.source === 'operator_declared'
                                      )
                                    )}
                                    onCheckedChange={() => toggleDeclaration(model.wireModelId, capability)}
                                    aria-label={t('localAi.wizard.capabilities.declareLabel', {
                                      capability: t(CAPABILITY_LABEL_KEYS[capability])
                                    })}
                                  />
                                  <span>{t('localAi.wizard.capabilities.declare')}</span>
                                </label>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 10 && (
          <div className="flex flex-col gap-3 text-sm">
            <dl className="m-0 grid gap-x-4 gap-y-2 @xl/settings:grid-cols-[auto_1fr]">
              <dt className="text-muted-foreground">{t('localAi.wizard.review.name')}</dt>
              <dd className="m-0 break-words">{name.trim()}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.engine')}</dt>
              <dd className="m-0">{engineHintLabel(template.id)}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.endpoint')}</dt>
              <dd className="m-0 font-mono break-all text-xs">{baseUrl.trim()}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.transport')}</dt>
              <dd className="m-0">{t(TRANSPORT_LABEL_KEYS[transportClass ?? 'unknown'])}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.auth')}</dt>
              <dd className="m-0">{t(AUTH_MODE_LABEL_KEYS[authMode])}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.protocol')}</dt>
              <dd className="m-0">{t(PROTOCOL_LABEL_KEYS[endpointType])}</dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.models')}</dt>
              <dd className="m-0 flex flex-wrap gap-1">
                {selectedModels.map((model) => (
                  <Badge key={model.wireModelId} variant="secondary" className="font-mono text-[11px]">
                    {model.wireModelId}
                  </Badge>
                ))}
              </dd>
              <dt className="text-muted-foreground">{t('localAi.wizard.review.timeouts')}</dt>
              <dd className="m-0 font-mono text-xs">
                {parsedTimeouts
                  ? TRANSPORT_TIMEOUT_FIELDS.map((field) => `${field}=${parsedTimeouts[field]}ms`).join(' · ')
                  : t('localAi.timeouts.invalid')}
              </dd>
            </dl>
            {transportClass === 'lan' && (
              <p className="m-0 text-xs text-destructive">{t('localAi.wizard.review.warningLan')}</p>
            )}
            {transportClass === 'remote' && (
              <p className="m-0 text-xs text-destructive">{t('localAi.wizard.review.warningRemote')}</p>
            )}
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.review.fallbackNote')}</p>
            <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.review.toolsNote')}</p>
            <label className="flex items-start gap-2 text-xs">
              <Checkbox
                checked={enableAfterSave}
                disabled={!(generationResult?.completed && generationResult.generationReceipt)}
                onCheckedChange={(checked) => setEnableAfterSave(checked === true)}
                aria-label={t('localAi.wizard.review.enableLabel')}
              />
              <span>
                {t('localAi.wizard.review.enableLabel')}
                <span className="block text-muted-foreground">{t('localAi.wizard.review.enableHint')}</span>
              </span>
            </label>
            {!(generationResult?.completed && generationResult.generationReceipt) && (
              <p className="m-0 text-xs text-muted-foreground">{t('localAi.wizard.review.notTestedWarning')}</p>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 mb-0 text-xs text-destructive">
            {localizeError(t, error)}
          </p>
        )}
        {generalError && (
          <p role="alert" className="mt-4 mb-0 text-xs text-destructive">
            {generalError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={step === 1 || busy === 'save'}
          onClick={() => setStep((current) => Math.max(1, current - 1))}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('localAi.actions.back')}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {step < TOTAL_STEPS ? (
            <Button
              type="button"
              size="sm"
              disabled={!canGoNext || busy !== null}
              onClick={() => setStep((current) => Math.min(TOTAL_STEPS, current + 1))}>
              {t('localAi.actions.next')}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={busy !== null || !name.trim() || !baseUrl.trim() || selectedModels.length === 0}
              onClick={() => void save()}>
              <Save aria-hidden="true" className="size-4" />
              {busy === 'save' ? t('localAi.actions.saving') : t('localAi.actions.save')}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
