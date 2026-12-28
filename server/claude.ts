import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { PoetError, type ChatPoet } from './poet.ts'

function translate(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError) return new PoetError('bad-key', 'ключ ANTHROPIC_API_KEY не принят')
  if (error instanceof Anthropic.RateLimitError) return new PoetError('upstream-limit', 'превышен лимит запросов Claude API')
  if (error instanceof Anthropic.APIConnectionError) return new PoetError('connection', 'нет связи с Claude API')
  if (error instanceof Anthropic.APIError) return new PoetError('upstream', `Claude API, ${error.status}: ${error.message}`)
  return error instanceof PoetError ? error : new PoetError('no-stanza', String(error))
}

export function createClaude(apiKey: string): ChatPoet {
  const client = new Anthropic({ apiKey })
  return {
    name: 'claude',
    async ask({ system, schema, messages }, { signal, timeout, retries }) {
      try {
        const response = await client.beta.messages.parse(
          {
            model: 'claude-opus-5-6',
            max_tokens: 16000,
            thinking: { type: 'adaptive' },
            output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
            // При отказе фильтра запрос сам повторяется на другой модели.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
            system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
            messages: messages.map((m): Anthropic.Beta.BetaMessageParam =>
              m.from === 'user' ? { role: 'user', content: m.text } : { role: 'assistant', content: m.native as Anthropic.Beta.BetaContentBlock[] },
            ),
          },
          { signal, timeout, maxRetries: retries },
        )
        if (response.stop_reason !== 'end_turn' || response.parsed_output === null) {
          throw new PoetError('no-stanza', `stop_reason: ${response.stop_reason}`)
        }
        return { value: response.parsed_output, native: response.content }
      } catch (error) {
        throw translate(error)
      }
    },
  }
}
