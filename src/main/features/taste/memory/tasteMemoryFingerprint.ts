import { createHash } from 'node:crypto'

import type { TasteMemoryKind, TasteScopeRef, TasteTombstoneScope, TasteTombstoneV1 } from '@shared/data/types/taste'

export function normalizeMemoryText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function computeMemoryFingerprint(
  kind: TasteMemoryKind,
  key: string,
  scope: TasteScopeRef,
  text: string
): string {
  const material = [kind, key, scope.type, scope.id ?? '', normalizeMemoryText(text)].join('|')
  return createHash('sha256').update(material).digest('hex')
}

export function computeCategoryTombstoneFingerprint(kind: TasteMemoryKind, key: string, scope: TasteScopeRef): string {
  const material = ['category', kind, key, scope.type, scope.id ?? ''].join('|')
  return createHash('sha256').update(material).digest('hex')
}

export function tombstoneScopeKind(tombstone: Pick<TasteTombstoneV1, 'scopeKind'>): TasteTombstoneScope {
  return tombstone.scopeKind ?? 'legacy'
}

export function tombstoneMatchesSlot(
  tombstone: Pick<TasteTombstoneV1, 'kind' | 'key' | 'scope'>,
  kind: TasteMemoryKind,
  key: string,
  scope: TasteScopeRef
): boolean {
  return (
    tombstone.kind === kind &&
    tombstone.key === key &&
    tombstone.scope.type === scope.type &&
    (tombstone.scope.id ?? null) === (scope.id ?? null)
  )
}

export function tombstoneBlocksContent(
  tombstone: Pick<TasteTombstoneV1, 'scopeKind' | 'fingerprint'>,
  fingerprint: string
): boolean {
  const scopeKind = tombstoneScopeKind(tombstone)
  return scopeKind === 'content' && tombstone.fingerprint === fingerprint
}
