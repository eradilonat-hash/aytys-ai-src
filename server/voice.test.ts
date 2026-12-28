import { writeFileSync, mkdtempSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { handleVoice, type VoiceEngine } from './voice.service.ts'

/** Вместо Piper: программа, которая пишет в файл то, что получила. */
const script = join(mkdtempSync(join(tmpdir(), 'fake-piper-')), 'fake.mjs')
writeFileSync(script, `import { writeFileSync } from 'node:fs'
let text = ''
for await (const chunk of process.stdin) text += chunk
if (text.includes('қате')) process.exit(3)
writeFileSync(process.argv[process.argv.indexOf('--output_file') + 1], 'RIFF' + text)`)
let engine: VoiceEngine | null = null
const server = createServer((req, res) => void handleVoice(req, res, engine))
const url = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voice`
const post = (body: unknown) => fetch(url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
beforeAll(() => new Promise<void>((done) => server.listen(0, '127.0.0.1', done)))
afterAll(() => void server.close())

it('says honestly that there is no voice', async () => {
  engine = null
  expect(await (await fetch(url())).json()).toEqual({ ready: false })
  expect((await post({ lines: ['Сәлем'] })).status).toBe(503)
})
it('reads the verse in one piece and cleans up', async () => {
  engine = { command: process.execPath, args: [script] }
  const response = await post({ lines: ['Сөзімнің түбі терең', '$(calc) & "мәтін",'] })
  expect(response.headers.get('content-type')).toBe('audio/wav')
  expect(await response.text()).toBe('RIFFСөзімнің түбі терең, $(calc) & "мәтін",\n')
  expect(readdirSync(tmpdir()).filter((f) => f.startsWith('aytys-voice-'))).toEqual([])
})
it('reports a failure and rejects foreign input', async () => {
  engine = { command: process.execPath, args: [script] }
  expect((await post({ lines: ['қате'] })).status).toBe(502)
  expect((await post({ lines: [] })).status).toBe(400)
  expect((await post({ lines: ['а'.repeat(200)] })).status).toBe(400)
})
