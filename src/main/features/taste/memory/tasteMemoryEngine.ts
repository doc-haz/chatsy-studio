import { randomUUID } from 'node:crypto'

import {
  TasteMemoryKeySchema,
  TasteMemoryRecordV1Schema,
  TasteMemoryTextSchema,
  type TasteMemoryHistoryEntryV1,
  type TasteMemoryKind,
  type TasteMemoryRecordV1,
  type TasteMemorySource,
  type TasteScopeRef,
  type TasteTombstoneV1
} from '@shared/data/types/taste'

import { TasteStoreError, type TasteStore } from '../store/tasteStore'
import {
  computeMemoryFingerprint,
  normalizeMemoryText,
  tombstoneMatchesSlot,
  tombstoneScopeKind
} from './tasteMemoryFingerprint'
import { isSensitiveForAutoLearning, containsSensitiveSecret } from './tasteMemorySafety'

export function tombstoneBlocksCandidate(
  tombstone: TasteTombstoneV1,
  kind: TasteMemoryKind,
  key: string,
  scope: TasteScopeRef,
  fingerprint: string
): boolean {
  const scopeKind = tombstoneScopeKind(tombstone)
  if (scopeKind === 'content') return tombstone.fingerprint === fingerprint
  // Explicit category blocks and legacy tombstones of indeterminate scope keep
  // blocking the entire slot. Content-specific deletion only blocks its own
  // normalized content fingerprint.
  return tombstoneMatchesSlot(tombstone, kind, key, scope) || tombstone.fingerprint === fingerprint
}

function tombstoneClearedByExplicitAuthorization(
  tombstone: TasteTombstoneV1,
  kind: TasteMemoryKind,
  key: string,
  scope: TasteScopeRef,
  fingerprint: string
): boolean {
  const scopeKind = tombstoneScopeKind(tombstone)
  if (scopeKind === 'content') return tombstone.fingerprint === fingerprint
  // Explicit remember/correct/restore is renewed user authorization for the
  // category tombstone or legacy slot tombstone; content tombstones for other
  // deleted facts in the slot remain untouched.
  return tombstone.fingerprint === fingerprint || tombstoneMatchesSlot(tombstone, kind, key, scope)
}

export const TASTE_MEMORY_SEARCH_DEFAULT_LIMIT = 8

export interface TasteMemoryScopeContext {
  readonly projectId?: string
  readonly assistantId?: string
  readonly agentId?: string
  readonly taskId?: string
}

export interface TasteMemoryWriteInput {
  readonly kind: TasteMemoryKind
  readonly key: string
  readonly text: string
  readonly scope: TasteScopeRef
  readonly source?: TasteMemorySource
  readonly confidence?: number
}

export interface TasteMemoryCandidateInput extends TasteMemoryWriteInput {}

export interface TasteMemoryCandidateOutcome {
  readonly created: boolean
  readonly record: TasteMemoryRecordV1 | null
  readonly reason?: 'duplicate_active' | 'duplicate_candidate' | 'forgotten' | 'sensitive' | 'invalid'
}

export interface TasteMemorySearchOptions {
  readonly query?: string
  readonly context?: TasteMemoryScopeContext
  readonly limit?: number
}

export interface ScoredTasteMemory {
  readonly record: TasteMemoryRecordV1
  readonly score: number
}

export interface TasteMemoryDeleteResult {
  readonly record: TasteMemoryRecordV1
  readonly tombstone: TasteTombstoneV1
  readonly purged: readonly TasteMemoryRecordV1[]
}

const SCOPE_PRIORITY: Record<TasteScopeRef['type'], number> = {
  task: 5,
  agent: 4,
  assistant: 3,
  project: 2,
  global: 1
}

