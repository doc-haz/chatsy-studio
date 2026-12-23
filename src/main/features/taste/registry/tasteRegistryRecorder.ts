import fs from 'node:fs'
import path from 'node:path'

import { ProviderAttemptFactV1Schema, type ProviderAttemptFactV1 } from '@shared/data/types/universalRegistry'

import { TasteStoreError } from '../store/tasteStore'

export class TasteRegistryRecorder {
  constructor(private readonly filePath: string) {}

  public record(fact: ProviderAttemptFactV1): ProviderAttemptFactV1 {
    const parsed = ProviderAttemptFactV1Schema.safeParse(fact)
    if (!parsed.success) throw new TasteStoreError('TASTE_VALIDATION_FAILED', 'attempt fact rejected')
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
    fs.appendFileSync(this.filePath, `${JSON.stringify(parsed.data)}\n`, 'utf8')
    return parsed.data
  }

  public list(): ProviderAttemptFactV1[] {
    if (!fs.existsSync(this.filePath)) return []
    return fs
      .readFileSync(this.filePath, 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => {
        const parsed = ProviderAttemptFactV1Schema.safeParse(JSON.parse(line))
        if (!parsed.success) throw new TasteStoreError('TASTE_STORE_CORRUPT', 'stored attempt fact is invalid')
        return parsed.data
      })
  }

  public get(factId: string): ProviderAttemptFactV1 | null {
    return this.list().find((fact) => fact.factId === factId) ?? null
  }
}
