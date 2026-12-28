import { z } from 'zod'
import { PoetError, type Answer, type AskOptions, type ChatPoet, type Question } from './poet.ts'

/** Обе модели есть в бесплатном тарифе. Вторая подхватывает, когда у первой кончился лимит. */
export const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']

const reply = z.object({
  candidates: z
    .array(z.object({
      finishReason: z.string().optional(),
      content: z.looseObject({ parts: z.array(z.looseObject({ text: z.string().optional(), thought: z.boolean().optional() })).optional() }).optional(),
    }))
    .optional(),
})
const failure = z.object({
  error: z.object({ message: z.string(), details: z.array(z.looseObject({ reason: z.string().optional() })).optional() }),
})

type Native = { model: string; content: unknown }

/** 404: модель убрали. 429 и 503: лимит или перегрузка. В этих случаях есть смысл взять другую. */
const canSwitch = (status: number) => status === 404 || status === 429 || status === 503

export function createGemini(apiKey: string, { models = GEMINI_MODELS, baseUrl = 'https://generativelanguage.googleapis.com' } = {}): ChatPoet {
  return {
    name: 'gemini',
    async ask<T>({ system, schema, messages }: Question<T>, { signal, timeout }: AskOptions) {
      const { $schema: _, ...responseJsonSchema } = z.toJSONSchema(schema)
      const previous = messages.flatMap((m) => (m.from === 'poet' ? [m.native as Native] : [])).at(-1)
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => (m.from === 'user' ? { role: 'user', parts: [{ text: m.text }] } : (m.native as Native).content)),
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema, thinkingConfig: { thinkingLevel: 'MEDIUM' } },
      })
      const limit = AbortSignal.timeout(timeout)
      // Правку делает та же модель, что написала черновик.
      const order = previous ? [previous.model] : models

      const request = async (model: string, isLast: boolean): Promise<Answer<T> | null> => {
        const response = await fetch(`${baseUrl}/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body,
          signal: signal ? AbortSignal.any([signal, limit]) : limit,
        })
        const data: unknown = await response.json()
        if (!response.ok) {
          if (canSwitch(response.status) && !isLast) return null
          const error = failure.safeParse(data).data?.error
          const badKey = response.status === 401 || error?.details?.some((d) => d.reason === 'API_KEY_INVALID')
          if (badKey) throw new PoetError('bad-key', 'ключ GEMINI_API_KEY не принят')
          // Ключ верный, но проекту закрыт доступ, например бесплатный тариф. Причину называет сам Google.
          if (response.status === 403) throw new PoetError('no-access', `Google не дал доступ этому проекту: ${error?.message ?? ''}`)
          if (response.status === 429) throw new PoetError('upstream-limit', 'бесплатный лимит Gemini исчерпан, попробуйте позже')
          throw new PoetError('upstream', `Gemini API, ${response.status}: ${error?.message ?? ''}`)
        }
        const candidate = reply.parse(data).candidates?.[0]
        if (candidate?.finishReason !== 'STOP') throw new PoetError('no-stanza', `finishReason: ${candidate?.finishReason ?? 'blocked'}`)
        const text = candidate.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('') ?? ''
        return { value: schema.parse(JSON.parse(text)), native: { model, content: candidate.content } satisfies Native }
      }

      try {
        for (const [i, model] of order.entries()) {
          const draft = await request(model, i === order.length - 1)
          if (draft) return draft
        }
        throw new PoetError('upstream', 'нет доступной модели')
      } catch (error) {
        if (error instanceof PoetError) throw error
        if (error instanceof z.ZodError || error instanceof SyntaxError) throw new PoetError('no-stanza', 'ответ не по схеме')
        throw new PoetError('connection', 'нет связи с Gemini API')
      }
    },
  }
}
