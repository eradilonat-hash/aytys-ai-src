import { SAMPLES, TOPICS, type Level, type Style, type TopicId } from '../data/verses'
import { CRITERION_KEYS, judgeByRules, withOpinion, withRelevance, type Criterion, type Evaluation, type ModelOpinion, type Score } from '../engine/aytys-judge.service'
import { sameVerse, words } from './poetics'

/** Айтыстың ережесі: таза функциялар, интерфейс пен желіге тәуелсіз. */

export type TopicChoice = { kind: 'free' } | { kind: 'topic'; id: TopicId } | { kind: 'custom'; text: string }

export interface MatchSettings {
  level: Level
  style: Style
  topic: TopicChoice
  rounds: number
}

export const DEFAULT_SETTINGS: MatchSettings = { level: 'medium', style: 'traditional', topic: { kind: 'free' }, rounds: 3 }

export type Side = 'human' | 'ai'

export interface Turn {
  id: number
  side: Side
  /** 0 — ақынның кіріспе шумағы. */
  round: number
  lines: string[]
  /** Қолданыстағы баға: ұстаз қойғаны болса — сол, әйтпесе қазылар алқасынікі. */
  score?: Score
  evaluation?: Evaluation
  expert?: { by: string; score: Score }
  /** Қозғалтқыш бұл шумақты талапқа жеткізе алмаған. */
  warning?: boolean
  /** Үлгі шумақ қолданылған. */
  assisted?: boolean
}

export interface RoundResult {
  round: number
  human: number
  ai: number
  winner: Side | 'draw'
}

/** judging: шумақ айтылып болды, модельдің бағасы күтіліп тұр. */
export type Status = 'thinking' | 'reciting' | 'judging' | 'human' | 'error' | 'finished'

export interface Match {
  id: string
  settings: MatchSettings
  status: Status
  turns: Turn[]
  results: RoundResult[]
  /** Адам ұсынған келесі тақырып. */
  suggested: TopicChoice | null
  /** Соңғы раундқа модельдің пікірі әлі келген жоқ. */
  awaiting?: boolean
}

export type MatchAction =
  | { type: 'start'; id: string; settings: MatchSettings }
  | { type: 'submit'; lines: string[] }
  | { type: 'reply'; matchId: string; lines: string[]; warning?: boolean; relevance?: Record<Side, number | null>; awaiting?: boolean }
  | { type: 'opinion'; matchId: string; round: number; opinions: Record<Side, ModelOpinion> | null }
  | { type: 'expert'; round: number; by: string; scores: Record<Side, Score> | null }
  | { type: 'fail'; matchId: string }
  | { type: 'retry' }
  | { type: 'recited' }
  | { type: 'suggest'; topic: TopicChoice | null }
  | { type: 'quit' }

export const SAMPLE_PENALTY = 0.7

export function topicName(topic: TopicChoice) {
  if (topic.kind === 'free') return 'Еркін тақырып'
  return topic.kind === 'topic' ? TOPICS[topic.id].name : topic.text
}

export function topicStems(topic: TopicChoice): string[] {
  if (topic.kind === 'free') return []
  if (topic.kind === 'topic') return TOPICS[topic.id].stems
  return words(topic.text).filter((w) => w.length > 2).map((w) => w.slice(0, 5))
}

/** Ақын айтып біткенше раундтың нәтижесі көрсетілмейді. */
export const visibleResults = (match: Match) =>
  (match.status === 'reciting' || match.status === 'judging') && match.turns.at(-1)?.round ? match.results.slice(0, -1) : match.results

export const currentRound = (match: Match) => Math.min(visibleResults(match).length + 1, match.settings.rounds)

export function tally(results: RoundResult[]) {
  const won = (side: Side) => results.filter((r) => r.winner === side).length
  return { human: won('human'), ai: won('ai') }
}

export const totals = (results: RoundResult[]) => ({
  human: results.reduce((sum, r) => sum + r.human, 0),
  ai: results.reduce((sum, r) => sum + r.ai, 0),
})

/** Алдымен жеңген раунд саны, тең болса — барлық раундтың жалпы ұпайы. */
export function matchWinner(match: Pick<Match, 'results'>): Side | 'draw' {
  const won = tally(match.results)
  const { human, ai } = won.human === won.ai ? totals(match.results) : won
  return human === ai ? 'draw' : human > ai ? 'human' : 'ai'
}

/** Соңғы қолданылған тақырып: адам жаңа тақырып ұсынса, баға соған қарай беріледі. */
const activeTopic = (match: Match) => match.suggested ?? match.settings.topic

function judge(match: Match, side: Side, lines: string[]) {
  return judgeByRules({
    lines,
    opponent: match.turns.at(-1)?.lines ?? [],
    earlier: match.turns.flatMap((t) => t.lines),
    topicStems: topicStems(side === 'ai' ? activeTopic(match) : match.settings.topic),
  })
}

