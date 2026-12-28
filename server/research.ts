import { mkdirSync, writeFileSync } from 'node:fs'
import { criteriaOf, readRatings, readRuns, summarise } from './benchmark.service.ts'

/**
 * npm run research: собирает страницу «Зерттеу» из настоящего прогона и его слепых оценок.
 * Ничего не дописывается руками: нет прогона или оценок, нет и страницы.
 */
const SYSTEMS = ['local', 'aytys-old', 'aytys']
const run = readRuns().filter((r) => r.tasks.length >= 50 && SYSTEMS.every((s) => r.items.some((i) => i.system === s))).at(-1)
if (!run) throw new Error('Нет прогона с 50 заданиями и тремя участниками.')
const keys = criteriaOf(run)
const ratings = readRatings().filter((r) => r.run === run.id)
const ai = ratings.filter((r) => r.kind === 'ai')
if (ai.length < run.items.filter((i) => i.lines).length) throw new Error('Оценены не все ответы.')

const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
const round = (n: number) => Math.round(n * 10) / 10
const total = (task: string, system: string) => {
  const item = run.items.find((i) => i.task === task && i.system === system)
  const rating = ai.find((r) => r.item === item?.id)
  return rating ? keys.reduce((sum, k) => sum + (rating.scores[k] ?? 0), 0) : null
}
let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Разница на одних и тех же заданиях и её 95-процентный интервал (бутстрап). */
function compare(a: string, b: string) {
  const gaps = run!.tasks.flatMap((t) => {
    const [x, y] = [total(t.id, a), total(t.id, b)]
    return x === null || y === null ? [] : [x - y]
  })
  const means = Array.from({ length: 4000 }, () => average(gaps.map(() => gaps[Math.floor(random() * gaps.length)]))).sort((x, y) => x - y)
  return { a, b, gap: round(average(gaps)), low: round(means[100]), high: round(means[3900]), better: gaps.filter((g) => g > 0).length, worse: gaps.filter((g) => g < 0).length }
}
const categories = [...new Set(run.tasks.map((t) => t.category))]
const data = {
  createdAt: run.createdAt, tasks: run.tasks.length, answers: run.items.filter((i) => i.lines).length, max: keys.length * 20, humanRatings: ratings.length - ai.length,
  systems: SYSTEMS.map((system) => {
    const s = summarise(run, ratings).find((x) => x.system === system)!
    return {
      system, total: s.ai.total, criteria: s.ai.criteria, rhyme: s.autoRhyme, rhythm: s.autoRhythm, exact: s.exact, seconds: s.seconds, median: s.median, first: s.first, failed: s.failed,
      categories: Object.fromEntries(categories.map((c) => [c, round(average(run.tasks.filter((t) => t.category === c).map((t) => total(t.id, system)).filter((x) => x !== null)))])),
    }
  }),
  categories: Object.fromEntries(categories.map((c) => [c, run.tasks.filter((t) => t.category === c).length])),
  comparisons: [compare('aytys', 'local'), compare('aytys', 'aytys-old')],
}
mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/research.json', `${JSON.stringify(data, null, 1)}\n`)
console.log(JSON.stringify(data.systems.map((s) => [s.system, s.total])), JSON.stringify(data.comparisons))
