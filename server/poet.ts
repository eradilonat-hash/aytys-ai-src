import type { z } from 'zod'

/** Общий договор для любой модели: на вход разговор, на выход четыре строки. */
export type Failure = 'bad-key' | 'no-access' | 'upstream-limit' | 'connection' | 'upstream' | 'no-stanza'

export class PoetError extends Error {
  readonly kind: Failure
  constructor(kind: Failure, message: string) {
    super(message)
    this.kind = kind
  }
}

/** native: ответ в исходном виде модели, нужен ей для продолжения разговора. */
export type Message = { from: 'user'; text: string } | { from: 'poet'; native: unknown }
export interface Question<T> { system: string; schema: z.ZodType<T>; messages: Message[] }
export interface Answer<T> { value: T; native: unknown }
export interface AskOptions { signal?: AbortSignal; timeout: number; retries: number }

export type Talk = { role: 'user' | 'assistant'; content: string }[]
/** Небольшая модель на этом компьютере: отвечает простым текстом. */
export interface LocalPoet {
  name: 'local'
  draft(prompt: string, signal: AbortSignal): Promise<string>
  /**
   * Ещё один вариант следующей строки. goOn видит текст по мере появления: false обрывает строку, тогда ответ null.
   * fluency: средняя уверенность модели, чем ближе к нулю, тем привычнее звучит.
   */
  nextLine(talk: Talk, before: string[], options: { signal: AbortSignal; temperature: number; goOn: (text: string) => boolean }): Promise<{ text: string; fluency: number } | null>
  /** Довод прозой, до стиха: talk уже содержит начало ответа. */
  think(talk: Talk, options: { signal: AbortSignal; temperature: number }): Promise<{ text: string; fluency: number }>
  /** Насколько модель склоняется к «Иә», а не к «Жоқ»: разница логарифмов, null, если ответа нет. */
  confirm(question: string, signal: AbortSignal): Promise<number | null>
  /** Сколько вариантов строки модель пишет одновременно. */
  variants: number
  /** Читает разговор заранее, пока игрок думает: потом модель дочитывает только новые слова. */
  prepare(talk: Talk, signal: AbortSignal): Promise<void>
  /** Загружает модель в память заранее. */
  warm(): Promise<void>
}

export interface ChatPoet {
  name: 'claude' | 'gemini' | 'gpt'
  ask<T>(question: Question<T>, options: AskOptions): Promise<Answer<T>>
}

export type Poet = ChatPoet | LocalPoet

export function toLines(stanza: { line1: string; line2: string; line3: string; line4: string }) {
  const lines = [stanza.line1, stanza.line2, stanza.line3, stanza.line4].map((line) => line.replace(/\s+/g, ' ').trim())
  if (lines.some((line) => !line)) throw new PoetError('no-stanza', 'empty line')
  return lines
}
