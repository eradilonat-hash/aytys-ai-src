/** Тәжірибе ұпайы, деңгей және дәреже. Таза функциялар. */
export const RANKS = [
  { name: 'Жас талапкер', from: 0, note: 'Алғашқы қадам: құлағыңды ұйқасқа үйрет.' },
  { name: 'Өлеңші', from: 300, note: 'Буынды санап, шумақ құрай бастадың.' },
  { name: 'Жас ақын', from: 1000, note: 'Айтысқа шығып, сөз қайтара аласың.' },
  { name: 'Шебер ақын', from: 2800, note: 'Өлшемің берік, ұйқасың таза.' },
  { name: 'Сөз зергері', from: 6500, note: 'Әр сөзді орнымен қоясың.' },
  { name: 'Халық ақыны', from: 12000, note: 'Ойындағы дәреже: көп еңбектің белгісі.' },
  { name: 'Айтыс аңызы', from: 20000, note: 'Осы аренаның ең биік дәрежесі.' },
] as const

export const rankIndex = (xp: number) => RANKS.reduce((top, r, i) => (xp >= r.from ? i : top), 0)

/** Келесі дәрежеге дейінгі жол, 0..1. */
export function rankProgress(xp: number) {
  const at = rankIndex(xp)
  const next = RANKS[at + 1]
  return { at, next: next ?? null, left: next ? next.from - xp : 0, share: next ? (xp - RANKS[at].from) / (next.from - RANKS[at].from) : 1 }
}

/** n-деңгейге 50·n·(n−1) ұпай керек: 0, 100, 300, 600, 1000... */
export const levelStart = (level: number) => 50 * level * (level - 1)
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2)
export function levelProgress(xp: number) {
  const level = levelOf(xp)
  const start = levelStart(level)
  const end = levelStart(level + 1)
  return { level, into: xp - start, need: end - start, share: (xp - start) / (end - start) }
}
