import { validatePoem } from '../src/engine/poetry-validator.service.ts'
import type { ChatPoet } from './poet.ts'
import { describeRound, JUDGE_SYSTEM } from './prompt.ts'
import { opinionSchema, type JudgePayload } from './schema.ts'

/** Смысл, остроумие и точность ответа оценивает модель. Форму она не трогает: её меряет валидатор. */
export async function askJudge(poet: ChatPoet, payload: JudgePayload, signal?: AbortSignal) {
  const names = ['first poet', 'second poet']
  const doubts = payload.history.slice(-2).flatMap(({ lines }, i) =>
    validatePoem(lines).issues.filter((issue) => issue.confidence === 'low').map((issue) => `${names[i]}: ${issue.text}`))
  const { value } = await poet.ask(
    { system: JUDGE_SYSTEM, schema: opinionSchema, messages: [{ from: 'user', text: describeRound(payload, doubts) }] },
    { signal, timeout: 40_000, retries: 0 },
  )
  return { human: value.first, ai: value.second }
}