const KIND_PRIORITY: Record<TasteMemoryKind, number> = {
  user_instruction: 0.12,
  personal_fact: 0.06,
  project_context: 0.04,
  workflow: 0.03
}

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'from',
  'with',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'i',
  'me',
  'my',
  'mine',
  'you',
  'your',
  'yours',
  'we',
  'our',
  'they',
  'their',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'as',
  'by',
  'about',
  'what',
  'which',
  'who',
  'when',
  'where',
  'how',
  'do',
  'does',
  'did',
  'have',
  'has',
  'had',
  'can',
  'could',
  'would',
  'should',
  'will',
  'please',
  'el',
  'la',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'y',
  'o',
  'pero',
  'de',
  'del',
  'al',
  'a',
  'en',
  'por',
  'para',
  'con',
  'sin',
  'que',
  'se',
  'su',
  'sus',
  'mi',
  'mis',
  'me',
  'te',
  'lo',
  'le',
  'es',
  'son',
  'fue',
  'ser',
  'estar',
  'yo',
  'tu',
  'tus',
  'nosotros',
  'nuestro',
  'nuestra',
  'ellos',
  'ellas',
  'esto',
  'eso',
  'estos',
  'esos',
  'como',
  'cuando',
  'donde',
  'qué',
  'que',
  'quien',
  'cual',
  'sobre',
  'acerca',
  'favor',
  'porfa'
])

const SEMANTIC_ALIASES: Record<string, readonly string[]> = {
  residence: [
    'live',
    'lives',
    'living',
    'vivo',
    'vive',
    'vivir',
    'city',
    'ciudad',
    'location',
    'ubicacion',
    'where',
    'donde',
    'home',
    'casa',
    'from',
    'soy'
  ],
  name: ['name', 'nombre', 'llamo', 'llama', 'call', 'llamame'],
  preferred_name: ['name', 'nombre', 'call', 'llama', 'llamame', 'nickname', 'apodo'],
  employer: ['work', 'works', 'trabajo', 'trabajar', 'job', 'empleo', 'company', 'empresa', 'employer'],
  profession: ['work', 'job', 'profession', 'profesion', 'ocupacion', 'trabajo'],
  allergy: ['allergy', 'allergies', 'alergia', 'alergico', 'allergic', 'intolerant', 'intolerante'],
  birthday: ['birthday', 'cumpleanos', 'birth', 'nacimiento'],
  language: ['language', 'idioma', 'spanish', 'espanol', 'english', 'ingles', 'respond', 'responde'],
  formatting: ['format', 'formatting', 'formato', 'markdown', 'bullets', 'vinetas'],
  verbosity: ['concise', 'brief', 'short', 'conciso', 'breve', 'corto', 'detailed', 'detallado', 'length', 'extension'],
  response_style: ['style', 'estilo', 'tone', 'tono', 'formal', 'casual', 'direct', 'directo'],
  code_style: ['code', 'codigo', 'functional', 'funcional', 'style', 'estilo'],
  instruction: [
    'always',
    'siempre',
    'never',
    'nunca',
    'avoid',
    'evita',
    'respond',
    'responde',
    'use',
    'usa',
    'dont',
    'don',
    'no'
  ],
  workflow: ['workflow', 'flujo', 'routine', 'rutina', 'every', 'cada', 'whenever', 'cuando'],
  project: ['project', 'proyecto', 'repo', 'repositorio', 'app', 'product'],
  preference: ['prefer', 'prefiere', 'prefiero', 'preference', 'preferencia', 'like', 'gusta']
}

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

function stemToken(token: string): string {
  if (token.length > 5 && token.endsWith('ing')) return token.slice(0, -3)
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2)
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1)
  return token
}

export function tokenizeMemoryText(text: string): string[] {
  return normalizeMemoryText(text)
    .split(/\s+/)
    .map((token) => stemToken(stripDiacritics(token)))
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token))
}

function expandKeyAliases(key: string): string[] {
  const parts = key.split(/[._-]+/).filter(Boolean)
  const aliasTokens = new Set<string>()
  for (const part of parts) {
    for (const alias of SEMANTIC_ALIASES[part] ?? []) {
      for (const token of tokenizeMemoryText(alias)) aliasTokens.add(token)
    }
  }
  return [...aliasTokens]
}

