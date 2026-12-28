import { expect, it } from 'vitest'
import { ICONS } from '../components/AchievementBadge.tsx'
import { CHAPTERS, FACTS } from '../data/library.ts'
import { cleanProgress, createBackup, parseBackup, restoreBackup } from './backup.ts'
import { matchEvent } from './match-event.ts'
import { ACHIEVEMENTS, applyEvent, dayKey, EMPTY_PROGRESS, migrate, XP, type Progress, type ProgressEvent } from './progress.ts'
import { levelOf, levelProgress, levelStart, RANKS, rankIndex, rankProgress } from './ranks.ts'

const NOW = new Date(2026, 11, 29, 12).getTime()
const run = (p: Progress, ...events: ProgressEvent[]) => events.reduce((s, e) => applyEvent(s, e, NOW).progress, p)
const win = (id: string, patch = {}): ProgressEvent => ({ type: 'match', id, outcome: 'human', pro: false, rounds: 3, lostRounds: 1, verses: [{ exact: true, fullRhyme: true, total: 60 }], ...patch })

it('climbs levels and seven ranks', () => {
  expect([0, 99, 100, 299, 300, 1000].map(levelOf)).toEqual([1, 1, 2, 2, 3, 5])
  for (let l = 1; l < 60; l++) expect(levelOf(levelStart(l))).toBe(l)
  expect(levelProgress(150)).toMatchObject({ level: 2, into: 50, need: 200 })
  expect(RANKS.map((r) => r.name)).toEqual(['Жас талапкер', 'Өлеңші', 'Жас ақын', 'Шебер ақын', 'Сөз зергері', 'Халық ақыны', 'Айтыс аңызы'])
  expect(RANKS.map((r) => rankIndex(r.from))).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(rankProgress(99999)).toMatchObject({ next: null, share: 1 })
})
it('counts a match once, even when it is opened again or the teacher changes the winner', () => {
  const once = run(EMPTY_PROGRESS, win('a'))
  expect(once.counters).toMatchObject({ matches: 1, wins: 1, verses: 1, exact: 1 })
  expect(once.xp).toBe(XP.match + XP.win + 12)
  expect(applyEvent(once, win('a'), NOW).progress).toBe(once)
  const flipped = run(once, win('a', { outcome: 'ai' }))
  expect(flipped.counters).toMatchObject({ matches: 1, wins: 0, losses: 1 })
  expect(flipped.xp).toBe(once.xp - XP.win)
})
it('breaks the streak on a loss', () => {
  const p = run(EMPTY_PROGRESS, win('a'), win('b'), win('c'), win('d', { outcome: 'ai' }), win('e'))
  expect(p.counters).toMatchObject({ bestStreak: 3, streak: 1 })
  expect(p.achievements['streak-3']).toBe(NOW)
})
it('gives each daily task and the full day once', () => {
  const p = run(EMPTY_PROGRESS, { type: 'daily', task: 'verse' }, { type: 'daily', task: 'verse' }, { type: 'daily', task: 'rhymes' }, { type: 'daily', task: 'finish' })
  expect(p.xp).toBe(XP.daily * 3 + XP.allDaily)
  expect(p.daily[dayKey(NOW)]).toHaveLength(3)
  expect(p.achievements['full-day']).toBeTruthy()
})
it('limits points from school exercises per day', () => {
  let p = EMPTY_PROGRESS
  for (let i = 0; i < 60; i++) p = run(p, { type: 'exercise', skill: 'count', ok: true })
  expect(p.xp).toBe(XP.schoolCap)
  expect(p.counters.exercises).toBe(60)
  expect(run(p, { type: 'exercise', skill: 'count', ok: false })).toBe(p)
})
it('has at least twenty achievements, each reachable and unique', () => {
  expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20)
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
  expect(new Set(ACHIEVEMENTS.map((a) => a.icon)).size).toBe(ACHIEVEMENTS.length)
  expect(ACHIEVEMENTS.filter((a) => !ICONS[a.icon])).toEqual([])
  let p = EMPTY_PROGRESS
  const verses = Array(10).fill({ exact: true, fullRhyme: true, total: 80 })
  for (let i = 0; i < 90; i++) p = run(p, win(`m${i}`, { pro: true, rounds: 10, lostRounds: 0, verses }))
  p = run(p, { type: 'duel', id: 'd', judged: true })
  for (let i = 0; i < 50; i++) p = run(p, { type: 'exercise', skill: 'rhyme', ok: true })
  for (const c of CHAPTERS) p = run(p, { type: 'chapter', id: c.id })
  for (let i = 0; i < 20; i++) p = run(p, { type: 'word', word: `сөз${i}` })
  for (let i = 0; i < 5; i++) p = run(p, { type: 'favorite', verse: { id: `f${i}`, lines: ['а'], author: 'Өзім' } })
  for (let d = 0; d < 10; d++) for (const task of ['verse', 'rhymes', 'finish'] as const) p = applyEvent(p, { type: 'daily', task }, NOW + d * 86_400_000).progress
  expect(ACHIEVEMENTS.filter((a) => !p.achievements[a.id]).map((a) => a.id)).toEqual([])
})
it('toggles favourites and words, and keeps an achievement after that', () => {
  const add: ProgressEvent = { type: 'word', word: 'дала' }
  expect(run(EMPTY_PROGRESS, add).words).toEqual(['дала'])
  expect(run(EMPTY_PROGRESS, add, add).words).toEqual([])
})
it('moves the old statistics over without inventing losses', () => {
  const p = migrate({ played: 5, won: 2, lastId: 'x', lastWon: false }, [{ id: 'y', outcome: 'draw' }, { id: 'z', outcome: 'human' }])
  expect(p.counters).toMatchObject({ matches: 5, wins: 2, draws: 1, losses: 0, unsorted: 2 })
  expect(run(p, win('x', { outcome: 'ai' })).counters).toMatchObject({ matches: 5, losses: 1, unsorted: 1 })
})
it('takes only own verses from a finished match', () => {
  const lines = ['Намысым — найзағайдай жарқылдаған,', 'Қиында қалтырамай, талпындырған.', 'Жеңіс бар, жеңіліс бар айтыста да,', 'Жеңеді арын таза сақтап қалған.']
  const score = { rhyme: 20, rhythm: 20, meaning: 10, wit: 10, answer: 10, total: 70 }
  const e = matchEvent({
    id: 'm', settings: { level: 'pro', style: 'modern', topic: { kind: 'free' }, rounds: 3 }, results: [{ round: 1, human: 70, ai: 60, winner: 'human' }],
    turns: [{ id: 0, side: 'ai', round: 0, lines }, { id: 1, side: 'human', round: 1, lines, score }, { id: 2, side: 'human', round: 2, lines, score, assisted: true }],
  })
  expect(e).toMatchObject({ outcome: 'human', pro: true, lostRounds: 0, verses: [{ exact: true, total: 70 }] })
})

