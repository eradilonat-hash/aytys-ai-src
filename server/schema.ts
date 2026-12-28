import { z } from 'zod'

const clean = (max: number) =>
  z.string().max(max).transform((text) => text.replace(/[<>\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim())

/** Всё, что приходит из браузера, проверяется и ограничивается по размеру. */
export const payloadSchema = z.object({
  settings: z.object({
    level: z.enum(['basic', 'medium', 'pro']),
    style: z.enum(['traditional', 'modern', 'humorous']),
    rounds: z.number().int().min(1).max(10),
  }),
  topic: clean(60),
  topicChanged: z.boolean(),
  round: z.number().int().min(0).max(10),
  history: z
    .array(z.object({ side: z.enum(['human', 'ai']), lines: z.array(clean(320).pipe(z.string().min(1))).min(1).max(4) }))
    .max(20)
    .refine((turns) => !turns.length || turns.at(-1)?.side === 'human', 'The human must speak last'),
})

export type AqynPayload = z.infer<typeof payloadSchema>

const spoken = z.object({ side: z.enum(['human', 'ai']), lines: z.array(clean(320).pipe(z.string().min(1))).min(1).max(4) })

/** Для судьи: последние две строфы, человека и акына, и всё, что было до них. */
export const judgeSchema = z.object({
  topic: clean(60),
  history: z.array(spoken).min(2).max(21).refine((turns) => turns.at(-1)?.side === 'ai' && turns.at(-2)?.side === 'human', 'A full round is required'),
})
export type JudgePayload = z.infer<typeof judgeSchema>

export const stanzaSchema = z.object({ line1: z.string(), line2: z.string(), line3: z.string(), line4: z.string() })

/** Сначала разбор выпада, потом стих: один запрос вместо двух. */
export const draftSchema = z.object({ attack: z.string(), tone: z.string(), plan: z.string(), ...stanzaSchema.shape })

const opinion = z.object({
  meaningWhy: z.string(), meaning: z.number(),
  witWhy: z.string(), wit: z.number(),
  answerWhy: z.string(), answer: z.number(),
  bestLine: z.number(), weakLine: z.number(), weakWhy: z.string(),
  grammar: z.array(z.string()),
})
export const opinionSchema = z.object({ first: opinion, second: opinion })