function scopeMatches(scope: TasteScopeRef, context: TasteMemoryScopeContext): boolean {
  switch (scope.type) {
    case 'global':
      return true
    case 'project':
      return Boolean(context.projectId) && scope.id === context.projectId
    case 'assistant':
      return Boolean(context.assistantId) && scope.id === context.assistantId
    case 'agent':
      return Boolean(context.agentId) && scope.id === context.agentId
    case 'task':
      return Boolean(context.taskId) && scope.id === context.taskId
    default:
      return false
  }
}

function assertScope(scope: TasteScopeRef): void {
  if (scope.type === 'global') {
    if (scope.id !== null) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'global scope must not have an id')
    return
  }
  if (!scope.id) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'scoped memory requires an id')
}

function parseWriteInput(input: TasteMemoryWriteInput): { key: string; text: string; scope: TasteScopeRef } {
  const key = TasteMemoryKeySchema.safeParse(input.key)
  if (!key.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'invalid memory key')
  const text = TasteMemoryTextSchema.safeParse(input.text)
  if (!text.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'invalid memory text')
  assertScope(input.scope)
  if (containsSensitiveSecret(text.data)) {
    throw new TasteStoreError('TASTE_SENSITIVE_CONTENT', 'credentials and secrets cannot be stored in TASTE memory')
  }
  return { key: key.data, text: text.data, scope: { type: input.scope.type, id: input.scope.id } }
}

function parseRecord(record: TasteMemoryRecordV1): TasteMemoryRecordV1 {
  const parsed = TasteMemoryRecordV1Schema.safeParse(record)
  if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory rejected')
  return parsed.data
}

export class TasteMemoryEngine {
  constructor(private readonly store: TasteStore) {}

  public listMemories(includeInactive = false): TasteMemoryRecordV1[] {
    return this.store.listMemories(includeInactive)
  }

  public listCandidates(): TasteMemoryRecordV1[] {
    return this.store.listMemories(true).filter((record) => record.status === 'proposed')
  }

  public listHistory(): TasteMemoryHistoryEntryV1[] {
    return this.store.listMemoryHistory()
  }

  public listTombstones(): TasteTombstoneV1[] {
    return this.store.listTombstones()
  }

  public getMemory(memoryId: string): TasteMemoryRecordV1 | null {
    return this.store.getMemory(memoryId)
  }

  public findActive(context: TasteMemoryScopeContext = {}): TasteMemoryRecordV1[] {
    return this.store
      .listMemories()
      .filter((record) => record.status === 'active' && scopeMatches(record.scope, context))
  }

  public remember(input: TasteMemoryWriteInput): TasteMemoryRecordV1 {
    const parsed = parseWriteInput(input)
    const normalized = normalizeMemoryText(parsed.text)
    const fingerprint = computeMemoryFingerprint(input.kind, parsed.key, parsed.scope, parsed.text)
    const all = this.store.listMemories(true)
    const sameSlot = all.filter(
      (record) =>
        record.kind === input.kind &&
        record.key === parsed.key &&
        record.scope.type === parsed.scope.type &&
        record.scope.id === parsed.scope.id
    )
    const activeSameSlot = sameSlot.find((record) => record.status === 'active')
    if (activeSameSlot && normalizeMemoryText(activeSameSlot.text) === normalized) {
      return activeSameSlot
    }
    const activeSameFingerprint = all.find(
      (record) =>
        record.status === 'active' &&
        computeMemoryFingerprint(record.kind, record.key, record.scope, record.text) === fingerprint
    )
    if (activeSameFingerprint) return activeSameFingerprint

    // Explicit remember is renewed user authorization: clear only the
    // content tombstone for this exact value (or the slot-scoped category /
    // legacy tombstone). Other deleted facts in the same slot remain blocked.
    this.store.removeTombstones((tombstone) =>
      tombstoneClearedByExplicitAuthorization(tombstone, input.kind, parsed.key, parsed.scope, fingerprint)
    )
    for (const candidate of sameSlot.filter((record) => record.status === 'proposed')) {
      this.store.setMemoryStatus(candidate.memoryId, 'revoked', 'revoke', 'superseded by explicit memory')
    }

    const now = new Date().toISOString()
    const record = parseRecord({
      memoryId: randomUUID(),
      kind: input.kind,
      key: parsed.key,
      text: parsed.text,
      scope: parsed.scope,
      confidence: input.confidence ?? 1,
      provenance: activeSameSlot ? 'owner_correction' : 'owner_explicit',
      status: 'active',
      revision: 1,
      createdAt: now,
      updatedAt: now,
      source: input.source ?? 'chat',
      dataClass: 'personal_memory'
    })
    if (activeSameSlot) {
      return this.store.supersedeMemory(activeSameSlot.memoryId, record, 'updated by explicit remember')
    }
    return this.store.saveMemory(record)
  }

