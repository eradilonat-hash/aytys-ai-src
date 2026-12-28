import { createClaude } from './claude.ts'
import { env } from './env.ts'
import { createGemini, GEMINI_MODELS } from './gemini.service.ts'
import { createLocal } from './local.ts'
import { createOpenAI } from './openai.service.ts'
import type { Poet } from './poet.ts'

let cached: { id: string; poet: Poet } | null = null

const LOCAL_MODEL = 'soz-issai-kazakh-exp:q4km'
const OLLAMA = 'http://127.0.0.1:11434'
const variants = () => Math.min(4, Math.max(1, Number(env('OLLAMA_PARALLEL')) || 1))

/** Все настроенные модели: нужны бенчмарку. */
export function availablePoets(): { poet: Poet; model: string }[] {
  const list: { poet: Poet; model: string }[] = []
  const gemini = env('GEMINI_API_KEY')
  const claude = env('ANTHROPIC_API_KEY')
  const openai = env('OPENAI_API_KEY')
  const model = env('GEMINI_MODEL') || GEMINI_MODELS[0]
  if (gemini) list.push({ poet: createGemini(gemini, { models: [model], baseUrl: env('GEMINI_BASE_URL') || undefined }), model })
  if (openai && env('OPENAI_MODEL')) list.push({ poet: createOpenAI(openai, env('OPENAI_MODEL'), env('OPENAI_BASE_URL') || undefined), model: env('OPENAI_MODEL') })
  if (claude) list.push({ poet: createClaude(claude), model: 'claude-opus-5-6' })
  if (env('AQYN_PROVIDER') === 'local') {
    const local = env('OLLAMA_MODEL') || LOCAL_MODEL
    list.push({ poet: createLocal(local, env('OLLAMA_URL') || OLLAMA, variants()), model: local })
  }
  return list
}

/** Бесплатный Gemini важнее платного Claude, если не сказано иначе: AQYN_PROVIDER=local, claude или demo. */
export function getPoet(): Poet | null {
  const gemini = env('GEMINI_API_KEY')
  const claude = env('ANTHROPIC_API_KEY')
  const wanted = env('AQYN_PROVIDER')
  if (wanted === 'demo') return null
  if (wanted === 'local') {
    const model = env('OLLAMA_MODEL') || LOCAL_MODEL
    const baseUrl = env('OLLAMA_URL') || OLLAMA
    const id = `${baseUrl} ${model} ${variants()}`
    if (cached?.id !== id) cached = { id, poet: createLocal(model, baseUrl, variants()) }
    return cached.poet
  }
  const useClaude = claude && (wanted === 'claude' || (!gemini && wanted !== 'gemini'))
  if (!useClaude && (!gemini || wanted === 'claude')) return null

  const model = env('GEMINI_MODEL')
  const baseUrl = env('GEMINI_BASE_URL') || undefined
  const id = JSON.stringify(useClaude ? [claude] : [gemini, model, baseUrl])
  if (cached?.id !== id) {
    cached = { id, poet: useClaude ? createClaude(claude) : createGemini(gemini, { models: model ? [model] : GEMINI_MODELS, baseUrl }) }
  }
  return cached.poet
}
