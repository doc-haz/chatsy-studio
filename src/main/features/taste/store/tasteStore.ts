import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import * as z from 'zod'

import {
  TasteConflictV1Schema,
  TasteExportEnvelopeV1Schema,
  TasteHistoryEntryV1Schema,
  TastePreferenceRecordV1Schema,
  TasteRevocationV1Schema,
  type TasteConflictV1,
  type TasteExportEnvelopeV1,
  type TasteHistoryEntryV1,
  type TastePreferenceRecordV1,
  type TasteRevocationV1
} from '@shared/data/types/taste'

import { openTastePayload, sealTastePayload, type TasteSealedPayload } from '../crypto/tasteCrypto'

export const TASTE_STORE_FORMAT = 'chatsy-taste-store' as const
export const TASTE_STORE_VERSION = 1 as const
export const TASTE_STORE_AAD = 'chatsy:taste:store:v1' as const

export type TasteKeyProvider = () => Buffer

export type TasteStoreErrorCode =
  | 'TASTE_DISABLED'
  | 'TASTE_LOCKED'
  | 'TASTE_STORE_CORRUPT'
  | 'TASTE_STORE_VERSION_UNSUPPORTED'
  | 'TASTE_VALIDATION_FAILED'

export class TasteStoreError extends Error {
  public readonly code: TasteStoreErrorCode

  constructor(code: TasteStoreErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'TasteStoreError'
    this.code = code
  }
}

const TasteStoreFileV1Schema = z.strictObject({
  format: z.literal(TASTE_STORE_FORMAT),
  version: z.literal(TASTE_STORE_VERSION),
  sealed: z.strictObject({
    v: z.literal(1),
    iv: z.string().min(1),
    tag: z.string().min(1),
    data: z.string().min(1)
  })
})

const TasteStorePayloadV1Schema = z.strictObject({
  spaceId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime(),
  preferences: z.array(TastePreferenceRecordV1Schema),
  history: z.array(TasteHistoryEntryV1Schema),
  conflicts: z.array(TasteConflictV1Schema),
  revocations: z.array(TasteRevocationV1Schema)
})

type TasteStorePayloadV1 = z.infer<typeof TasteStorePayloadV1Schema>

export interface TasteImportResult {
  readonly imported: number
  readonly conflicts: number
  readonly ignored: number
  readonly revision: number
}

export interface TasteStoreOptions {
  readonly filePath: string
  readonly keyProvider: TasteKeyProvider
}

export class TasteStore {
  private payload: TasteStorePayloadV1 | null = null

  constructor(private readonly options: TasteStoreOptions) {}

  public open(): void {
    const payload = this.readPayloadFromDisk()
    this.payload = payload ?? this.createEmptyPayload()
  }

  public isOpen(): boolean {
    return this.payload !== null
  }

  public getSpaceId(): string {
    return this.requirePayload().spaceId
  }

  public getRevision(): number {
    return this.requirePayload().revision
  }

  public listPreferences(includeRevoked = false): TastePreferenceRecordV1[] {
    const preferences = this.requirePayload().preferences
    return includeRevoked ? [...preferences] : preferences.filter((record) => record.status !== 'revoked')
  }

  public getPreference(preferenceId: string): TastePreferenceRecordV1 | null {
    return this.requirePayload().preferences.find((record) => record.preferenceId === preferenceId) ?? null
  }

  public listHistory(): TasteHistoryEntryV1[] {
    return [...this.requirePayload().history]
  }

  public listConflicts(): TasteConflictV1[] {
    return [...this.requirePayload().conflicts]
  }

  public listRevocations(): TasteRevocationV1[] {
    return [...this.requirePayload().revocations]
  }

  public savePreference(record: TastePreferenceRecordV1): TastePreferenceRecordV1 {
    const parsed = this.parsePreference(record)
    const payload = this.requirePayload()
    const existingIndex = payload.preferences.findIndex((item) => item.preferenceId === parsed.preferenceId)
    const isUpdate = existingIndex >= 0
    if (isUpdate) {
      payload.preferences[existingIndex] = parsed
    } else {
      payload.preferences.push(parsed)
    }
    payload.history.push(
      this.createHistory(parsed.preferenceId, parsed.revision, isUpdate ? 'update' : 'create', 'owner')
    )
    this.touch(payload)
    this.save()
    return parsed
  }

