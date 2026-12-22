export type LocaleIntegrityIssueCode =
  | 'replacement-character'
  | 'question-mark-inside-word'
  | 'mojibake'
  | 'unbalanced-question-marks'
  | 'missing-arrow-separator'

export interface LocaleIntegrityIssue {
  key: string
  code: LocaleIntegrityIssueCode
  value: string
}

export function decodeUtf8Strict(buffer: Uint8Array, label?: string): string
export function readJsonUtf8<T = Record<string, unknown>>(filePath: string): T
export function auditLocaleValues(
  localeName: string,
  values: Record<string, unknown>,
  englishValues?: Record<string, unknown>
): LocaleIntegrityIssue[]
export function auditLocaleFile(
  filePath: string,
  localeName: string,
  englishValues?: Record<string, unknown>
): LocaleIntegrityIssue[]
export function formatLocaleIssue(issue: LocaleIntegrityIssue): string
