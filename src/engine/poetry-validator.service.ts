import { consonantLikeness, measureLine, suffixDoubt, syllabify, vowelLikeness, words, type Syllable } from './kazakh-phonetics.ts'

/**
 * Өлең өлшеуіші: буын, ұйқас, ырғақ және тіл күдіктері бөлек алгоритмдермен тексеріледі.
 * Мағынаны түсінбейді; сенімсіз жерін `confidence` арқылы айтады.
 */
export type Confidence = 'high' | 'medium' | 'low'
export type Meter = 7 | 8 | 11
export const METERS: Meter[] = [11, 8, 7]

export type RhymeKind = 'full' | 'near' | 'weak' | 'repeat' | 'redif' | 'none'
export interface Rhyme { kind: RhymeKind; score: number }

const coda = (a: string[], b: string[]) => {
  const size = Math.max(a.length, b.length)
  if (!size) return 1
  let sum = 0
  for (let i = 1; i <= size; i++) sum += a.at(-i) && b.at(-i) ? consonantLikeness(a.at(-i)!, b.at(-i)!) : 0
  return sum / size
}
const onset = (a: Syllable, b: Syllable) =>
  !a.onset.length && !b.onset.length ? 1 : a.onset.length && b.onset.length ? consonantLikeness(a.onset.at(-1)!, b.onset.at(-1)!) : 0

const SUFFIX = /^([дт][ыі]|[лдт][ае]р|[ғқгк][ае]н|[дтн][ае]н|[дтн][ыі]ң|[дт][ае]|[ғқ]а|[гк]е|[мбп][ыі]н|с[ыі]ң|м[ае]с|[дт][ыі]м)$/
const isSuffix = (s: Syllable) => SUFFIX.test(s.onset.join('') + s.nucleus + s.coda.join(''))

/** Соңғы екі буынның дыбыстық үндестігі, 0..1. Соңғы әріптің сәйкес келуі жеткіліксіз. */
export function wordRhyme(a: string, b: string): number {
  const left = syllabify(a)
  const right = syllabify(b)
  if (!left.length || !right.length) return 0
  const x = left.at(-1)!
  const y = right.at(-1)!
  const last = 0.32 * vowelLikeness(x.nucleus, y.nucleus) + 0.28 * coda(x.coda, y.coda) + 0.15 * onset(x, y)
  const p = left.at(-2)
  const q = right.at(-2)
  // Ашық буын мен тұйық буын үндеспейді: «домбыра — жүрек».
  const closed = !x.coda.length === !y.coda.length ? 1 : 0.7
  if (!p || !q) return last / 0.75 * (p || q ? 0.88 : 0.95) * closed
  const stemVowel = vowelLikeness(p.nucleus, q.nucleus)
  const stemCoda = coda(p.coda, q.coda)
  const score = last + 0.17 * stemVowel + 0.08 * stemCoda
  // «Келді — барды»: үндесіп тұрған тек жалғау, түбір емес.
  const onlySuffix = isSuffix(x) && isSuffix(y) && 0.65 * stemVowel + 0.35 * stemCoda < 0.6
  return score * closed * (onlySuffix ? 0.78 : 1)
}

const FULL = 0.8
const NEAR = 0.66
const WEAK = 0.48

/** Екі тармақтың ұйқасы. Соңғы сөз қайталанса, алдындағы сөздердің ұйқасы (редиф) тексеріледі. */
export function lineRhyme(a: string, b: string): Rhyme {
  const left = words(a)
  const right = words(b)
  if (!left.length || !right.length) return { kind: 'none', score: 0 }
  if (left.at(-1) === right.at(-1)) {
    const before = left.length > 1 && right.length > 1 && left.at(-2) !== right.at(-2) ? wordRhyme(left.at(-2)!, right.at(-2)!) : 0
    return before >= NEAR ? { kind: 'redif', score: 0.9 } : { kind: 'repeat', score: 0.35 }
  }
  const score = wordRhyme(left.at(-1)!, right.at(-1)!)
  return { kind: score >= FULL ? 'full' : score >= NEAR ? 'near' : score >= WEAK ? 'weak' : 'none', score }
}

