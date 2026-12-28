import type { Side } from './match.ts'
import { rankIndex } from './ranks.ts'
import type { Skill } from './school.ts'

/** Ойыншының жолы: оқиға келеді, ұпай мен жетістік шығады. Таза функциялар, уақыт сырттан беріледі. */
export type Outcome = Side | 'draw'
export type DailyTask = 'verse' | 'rhymes' | 'finish'
export const DAILY_TASKS: DailyTask[] = ['verse', 'rhymes', 'finish']

/** Адамның өзі шығарған бір шумағы туралы өлшеуіштің дерегі. */
export interface VerseFacts { exact: boolean; fullRhyme: boolean; total: number }

export interface Favorite { id: string; lines: string[]; author: string; at: number }

export interface Counters {
  matches: number; wins: number; losses: number; draws: number
  /** Ескі нұсқада ойналған, жеңіліс пе, тең бе — жазылмаған айтыстар. */
  unsorted: number
  streak: number; bestStreak: number
  verses: number; exact: number; fullRhyme: number; bestVerse: number
  proWins: number; longMatches: number; sweeps: number
  duels: number; judged: number
  exercises: number; daily: number; fullDays: number
}

export interface Progress {
  xp: number
  avatar: string
  counters: Counters
  /** Есепке алынған айтыстар: қайта ашылса, екінші рет саналмайды. */
  matches: Record<string, Outcome | 'old'>
  duels: string[]
  achievements: Record<string, number>
  favorites: Favorite[]
  words: string[]
  /** Күн → орындалған тапсырмалар. */
  daily: Record<string, DailyTask[]>
  read: string[]
  /** Мектепте бүгін алынған ұпай: шексіз жинауға болмайды. */
  school: { day: string; xp: number }
}

export const XP = { match: 40, win: 60, draw: 20, duel: 30, exercise: 5, compose: 15, schoolCap: 100, daily: 40, allDaily: 30, chapter: 20 }
/** Өз шумағының ұпайына қарай: 0..20. */
export const verseXp = (total: number) => Math.round(total / 5)

export const EMPTY_COUNTERS: Counters = {
  matches: 0, wins: 0, losses: 0, draws: 0, unsorted: 0, streak: 0, bestStreak: 0, verses: 0, exact: 0, fullRhyme: 0, bestVerse: 0,
  proWins: 0, longMatches: 0, sweeps: 0, duels: 0, judged: 0, exercises: 0, daily: 0, fullDays: 0,
}
export const EMPTY_PROGRESS: Progress = {
  xp: 0, avatar: 'dombyra', counters: EMPTY_COUNTERS, matches: {}, duels: [], achievements: {}, favorites: [], words: [], daily: {}, read: [], school: { day: '', xp: 0 },
}

export type ProgressEvent =
  | { type: 'match'; id: string; outcome: Outcome; pro: boolean; rounds: number; lostRounds: number; verses: VerseFacts[] }
  | { type: 'duel'; id: string; judged: boolean }
  | { type: 'exercise'; skill: Skill; ok: boolean }
  | { type: 'daily'; task: DailyTask }
  | { type: 'chapter'; id: string }
  | { type: 'favorite'; verse: Omit<Favorite, 'at'> }
  | { type: 'word'; word: string }
  | { type: 'avatar'; id: string }

export interface Award { xp: number; achievements: string[]; rank: number | null }

export interface Achievement {
  id: string
  name: string
  how: string
  group: 'arena' | 'verse' | 'learn' | 'path'
  icon: string
  /** Қанша жиналды және қанша керек. */
  value: (p: Progress) => number
  goal: number
}

