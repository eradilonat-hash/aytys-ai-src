import { validatePoem } from '../engine/poetry-validator.service.ts'
import { matchWinner, type Match } from './match.ts'
import type { ProgressEvent, VerseFacts } from './progress.ts'

export function verseFacts(lines: string[], total: number): VerseFacts {
  const { rhythm, rhyme } = validatePoem(lines, { meter: 11 })
  const whole = lines.length === 4
  return {
    exact: whole && rhythm.exact === 4,
    fullRhyme: whole && rhyme.scheme !== null && rhyme.pairs.every((p) => p.rhyme.kind === 'full' || p.rhyme.kind === 'redif'),
    total,
  }
}

/** Аяқталған айтыстан ұпайға қажет дерек қана алынады. Үлгі шумақ есепке кірмейді. */
export function matchEvent(match: Pick<Match, 'id' | 'settings' | 'turns' | 'results'>): Extract<ProgressEvent, { type: 'match' }> {
  return {
    type: 'match',
    id: match.id,
    outcome: matchWinner(match),
    pro: match.settings.level === 'pro',
    rounds: match.settings.rounds,
    lostRounds: match.results.filter((r) => r.winner !== 'human').length,
    verses: match.turns.filter((t) => t.side === 'human' && !t.assisted && t.score).map((t) => verseFacts(t.lines, t.score!.total)),
  }
}
