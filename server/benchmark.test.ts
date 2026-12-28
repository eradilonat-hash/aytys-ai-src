import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { compareExperts, handleBench, readTasks, runBenchmark, saveRun, summarise, type Run } from './benchmark.service.ts'
import { findProverbs, readKnowledge } from './cultural-knowledge.service.ts'

const dir = mkdtempSync(join(tmpdir(), 'aytys-bench-'))
const app = createServer((req, res) => void handleBench(req, res))
let url = ''
const task = { id: 't', category: 'jab', topic: '', style: 'modern' as const, opponent: ['а', 'б'] }
const item = (id: string, system: string) => ({ id, task: 't', system, model: `${system}-model`, lines: ['а', 'б', 'в', 'г'], error: null, ms: 1000, calls: 1, })
const run: Run = { id: 'r', createdAt: '2026', tasks: [task], items: [item('b', 'gemini'), item('a', 'aytys')], unavailable: [] }
const scores = { rhyme: 10, rhythm: 10, meaning: 10, wit: 10, naturalness: 10 }
const rate = (body: object) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

beforeAll(async () => {
  vi.stubEnv('AQYN_ENV_FILE', 'no-such-file')
  vi.stubEnv('BENCH_DIR', dir)
  vi.stubEnv('AYTYS_BENCH', '1')
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done))
  url = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
})
afterAll(() => {
  app.close()
  rmSync(dir, { recursive: true })
  vi.unstubAllEnvs()
})

it('is blind for the expert and reveals names only in the summary', async () => {
  expect(await (await fetch(url)).json()).toEqual({ run: null })
  saveRun(run)
  expect(await (await fetch(url)).text()).not.toMatch(/gemini|aytys/)
  expect((await rate({ run: 'r', item: 'a', expert: 'Ұстаз', scores })).status).toBe(200)
  expect((await rate({ run: 'r', item: 'a', expert: 'Ұстаз', scores: { ...scores, wit: 20 } })).status).toBe(200)
  const { systems } = await (await fetch(`${url}/summary`)).json() as { systems: { system: string; human: { ratings: number; total: number | null } }[] }
  expect(systems.map(({ system, human }) => [system, human.ratings, human.total])).toEqual([['gemini', 0, null], ['aytys', 1, 60]])
})
it('rejects bad ratings and is closed by default', async () => {
  expect((await rate({ run: 'r', item: 'zzz', expert: 'Ұстаз', scores })).status).toBe(400)
  expect((await rate({ run: 'r', item: 'a', expert: 'Ұстаз', scores: { ...scores, wit: 21 } })).status).toBe(400)
  vi.stubEnv('AYTYS_BENCH', '')
  expect((await fetch(url)).status).toBe(404)
  vi.stubEnv('AYTYS_BENCH', '1')
})
it('has valid tasks and a sourced knowledge base', () => {
  expect(new Set(readTasks().map((t) => t.id)).size).toBeGreaterThanOrEqual(8)
  const { entries, errors } = readKnowledge()
  expect(errors).toEqual([])
  expect(entries.every((e) => e.rights === 'own' || e.source.url)).toBe(true)
})
it('offers proverbs only when they fit', () => {
  expect(findProverbs(['Туған жерім, елім менің'], ['dala']).length).toBeGreaterThan(0)
  expect(findProverbs(['Телефоным қызып кетті'], [])).toEqual([])
})
it('keeps human and AI opinions apart and measures how far experts agree', () => {
  const rating = (expert: string, item: string, wit: number, kind: 'human' | 'ai' = 'human') => ({ run: 'r', item, expert, scores: { ...scores, wit }, comment: '', kind })
  const ratings = [rating('Бірінші', 'a', 10), rating('Екінші', 'a', 16), rating('ИИ', 'a', 0, 'ai'), rating('ИИ', 'b', 2, 'ai')]
  const aytys = summarise(run, ratings).find((s) => s.system === 'aytys')!
  expect([aytys.human.total, aytys.human.experts, aytys.ai.total]).toEqual([53, 2, 40])
  expect(compareExperts(run, ratings).pairs[0]).toMatchObject({ a: 'Бірінші', b: 'Екінші', shared: 1, difference: 6, correlation: null })
})
it('has an independent set of at least 50 tasks in eight categories', () => {
  const tasks = readTasks()
  const tuning = new Set(readTasks('bench-tasks.json').flatMap((t) => t.opponent))
  expect(tasks.length).toBeGreaterThanOrEqual(50)
  expect(new Set(tasks.map((t) => t.category)).size).toBe(8)
  expect(tasks.some((t) => t.opponent.some((l) => tuning.has(l)))).toBe(false)
})
it('records a refused model as unavailable instead of inventing an answer', async () => {
  const google = createServer((_, res) => void res.writeHead(403).end(JSON.stringify({ error: { message: 'free tier is not available' } })))
  await new Promise<void>((done) => google.listen(0, '127.0.0.1', done))
  vi.stubEnv('AQYN_PROVIDER', 'gemini')
  vi.stubEnv('GEMINI_API_KEY', 'k')
  vi.stubEnv('GEMINI_BASE_URL', `http://127.0.0.1:${(google.address() as AddressInfo).port}`)
  const result = await runBenchmark([task, { ...task, id: 't2' }])
  // Продолжение не обращается к закрытой модели и не переделывает готовое.
  expect(await runBenchmark([task], undefined, { ...run, unavailable: result.unavailable })).toMatchObject({ id: 'r', items: run.items })
  google.close()
  expect(result.items).toEqual([])
  expect(result.unavailable.map((u) => u.system)).toEqual(['gemini', 'aytys'])
  expect(result.unavailable[0].reason).toContain('free tier is not available')
})
