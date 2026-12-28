import { z } from 'zod'
import { PoetError, type ChatPoet } from './poet.ts'

const completion = z.object({ choices: z.array(z.object({ finish_reason: z.string(), message: z.looseObject({ content: z.string().nullable() }) })).min(1) })

/** GPT нужен для сравнения в бенчмарке. Имя модели задаёт администратор: OPENAI_MODEL. */
export function createOpenAI(apiKey: string, model: string, baseUrl = 'https://api.openai.com'): ChatPoet {
  return {
    name: 'gpt',
    async ask({ system, schema, messages }, { signal, timeout }) {
      const limit = AbortSignal.timeout(timeout)
      const { $schema: _, ...json } = z.toJSONSchema(schema)
      try {
        const response = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          signal: signal ? AbortSignal.any([signal, limit]) : limit,
          body: JSON.stringify({
            model,
            messages: [{ role: 'system', content: system }, ...messages.map((m) => (m.from === 'user' ? { role: 'user', content: m.text } : m.native))],
            response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: json } },
          }),
        })
        if (response.status === 401) throw new PoetError('bad-key', 'ключ OPENAI_API_KEY не принят')
        if (response.status === 429) throw new PoetError('upstream-limit', 'превышен лимит OpenAI API')
        if (!response.ok) throw new PoetError('upstream', `OpenAI API, ${response.status}: ${(await response.text()).slice(0, 200)}`)
        const { message, finish_reason } = completion.parse(await response.json()).choices[0]
        if (finish_reason !== 'stop' || !message.content) throw new PoetError('no-stanza', `finish_reason: ${finish_reason}`)
        return { value: schema.parse(JSON.parse(message.content)), native: { role: 'assistant', content: message.content } }
      } catch (error) {
        if (error instanceof PoetError) throw error
        if (error instanceof z.ZodError || error instanceof SyntaxError) throw new PoetError('no-stanza', 'ответ не по схеме')
        throw new PoetError('connection', 'нет связи с OpenAI API')
      }
    },
  }
}
