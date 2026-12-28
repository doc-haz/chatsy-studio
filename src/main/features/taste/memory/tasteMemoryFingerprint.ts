import { createHash } from 'node:crypto'

import type { TasteMemoryKind, TasteScopeRef } from '@shared/data/types/taste'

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