const memory = (data: Record<string, string> = {}) => ({ data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) })
it('exports and imports the progress without loss', () => {
  const p = run(EMPTY_PROGRESS, win('a'), { type: 'word', word: 'дала' }, { type: 'favorite', verse: { id: 'ә', lines: ['бір', 'екі'], author: 'Өзім' } }, { type: 'daily', task: 'verse' }, { type: 'avatar', id: 'sun' })
  const from = memory({ 'aytys.progress.v1': JSON.stringify(p), 'aytys.profile.v1': JSON.stringify({ name: 'Айша', theme: 'light', volume: 0.4, micConsent: true, stats: { played: 1, won: 1, lastId: 'a' } }), 'aytys.match.v2': '{}' })
  const file = JSON.stringify(createBackup(from, new Date(NOW)))
  const to = memory()
  restoreBackup(to, parseBackup(file)!)
  expect(JSON.parse(to.data['aytys.progress.v1'])).toEqual(p)
  expect(JSON.parse(to.data['aytys.profile.v1'])).toMatchObject({ name: 'Айша', theme: 'light', volume: 0.4, micConsent: false })
  expect(to.data['aytys.match.v2']).toBeUndefined()
})
it('refuses a foreign file and cleans a broken one', () => {
  expect(parseBackup('жоқ')).toBeNull()
  expect(parseBackup('{"app":"other"}')).toBeNull()
  expect(parseBackup('{"app":"aytys-ai","version":1,"data":{}}')).toBeNull()
  const dirty = parseBackup(JSON.stringify({ app: 'aytys-ai', version: 1, data: { history: [{ id: 1 }, null, { id: 'a', savedAt: 1, settings: { level: 'god' } }], school: 7, progress: { xp: 'көп', words: [1, 'дала'], achievements: { hack: 5, duel: 5 }, favorites: [{}, null], daily: { x: ['verse'], '2026-12-29': ['verse', 'z'] } } } }))!
  expect(dirty.history).toEqual([])
  expect(dirty.progress).toMatchObject({ xp: 0, words: ['дала'], achievements: { duel: 5 }, favorites: [], daily: { '2026-12-29': ['verse'] } })
  expect(cleanProgress(null)).toEqual(EMPTY_PROGRESS)
})
it('names a source for everything in the library', () => {
  expect(CHAPTERS).toHaveLength(7)
  for (const c of CHAPTERS) {
    expect(c.sources.length).toBeGreaterThan(0)
    expect(c.quiz.options[c.quiz.answer]).toBeTruthy()
  }
  for (const s of [...CHAPTERS.flatMap((c) => c.sources), ...FACTS.map((f) => f.source)]) expect(s.url).toMatch(/^https:\/\//)
})
