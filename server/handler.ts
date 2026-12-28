import type { IncomingMessage, ServerResponse } from 'node:http'
import { composeReply, prepareNext, type Reply } from './aytys-engine.service.ts'
import { env } from './env.ts'
import { createLimiter } from './limits.ts'
import { askJudge } from './model-judge.ts'
import { PoetError, type Failure } from './poet.ts'
import { getPoet } from './provider.ts'
import { judgeSchema, payloadSchema, type AqynPayload } from './schema.ts'

export const ROUTE = '/api/aqyn'
const BODY_LIMIT = 40_000
/** Начало боя с настройками по умолчанию: локальная модель читает его заранее. */
const OPENING = { settings: { level: 'medium', style: 'traditional', rounds: 3 }, topic: '', topicChanged: false, round: 0, history: [] } as const satisfies AqynPayload

const allow = createLimiter(30, () => Number(env('AQYN_DAILY_LIMIT')) || 300)

const STATUS: Record<Failure, number> = { 'bad-key': 503, 'no-access': 503, 'upstream-limit': 429, connection: 502, upstream: 502, 'no-stanza': 502 }

export function send(res: ServerResponse, status: number, body: object) {
  if (res.destroyed) return
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

export async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > BODY_LIMIT) return null
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  } catch {
    return null
  }
}

/** За обратным прокси (TRUST_PROXY=1) адрес берётся из последней записи X-Forwarded-For. */
function addressOf(req: IncomingMessage) {
  const forwarded = env('TRUST_PROXY') ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim() : ''
  return forwarded || req.socket.remoteAddress || 'unknown'
}

/** Качество строфы отдаётся игроку коротко: хватило ли его и что не так. */
const present = ({ lines, quality, relevance, heardRelevance }: Reply) => ({ lines, ...(relevance === undefined ? {} : { relevance: { human: heardRelevance ?? null, ai: relevance } }), warning: !quality.passed, issues: quality.passed ? [] : quality.issues.filter((i) => i.confidence !== 'low').map((i) => i.text) })

/** GET: какой ИИ подключён. POST: ответ акына, /judge: оценка раунда. Стихи игроков в журнал не пишутся. */
export async function handleAqyn(req: IncomingMessage, res: ServerResponse) {
  const poet = getPoet()
  if (req.method === 'GET' && poet?.name === 'local') void poet.warm().then(() => prepareNext(poet, OPENING, [])).catch(() => {})
  if (req.method === 'GET') return send(res, 200, { provider: poet?.name ?? null, judge: poet !== null && poet.name !== 'local' })
  if (req.method !== 'POST') return send(res, 405, { error: 'method' })
  // JSON-заголовок заставляет браузер спросить разрешение, и чужие сайты запрос отправить не могут.
  if (!req.headers['content-type']?.startsWith('application/json')) return send(res, 415, { error: 'content-type' })
  if (!poet) return send(res, 503, { error: 'no-key' })

  // Vite отрезает общую часть адреса, свой сервер нет.
  const judging = new URL(req.url ?? '/', 'http://localhost').pathname.endsWith('/judge')
  if (judging && poet.name === 'local') return send(res, 501, { error: 'no-judge' })
  const body = await readBody(req)
  const payload = judging ? judgeSchema.safeParse(body) : payloadSchema.safeParse(body)
  if (!payload.success) return send(res, 400, { error: 'bad-request' })
  const verdict = allow(addressOf(req))
  if (verdict !== 'ok') return send(res, 429, { error: `limit-${verdict}` })

  // Игрок ушёл со страницы: запрос к модели отменяется.
  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableFinished) controller.abort()
  })

  // Арена просит поток: каждая строка сообщает о настоящем этапе работы, последняя несёт ответ.
  const streaming = !judging && req.headers.accept?.includes('application/x-ndjson')
  const push = (message: object) => {
    if (res.destroyed) return
    if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
    res.write(`${JSON.stringify(message)}\n`)
  }

  try {
    const { signal } = controller
    if (judging && poet.name !== 'local') return send(res, 200, await askJudge(poet, judgeSchema.parse(payload.data), signal))
    const turn = payloadSchema.parse(payload.data)
    const reply = await composeReply(poet, turn, {
      signal, spend: () => allow.spend(), onStage: streaming ? (stage) => push({ stage }) : undefined,
      onDraft: streaming ? (draft) => push({ draft }) : undefined,
    })
    void prepareNext(poet, turn, reply.lines)
    if (!streaming) return send(res, 200, present(reply))
    push(present(reply))
    return void res.end()
  } catch (error) {
    if (controller.signal.aborted) return
    const { kind, message } = error instanceof PoetError ? error : new PoetError('no-stanza', String(error))
    console.error(`[aqyn] ${message}`)
    if (!res.headersSent) return send(res, STATUS[kind], { error: kind })
    push({ error: kind })
    res.end()
  }
}
