import { COMMON_VERSES, SAMPLES, STYLE_VERSES, TOPIC_VERSES } from '../data/verses.ts'
import { measureLine, words } from '../engine/kazakh-phonetics.ts'
import { analyseRhythm, lineRhyme, wordRhyme } from '../engine/poetry-validator.service.ts'
import { PROMPTS } from './school.ts'

/** Күндік тапсырма: бір күнде бәріне бірдей, таңдау күннің өзінен шығады. */
export const RHYMES_NEEDED = 5
export const RHYME_OK = 0.7

/** Бұл сөздердің әрқайсысына сөздікте кемінде жиырма ұйқас бар (тест тексереді). */
export const RHYME_WORDS = ['дала', 'қалам', 'бала', 'арман', 'дастан', 'қазан', 'шырақ', 'бұлақ', 'орман', 'теңіз', 'жүрек', 'білек', 'сезім', 'айтыс', 'заман', 'тұман', 'құрақ', 'дәптер', 'өлең', 'жарыс']

const VERSES = [...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat(), ...COMMON_VERSES, ...SAMPLES]
const UNFINISHED = VERSES.filter(({ lines }) =>
  lines.every((l) => measureLine(l).full === 11) && ['full', 'near'].includes(lineRhyme(lines[0], lines[1]).kind))

/** Күннің реттік нөмірі: сағат белдеуі мен жазғы уақыт әсер етпейді. */
export const dayNumber = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}
export function dailyPlan(day: string) {
  const n = dayNumber(day)
  const verse = UNFINISHED[n % UNFINISHED.length]
  return { prompt: PROMPTS[n % PROMPTS.length], word: RHYME_WORDS[n % RHYME_WORDS.length], start: verse.lines.slice(0, 3), known: verse.lines[3] }
}

/** Сөздердің кемінде жартысы сөздікте болуы керек: кездейсоқ әріп өлең емес. */
const realWords = (text: string, isWord: (word: string) => boolean) => {
  const list = words(text)
  return list.length > 0 && list.filter(isWord).length / list.length >= 0.5
}
const NOT_WORDS = 'Сөздердің көбі сөздікте жоқ. Қазақша сөзбен жаз.'

export function checkDailyVerse(lines: string[], isWord: (word: string) => boolean): string[] {
  const problems: string[] = []
  if (lines.length !== 4) problems.push(`Төрт тармақ керек, қазір ${lines.length}.`)
  analyseRhythm(lines, 11).lines.forEach(({ syllables, off }, i) => {
    if (off) problems.push(`${i + 1}-тармақ ${syllables} буын: ${Math.abs(off)} буын ${off > 0 ? 'қысқарт' : 'қос'}.`)
  })
  if (new Set(lines.map((l) => words(l).join(' '))).size < lines.length) problems.push('Тармақтар қайталанбауы керек.')
  if (lines.length && !realWords(lines.join(' '), isWord)) problems.push(NOT_WORDS)
  if (VERSES.some((v) => words(v.lines.join(' ')).join(' ') === words(lines.join(' ')).join(' '))) problems.push('Бұл — сайттағы дайын шумақ. Өзіңдікін жаз.')
  return problems
}

export function checkRhyme(word: string, input: string, found: string[], isWord: (word: string) => boolean): string | null {
  const list = words(input)
  if (list.length !== 1) return 'Бір ғана сөз жаз.'
  const [own] = list
  if (own === word || found.includes(own)) return 'Бұл сөз бар. Басқасын тап.'
  if (wordRhyme(word, own) < RHYME_OK) return `«${own}» бұл сөзбен ұйқаспайды: соңғы екі буынын тыңда.`
  if (!isWord(own)) return `«${own}» сөздікте табылмады. Басқа сөзбен көр.`
  return null
}

export function checkEnding(start: string[], line: string, known: string, isWord: (word: string) => boolean): string[] {
  const problems: string[] = []
  const [{ off, syllables }] = analyseRhythm([line], 11).lines
  if (off) problems.push(`Тармағың ${syllables} буын: ${Math.abs(off)} буын ${off > 0 ? 'қысқарт' : 'қос'}.`)
  const last = (l: string) => words(l).at(-1) ?? ''
  for (const i of [0, 1]) {
    const { kind } = lineRhyme(start[i], line)
    if (kind === 'repeat') problems.push(`«${last(line)}» ${i + 1}-тармақта айтылып қойды. Басқа сөзбен ұйқастыр.`)
    else if (kind === 'none' || kind === 'weak') problems.push(`${i + 1}-тармақпен ұйқаспай тұр: ${last(start[i])} — ${last(line)}.`)
  }
  if (!realWords(line, isWord)) problems.push(NOT_WORDS)
  if (words(line).join(' ') === words(known).join(' ')) problems.push('Бұл — шумақтың бастапқы соңы. Өз нұсқаңды жаз.')
  return problems
}
