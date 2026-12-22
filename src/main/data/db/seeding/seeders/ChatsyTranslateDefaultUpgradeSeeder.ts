import { and, eq, inArray } from 'drizzle-orm'

import { preferenceTable } from '@data/db/schemas/preference'

import type { DbType, ISeeder } from '../../types'
import { hashObject } from '../hashObject'

const LEGACY_TRANSLATE_DEFAULTS = {
  actionPreferredLang: 'zh-cn',
  bidirectionalPair: ['zh-cn', 'en-us'],
  chatInputTargetLanguage: 'en-us',
  miniWindowTargetLang: 'zh-cn',
  pageTargetLanguage: 'zh-cn'
} as const

const NEW_TRANSLATE_DEFAULTS = {
  actionPreferredLang: 'es-mx',
  bidirectionalPair: ['es-mx', 'en-us'],
  chatInputTargetLanguage: 'es-mx',
  miniWindowTargetLang: 'es-mx',
  pageTargetLanguage: 'es-mx'
} as const

const PREFERENCE_KEYS = [
  'feature.translate.page.target_language',
  'feature.translate.mini_window.target_lang',
  'feature.translate.action.preferred_lang',
  'feature.translate.page.bidirectional_pair',
  'chat.input.translate.target_language'
] as const

export class ChatsyTranslateDefaultUpgradeSeeder implements ISeeder {
  readonly name = 'chatsyTranslateDefaultUpgrade'
  readonly description = 'Migrate untouched legacy zh-CN translate factory defaults to es-MX'
  readonly version = hashObject({ LEGACY_TRANSLATE_DEFAULTS, NEW_TRANSLATE_DEFAULTS })

  run(db: DbType): void {
    db.transaction((tx) => {
      const rows = tx
        .select({ key: preferenceTable.key, value: preferenceTable.value })
        .from(preferenceTable)
        .where(and(eq(preferenceTable.scope, 'default'), inArray(preferenceTable.key, [...PREFERENCE_KEYS])))
        .all()

      const nextValues = new Map<string, unknown>()
      for (const row of rows) {
        if (
          row.key === 'feature.translate.page.target_language' &&
          row.value === LEGACY_TRANSLATE_DEFAULTS.pageTargetLanguage
        ) {
          nextValues.set(row.key, NEW_TRANSLATE_DEFAULTS.pageTargetLanguage)
        }
        if (
          row.key === 'feature.translate.mini_window.target_lang' &&
          row.value === LEGACY_TRANSLATE_DEFAULTS.miniWindowTargetLang
        ) {
          nextValues.set(row.key, NEW_TRANSLATE_DEFAULTS.miniWindowTargetLang)
        }
        if (
          row.key === 'feature.translate.action.preferred_lang' &&
          row.value === LEGACY_TRANSLATE_DEFAULTS.actionPreferredLang
        ) {
          nextValues.set(row.key, NEW_TRANSLATE_DEFAULTS.actionPreferredLang)
        }
        if (
          row.key === 'chat.input.translate.target_language' &&
          row.value === LEGACY_TRANSLATE_DEFAULTS.chatInputTargetLanguage
        ) {
          nextValues.set(row.key, NEW_TRANSLATE_DEFAULTS.chatInputTargetLanguage)
        }
        if (
          row.key === 'feature.translate.page.bidirectional_pair' &&
          Array.isArray(row.value) &&
          row.value.length === 2 &&
          row.value[0] === LEGACY_TRANSLATE_DEFAULTS.bidirectionalPair[0] &&
          row.value[1] === LEGACY_TRANSLATE_DEFAULTS.bidirectionalPair[1]
        ) {
          nextValues.set(row.key, NEW_TRANSLATE_DEFAULTS.bidirectionalPair)
        }
      }

      for (const [key, value] of nextValues) {
        tx.update(preferenceTable)
          .set({ value, updatedAt: Date.now() })
          .where(and(eq(preferenceTable.scope, 'default'), eq(preferenceTable.key, key)))
          .run()
      }
    })
  }
}
