import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { composeReply } from './aytys-engine.service.ts'
import { createLocal } from './local.ts'
import type { AqynPayload } from './schema.ts'

/** Построчная работа с параллельной моделью: четыре варианта, выбор, обрыв длинной строки. */
const VERSE = ['Жүрегім жоқ деп маған таға салма,', 'Темірді жылытқан жан сенде бар ма?', 'Сөзіңе сөз қайтарған дос табылса,', 'Өзіңді менен артық санап қалма.']
const LONG = 'Арман қуар жас буын, жол бардар, жол берер, жырды көктеп, жыр төгер, бауырым'
let answer: (before: string[], n: number) => string = () => ''
let requests: any[] = []
let verdicts: boolean[] = []
const IDEA = 'Жүрегім жоқ болса да, темірді жылытқан сөзім бар'
const ollama = createServer(async (req, res) => {
  let raw = ''
  for await (const chunk of req) raw += chunk
  const body = JSON.parse(raw)
  requests.push(body)
  if (!body.stream) {
    // Довод до стиха и вопрос «ответил ли».
    const yes = verdicts.shift() ?? true
    return void res.end(JSON.stringify(body.top_logprobs
      ? { message: { content: 'x' }, logprobs: [{ token: 'x', logprob: -1, top_logprobs: [{ token: 'Иә', logprob: yes ? -0.5 : -5 }, { token: 'Жоқ', logprob: -1 }] }] }
      : { message: { content: IDEA }, logprobs: [{ logprob: -1 }] }))
  }
  const said = body.messages.at(-1)
  const text: string = said.role === 'assistant' ? said.content : ''
  const before = text.split('\n').filter((l) => l && !/^(Уәж|Өлең):/.test(l))
  for (const word of answer(before, requests.length).split(/(?<= )/)) res.write(`${JSON.stringify({ message: { content: word }, logprobs: [{ logprob: -1 }] })}\n`)
  res.end()
})
const compose = () => composeReply(createLocal('m', `http://127.0.0.1:${(ollama.address() as AddressInfo).port}`, 4), {
  settings: { level: 'pro', style: 'traditional', rounds: 3 }, topic: '', topicChanged: false, round: 0, history: [],
})
beforeAll(() => new Promise<void>((done) => ollama.listen(0, '127.0.0.1', done)))
afterAll(() => void ollama.close())

it('builds the verse line by line and picks the fitting variant', async () => {
  requests = []
  answer = (before, n) => (n % 2 ? LONG : VERSE[before.length])
  const reply = await compose()
  expect(reply.lines).toEqual(VERSE)
  expect(reply.quality.passed).toBe(true)
  expect(requests).toHaveLength(16)
})
it('stops after a fixed number of tries and does not call a bad verse good', async () => {
  requests = []
  answer = (_, n) => `Бұл жолы ${'сөз '.repeat(1 + (n % 3))}келді ме`
  const reply = await compose().catch((e) => e)
  expect(reply.quality?.passed ?? false).toBe(false)
  expect(requests.length).toBeLessThanOrEqual(36)
})
it('shows the finished lines while the rest is being written', async () => {
  answer = (before) => VERSE[before.length]
  const drafts: number[] = []
  const poet = createLocal('m', `http://127.0.0.1:${(ollama.address() as AddressInfo).port}`, 4)
  await composeReply(poet, { settings: { level: 'pro', style: 'traditional', rounds: 3 }, topic: '', topicChanged: false, round: 0, history: [] }, { onDraft: (lines) => drafts.push(lines.length) })
  expect(drafts).toEqual([1, 2, 3, 4])
})

const heartless: AqynPayload = {
  settings: { level: 'pro', style: 'traditional', rounds: 3 }, topic: '', topicChanged: false, round: 1,
  history: [{ side: 'human', lines: ['Сен темірден жаралған, жүрегің жоқ,', 'Ақындықтың мәнісін білмейсің көп.'] }],
}
const duel = (payload = heartless) => composeReply(createLocal('m', `http://127.0.0.1:${(ollama.address() as AddressInfo).port}`, 4), payload)

it('plans the argument first and leads the verse with it', async () => {
  requests = []
  answer = (before) => VERSE[before.length]
  const reply = await duel()
  expect(reply.lines).toEqual(VERSE)
  expect(reply.analysis?.plan).toContain('темірді жылытқан')
  expect(reply.quality.passed).toBe(true)
  const lines = requests.filter((r) => r.stream)
  expect(lines[0].messages.at(-1).content).toContain(`Уәж: ${IDEA}`)
  // Слова соперника идут вместе с ходом, который выбрал движок.
  expect(lines[0].messages.at(-2).content).toContain('Мойында да, артықшылыққа айналдыр.')
})
it('does not call a verse good when it misses the jab', async () => {
  // Первые четыре ответа: доводы, пятый и шестой: проверка.
  verdicts = [true, true, true, true, false, false]
  const reply = await duel()
  expect(reply.quality.passed).toBe(false)
  expect(reply.quality.issues.map((i) => i.kind)).toContain('off-point')
})
it('never lets in a name that nobody has mentioned', async () => {
  verdicts = []
  answer = (before, n) => (before.length === 0 && n % 2 ? 'Мұқағали жоқ деп маған таға салма,' : VERSE[before.length])
  expect((await duel()).lines.join(' ')).not.toContain('Мұқағали')
})