/** Бағаны қайта есептеп, раунд нәтижелерін жаңартады. */
function settle(match: Match, turns: Turn[]): Match {
  const scored = turns.map((turn): Turn => {
    const base = turn.expert?.score ?? turn.evaluation?.score
    if (!base) return turn
    const factor = turn.assisted && !turn.expert ? SAMPLE_PENALTY : 1
    return { ...turn, score: { ...base, total: Math.round(base.total * factor) } }
  })
  const results = scored.filter((t) => t.side === 'ai' && t.round && t.score).map((aiTurn): RoundResult => {
    const human = scored.find((t) => t.side === 'human' && t.round === aiTurn.round)!.score!.total
    const ai = aiTurn.score!.total
    return { round: aiTurn.round, human, ai, winner: human === ai ? 'draw' : human > ai ? 'human' : 'ai' }
  })
  return { ...match, turns: scored, results }
}

const afterRecital = (match: Match): Status => (match.results.length >= match.settings.rounds ? 'finished' : 'human')

export function matchReducer(match: Match | null, action: MatchAction): Match | null {
  if (action.type === 'start') {
    return { id: action.id, settings: action.settings, status: 'thinking', turns: [], results: [], suggested: null }
  }
  if (!match) return null

  switch (action.type) {
    case 'quit':
      return null
    case 'submit': {
      if (match.status !== 'human') return match
      const assisted = SAMPLES.some((sample) => sameVerse(sample.lines, action.lines))
      const turn: Turn = {
        id: match.turns.length, side: 'human', round: match.results.length + 1, lines: action.lines,
        evaluation: judge(match, 'human', action.lines), assisted,
      }
      return { ...settle(match, [...match.turns, turn]), status: 'thinking' }
    }
    case 'reply': {
      if (match.status !== 'thinking' || match.id !== action.matchId) return match
      const last = match.turns.at(-1)
      const base = { id: match.turns.length, side: 'ai' as const, lines: action.lines, warning: action.warning }
      if (!last) return { ...match, status: 'reciting', turns: [{ ...base, round: 0 }] }
      const turn: Turn = { ...base, round: last.round, evaluation: withRelevance(judge(match, 'ai', action.lines), action.relevance?.ai) }
      const heard = match.turns.map((t) => (t === last && t.evaluation ? { ...t, evaluation: withRelevance(t.evaluation, action.relevance?.human) } : t))
      return { ...settle(match, [...heard, turn]), status: 'reciting', suggested: null, awaiting: action.awaiting }
    }
    case 'opinion': {
      if (!match.awaiting || match.id !== action.matchId || match.turns.at(-1)?.round !== action.round) return match
      const { opinions } = action
      const turns = match.turns.map((turn) =>
        opinions && turn.round === action.round && turn.evaluation
          ? { ...turn, evaluation: withOpinion(turn.evaluation, opinions[turn.side], turn.lines.length) }
          : turn)
      const next = { ...settle(match, turns), awaiting: false }
      return next.status === 'judging' ? { ...next, status: afterRecital(next) } : next
    }
    case 'expert': {
      const { by, scores } = action
      return settle(match, match.turns.map((turn) =>
        turn.round === action.round && turn.evaluation ? { ...turn, expert: scores ? { by, score: scores[turn.side] } : undefined } : turn))
    }
    case 'fail':
      return match.status === 'thinking' && match.id === action.matchId ? { ...match, status: 'error' } : match
    case 'retry':
      return match.status === 'error' ? { ...match, status: 'thinking' } : match
    case 'recited':
      if (match.status !== 'reciting') return match
      return { ...match, status: match.awaiting && match.turns.at(-1)?.round ? 'judging' : afterRecital(match) }
    case 'suggest':
      return { ...match, suggested: action.topic }
  }
}


/** Айтыс бойынша орташа баға және қысқаша талдау. */
export function analyse(match: Pick<Match, 'turns' | 'results'>) {
  const average = (side: Side) => {
    const scores = match.turns.filter((t) => t.side === side && t.score).map((t) => t.score!)
    return Object.fromEntries(
      CRITERION_KEYS.map((key) => [key, scores.length ? Math.round(scores.reduce((sum, s) => sum + s[key], 0) / scores.length) : 0]),
    ) as Record<Criterion, number>
  }
  const human = average('human')
  const ranked = [...CRITERION_KEYS].sort((a, b) => human[b] - human[a])
  const best = match.turns
    .filter((t) => t.side === 'human' && t.score)
    .reduce<Turn | null>((top, t) => (!top || t.score!.total > top.score!.total ? t : top), null)
  return { human, ai: average('ai'), strongest: ranked[0], weakest: ranked.at(-1)!, best, assisted: match.turns.some((t) => t.assisted) }
}