  /**
   * Contextual/automatic learning path: only creates a `proposed` candidate.
   * Sensitive, forgotten or duplicate content never creates a candidate.
   */
  public proposeCandidate(input: TasteMemoryCandidateInput): TasteMemoryCandidateOutcome {
    let parsed: { key: string; text: string; scope: TasteScopeRef }
    try {
      parsed = parseWriteInput(input)
    } catch (error) {
      if (error instanceof TasteStoreError && error.code === 'TASTE_SENSITIVE_CONTENT') {
        return { created: false, record: null, reason: 'sensitive' }
      }
      return { created: false, record: null, reason: 'invalid' }
    }
    if (isSensitiveForAutoLearning(parsed.text)) {
      return { created: false, record: null, reason: 'sensitive' }
    }
    const fingerprint = computeMemoryFingerprint(input.kind, parsed.key, parsed.scope, parsed.text)
    // CS-FINAL-002 (OWNER authorized policy): content tombstones block only
    // the same normalized content, allowing new facts in the same category to
    // be proposed (never auto-activated). Explicit category blocks and legacy
    // indeterminate tombstones keep blocking the whole kind+key+scope slot.
    const tombstone = this.store
      .listTombstones()
      .find((item) => tombstoneBlocksCandidate(item, input.kind, parsed.key, parsed.scope, fingerprint))
    if (tombstone) return { created: false, record: null, reason: 'forgotten' }

    const all = this.store.listMemories(true)
    const inactiveMatch = all.find(
      (record) =>
        ((record.status === 'revoked' || record.status === 'superseded') &&
          computeMemoryFingerprint(record.kind, record.key, record.scope, record.text) === fingerprint) ||
        (record.status === 'revoked' &&
          record.kind === input.kind &&
          record.key === parsed.key &&
          record.scope.type === parsed.scope.type &&
          record.scope.id === parsed.scope.id)
    )
    if (inactiveMatch) return { created: false, record: null, reason: 'forgotten' }

    const existingActiveSame = all.find(
      (record) =>
        record.status === 'active' &&
        (computeMemoryFingerprint(record.kind, record.key, record.scope, record.text) === fingerprint ||
          (record.kind === input.kind &&
            record.key === parsed.key &&
            record.scope.type === parsed.scope.type &&
            record.scope.id === parsed.scope.id &&
            normalizeMemoryText(record.text) === normalizeMemoryText(parsed.text)))
    )
    if (existingActiveSame) return { created: false, record: existingActiveSame, reason: 'duplicate_active' }

    const existingCandidate = all.find(
      (record) =>
        record.status === 'proposed' &&
        computeMemoryFingerprint(record.kind, record.key, record.scope, record.text) === fingerprint
    )
    if (existingCandidate) return { created: false, record: existingCandidate, reason: 'duplicate_candidate' }

    const contradicts = all.some(
      (record) =>
        record.status === 'active' &&
        record.kind === input.kind &&
        record.key === parsed.key &&
        record.scope.type === parsed.scope.type &&
        record.scope.id === parsed.scope.id &&
        normalizeMemoryText(record.text) !== normalizeMemoryText(parsed.text)
    )
    const now = new Date().toISOString()
    const record = parseRecord({
      memoryId: randomUUID(),
      kind: input.kind,
      key: parsed.key,
      text: parsed.text,
      scope: parsed.scope,
      confidence: Math.min(input.confidence ?? 0.65, contradicts ? 0.5 : 0.65),
      provenance: 'conversation_candidate',
      status: 'proposed',
      revision: 1,
      createdAt: now,
      updatedAt: now,
      source: input.source ?? 'chat',
      dataClass: 'personal_memory'
    })
    return { created: true, record: this.store.saveMemory(record) }
  }

