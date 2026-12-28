import type { ModelOpinion } from '../../engine/aytys-judge.service'
import { topicName, type TopicChoice } from '../../lib/match'
import type { AqynReply, AqynService, Stage } from './types'

const URL = '/api/aqyn'
// Чуть дольше предела движка (LOCAL_TIMEOUT, 170 с): иначе браузер бросит почти готовый ответ.
const TIMEOUT = 180_000
const JUDGE_TIMEOUT = 45_000

const PROVIDERS = ['claude', 'gemini', 'gpt', 'local'] as const
export type Provider = (typeof PROVIDERS)[number]

/** Серверде қай модель қосулы. Сервер не кілт болмаса — null. */
export async function detectProvider(): Promise<{ provider: Provider; judge: boolean } | null> {
  try {
    const response = await fetch(URL, { signal: AbortSignal.timeout(4000) })
    const { provider, judge } = (await response.json()) as { provider?: unknown; judge?: unknown }
    const known = PROVIDERS.find((name) => name === provider)
    return known ? { provider: known, judge: judge === true } : null
  } catch {
    return null
  }
}

const topicText = (topic: TopicChoice) => (topic.kind === 'free' ? '' : topicName(topic))
const post = (url: string, body: object, signal: AbortSignal, timeout: number, accept = 'application/json') =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: accept },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
  })

const isText = (value: unknown): value is string => typeof value === 'string'
const isStage = (value: unknown): value is Stage => value === 'thinking' || value === 'checking' || value === 'revising'

const numberOrNull = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const readRelevance = (value: unknown) => {
  const { human, ai } = (value ?? {}) as { human?: unknown; ai?: unknown }
  return { human: numberOrNull(human), ai: numberOrNull(ai) }
}

function isOpinion(value: unknown): value is ModelOpinion {
  const o = value as ModelOpinion | null
  return !!o && [o.meaning, o.wit, o.answer, o.bestLine, o.weakLine].every((n) => typeof n === 'number' && Number.isFinite(n))
    && [o.meaningWhy, o.witWhy, o.answerWhy, o.weakWhy].every(isText) && Array.isArray(o.grammar) && o.grammar.every(isText)
}

/** Жауап жол-жол келеді: алдымен кезеңдер, соңында шумақ не қате. */
async function* readMessages(response: Response) {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  for (;;) {
    const { value, done } = await reader.read()
    rest += value ?? ''
    const rows = rest.split('\n')
    rest = done ? '' : rows.pop()!
    for (const row of rows) if (row.trim()) yield JSON.parse(row) as Record<string, unknown>
    if (done) return
  }
}

/** Тірі ақын: шумақты сервердегі AYTYS Engine шығарады. API кілті браузерге берілмейді. */
export const createApiAqyn = (canJudge: boolean): AqynService => ({
  canJudge,
  async reply({ settings, topic, suggested, round, history }, signal, onStage, onDraft) {
    const { level, style, rounds } = settings
    const body = { settings: { level, style, rounds }, topic: topicText(topic), topicChanged: suggested, round, history }
    const response = await post(URL, body, signal, TIMEOUT, 'application/x-ndjson')
    if (!response.ok || !response.body) throw new Error(`Aqyn API: ${response.status}`)
    for await (const { stage, draft, lines, warning, issues, relevance } of readMessages(response)) {
      if (isStage(stage)) onStage?.(stage)
      if (Array.isArray(draft) && draft.length <= 4 && draft.every(isText)) onDraft?.(draft)
      if (Array.isArray(lines) && lines.length === 4 && lines.every((l) => isText(l) && l.trim())) {
        return { lines, warning: warning === true, issues: Array.isArray(issues) ? issues.filter(isText) : [], relevance: readRelevance(relevance) } satisfies AqynReply
      }
    }
    throw new Error('Aqyn API: no stanza')
  },
  async judge({ topic, history }, signal) {
    const response = await post(`${URL}/judge`, { topic: topicText(topic), history }, signal, JUDGE_TIMEOUT)
    if (!response.ok) throw new Error(`Judge API: ${response.status}`)
    const { human, ai } = (await response.json()) as { human?: unknown; ai?: unknown }
    if (!isOpinion(human) || !isOpinion(ai)) throw new Error('Judge API: unexpected response')
    return { human, ai }
  },
})