const count = (key: keyof Counters) => (p: Progress) => p.counters[key]
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-match', name: 'Тұсаукесер', how: 'Алғашқы айтысыңды соңына дейін өткіз.', group: 'arena', icon: 'footprints', value: count('matches'), goal: 1 },
  { id: 'first-win', name: 'Алғашқы жеңіс', how: 'AI ақынды бір рет жең.', group: 'arena', icon: 'trophy', value: count('wins'), goal: 1 },
  { id: 'ten-wins', name: 'Жүлдегер', how: 'AI ақынды он рет жең.', group: 'arena', icon: 'medal', value: count('wins'), goal: 10 },
  { id: 'streak-3', name: 'Екпін', how: 'Қатарынан үш айтыста жең.', group: 'arena', icon: 'flame', value: count('bestStreak'), goal: 3 },
  { id: 'pro-win', name: 'Кәсіби деңгей', how: 'Кәсіби деңгейдегі ақынды жең.', group: 'arena', icon: 'crown', value: count('proWins'), goal: 1 },
  { id: 'sweep', name: 'Таза жеңіс', how: 'Бір раунд та бермей жең.', group: 'arena', icon: 'shield', value: count('sweeps'), goal: 1 },
  { id: 'long-match', name: 'Төзімді ақын', how: 'Он раундтық айтысты аяқта.', group: 'arena', icon: 'mountain', value: count('longMatches'), goal: 1 },
  { id: 'veteran', name: 'Арена тарланы', how: 'Жиырма бес айтыс өткіз.', group: 'arena', icon: 'swords', value: count('matches'), goal: 25 },
  { id: 'duel', name: 'Бетпе-бет', how: 'Досыңмен бір құрылғыда айтыс.', group: 'arena', icon: 'users', value: count('duels'), goal: 1 },
  { id: 'judge', name: 'Әділ қазы', how: 'Қолмен төрелік етілген айтыс өткіз.', group: 'arena', icon: 'scale', value: count('judged'), goal: 1 },

  { id: 'exact', name: 'Он бір буын', how: 'Аренада төрт тармағы да 11 буындық шумақ айт.', group: 'verse', icon: 'ruler', value: count('exact'), goal: 1 },
  { id: 'exact-20', name: 'Өлшем шебері', how: 'Аренада 11 буындық жиырма шумақ айт.', group: 'verse', icon: 'metronome', value: count('exact'), goal: 20 },
  { id: 'rhyme-10', name: 'Ұйқас ұстасы', how: 'Аренада толық ұйқасқан он шумақ айт.', group: 'verse', icon: 'link', value: count('fullRhyme'), goal: 10 },
  { id: 'verse-75', name: 'Жауһар шумақ', how: 'Бір шумаққа 75 ұпай не одан көп ал.', group: 'verse', icon: 'gem', value: count('bestVerse'), goal: 75 },
  { id: 'verses-50', name: 'Елу шумақ', how: 'Аренада өзің шығарған елу шумақ айт.', group: 'verse', icon: 'feather', value: count('verses'), goal: 50 },
  { id: 'favorites', name: 'Жыр жинағы', how: 'Бес шумақты таңдаулыға сақта.', group: 'verse', icon: 'heart', value: (p) => p.favorites.length, goal: 5 },

  { id: 'school-1', name: 'Мектеп табалдырығы', how: 'Мектептегі бір жаттығуды дұрыс орында.', group: 'learn', icon: 'school', value: count('exercises'), goal: 1 },
  { id: 'school-50', name: 'Ізденгіш шәкірт', how: 'Мектепте елу дұрыс жауап бер.', group: 'learn', icon: 'pencil', value: count('exercises'), goal: 50 },
  { id: 'chapter', name: 'Тарихқа үңілу', how: 'Кітапхананың бір тарауының сұрағына дұрыс жауап бер.', group: 'learn', icon: 'book', value: (p) => p.read.length, goal: 1 },
  { id: 'library', name: 'Айтыс білгірі', how: 'Кітапхананың жеті тарауын да аяқта.', group: 'learn', icon: 'library', value: (p) => p.read.length, goal: 7 },
  { id: 'words-20', name: 'Сөз қазынасы', how: 'Сөздіктен жиырма сөз сақта.', group: 'learn', icon: 'bookmark', value: (p) => p.words.length, goal: 20 },

  { id: 'daily', name: 'Күннің ісі', how: 'Бір күндік тапсырманы орында.', group: 'path', icon: 'sunrise', value: count('daily'), goal: 1 },
  { id: 'full-day', name: 'Толық күн', how: 'Бір күннің үш тапсырмасын да орында.', group: 'path', icon: 'calendar', value: count('fullDays'), goal: 1 },
  { id: 'daily-30', name: 'Табандылық', how: 'Отыз күндік тапсырма орында.', group: 'path', icon: 'mountain-sun', value: count('daily'), goal: 30 },
  { id: 'rank-3', name: 'Жас ақын атағы', how: '«Жас ақын» дәрежесіне жет.', group: 'path', icon: 'star', value: (p) => p.xp, goal: 1000 },
  { id: 'rank-7', name: 'Аңызға айналу', how: '«Айтыс аңызы» дәрежесіне жет.', group: 'path', icon: 'sparkles', value: (p) => p.xp, goal: 20000 },
]
export const GROUPS: Record<Achievement['group'], string> = { arena: 'Арена', verse: 'Шумақ', learn: 'Білім', path: 'Жол' }

