import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { composeReply } from './aytys-engine.service.ts'
import { createLocal, localPrompt, parseVerse } from './local.ts'
import type { LocalPoet } from './poet.ts'
import type { AqynPayload } from './schema.ts'

const GOOD = ['Намысым — найзағайдай жарқылдаған,', 'Қиында қалтырамай, талпындырған.', 'Жеңіс бар, жеңіліс бар айтыста да,', 'Жеңеді арын таза сақтап қалған.']
const WEAK = ['Арман қуар жас буын, жол бардар, жол берер,', 'Көңілге тоқ, ойға зор, жырды көктеп, жыр төгер.', 'Елің үшін еңбек етер, ер болып шық, бауырым,', 'Шырылдап шығып келдім мен саған бүгін']
const payload: AqynPayload = {
  settings: { level: 'medium', style: 'humorous', rounds: 3 }, topic: 'Тіл', topicChanged: false, round: 3,
  history: [{ side: 'human', lines: ['Сөзімнің түбі терең'] }],
}
let queue: { status?: number; text?: string }[] = []
let requests: any[] = []
const ollama = createServer(async (req, res) => {
  let raw = ''
  for await (const chunk of req) raw += chunk
  requests.push(JSON.parse(raw))
  const { status = 200, text = '' } = queue.shift() ?? { status: 500 }
  res.writeHead(status).end(JSON.stringify(status === 200 ? { message: { content: text } } : { error: 'x' }))
})
const compose = async (target: LocalPoet) => (await composeReply(target, payload)).lines
let poet: ReturnType<typeof createLocal>
beforeAll(async () => {
  await new Promise<void>((done) => ollama.listen(0, '127.0.0.1', done))
  poet = createLocal('m', `http://127.0.0.1:${(ollama.address() as AddressInfo).port}`)
})
afterAll(() => void ollama.close())
beforeEach(() => {
  queue = []
  requests = []
})

it('stops at the first good verse and turns reasoning off', async () => {
  queue = [{ text: GOOD.join('\n') }]
  expect(await compose(poet)).toEqual(GOOD)
  expect(requests).toHaveLength(1)
  expect(requests[0]).toMatchObject({ model: 'm', think: false, stream: false })
})
it('keeps the best of several drafts and survives broken ones', async () => {
  queue = [{ text: 'Hello' }, { text: WEAK.join('\n') }, { status: 500 }]
  expect(await compose(poet)).toEqual(WEAK)
})
it.each([
  [Array(4).fill({ text: '' }), 'no-stanza'],
  [[{ status: 404 }], 'no-access'],
  [[{ status: 500 }], 'upstream'],
])('reports failure %#', async (replies, kind) => {
  queue = replies
  await expect(compose(poet)).rejects.toMatchObject({ kind })
})
it('explains that Ollama is not running', async () => {
  await expect(compose(createLocal('m', 'http://127.0.0.1:1'))).rejects.toMatchObject({ kind: 'connection' })
})
it('cleans the reply', () => {
  expect(parseVerse(`<think>ой</think>Жауап:\n1. ${GOOD[0]}\n\n${GOOD.slice(1).join('\n')}`)).toEqual(GOOD)
  expect(parseVerse(`${GOOD.join('\n')} (11 буын)`)).toEqual(GOOD)
  expect(parseVerse('Бір\nекі\nүш\nтөрт')).toBeNull()
})
it('describes the turn', () => {
  const prompt = localPrompt(payload)
  expect(prompt).toContain('Тақырып: Тіл.')
  expect(prompt).toContain('соңғы сөзің')
  expect(localPrompt({ ...payload, round: 0, history: [] })).toContain('сен бастайсың')
})
