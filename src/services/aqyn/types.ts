import type { ModelOpinion } from '../../engine/aytys-judge.service'
import type { MatchSettings, Side, TopicChoice } from '../../lib/match'

export interface AqynRequest {
  settings: MatchSettings
  /** Осы жауаптың тақырыбы: адам ұсынғаны немесе баптаудағысы. */
  topic: TopicChoice
  suggested: boolean
  /** 0 — кіріспе шумақ. */
  round: number
  history: { side: Side; lines: string[] }[]
}

/** Сервердегі нақты кезең. Демо режимде тек «thinking» болады. */
export type Stage = 'thinking' | 'checking' | 'revising' | 'ready'

export type Relevance = Record<Side, number | null>

export interface AqynReply {
  lines: string[]
  /** Қозғалтқыш шумақты талапқа жеткізе алмады. */
  warning: boolean
  issues?: string[]
  /** Жергілікті модельдің екі шумақ та «жауап берді ме» деген пікірі. */
  relevance?: Relevance
}

export type Opinions = Record<Side, ModelOpinion>

/** Ақынның жауап көзі. Интерфейс тек осы келісімді біледі. */
export interface AqynService {
  /** Мағынаны модель бағалай ала ма. */
  canJudge: boolean
  reply(request: AqynRequest, signal: AbortSignal, onStage?: (stage: Stage) => void, onDraft?: (lines: string[]) => void): Promise<AqynReply>
  /** Соңғы раундқа модельдің пікірі. */
  judge?(request: Pick<AqynRequest, 'topic' | 'history'>, signal: AbortSignal): Promise<Opinions>
}