  public setPreferenceStatus(preferenceId: string, status: TastePreferenceRecordV1['status']): TastePreferenceRecordV1 {
    const payload = this.requirePayload()
    const index = payload.preferences.findIndex((item) => item.preferenceId === preferenceId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'preference not found')
    const current = payload.preferences[index]
    const updated: TastePreferenceRecordV1 = {
      ...current,
      status,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString()
    }
    payload.preferences[index] = this.parsePreference(updated)
    payload.history.push(this.createHistory(preferenceId, updated.revision, 'update', 'owner'))
    this.touch(payload)
    this.save()
    return payload.preferences[index]
  }

  public revokePreference(preferenceId: string, reason?: string): TastePreferenceRecordV1 {
    const payload = this.requirePayload()
    const updated = this.setPreferenceStatus(preferenceId, 'revoked')
    payload.revocations.push({
      revocationId: randomUUID(),
      preferenceId,
      revokedAt: new Date().toISOString(),
      ...(reason ? { reason } : {}),
      epoch: updated.revision
    })
    payload.history.push(this.createHistory(preferenceId, updated.revision, 'revoke', 'owner'))
    this.touch(payload)
    this.save()
    return updated
  }

  public recordConflict(preferenceIds: string[], reason?: string): TasteConflictV1 {
    if (preferenceIds.length < 2) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'a conflict requires at least two preferences')
    }
    const payload = this.requirePayload()
    const conflict: TasteConflictV1 = {
      conflictId: randomUUID(),
      preferenceIds: [...preferenceIds],
      state: 'open',
      createdAt: new Date().toISOString(),
      ...(reason ? { resolution: reason } : {})
    }
    payload.conflicts.push(conflict)
    this.touch(payload)
    this.save()
    return conflict
  }

  public resolveConflict(conflictId: string, resolution: string): TasteConflictV1 {
    const payload = this.requirePayload()
    const index = payload.conflicts.findIndex((item) => item.conflictId === conflictId)
    if (index < 0) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'conflict not found')
    const updated: TasteConflictV1 = {
      ...payload.conflicts[index],
      state: 'resolved',
      resolvedAt: new Date().toISOString(),
      resolution
    }
    payload.conflicts[index] = updated
    this.touch(payload)
    this.save()
    return updated
  }

  public exportEnvelope(): TasteExportEnvelopeV1 {
    const payload = this.requirePayload()
    const envelope = {
      format: 'chatsy-taste',
      version: 1,
      exportedAt: new Date().toISOString(),
      spaceId: payload.spaceId,
      payload: {
        preferences: payload.preferences,
        history: payload.history,
        conflicts: payload.conflicts,
        revocations: payload.revocations
      }
    }
    const parsed = TasteExportEnvelopeV1Schema.safeParse(envelope)
    if (!parsed.success) {
      throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'export envelope rejected by allowlist')
    }
    return parsed.data
  }

  public importEnvelope(envelope: TasteExportEnvelopeV1, mode: 'merge' | 'replace' = 'merge'): TasteImportResult {
    const parsed = TasteExportEnvelopeV1Schema.safeParse(envelope)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'import envelope invalid')
    const incoming = parsed.data
    const payload = this.requirePayload()
    if (mode === 'replace') {
      payload.preferences = []
      payload.history = []
      payload.conflicts = []
      payload.revocations = []
    }
    let imported = 0
    let conflicts = 0
    let ignored = 0
    for (const record of incoming.payload.preferences) {
      const local = payload.preferences.find((item) => item.preferenceId === record.preferenceId)
      if (!local) {
        payload.preferences.push({ ...record, revision: record.revision + 1, updatedAt: new Date().toISOString() })
        payload.history.push(this.createHistory(record.preferenceId, record.revision + 1, 'import', 'migration'))
        imported += 1
        continue
      }
      if (record.revision > local.revision) {
        const index = payload.preferences.indexOf(local)
        payload.preferences[index] = {
          ...record,
          revision: record.revision + 1,
          updatedAt: new Date().toISOString()
        }
        payload.history.push(this.createHistory(record.preferenceId, record.revision + 1, 'import', 'migration'))
        imported += 1
        continue
      }
      if (record.revision === local.revision && JSON.stringify(record.value) !== JSON.stringify(local.value)) {
        payload.conflicts.push({
          conflictId: randomUUID(),
          preferenceIds: [local.preferenceId, record.preferenceId],
          state: 'open',
          createdAt: new Date().toISOString()
        })
        conflicts += 1
        continue
      }
      ignored += 1
    }
    this.touch(payload)
    this.save()
    return { imported, conflicts, ignored, revision: payload.revision }
  }

  public createSnapshot(snapshotPath: string): void {
    const payload = this.requirePayload()
    const sealed = sealTastePayload(this.requireKey(), JSON.stringify(payload), TASTE_STORE_AAD)
    this.writeEnvelope(snapshotPath, sealed)
  }

  public restoreFromSnapshot(snapshotPath: string): void {
    const payload = this.readPayloadFromDiskAt(snapshotPath)
    if (!payload) throw new TasteStoreError('TASTE_STORE_CORRUPT', 'snapshot not found')
    this.payload = payload
    this.save()
  }

  public recoverFromBackup(): boolean {
    const backupPath = `${this.options.filePath}.bak`
    if (!fs.existsSync(backupPath)) return false
    const payload = this.readPayloadFromDiskAt(backupPath)
    if (!payload) return false
    this.payload = payload
    this.save()
    return true
  }

  private requirePayload(): TasteStorePayloadV1 {
    if (!this.payload) throw new TasteStoreError('TASTE_LOCKED', 'TASTE store is not open')
    return this.payload
  }

  private requireKey(): Buffer {
    try {
      return this.options.keyProvider()
    } catch (error) {
      if (error instanceof TasteStoreError) throw error
      throw new TasteStoreError('TASTE_LOCKED', 'TASTE key is unavailable')
    }
  }

  private parsePreference(record: TastePreferenceRecordV1): TastePreferenceRecordV1 {
    const parsed = TastePreferenceRecordV1Schema.safeParse(record)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'preference rejected')
    return parsed.data
  }

  private createEmptyPayload(): TasteStorePayloadV1 {
    return {
      spaceId: randomUUID(),
      revision: 0,
      updatedAt: new Date().toISOString(),
      preferences: [],
      history: [],
      conflicts: [],
      revocations: []
    }
  }

  private createHistory(
    preferenceId: string,
    revision: number,
    action: TasteHistoryEntryV1['action'],
    actor: TasteHistoryEntryV1['actor']
  ): TasteHistoryEntryV1 {
    return {
      historyId: randomUUID(),
      preferenceId,
      revision,
      action,
      actor,
      at: new Date().toISOString(),
      contentHash: `revision:${revision}`
    }
  }

  private touch(payload: TasteStorePayloadV1): void {
    payload.revision += 1
    payload.updatedAt = new Date().toISOString()
  }

  private readPayloadFromDisk(): TasteStorePayloadV1 | null {
    return this.readPayloadFromDiskAt(this.options.filePath)
  }

  private readPayloadFromDiskAt(filePath: string): TasteStorePayloadV1 | null {
    if (!fs.existsSync(filePath)) return null
    let raw: string
    try {
      raw = fs.readFileSync(filePath, 'utf8')
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE store is not readable')
    }
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(raw)
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE store is not valid JSON')
    }
    const file = TasteStoreFileV1Schema.safeParse(parsedJson)
    if (!file.success) throw new TasteStoreError('TASTE_STORE_VERSION_UNSUPPORTED', 'unsupported TASTE store file')
    let plaintext: string
    try {
      plaintext = openTastePayload(this.requireKey(), file.data.sealed, TASTE_STORE_AAD)
    } catch (error) {
      if (error instanceof TasteStoreError) throw error
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE store could not be decrypted')
    }
    let payloadJson: unknown
    try {
      payloadJson = JSON.parse(plaintext)
    } catch {
      throw new TasteStoreError('TASTE_STORE_CORRUPT', 'TASTE payload is not valid JSON')
    }
    const payload = TasteStorePayloadV1Schema.safeParse(payloadJson)
    if (!payload.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'TASTE payload rejected')
    return payload.data
  }

  private save(): void {
    const payload = this.requirePayload()
    const sealed = sealTastePayload(this.requireKey(), JSON.stringify(payload), TASTE_STORE_AAD)
    const target = this.options.filePath
    fs.mkdirSync(path.dirname(target), { recursive: true })
    if (fs.existsSync(target)) {
      fs.copyFileSync(target, `${target}.bak`)
    }
    this.writeEnvelope(target, sealed)
  }

  private writeEnvelope(target: string, sealed: TasteSealedPayload): void {
    const envelope = {
      format: TASTE_STORE_FORMAT,
      version: TASTE_STORE_VERSION,
      sealed
    }
    const temp = `${target}.${process.pid}.tmp`
    fs.writeFileSync(temp, JSON.stringify(envelope), 'utf8')
    fs.renameSync(temp, target)
  }
}
