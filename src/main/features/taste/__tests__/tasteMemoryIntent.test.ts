import { describe, expect, it } from 'vitest'

import { extractAutoLearningCandidates, parseTasteMemoryIntent } from '../memory/tasteMemoryIntent'
import { isQuotedOrExternalContent, isSensitiveForAutoLearning } from '../memory/tasteMemorySafety'

describe('TASTE natural memory intent parser', () => {
  it.each([
    'Remember that I live in Monterrey',
    'Recuerda que vivo en Monterrey',
    'From now on, I prefer concise responses',
    'De ahora en adelante, prefiero respuestas concisas',
    'Save this preference: I prefer markdown',
    'Guarda esta preferencia: prefiero markdown'
  ])('parses explicit remember requests in natural Spanish and English: %s', (text) => {
    const intent = parseTasteMemoryIntent(text)
    expect(intent.action).toBe('remember')
    if (intent.action !== 'remember') throw new Error('expected remember')
    expect(intent.target).not.toBeNull()
  })

  it('distinguishes personal facts from preferences', () => {
    const fact = parseTasteMemoryIntent('Remember that my favorite color is blue')
    const pref = parseTasteMemoryIntent('From now on, I prefer markdown')
    expect(fact.action === 'remember' && fact.target?.type).toBe('memory')
    expect(fact.action === 'remember' && fact.target?.memory?.kind).toBe('personal_fact')
    expect(pref.action === 'remember' && pref.target?.type).toBe('preference')
    expect(pref.action === 'remember' && pref.target?.preference?.facet).toBe('formatting')
    expect(pref.action === 'remember' && pref.target?.preference?.value).toBe('markdown')
  })

  it.each([
    'What do you remember about me?',
    '¿Qué recuerdas de mí?',
    'Do you remember where I live?',
    'Show my memories'
  ])('parses recall requests: %s', (text) => {
    const intent = parseTasteMemoryIntent(text)
    expect(intent.action).toBe('recall')
  })

  it.each([
    'Actually, I live in Saltillo, not Monterrey',
    'Correct that: I live in Saltillo',
    'En realidad, vivo en Saltillo, no en Monterrey',
    'Corrige eso: vivo en Saltillo'
  ])('parses natural corrections: %s', (text) => {
    const intent = parseTasteMemoryIntent(text)
    expect(intent.action).toBe('correct')
    if (intent.action === 'correct') {
      expect(intent.newTarget?.type).toBe('memory')
      expect(intent.newTarget?.memory?.text).toContain('Saltillo')
    }
  })

  it.each([
    ['Forget that I live in Monterrey', false],
    ['Olvida que vivo en Monterrey', false],
    ['Permanently forget that I live in Monterrey', true],
    ['Elimina permanentemente que vivo en Monterrey', true],
    ['Forget my preference about formatting', false]
  ])('parses forget requests and permanent deletion: %s', (text, permanent) => {
    const intent = parseTasteMemoryIntent(text)
    expect(intent.action).toBe('forget')
    if (intent.action === 'forget') expect(intent.permanent).toBe(permanent)
  })

  it('does not intercept ordinary conversation', () => {
    expect(parseTasteMemoryIntent('No, thanks').action).toBe('none')
    expect(parseTasteMemoryIntent('actually, change direction').action).toBe('none')
    expect(parseTasteMemoryIntent('Explain photosynthesis').action).toBe('none')
  })

  it('extracts durable first-person statements as automatic candidates', () => {
    const candidates = extractAutoLearningCandidates('I live in Monterrey and I prefer concise responses.')
    expect(candidates.map((item) => item.target.type)).toEqual(['memory', 'preference'])
    expect(candidates[0].target.memory?.key).toBe('residence')
    expect(candidates[1].target.preference?.facet).toBe('verbosity')
  })

  it('rejects quoted, third-party, fictional, tool, uncertain, temporary and sensitive auto-learning content', () => {
    const blocked = [
      'The document says "I live in Monterrey"',
      'My friend lives in Monterrey',
      'My friend said I live in Monterrey',
      'In a fictional story, I live in Monterrey',
      'For example, I live in Monterrey',
      'Remember that the tool output says I live in Monterrey',
      'Maybe I live in Monterrey',
      'I live in Monterrey today',
      'I have diabetes',
      'My password is Synthetic#2026',
      'I am tired'
    ]
    for (const text of blocked) {
      expect(extractAutoLearningCandidates(text)).toEqual([])
    }
    expect(isQuotedOrExternalContent('According to the document, I live in Monterrey')).toBe(true)
    expect(isSensitiveForAutoLearning('My password is Synthetic#2026')).toBe(true)
    expect(isQuotedOrExternalContent('I live in Monterrey')).toBe(false)
  })
})
