import {
  COMMON_VERSES, OPENING, STYLE_VERSES, TOPIC_VERSES, type TopicId, type Verse,
} from '../../data/verses'
import { detectTopic } from '../../engine/battle-context.service'
import type { TopicChoice } from '../../lib/match'
import type { AqynRequest, AqynService } from './types'

const resolve = (topic: TopicChoice): TopicId | null =>
  topic.kind === 'topic' ? topic.id : topic.kind === 'custom' ? detectTopic([topic.text]) : null

/**
 * ДЕМО: дайын шумақтың ең сәйкесін таңдайды, өлең шығармайды.
 * Реті: ұсынылған тақырып → адам сөзіндегі тақырып → баптаудағы тақырып → мәнер → қалғаны.
 */
export function chooseVerse({ settings, topic, suggested, history }: AqynRequest): Verse {
  const used = new Set(history.map((turn) => turn.lines[0]))
  const chosen = resolve(topic)
  const heard = history.at(-1)?.side === 'human' ? detectTopic(history.at(-1)!.lines) : null
  const from = (id: TopicId | null) => (id ? TOPIC_VERSES[id] : [])
  const candidates = [
    ...(history.length === 0 && !chosen ? [OPENING] : []),
    ...(suggested || history.length === 0 ? from(chosen) : []),
    ...from(heard),
    ...from(chosen),
    ...STYLE_VERSES[settings.style],
    ...COMMON_VERSES,
    ...Object.values(TOPIC_VERSES).flat(),
  ]
  return candidates.find((verse) => !used.has(verse.lines[0])) ?? candidates[0]
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

export const mockAqyn: AqynService = {
  canJudge: false,
  async reply(request, signal) {
    await wait(request.history.length === 0 ? 2600 : 2200, signal)
    return { lines: chooseVerse(request).lines, warning: false }
  },
}
