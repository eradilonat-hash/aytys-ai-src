import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { env } from './env.ts'
import { readBody, send } from './handler.ts'
import { createLimiter } from './limits.ts'

/**
 * Голос акына на этом же компьютере: Piper читает готовый стих. Ничего не уходит в интернет.
 * Piper и казахский голос ставятся отдельно, их пути задаются в .env. Без них сайт ищет голос в браузере.
 */
export const VOICE_ROUTE = '/api/voice'
const LIMIT_MS = 25_000

export interface VoiceEngine { command: string; args: string[] }

export function voiceEngine(): VoiceEngine | null {
  const command = env('PIPER_PATH')
  const model = env('PIPER_VOICE')
  return command && model && existsSync(command) && existsSync(model) ? { command, args: ['--model', model] } : null
}

const verse = z.object({ lines: z.array(z.string().trim().min(1).max(160)).min(1).max(4) })
/** Перевод строки для Piper означает новую запись, поэтому стих идёт одной строкой с паузами. */
const spoken = (lines: string[]) => lines.map((line) => line.replace(/\s+/g, ' ')).map((line) => (/[.,!?;:–—-]$/.test(line) ? line : `${line},`)).join(' ')

export function synthesise(lines: string[], { command, args }: VoiceEngine, signal?: AbortSignal): Promise<Buffer> {
  const folder = mkdtempSync(join(tmpdir(), 'aytys-voice-'))
  const file = join(folder, 'verse.wav')
  return new Promise<Buffer>((done, fail) => {
    // Без оболочки: текст идёт через stdin и командой стать не может.
    const child = spawn(command, [...args, '--output_file', file], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(LIMIT_MS)]) : AbortSignal.timeout(LIMIT_MS) })
    child.on('error', fail)
    child.on('close', (code) => {
      try {
        if (code) throw new Error(`Piper: код ${code}`)
        done(readFileSync(file))
      } catch (error) {
        fail(error as Error)
      }
    })
    child.stdin.on('error', () => {})
    child.stdin.end(`${spoken(lines)}\n`, 'utf8')
  }).finally(() => rmSync(folder, { recursive: true, force: true }))
}

const allow = createLimiter(30, () => 2000)

/** GET: есть ли голос. POST: стих в звук. Стихи не сохраняются. */
export async function handleVoice(req: IncomingMessage, res: ServerResponse, engine = voiceEngine()) {
  if (req.method === 'GET') return send(res, 200, { ready: engine !== null })
  if (req.method !== 'POST') return send(res, 405, { error: 'method' })
  if (!req.headers['content-type']?.startsWith('application/json')) return send(res, 415, { error: 'content-type' })
  if (!engine) return send(res, 503, { error: 'no-voice' })
  const body = verse.safeParse(await readBody(req))
  if (!body.success) return send(res, 400, { error: 'bad-request' })
  if (allow(req.socket.remoteAddress ?? 'unknown') !== 'ok') return send(res, 429, { error: 'limit' })
  const gone = new AbortController()
  res.on('close', () => {
    if (!res.writableFinished) gone.abort()
  })
  try {
    const sound = await synthesise(body.data.lines, engine, gone.signal)
    if (res.destroyed) return
    res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': sound.length, 'Cache-Control': 'no-store' })
    res.end(sound)
  } catch (error) {
    if (gone.signal.aborted) return
    console.error(`[voice] ${error instanceof Error ? error.message : error}`)
    send(res, 502, { error: 'voice' })
  }
}