  public confirmCandidate(memoryId: string): TasteMemoryRecordV1 {
    const record = this.store.getMemory(memoryId)
    if (!record) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory candidate not found')
    if (record.status !== 'proposed') throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory is not a candidate')
    return this.store.confirmMemoryCandidate(memoryId, 'confirmed by owner')
  }

  public rejectCandidate(memoryId: string): TasteMemoryRecordV1 {
    const record = this.store.getMemory(memoryId)
    if (!record) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory candidate not found')
    if (record.status !== 'proposed') throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'memory is not a candidate')
    const { record: deleted } = this.store.deleteMemoryRecord(memoryId, 'revoked', 'candidate rejected by owner', {
      purgeRevisions: false
    })
    return deleted
  }

  public supersedeWithCorrection(oldMemoryId: string, input: TasteMemoryWriteInput): TasteMemoryRecordV1 {
    const parsed = parseWriteInput(input)
    const now = new Date().toISOString()
    const record = parseRecord({
      memoryId: randomUUID(),
      kind: input.kind,
      key: parsed.key,
      text: parsed.text,
      scope: parsed.scope,
      confidence: input.confidence ?? 1,
      provenance: 'owner_correction',
      status: 'active',
      revision: 1,
      createdAt: now,
      updatedAt: now,
      source: input.source ?? 'chat',
      dataClass: 'personal_memory'
    })
    const fingerprint = computeMemoryFingerprint(input.kind, parsed.key, parsed.scope, parsed.text)
    this.store.removeTombstones((tombstone) =>
      tombstoneClearedByExplicitAuthorization(tombstone, input.kind, parsed.key, parsed.scope, fingerprint)
    )
    return this.store.supersedeMemory(oldMemoryId, record, 'corrected by owner')
  }

  public revokeMemory(memoryId: string, reason?: string): TasteMemoryRecordV1 {
    const record = this.store.getMemory(memoryId)
    if (!record) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory not found')
    if (record.status === 'proposed') return this.rejectCandidate(memoryId)
    return this.store.setMemoryStatus(memoryId, 'revoked', 'revoke', reason)
  }

  public restoreMemory(memoryId: string): TasteMemoryRecordV1 {
    const record = this.store.getMemory(memoryId)
    if (!record) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory not found')
    if (record.status === 'revoked') {
      const fingerprint = computeMemoryFingerprint(record.kind, record.key, record.scope, record.text)
      this.store.removeTombstones((tombstone) =>
        tombstoneClearedByExplicitAuthorization(tombstone, record.kind, record.key, record.scope, fingerprint)
      )
      return this.store.setMemoryStatus(memoryId, 'active', 'restore', 'restored by owner')
    }
    if (record.status !== 'active') {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'only revoked memories can be restored')
    }
    return record
  }

  public deleteMemory(memoryId: string, reason?: string): TasteMemoryDeleteResult {
    const record = this.store.getMemory(memoryId)
    if (!record) throw new TasteStoreError('TASTE_NOT_FOUND', 'memory not found')
    return this.store.deleteMemoryRecord(memoryId, 'deleted', reason)
  }

  public blockMemoryCategory(input: { kind: TasteMemoryKind; key: string; scope: TasteScopeRef }): {
    tombstone: TasteTombstoneV1
    purged: TasteMemoryRecordV1[]
  } {
    const key = TasteMemoryKeySchema.safeParse(input.key)
    if (!key.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'invalid memory key')
    assertScope(input.scope)
    const scope = { type: input.scope.type, id: input.scope.id }
    const existing = this.store
      .listMemories(true)
      .find((record) => tombstoneMatchesSlot(record, input.kind, key.data, scope))
    let purged: TasteMemoryRecordV1[] = []
    if (existing) {
      const result = this.store.deleteMemoryRecord(existing.memoryId, 'deleted', 'category blocked by owner')
      purged = result.purged
    }
    const tombstone = this.store.addCategoryBlockTombstone(input.kind, key.data, scope, 'category_blocked')
    return { tombstone, purged }
  }

  public search(options: TasteMemorySearchOptions = {}): ScoredTasteMemory[] {
    const context = options.context ?? {}
    const query = options.query?.trim() ?? ''
    const queryTokens = tokenizeMemoryText(query)
    const normalizedQuery = normalizeMemoryText(query)
    const limit = Math.max(1, options.limit ?? TASTE_MEMORY_SEARCH_DEFAULT_LIMIT)
    const now = Date.now()
    const scored: ScoredTasteMemory[] = []

    for (const record of this.store.listMemories()) {
      if (record.status !== 'active') continue
      if (!scopeMatches(record.scope, context)) continue
      const recordTokens = new Set([
        ...tokenizeMemoryText(record.key),
        ...tokenizeMemoryText(record.kind),
        ...tokenizeMemoryText(record.text),
        ...expandKeyAliases(record.key)
      ])
      const normalizedText = normalizeMemoryText(record.text)
      let lexical = 0.5
      if (queryTokens.length > 0) {
        const matched = queryTokens.filter((token) => recordTokens.has(token))
        const overlap = matched.length / queryTokens.length
        if (matched.length === 0 && record.kind !== 'user_instruction') continue
        lexical = overlap * 0.72
        if (matched.length > 0) lexical += Math.min(1, matched.length / 3) * 0.12
        if (
          normalizedQuery.length >= 3 &&
          (normalizedText.includes(normalizedQuery) || normalizedQuery.includes(normalizedText))
        ) {
          lexical += 0.18
        }
        if (record.kind === 'user_instruction' && matched.length === 0) lexical = 0.16
      }

      const scopeBoost = SCOPE_PRIORITY[record.scope.type] * 0.04
      const kindBoost = KIND_PRIORITY[record.kind]
      const confidenceBoost = record.confidence * 0.05
      const provenanceBoost =
        record.provenance === 'owner_correction' ? 0.1 : record.provenance === 'owner_explicit' ? 0.04 : 0
      const updatedAt = Date.parse(record.updatedAt)
      const ageDays = Number.isFinite(updatedAt) ? Math.max(0, (now - updatedAt) / 86_400_000) : 0
      const recencyBoost = 0.08 * Math.exp(-ageDays / 30)
      const score = lexical + scopeBoost + kindBoost + confidenceBoost + provenanceBoost + recencyBoost
      if (queryTokens.length > 0 && lexical <= 0) continue
      scored.push({ record, score: Number(score.toFixed(6)) })
    }

    scored.sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score
      const priority = SCOPE_PRIORITY[right.record.scope.type] - SCOPE_PRIORITY[left.record.scope.type]
      if (priority !== 0) return priority
      if (right.record.revision !== left.record.revision) return right.record.revision - left.record.revision
      return right.record.updatedAt.localeCompare(left.record.updatedAt)
    })
    return scored.slice(0, limit)
  }
}
