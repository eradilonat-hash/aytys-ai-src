import { judgeByRules } from '../engine/aytys-judge.service.ts'
import { words } from '../engine/kazakh-phonetics.ts'
import { validatePoem } from '../engine/poetry-validator.service.ts'

/** Екеуара айтыс: бір құрылғыда екі адам. Пішінді өлшеуіш санайды, мазмұнды қаласа — қазы. */
export type Seat = 0 | 1
export type Judging = 'auto' | 'manual'
export const SECONDS = [30, 60, 120] as const
export const DUEL_ROUNDS = [1, 3, 5] as const

export interface DuelSettings { names: [string, string]; seconds: number; rounds: number; judging: Judging; topic: string }
/** Қазының екі өлшемі, әрқайсысы 0..20. */
export interface Marks { meaning: number; wit: number }
export interface Form { rhyme: number; rhythm: number; syllables: number[]; exact: number; pairs: string[]; issues: string[] }
export interface DuelVerse { round: number; seat: Seat; lines: string[]; late: boolean; form: Form; marks?: Marks }

/** ready: құрылғы келесі ақынға берілді; writing: уақыт жүріп тұр; review: раунд қорытындысы. */
export type DuelStatus = 'ready' | 'writing' | 'review' | 'finished'
export interface Duel {
  id: string
  settings: DuelSettings
  status: DuelStatus
  round: number
  seat: Seat
  deadline: number
  verses: DuelVerse[]
}

export const maxPoints = (judging: Judging) => (judging === 'manual' ? 80 : 40)

/** Әр раундты кезекпен басқа ақын бастайды: екінші болып жауап беру жеңілірек. */
export const firstSeat = (round: number): Seat => (round % 2 ? 0 : 1)
export const other = (seat: Seat): Seat => (seat ? 0 : 1)

export function measureVerse(lines: string[]): Form {
  if (!lines.length) return { rhyme: 0, rhythm: 0, syllables: [], exact: 0, pairs: [], issues: ['Шумақ жазылмады.'] }
  // Екеуара айтыста өлшем біреу: он бір буын.
  const { rhythm, rhyme, issues } = validatePoem(lines, { meter: 11 })
  const complete = 0.5 + 0.5 * Math.min(1, lines.length / 4)
  return {
    rhyme: judgeByRules({ lines, opponent: [] }).score.rhyme,
    rhythm: Math.round(20 * rhythm.score * complete),
    syllables: rhythm.lines.map((l) => l.syllables),
    exact: rhythm.exact,
    pairs: rhyme.pairs.filter((p) => ['full', 'near', 'redif'].includes(p.rhyme.kind)).map(({ lines: [i, j] }) => `${words(lines[i]).at(-1)} — ${words(lines[j]).at(-1)}`),
    issues: issues.filter((i) => i.confidence === 'high').map((i) => i.text),
  }
}

export const points = (v: DuelVerse) => v.form.rhyme + v.form.rhythm + (v.marks ? v.marks.meaning + v.marks.wit : 0)

export function startDuel(id: string, settings: DuelSettings): Duel {
  return { id, settings, status: 'ready', round: 1, seat: firstSeat(1), deadline: 0, verses: [] }
}
export const beginTurn = (duel: Duel, now: number): Duel =>
  duel.status === 'ready' ? { ...duel, status: 'writing', deadline: now + duel.settings.seconds * 1000 } : duel

const plain = (lines: string[]) => words(lines.join(' ')).join(' ')
export function submitVerse(duel: Duel, lines: string[], late: boolean): Duel {
  if (duel.status !== 'writing') return duel
  const repeated = duel.verses.some((v) => v.lines.length && plain(v.lines) === plain(lines))
  const form = repeated ? { ...measureVerse([]), issues: ['Бұл шумақ осы айтыста айтылып қойды.'] } : measureVerse(lines)
  const verse: DuelVerse = { round: duel.round, seat: duel.seat, lines, late, form }
  const second = duel.seat !== firstSeat(duel.round)
  return { ...duel, verses: [...duel.verses, verse], status: second ? 'review' : 'ready', seat: second ? duel.seat : other(duel.seat) }
}

export const mark = (duel: Duel, seat: Seat, marks: Marks): Duel =>
  duel.status !== 'review' ? duel : { ...duel, verses: duel.verses.map((v) => (v.round === duel.round && v.seat === seat ? { ...v, marks } : v)) }

/** Қолмен төрелікте қазы екі ақынға да ұпай қоймай, раунд жабылмайды. */
export const canClose = (duel: Duel) =>
  duel.status === 'review' && (duel.settings.judging === 'auto' || duel.verses.filter((v) => v.round === duel.round).every((v) => v.marks))

export function nextRound(duel: Duel): Duel {
  if (!canClose(duel)) return duel
  if (duel.round >= duel.settings.rounds) return { ...duel, status: 'finished' }
  const round = duel.round + 1
  return { ...duel, round, seat: firstSeat(round), status: 'ready' }
}

export interface DuelRound { round: number; points: [number, number]; winner: Seat | null }
export function duelScore(duel: Duel) {
  const won: [number, number] = [0, 0]
  const total: [number, number] = [0, 0]
  const rounds: DuelRound[] = []
  for (let round = 1; round <= duel.settings.rounds; round++) {
    const [a, b] = ([0, 1] as const).map((seat) => duel.verses.find((v) => v.round === round && v.seat === seat))
    if (!a || !b) break
    const pair: [number, number] = [points(a), points(b)]
    const winner = pair[0] === pair[1] ? null : pair[0] > pair[1] ? 0 : 1
    rounds.push({ round, points: pair, winner })
    if (winner !== null) won[winner]++
    total[0] += pair[0]
    total[1] += pair[1]
  }
  const [x, y] = won[0] === won[1] ? total : won
  return { rounds, won, total, winner: (x === y ? null : x > y ? 0 : 1) as Seat | null }
}
