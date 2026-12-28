import { ACHIEVEMENTS, DAILY_TASKS, EMPTY_COUNTERS, EMPTY_PROGRESS, type Counters, type DailyTask, type Favorite, type Progress } from './progress.ts'
import { EMPTY, SKILL_KEYS, type Progress as SchoolProgress } from './school.ts'

/** Жетістікті файлға шығару және қайта оқу. Бөтен файл сайтты бұзбауы үшін әр өріс тексеріледі. */
export const BACKUP_KEYS = { profile: 'aytys.profile.v1', history: 'aytys.history.v1', school: 'aytys.school.v1', progress: 'aytys.progress.v1' } as const
export interface Backup { app: 'aytys-ai'; version: 1; savedAt: string; data: Partial<Record<keyof typeof BACKUP_KEYS, unknown>> }

type Json = Record<string, unknown>
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')
const natural = (v: unknown, max = 10_000_000) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0)
const strings = (v: unknown, limit: number, max = 200) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= max))].slice(0, limit) : [])
const entries = (v: unknown) => (isObject(v) ? Object.entries(v).filter(([k]) => k !== '__proto__') : [])

export function cleanProgress(raw: unknown): Progress {
  if (!isObject(raw)) return EMPTY_PROGRESS
  const counters = isObject(raw.counters) ? raw.counters : {}
  const known = new Set(ACHIEVEMENTS.map((a) => a.id))
  const favorites = (Array.isArray(raw.favorites) ? raw.favorites : []).filter(isObject).map((f): Favorite => ({ id: text(f.id, 600), lines: strings(f.lines, 4), author: text(f.author, 40), at: natural(f.at, 1e14) }))
  const school = isObject(raw.school) ? raw.school : {}
  return {
    xp: natural(raw.xp),
    avatar: text(raw.avatar, 20) || EMPTY_PROGRESS.avatar,
    counters: Object.fromEntries(Object.keys(EMPTY_COUNTERS).map((k) => [k, natural(counters[k])])) as unknown as Counters,
    matches: Object.fromEntries(entries(raw.matches).filter(([, v]) => ['human', 'ai', 'draw', 'old'].includes(v as string))) as Progress['matches'],
    duels: strings(raw.duels, 100),
    achievements: Object.fromEntries(entries(raw.achievements).filter(([k, v]) => known.has(k) && natural(v, 1e14) > 0).map(([k, v]) => [k, natural(v, 1e14)])),
    favorites: favorites.filter((f) => f.id && f.lines.length).slice(0, 200),
    words: strings(raw.words, 500, 40),
    daily: Object.fromEntries(entries(raw.daily).filter(([k]) => /^\d{4}-\d\d-\d\d$/.test(k)).map(([k, v]) => [k, strings(v, 3).filter((t) => DAILY_TASKS.includes(t as DailyTask))])) as Progress['daily'],
    read: strings(raw.read, 50, 40),
    school: { day: text(school.day, 10), xp: natural(school.xp, 1000) },
  }
}

function cleanSchool(raw: unknown): SchoolProgress {
  const source = isObject(raw) ? raw : {}
  return Object.fromEntries(SKILL_KEYS.map((k) => {
    const p = source[k]
    if (!isObject(p)) return [k, EMPTY[k]]
    const tries = natural(p.tries)
    return [k, { tries, right: Math.min(tries, natural(p.right)), recent: Array.isArray(p.recent) ? p.recent.filter((x) => typeof x === 'boolean').slice(-10) : [] }]
  })) as unknown as SchoolProgress
}

function cleanProfile(raw: unknown) {
  const p = isObject(raw) ? raw : {}
  const stats = isObject(p.stats) ? p.stats : {}
  const played = natural(stats.played)
  const flag = (key: string, fallback: boolean) => (typeof p[key] === 'boolean' ? p[key] : fallback)
  return {
    name: text(p.name, 24),
    sound: flag('sound', true), effects: flag('effects', true), voice: flag('voice', true),
    theme: p.theme === 'light' ? 'light' : 'dark',
    volume: typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1 ? p.volume : 0.7,
    // Микрофонға келісім құрылғыға байланысты: файлмен бірге көшпейді.
    micConsent: false,
    stats: { played, won: Math.min(played, natural(stats.won)), lastId: text(stats.lastId, 80) || null, ...(typeof stats.lastWon === 'boolean' ? { lastWon: stats.lastWon } : {}) },
  }
}

const LEVELS = ['basic', 'medium', 'pro']
const STYLES = ['traditional', 'modern', 'humorous']
const TOPICS = ['dala', 'mahabbat', 'til', 'zhastar', 'dombyra', 'ai', 'dostyq', 'bilim', 'uaqyt', 'namys']
const topicOk = (t: unknown) => isObject(t) && (t.kind === 'free' || (t.kind === 'topic' && TOPICS.includes(t.id as string)) || (t.kind === 'custom' && typeof t.text === 'string'))
const scoreOk = (s: unknown) => isObject(s) && typeof s.total === 'number'
const turnOk = (t: unknown) => isObject(t) && typeof t.id === 'number' && typeof t.round === 'number' && (t.side === 'human' || t.side === 'ai')
  && Array.isArray(t.lines) && t.lines.length > 0 && t.lines.every((l) => typeof l === 'string') && (t.score === undefined || scoreOk(t.score))
const resultOk = (r: unknown) => isObject(r) && typeof r.round === 'number' && typeof r.human === 'number' && typeof r.ai === 'number' && ['human', 'ai', 'draw'].includes(r.winner as string)
const cleanHistory = (raw: unknown) => (Array.isArray(raw) ? raw : []).filter((m) => isObject(m) && typeof m.id === 'string' && typeof m.savedAt === 'number'
  && isObject(m.settings) && LEVELS.includes(m.settings.level as string) && STYLES.includes(m.settings.style as string) && topicOk(m.settings.topic) && typeof m.settings.rounds === 'number'
  && Array.isArray(m.turns) && m.turns.every(turnOk) && Array.isArray(m.results) && m.results.every(resultOk)).slice(0, 30)

type Store = Pick<Storage, 'getItem' | 'setItem'>
export function createBackup(store: Store, now: Date): Backup {
  const data: Backup['data'] = {}
  for (const [name, key] of Object.entries(BACKUP_KEYS)) {
    const raw = store.getItem(key)
    if (raw) data[name as keyof typeof BACKUP_KEYS] = JSON.parse(raw)
  }
  return { app: 'aytys-ai', version: 1, savedAt: now.toISOString(), data }
}

/** Жарамсыз файл болса, null. Дұрыс болса, тазартылған деректер қайтады. */
export function parseBackup(source: string): Record<keyof typeof BACKUP_KEYS, unknown> | null {
  let raw: unknown
  try {
    raw = JSON.parse(source)
  } catch {
    return null
  }
  if (!isObject(raw) || raw.app !== 'aytys-ai' || raw.version !== 1 || !isObject(raw.data) || !isObject(raw.data.progress)) return null
  const { data } = raw
  return { profile: cleanProfile(data.profile), history: cleanHistory(data.history), school: cleanSchool(data.school), progress: cleanProgress(data.progress) }
}
export function restoreBackup(store: Store, clean: Record<keyof typeof BACKUP_KEYS, unknown>) {
  for (const [name, key] of Object.entries(BACKUP_KEYS)) store.setItem(key, JSON.stringify(clean[name as keyof typeof BACKUP_KEYS]))
}