export const dayKey = (time: number) => {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const FAVORITES_LIMIT = 200
const WORDS_LIMIT = 500
const OUTCOME_KEY = { human: 'wins', ai: 'losses', draw: 'draws' } as const
const outcomeXp = (o: Outcome) => (o === 'human' ? XP.win : o === 'draw' ? XP.draw : 0)

/** Бір айтысты бір-ақ рет есептейді; ұстаз бағаны өзгертсе, тек нәтиже ауысады. */
function addMatch(p: Progress, e: Extract<ProgressEvent, { type: 'match' }>): Progress {
  const before = p.matches[e.id]
  if (before === e.outcome) return p
  const c = { ...p.counters }
  const matches = { ...p.matches, [e.id]: e.outcome }
  if (before === 'old') {
    c.unsorted = Math.max(0, c.unsorted - 1)
    c[OUTCOME_KEY[e.outcome]]++
    return { ...p, counters: c, matches }
  }
  if (before) {
    c[OUTCOME_KEY[before]] = Math.max(0, c[OUTCOME_KEY[before]] - 1)
    c[OUTCOME_KEY[e.outcome]]++
    return { ...p, counters: c, matches, xp: Math.max(0, p.xp + outcomeXp(e.outcome) - outcomeXp(before)) }
  }
  c.matches++
  c[OUTCOME_KEY[e.outcome]]++
  c.streak = e.outcome === 'human' ? c.streak + 1 : 0
  c.bestStreak = Math.max(c.bestStreak, c.streak)
  if (e.outcome === 'human' && e.pro) c.proWins++
  if (e.outcome === 'human' && e.lostRounds === 0) c.sweeps++
  if (e.rounds >= 10) c.longMatches++
  c.verses += e.verses.length
  c.exact += e.verses.filter((v) => v.exact).length
  c.fullRhyme += e.verses.filter((v) => v.fullRhyme).length
  c.bestVerse = Math.max(c.bestVerse, ...e.verses.map((v) => v.total))
  return { ...p, counters: c, matches, xp: p.xp + XP.match + outcomeXp(e.outcome) + e.verses.reduce((sum, v) => sum + verseXp(v.total), 0) }
}

function step(p: Progress, e: ProgressEvent, now: number): Progress {
  const today = dayKey(now)
  switch (e.type) {
    case 'match': return addMatch(p, e)
    case 'duel': {
      if (p.duels.includes(e.id)) return p
      return { ...p, xp: p.xp + XP.duel, duels: [...p.duels, e.id].slice(-100), counters: { ...p.counters, duels: p.counters.duels + 1, judged: p.counters.judged + (e.judged ? 1 : 0) } }
    }
    case 'exercise': {
      if (!e.ok) return p
      const used = p.school.day === today ? p.school.xp : 0
      const gain = Math.min(e.skill === 'compose' ? XP.compose : XP.exercise, XP.schoolCap - used)
      return { ...p, xp: p.xp + gain, school: { day: today, xp: used + gain }, counters: { ...p.counters, exercises: p.counters.exercises + 1 } }
    }
    case 'daily': {
      const done = p.daily[today] ?? []
      if (done.includes(e.task)) return p
      const list = [...done, e.task]
      const full = list.length === DAILY_TASKS.length
      return { ...p, xp: p.xp + XP.daily + (full ? XP.allDaily : 0), daily: { ...p.daily, [today]: list }, counters: { ...p.counters, daily: p.counters.daily + 1, fullDays: p.counters.fullDays + (full ? 1 : 0) } }
    }
    case 'chapter': return p.read.includes(e.id) ? p : { ...p, read: [...p.read, e.id], xp: p.xp + XP.chapter }
    case 'favorite': {
      const { verse } = e
      if (p.favorites.some((f) => f.id === verse.id)) return { ...p, favorites: p.favorites.filter((f) => f.id !== verse.id) }
      return { ...p, favorites: [{ ...verse, at: now }, ...p.favorites].slice(0, FAVORITES_LIMIT) }
    }
    case 'word': return { ...p, words: p.words.includes(e.word) ? p.words.filter((w) => w !== e.word) : [e.word, ...p.words].slice(0, WORDS_LIMIT) }
    case 'avatar': return { ...p, avatar: e.id }
  }
}

/** Алынған жетістік қайтарылмайды, сондықтан тек жаңасы іздеп табылады. */
export function unlock(p: Progress, now: number): { progress: Progress; fresh: string[] } {
  const fresh = ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.value(p) >= a.goal).map((a) => a.id)
  return fresh.length ? { progress: { ...p, achievements: { ...p.achievements, ...Object.fromEntries(fresh.map((id) => [id, now])) } }, fresh } : { progress: p, fresh }
}

export function applyEvent(before: Progress, event: ProgressEvent, now: number): { progress: Progress; award: Award } {
  const { progress, fresh } = unlock(step(before, event, now), now)
  const rank = rankIndex(progress.xp)
  return { progress, award: { xp: progress.xp - before.xp, achievements: fresh, rank: rank > rankIndex(before.xp) ? rank : null } }
}

/** Бұрынғы нұсқаның есебі: ойнаған саны мен жеңісі сақталады, жоқ дерек ойдан қосылмайды. */
export function migrate(stats: { played: number; won: number; lastId: string | null; lastWon?: boolean }, history: { id: string; outcome: Outcome }[] = []): Progress {
  const won = Math.min(stats.won, stats.played)
  const counters = { ...EMPTY_COUNTERS, matches: stats.played, wins: won, unsorted: stats.played - won }
  const matches: Progress['matches'] = stats.lastId ? { [stats.lastId]: stats.lastWon ? 'human' : 'old' } : {}
  // Сақталған айтыстардың нәтижесі белгілі: жеңіліс пе, тең бе — солардан алынады.
  for (const { id, outcome } of history) {
    if (matches[id] === 'human') continue
    matches[id] = outcome
    if (outcome !== 'human' && counters.unsorted > 0) {
      counters.unsorted--
      counters[OUTCOME_KEY[outcome]]++
    }
  }
  return { ...EMPTY_PROGRESS, xp: stats.played * XP.match + won * XP.win, counters, matches }
}