/** Бірге ұйқасуға тиіс тармақтар. */
const SCHEMES: { name: string; pairs: [number, number][] }[] = [
  { name: 'а-а-ә-а', pairs: [[0, 1], [0, 3], [1, 3]] },
  { name: 'а-а-ә-ә', pairs: [[0, 1], [2, 3]] },
  { name: 'а-ә-а-ә', pairs: [[0, 2], [1, 3]] },
  { name: 'а-ә-ә-а', pairs: [[0, 3], [1, 2]] },
]

export interface RhymeReport { scheme: string | null; score: number; pairs: { lines: [number, number]; rhyme: Rhyme }[] }

export function analyseRhyme(lines: string[], only?: string): RhymeReport {
  if (lines.length < 2) return { scheme: null, score: 0, pairs: [] }
  const options = lines.length < 4 ? [{ name: 'а-а', pairs: [[0, 1]] as [number, number][] }] : SCHEMES.filter((s) => !only || s.name === only)
  const measured = options.map(({ name, pairs }) => {
    const found = pairs.map(([i, j]) => ({ lines: [i, j] as [number, number], rhyme: lineRhyme(lines[i], lines[j]) }))
    return { scheme: name, pairs: found, score: found.reduce((sum, p) => sum + p.rhyme.score, 0) / found.length }
  })
  // Дәстүрлі сызба (бірінші тұрған) тең жағдайда басым.
  const best = measured.reduce((top, option) => (option.score > top.score + 0.04 ? option : top))
  const holds = best.pairs.every(({ rhyme }) => rhyme.score >= WEAK || rhyme.kind === 'repeat')
  return { ...best, scheme: holds ? best.scheme : null }
}

export interface LineReport { syllables: number; contracted: number; off: number; pause: boolean; unreadable: boolean }
export interface RhythmReport { meter: Meter; score: number; /** Өлшемге дәл түскен тармақ саны. */ exact: number; lines: LineReport[] }

/** 11 буындық тармақ 3-4 буыннан және соңғы 4 буынның алдынан бөлінеді; 7-8 буындық — 4 не 3 буыннан кейін. */
const pauseAt = (breaks: number[], meter: Meter) =>
  meter === 11 ? breaks.includes(7) || (breaks.includes(6) && breaks.includes(3)) : breaks.includes(4) || breaks.includes(3)
/** Кірігіп айтылған тармақта шекаралар да жылжиды, сондықтан екеуі де тексеріледі. */
const hasPause = (breaks: number[], shift: number, meter: Meter) =>
  pauseAt(breaks, meter) || (shift > 0 && pauseAt(breaks.map((b) => b - shift), meter))

/** Бір артық буын естіледі, екеуі өлшемді бұзады. Орташа мән бұзылған тармақты жасырмауы керек. */
const LINE_FIT = [1, 0.5, 0.15]

export function analyseRhythm(lines: string[], meter: Meter | 'auto' = 'auto'): RhythmReport {
  const measured = lines.map(measureLine)
  const reports = (meter === 'auto' ? METERS : [meter]).map((target) => {
    const rows = measured.map(({ full, contracted, unreadable, breaks }) => {
      const off = target > full ? full - target : target < contracted ? contracted - target : 0
      return { syllables: full, contracted, off, pause: hasPause(breaks, Math.max(0, full - target), target), unreadable }
    })
    const fit = rows.reduce((sum, r) => sum + (LINE_FIT[Math.abs(r.off)] ?? 0), 0) / Math.max(1, rows.length)
    const pause = rows.filter((r) => r.pause && !r.off).length / Math.max(1, rows.length)
    return { meter: target, lines: rows, exact: rows.filter((r) => !r.off).length, score: fit * 0.88 + pause * 0.12 }
  })
  return reports.reduce((top, report) => (report.score > top.score + 0.001 ? report : top))
}

