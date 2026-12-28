import { countSyllables, words } from '../engine/kazakh-phonetics.ts'
import { wordRhyme } from '../engine/poetry-validator.service.ts'

/** Жергілікті сөздік: Уикисөздіктегі қазақ сөздері. Файл керек кезінде ғана жүктеледі. */
export type Part = 'n' | 'v' | 'a' | 'd' | 'u' | 'p' | 'i'
export const PARTS: Record<Part, string> = { n: 'зат есім', v: 'етістік', a: 'сын есім', d: 'үстеу', u: 'сан есім', p: 'есімдік', i: 'одағай' }
export interface Entry { word: string; parts: Part[]; syllables: number }
export interface Lexicon { entries: Entry[]; has: (word: string) => boolean; find: (word: string) => Entry | undefined }

export function buildLexicon(raw: Record<string, string>): Lexicon {
  const entries = Object.entries(raw).flatMap(([parts, list]) =>
    list.split(' ').map((word): Entry => ({ word, parts: [...parts] as Part[], syllables: countSyllables(word) })))
  const map = new Map(entries.map((e) => [e.word, e]))
  return { entries, find: (word) => map.get(word), has: (word) => isWord(word, (w) => map.has(w)) }
}

let loading: Promise<Lexicon> | null = null
export const loadLexicon = () =>
  (loading ??= import('../data/lexicon.json').then((m) => buildLexicon(m.default.words)).catch((error: unknown) => {
    loading = null
    throw error
  }))

/** Жалғау-жұрнақтар тізбегі: сөздікте тек бастапқы тұлға бар, өлеңде сөз түрленіп келеді. */
const PIECE = '(?:[лдт][ае]р|[ндт]?[ыі]ң|[ндт][ыі]ң|[ндт][ыі]|[ғқ]а|[гк]е|н?[ае]|[нд]?[дт]?[ае]н?|[бпм]ен|[сш]?[ыі]|[ыі]?м|[ыі]?ң|[ыі]?[ңғг][ыі]з|[ыі]?м[ыі]з|[дт][ыі]|[дт][ыі][мңқк]|[ғқгк][ае]н|[ыі]?п|[ае]?й|[ае]ды|[ае]ді|й[дт][ыі]|[мбп][ае]|[мбп][ае][йс]|с[ае]|[ае]?р|[мбп][ыі]н|м[ыі]з|с[ыі]ң|с[ыі]ңдар|[лдт][ыі][қк]|[лдт][ыі]|с[ыі]з|[дт]ай|[дт]ей|[дт][ае]ғы|[дт][ае]гі|[лдт][ае]|[лдт][ае][сн]|[ыі]?[лн]|[дт][ыі]р|[ғг][ыі]|у|ша|ше|шы|ші|ғой)'
const ENDING = new RegExp(`^${PIECE}{1,4}$`)
const VOICED: Record<string, string> = { б: 'п', ғ: 'қ', г: 'к' }

export function isWord(word: string, listed: (word: string) => boolean): boolean {
  if (listed(word)) return true
  for (let size = word.length - 1; size >= 2; size--) {
    const stem = word.slice(0, size)
    if (!ENDING.test(word.slice(size))) continue
    // «Кітабы» — «кітап», «барды» — «бару», «оқыды» — «оқу».
    const variants = [stem, `${stem}у`, stem.replace(/[ыі]$/, 'у')]
    if (VOICED[stem.at(-1)!]) variants.push(stem.slice(0, -1) + VOICED[stem.at(-1)!])
    if (variants.some((v) => v.length > 2 && listed(v))) return true
  }
  return false
}

export interface Match extends Entry { score: number }
const sharedEnding = (a: string, b: string) => {
  let n = 0
  while (n < a.length && n < b.length && a.at(-1 - n) === b.at(-1 - n)) n++
  return n
}

/** Үндестігі бойынша реттелген сөздер: алдымен толық ұйқас, сосын жазылуы ұқсасы. */
export function searchRhymes(lexicon: Lexicon, input: string, min = 0.7): Match[] {
  const target = words(input).at(-1)
  if (!target || !countSyllables(target)) return []
  return lexicon.entries
    .filter((e) => e.word !== target && e.syllables > 0)
    .map((e) => ({ ...e, score: wordRhyme(target, e.word) }))
    .filter((e) => e.score >= min)
    .sort((a, b) => b.score - a.score || sharedEnding(b.word, target) - sharedEnding(a.word, target) || a.word.length - b.word.length)
}
