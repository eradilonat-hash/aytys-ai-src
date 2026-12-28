const MINUTE = 60_000

/** Защита от чужих расходов: предел в минуту на адрес и в сутки на весь сайт. Считается в памяти процесса. */
export function createLimiter(perMinute: number, perDay: () => number) {
  const recent = new Map<string, number[]>()
  let day = ''
  let total = 0

  const turnDay = (now: number) => {
    const today = new Date(now).toISOString().slice(0, 10)
    if (today !== day) [day, total] = [today, 0]
  }
  /** Дополнительный вызов модели внутри хода: правка строк тоже расходует суточный предел. */
  const spend = (now = Date.now()) => {
    turnDay(now)
    if (total >= perDay()) return false
    total++
    return true
  }

  const allow = (address: string, now = Date.now()): 'ok' | 'minute' | 'day' => {
    turnDay(now)
    if (total >= perDay()) return 'day'
    const hits = (recent.get(address) ?? []).filter((time) => now - time < MINUTE)
    if (hits.length >= perMinute) return 'minute'
    recent.set(address, [...hits, now])
    if (recent.size > 5000) for (const [key, times] of recent) if (now - times.at(-1)! > MINUTE) recent.delete(key)
    total++
    return 'ok'
  }
  return Object.assign(allow, { spend })
}