export type IssueKind = 'syllables' | 'rhyme' | 'rhyme-repeat' | 'suffix' | 'double-word' | 'alphabet' | 'no-kazakh-letters' | 'repeat-line' | 'repeat-rhyme' | 'copied-line' | 'lines'
  | 'fact' | 'echo' | 'off-point'
export interface Issue {
  kind: IssueKind
  /** 0-ден басталатын тармақ нөмірі; бүкіл шумаққа қатысты болса — null. */
  line: number | null
  /** Пайдаланушыға арналған қазақша түсіндірме әрі түзету ұсынысы. */
  text: string
  confidence: Confidence
}

export interface PoetryReport { rhythm: RhythmReport; rhyme: RhymeReport; issues: Issue[]; confidence: Confidence }

function languageIssues(lines: string[]): Issue[] {
  const issues: Issue[] = []
  lines.forEach((line, i) => {
    const list = words(line)
    list.forEach((word, k) => {
      const doubt = suffixDoubt(word)
      if (doubt) issues.push({ kind: 'suffix', line: i, confidence: 'low', text: `«${word}»: ${doubt} бұзылған болуы мүмкін, қарап шық.` })
      if (k && word === list[k - 1] && word.length > 3 && list.filter((w) => w === word).length > 2) issues.push({ kind: 'double-word', line: i, confidence: 'medium', text: `«${word}» қатар қайталанып тұр.` })
    })
    if (/[a-z]/i.test(line)) issues.push({ kind: 'alphabet', line: i, confidence: 'high', text: 'Латын әрпі бар, буыны дәл саналмайды.' })
  })
  if (words(lines.join(' ')).length >= 10 && !/[әғқңөұүһі]/i.test(lines.join(''))) {
    issues.push({ kind: 'no-kazakh-letters', line: null, confidence: 'medium', text: 'Қазақтың төл әріптері жоқ: пернетақта тілін тексер.' })
  }
  return issues
}

/** Толық тексеру. `scheme` берілсе, тек сол ұйқас талап етіледі. */
export function validatePoem(lines: string[], { meter = 'auto', scheme }: { meter?: Meter | 'auto'; scheme?: string } = {}): PoetryReport {
  const rhythm = analyseRhythm(lines, meter)
  const rhyme = analyseRhyme(lines, scheme)
  const issues: Issue[] = []
  if (lines.length < 4) issues.push({ kind: 'lines', line: null, confidence: 'high', text: `Шумақта ${lines.length} тармақ бар, төртеу болуы керек.` })
  rhythm.lines.forEach(({ syllables, off, unreadable }, i) => {
    if (off) issues.push({
      kind: 'syllables', line: i, confidence: unreadable ? 'low' : 'high',
      text: `${i + 1}-тармақ ${syllables} буын: ${Math.abs(off)} буын ${off > 0 ? 'қысқарт' : 'қос'}.`,
    })
  })
  for (const { lines: [i, j], rhyme: { kind } } of rhyme.pairs) {
    const pair = `${words(lines[i]).at(-1) ?? ''} — ${words(lines[j]).at(-1) ?? ''}`
    if (kind === 'repeat') issues.push({ kind: 'rhyme-repeat', line: j, confidence: 'high', text: `${j + 1}-тармақ бір сөзді қайталап тұр (${pair}). Басқа үндес сөз тап.` })
    else if (kind === 'none' || kind === 'weak') issues.push({
      kind: 'rhyme', line: j, confidence: kind === 'none' ? 'high' : 'medium',
      text: `${i + 1}- және ${j + 1}-тармақтың ұйқасы ${kind === 'none' ? 'жоқ' : 'әлсіз'} (${pair}).`,
    })
  }
  issues.push(...languageIssues(lines))
  const elided = rhythm.lines.some((l) => !l.off && l.syllables !== rhythm.meter)
  const doubtful = rhyme.pairs.some(({ rhyme: r }) => Math.abs(r.score - NEAR) < 0.05)
  const confidence: Confidence = rhythm.lines.some((l) => l.unreadable) ? 'low' : elided || doubtful ? 'medium' : 'high'
  return { rhythm, rhyme, issues, confidence }
}
