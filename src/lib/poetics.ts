import { words } from '../engine/kazakh-phonetics.ts'
import { wordRhyme } from '../engine/poetry-validator.service.ts'

export { countSyllables, words } from '../engine/kazakh-phonetics.ts'

export const splitLines = (text: string) =>
  text.split('\n').map((line) => line.trim()).filter(Boolean)

export type VerseIssue = 'too-short' | 'not-cyrillic' | 'repeat'

export const sameVerse = (a: string[], b: string[]) => words(a.join(' ')).join(' ') === words(b.join(' ')).join(' ')

export function validateVerse(text: string, spoken: string[][] = []): VerseIssue | null {
  const lines = splitLines(text)
  if (/[a-z]{3,}/i.test(text) && words(text).length < 4) return 'not-cyrillic'
  if (lines.length < 2 || words(text).length < 4) return 'too-short'
  if (spoken.some((verse) => sameVerse(verse, lines))) return 'repeat'
  return null
}

/** Берілген сөзге үндес сөздер, ең жақынынан бастап. */
export function findRhymes(word: string, corpus: string[], limit = 8) {
  const target = words(word).at(-1)
  if (!target) return []
  return [...new Set(corpus)]
    .filter((candidate) => candidate !== target)
    .map((candidate) => ({ candidate, score: wordRhyme(target, candidate) }))
    .filter(({ score }) => score >= 0.7)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ candidate }) => candidate)
}
