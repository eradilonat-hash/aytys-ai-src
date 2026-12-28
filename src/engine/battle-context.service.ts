import { TOPICS, type TopicId } from '../data/verses.ts'
import type { Issue } from './poetry-validator.service.ts'
import { words } from './kazakh-phonetics.ts'

/** Айтыстың жады: не айтылды, қай тақырып созылып келеді, қандай қағытуға жауап керек. */
export type Side = 'human' | 'ai'
export interface Spoken { side: Side; lines: string[] }

export type JabId = 'machine' | 'heartless' | 'ignorant' | 'weak' | 'boast' | 'question' | 'greeting'
/** Сөздік белгілер бойынша шамалау. Нақты мағынаны тілдік модель анықтайды. */
const JABS: { id: JabId; stems: string[]; label: string }[] = [
  { id: 'heartless', stems: ['жүрег', 'жүрек', 'жаның', 'жансыз', 'сезім', 'мұңай', 'жылай'], label: 'сезімің, жүрегің жоқ дейді' },
  { id: 'machine', stems: ['темір', 'робот', 'машина', 'жасанды', 'интеллект', 'сымың', 'тоғың', 'есеп', 'код', 'бағдарлама'], label: 'темір, жасанды дүниесің дейді' },
  { id: 'ignorant', stems: ['білмейсің', 'білмей', 'надан', 'түсінбей', 'ұқпай', 'мәніс'], label: 'өнердің мәнін білмейсің дейді' },
  { id: 'weak', stems: ['қаш', 'жеңіл', 'шамаң', 'әлсіз', 'қорқ', 'жетпей', 'алмайсың', 'алмассың'], label: 'шамаң жетпейді дейді' },
  { id: 'boast', stems: ['жеңем', 'жеңді', 'мықты', 'тұлпар', 'жүйрік', 'асқан', 'күшті'], label: 'өзін мақтап, күшін айтады' },
  { id: 'greeting', stems: ['сәлем', 'армысың', 'амансың', 'ассалау'], label: 'сәлем беріп тұр' },
]

export function detectTopic(lines: string[]): TopicId | null {
  const list = words(lines.join(' '))
  let best: TopicId | null = null
  let bestHits = 0
  for (const [id, { stems }] of Object.entries(TOPICS) as [TopicId, { stems: string[] }][]) {
    const hits = list.filter((word) => stems.some((stem) => word.startsWith(stem))).length
    if (hits > bestHits) [best, bestHits] = [id, hits]
  }
  return best
}

export function detectJabs(lines: string[]): { id: JabId; label: string }[] {
  const list = words(lines.join(' '))
  const found = JABS.filter(({ stems }) => list.some((word) => stems.some((stem) => word.startsWith(stem))))
  const all = found.map(({ id, label }) => ({ id, label }))
  if (lines.some((line) => line.includes('?'))) all.push({ id: 'question', label: 'сұрақ қойып тұр' })
  return all
}

export interface BattleContext {
  last: Spoken | null
  jabs: { id: JabId; label: string }[]
  /** Қатарынан бірнеше шумақ бойы созылған тақырып. */
  thread: { topic: TopicId; turns: number } | null
  topics: TopicId[]
  /** Ақынның өзі ұйқасқа қойып үлгерген сөздері. */
  usedRhymes: string[]
  spoken: Spoken[]
}

const endWord = (line: string) => words(line).at(-1) ?? ''

export function buildContext(history: Spoken[]): BattleContext {
  const perTurn = history.map((turn) => detectTopic(turn.lines))
  const current = perTurn.at(-1) ?? null
  let turns = 0
  while (current && perTurn.at(-1 - turns) === current) turns++
  const last = history.at(-1) ?? null
  return {
    last,
    jabs: last ? detectJabs(last.lines) : [],
    thread: current && turns > 1 ? { topic: current, turns } : null,
    topics: [...new Set(perTurn.filter((t) => t !== null))],
    usedRhymes: [...new Set(history.filter((t) => t.side === 'ai').flatMap(({ lines }) => lines.filter((_, i) => i !== 2).map(endWord)))].filter(Boolean),
    spoken: history,
  }
}

const key = (line: string) => words(line).join(' ')
const pairsOf = (line: string) => {
  const list = words(line)
  return list.slice(2).map((_, i) => list.slice(i, i + 3).join(' '))
}

/** Бұрын айтылған тармақ, сөз тіркесі және ұйқас сөз қайталанбауы керек. */
export function findRepetition(lines: string[], context: BattleContext): Issue[] {
  const heard = new Set(context.spoken.flatMap((turn) => turn.lines.map(key)))
  const phrases = new Set(context.spoken.flatMap((turn) => turn.lines.flatMap(pairsOf)))
  return lines.flatMap((line, i): Issue[] => {
    if (heard.has(key(line)) || lines.findIndex((other) => key(other) === key(line)) < i) {
      return [{ kind: 'repeat-line', line: i, confidence: 'high', text: `${i + 1}-тармақ бұрын айтылған.` }]
    }
    if (pairsOf(line).some((phrase) => phrases.has(phrase))) {
      return [{ kind: 'copied-line', line: i, confidence: 'high', text: `${i + 1}-тармақта бұрын айтылған сөз тіркесі қайталанды.` }]
    }
    const word = endWord(line)
    if (i !== 2 && context.usedRhymes.includes(word)) {
      return [{ kind: 'repeat-rhyme', line: i, confidence: 'high', text: `«${word}» ұйқасы бұрын қолданылған, жаңасын тап.` }]
    }
    return []
  })
}

