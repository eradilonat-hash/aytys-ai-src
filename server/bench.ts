import { readFileSync, writeFileSync } from 'node:fs'
import { blindItems, judgeRun, measureLines, readRuns, readTasks, runBenchmark, saveRatings, saveRun, summarise, type Rating } from './benchmark.service.ts'
import { availablePoets, getPoet } from './provider.ts'

/**
 * npm run bench                 60 контрольных заданий версии 2.0
 * npm run bench -- v1           56 заданий версии 1
 * npm run bench -- 10           только первые 10
 * npm run bench -- dev          восемь заданий для настройки
 * npm run bench -- dev2         14 заданий для настройки 2.1: вопросы, свет и заряд, длинный разговор
 * npm run bench -- resume       продолжить прерванный прогон
 * npm run bench -- judge gemini оценка последнего прогона независимой моделью
 * npm run bench -- export f     ответы без имён в файл
 * npm run bench -- import f     оценки ИИ из файла
 */
const [command, arg] = process.argv.slice(2)
const fail = (text: string): never => {
  console.error(text)
  process.exit(1)
}
const last = () => readRuns().at(-1) ?? fail('Ещё не было ни одного прогона.')

if (command === 'export') {
  const run = last()
  writeFileSync(arg, JSON.stringify(blindItems(run).map((i) => ({ ...i, opponent: run.tasks.find((t) => t.id === i.task)!.opponent, history: run.tasks.find((t) => t.id === i.task)!.history })), null, 1))
} else if (command === 'import') {
  const run = last()
  const list = JSON.parse(readFileSync(arg, 'utf8')) as Omit<Rating, 'run' | 'kind'>[]
  saveRatings(list.map((r) => ({ ...r, run: run.id, kind: 'ai' })))
  console.log(`Оценок: ${list.length}`)
} else if (command === 'judge') {
  const judge = availablePoets().find(({ poet }) => poet.name === arg && poet.name !== 'local')
  if (!judge || judge.poet.name === 'local') fail('Судьёй может быть gemini, claude или gpt, если их ключ есть в .env.')
  else await judgeRun(last(), judge.poet, judge.model, (rating) => saveRatings([rating])).catch((e: Error) => fail(`Судья недоступен: ${e.message}`))
} else {
  const names = availablePoets().map(({ poet, model }) => `${poet.name} (${model})`)
  if (!names.length && !getPoet()) fail('Нет ни одной модели. Впишите ключи в .env или задайте AQYN_PROVIDER=local.')
  console.log(`Модели напрямую: ${names.join(', ') || 'нет'}. AYTYS Engine: ${getPoet()?.name ?? 'выключен'}.`)
  const unfinished = command === 'resume' ? last() : undefined
  const tasks = unfinished?.tasks ?? (command === 'dev' ? readTasks('bench-tasks.json') : command === 'dev2' ? readTasks('bench-tasks-dev2.json') : command === 'v1' ? readTasks() : readTasks('bench-tasks-60.json').slice(0, Number(command) || Infinity))
  const run = await runBenchmark(tasks, (item, current) => {
    const auto = item.lines && measureLines(item.lines)
    console.log(`${item.task} / ${item.system}: ${auto ? `рифма ${auto.rhyme}, ритм ${auto.rhythm}, строк в размере ${auto.exact}, ${(item.ms / 1000).toFixed(0)} с\n  ${item.lines!.join('\n  ')}` : `ошибка: ${item.error}`}`)
    // После каждого ответа: прерванный прогон не пропадает.
    if (current.items.length) saveRun(current)
  }, unfinished)
  console.table(summarise(run, []).map(({ system, answers, failed, accepted, autoRhyme, autoRhythm, exact, first, seconds, median, calls, plans }) => ({ system, answers, failed, accepted, autoRhyme, autoRhythm, exact, first, seconds, median, calls, plans })))
  for (const { system, model, reason } of run.unavailable) console.log(`НЕДОСТУПНА ${system} (${model}): ${reason}`)
}
