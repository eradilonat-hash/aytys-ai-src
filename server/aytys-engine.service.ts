import { analyseRhyme, analyseRhythm, lineRhyme, validatePoem, type Issue } from '../src/engine/poetry-validator.service.ts'
import { buildContext, findRepetition, type BattleContext } from '../src/engine/battle-context.service.ts'
import type { Level } from '../src/data/verses.ts'
import { countSyllables } from '../src/engine/kazakh-phonetics.ts'
import { factIssues } from './facts.service.ts'
import { IDEA_MARK, ideaLead, KNOWN, localPrompt, localTalk, readLines, SHOTS } from './local.ts'
import { PoetError, toLines, type ChatPoet, type LocalPoet, type Message, type Poet } from './poet.ts'
import { describeTurn, SYSTEM } from './prompt.ts'
import { carries, parrots, planMove, relevanceQuestion, replyIssues, scoreIdea, trimIdea, unfinished, type Plan } from './reasoning.service.ts'
import { draftSchema, type AqynPayload } from './schema.ts'

/**
 * AYTYS ENGINE. Модель сочиняет, движок решает: собирает контекст боя, измеряет строфу,
 * возвращает её на правку с указанием строк и выбирает лучший вариант. Модель можно заменить.
 */
export type Stage = 'thinking' | 'checking' | 'revising'

/**
 * Число обращений к модели ограничено, а время само по себе не повод принять плохой стих:
 * движок останавливается, когда стих годится или попытки кончились. Тогда игрок видит предупреждение.
 */
const MAX_REVISIONS = 2
const LOCAL_DRAFTS = 4
/** Вариантов строки за один подход. Одновременно они выходят вдвое быстрее, чем по очереди. */
const VARIANTS = 4
/** Подходов на стих и на одну строку. */
const LOCAL_ROUNDS = 9
const LINE_TRIES = 3
/** Сколько доводов движок пробует превратить в стих, если первый ответил мимо. */
const PLANS = 2
/** Ниже этого модель сама считает, что стих не отвечает на выпад. Порог подобран на прежних 56 заданиях. */
const RELEVANT = -2.2
/** Только защита от зависшей модели. */
const LOCAL_TIMEOUT = 170_000

/** Минимальное качество формы по уровню соперника. */
const THRESHOLD: Record<Level, number> = { basic: 60, medium: 70, pro: 80 }
const PENALTY: Partial<Record<Issue['kind'], number>> = {
  'repeat-line': 40, 'copied-line': 15, 'repeat-rhyme': 8, 'rhyme-repeat': 10, alphabet: 15, 'no-kazakh-letters': 15, 'double-word': 5, fact: 30, echo: 15, 'off-point': 15,
}

export interface Quality { score: number; passed: boolean; issues: Issue[] }

export function assess(lines: string[], context: BattleContext, level: Level, extra: Issue[] = []): Quality {
  const report = validatePoem(lines, { meter: 11, scheme: 'а-а-ә-а' })
  const issues = [...report.issues, ...findRepetition(lines, context), ...extra]
  const rhyme = Math.min(1, Math.max(0, (analyseRhyme(lines, 'а-а-ә-а').score - 0.35) / 0.5))
  const score = Math.max(0, Math.round(50 * rhyme + 50 * report.rhythm.score - issues.reduce((sum, i) => sum + (PENALTY[i.kind] ?? 0), 0)))
  const { exact, lines: rows } = report.rhythm
  // Средний балл не должен прятать строку, которая ломает размер.
  const broken = !report.rhyme.scheme || exact < 3 || rows.some((r) => Math.abs(r.off) > 1) || issues.some((i) => ['repeat-line', 'rhyme-repeat', 'fact', 'echo', 'off-point'].includes(i.kind))
  return { score, passed: score >= THRESHOLD[level] && !broken, issues }
}

export interface Reply {
  lines: string[]
  quality: Quality
  /** Сколько раз обращались к модели. */
  calls: number
  analysis: { attack: string; tone: string; plan: string } | null
  /** Насколько модель уверена, что стих отвечает на выпад. Есть только у локальной модели. */
  relevance?: number | null
  /** То же самое о стихе игрока: обоих судят одним вопросом. */
  heardRelevance?: number | null
  /** Сколько доводов пришлось попробовать. */
  plans?: number
}
export interface ComposeOptions {
  signal?: AbortSignal
  onStage?: (stage: Stage) => void
  /** Готовые начальные строки, пока сочиняются остальные. */
  onDraft?: (lines: string[]) => void
  /** Разрешён ли ещё один платный вызов. */
  spend?: () => boolean
}

/** Всё, что уже прозвучало: только эти имена и сроки можно повторять. */
const heardIn = ({ topic, history }: AqynPayload) => [topic, ...history.flatMap((t) => t.lines)].join('\n')

type Best = Pick<Reply, 'lines' | 'quality' | 'analysis'>
const better = (a: Best | null, b: Best) => (!a || Number(b.quality.passed) - Number(a.quality.passed) > 0 || (b.quality.passed === a.quality.passed && b.quality.score > a.quality.score) ? b : a)

async function composeWithChat(poet: ChatPoet, payload: AqynPayload, { signal, onStage, spend = () => true }: ComposeOptions): Promise<Reply> {
  const context = buildContext(payload.history)
  const messages: Message[] = [{ from: 'user', text: describeTurn(payload) }]
  let best: Best | null = null
  let calls = 0

  for (;;) {
    let native: unknown
    let current: Best
    try {
      calls++
      const answer = await poet.ask({ system: SYSTEM, schema: draftSchema, messages }, { signal, timeout: best ? 30_000 : 45_000, retries: best ? 0 : 1 })
      const { attack, tone, plan, ...stanza } = answer.value
      onStage?.('checking')
      const lines = toLines(stanza)
      current = { lines, quality: assess(lines, context, payload.settings.level, factIssues(lines, heardIn(payload))), analysis: { attack, tone, plan } }
      native = answer.native
    } catch (error) {
      // Черновик уже есть: сбой правки не должен ломать ход.
      if (signal?.aborted || !best) throw error
      return { ...best, calls }
    }
    best = better(best, current)
    const revision = calls - 1
    if (best.quality.passed || revision >= MAX_REVISIONS || !spend()) return { ...best, calls }
    onStage?.('revising')
    messages.push({ from: 'poet', native }, {
      from: 'user',
      text: `The stage checker found faults in your stanza:\n${current.quality.issues.map((i) => `${i.line === null ? '' : `Line ${i.line + 1}: `}${i.text}${i.confidence === 'low' ? ' (the checker is unsure; ignore this if the word is right)' : ''}`).join('\n')}\n\nRewrite only the faulty lines, and leave the good ones as they are unless the rhyme requires a change. Keep the meaning and the wit. Return all four lines.`,
    })
  }
}

const RHYMING = [0, 1, 3]
const GOOD_RHYME = 0.68
const MISSING = 100
const offOf = (line: string) => Math.abs(analyseRhythm([line], 11).lines[0].off)

/** Самая большая группа строк, которые рифмуются между собой. Остальные подстраиваются под неё. */
function rhymeGroup(lines: string[]) {
  const sound = RHYMING.filter((i) => lines[i] && offOf(lines[i]) === 0)
  const groups = sound.map((i) => sound.filter((j) => i === j || lineRhyme(lines[i], lines[j]).score >= GOOD_RHYME))
  return groups.reduce<number[]>((top, group) => (group.length > top.length ? group : top), [])
}

/** Насколько плоха строка на своём месте: размер, рифма, повтор. До 1 строка годится. */
function lineCost(line: string | undefined, at: number, lines: string[], group: number[], context: BattleContext, heard: string) {
  if (!line) return MISSING
  const partners = at === 2 ? [] : group.filter((i) => i !== at).map((i) => lines[i])
  // Слово, рифмованное само с собой, рифмой не считается.
  const sounds = partners.map((p) => lineRhyme(line, p)).map((r) => (r.kind === 'repeat' ? 0 : r.score))
  const rhyme = sounds.length ? sounds.reduce((x, y) => x + y, 0) / sounds.length : 1
  const repeated = lines.some((other, i) => i !== at && other === line) || findRepetition([line], context).some((i) => i.kind !== 'repeat-rhyme' || at !== 2)
  return Math.min(offOf(line), 4) * 3 + (rhyme >= GOOD_RHYME ? 0 : 1 + (GOOD_RHYME - rhyme) * 10) + (repeated ? 6 : 0) + (factIssues([line], heard).length ? 6 : 0)
    + (parrots(line, context.last) ? 1.5 : 0)
    + (at === 3 && unfinished(line) ? 1 : 0)
    // Запятая в конце стиха: модель собиралась продолжать.
    + (at === 3 && line.endsWith(',') ? 0.6 : 0)
    + (analyseRhythm([line], 11).lines[0].pause ? 0 : 0.4)
}

/**
 * Маленькая модель попадает в 11 слогов примерно в каждой второй строке, поэтому четыре подряд
 * почти никогда не выходят. Движок оставляет удачные строки черновика и заменяет самую слабую, пока стих не станет годным.
 */
async function writeVerse(poet: LocalPoet, payload: AqynPayload, plan: Plan | null, { signal, onStage, onDraft }: ComposeOptions, stop: AbortSignal): Promise<Reply> {
  const heard = heardIn(payload)
  const context = guarded(payload)
  const prompt = localPrompt(payload)
  const talk = localTalk(payload)
  const lead = plan ? ideaLead(plan.idea) : []
  const { level } = payload.settings
  let calls = 0
  let lines: string[] = []
  // Параллельная модель сразу пишет по строке: черновик целиком почти всегда ломает размер и только тратит время.
  const lineByLine = poet.variants > 1
  while (!lineByLine && !lines.length && calls < LOCAL_DRAFTS) {
    calls++
    lines = readLines(await poet.draft(prompt, stop))
  }
  if (!lineByLine && !lines.length) throw new PoetError('no-stanza', 'локальная модель не дала казахских строк')
  if (!lineByLine) onStage?.('checking')

  const judge = (): Best | null => (lines.filter(Boolean).length === 4 ? { lines: [...lines], quality: assess(lines, context, level, [...factIssues(lines, heard), ...(lineByLine ? replyIssues(lines, context.last, plan) : [])]), analysis: null } : null)
  let best = judge()
  const tries = [0, 0, 0, 0]
  const seen = new Set(lines)
  /** Строка, которая ведёт довод, ценнее просто гладкой, а последняя должна его договорить. */
  const led = (line: string, at: number) => (plan ? Math.min(2, carries(line, plan.idea)) * (at === 3 ? 0.35 : 0.2) : 0)
  /** Годные первые строки: если рифма нашлась к другой из них, движок меняет начало, а не мучает пару. */
  const openings: string[] = []
  try {
    for (let round = 0; round < LOCAL_ROUNDS && !best?.quality.passed; round++) {
      const group = rhymeGroup(lines)
      const costs = [0, 1, 2, 3].map((i) => lineCost(lines[i], i, lines, group, context, heard))
      // Слева направо: каждая новая строка опирается на уже исправленные.
      const at = costs.findIndex((cost, i) => cost >= 1 && tries[i] < LINE_TRIES)
      if (at < 0) break
      if (best || !lineByLine) onStage?.('revising')
      const enough = new AbortController()
      const before = lines.slice(0, at).filter((line) => offOf(line) === 0)
      const options: { line: string; own: number; rank: number }[] = []
      const write = async (variant: number) => {
        calls++
        const answer = await poet.nextLine(talk, [...lead, ...before], {
          signal: AbortSignal.any([stop, enough.signal]),
          // Разная температура, иначе модель повторяет одну и ту же строку.
          temperature: 0.7 + variant * 0.12,
          goOn: (text) => countSyllables(text) <= 12,
        })
        const [line] = readLines(answer?.text ?? '')
        if (enough.signal.aborted || !line || seen.has(line)) return
        seen.add(line)
        const own = lineCost(line, at, lines, group, context, heard)
        options.push({ line, own, rank: own + Math.min(2, -answer!.fluency) * 0.4 - led(line, at) })
        // По очереди ждать остальные варианты дорого, а одновременно они кончаются почти вместе, и есть из чего выбрать.
        if (own < 1 && !lineByLine) enough.abort()
      }
      tries[at]++
      const results = await Promise.allSettled(Array.from({ length: VARIANTS }, (_, i) => write(i)))
      const failure = results.find((r) => r.status === 'rejected')
      if (failure && !enough.signal.aborted) throw failure.reason
      // Среди годных строк берётся та, что для модели звучит привычнее.
      const [choice] = options.sort((x, y) => x.rank - y.rank)
      if (at === 0) openings.push(...options.filter((o) => o.own < 1).map((o) => o.line))
      if (choice && choice.own < costs[at]) lines[at] = choice.line
      if (at === 1 && choice && choice.own >= 1 && !lines[3]) {
        const pairs = openings.flatMap((first) => options.flatMap(({ line, rank }) => {
          const own = lineCost(line, 1, [first, line], [0, 1], context, heard)
          return own < 1 ? [{ first, line, rank: rank + own }] : []
        }))
        const [pair] = pairs.sort((x, y) => x.rank - y.rank)
        if (pair) [lines[0], lines[1]] = [pair.first, pair.line]
      }
      if (lineByLine) {
        const fit = rhymeGroup(lines)
        const stop = [0, 1, 2, 3].findIndex((i) => lineCost(lines[i], i, lines, fit, context, heard) >= 1)
        onDraft?.(stop < 0 ? lines : lines.slice(0, stop))
      }
      const next = judge()
      if (next && !best) onStage?.('checking')
      if (next) best = better(best, next)
    }
  } catch (error) {
    // Сбой модели: готовый вариант уходит с пометкой о слабом месте. Истёкшее время таким поводом не служит.
    if (signal?.aborted || stop.aborted || !best) throw error
  }
  if (!best) throw new PoetError('no-stanza', 'локальная модель не дала четырёх строк')
  best.lines[3] = best.lines[3].replace(/[,;:–—-]\s*$/, '.')
  return { ...best, calls }
}

/** Строки из примеров тоже считаются сказанными: иначе модель может их повторить. */
const guarded = (payload: AqynPayload): BattleContext => {
  const context = buildContext(payload.history)
  return { ...context, spoken: [...context.spoken, ...SHOTS.map(({ lines }) => ({ side: 'human' as const, lines }))] }
}

/** Замысел до стиха: несколько доводов сразу, лучший идёт в работу, следующий остаётся в запасе. */
async function makePlans(poet: LocalPoet, payload: AqynPayload, stop: AbortSignal): Promise<Plan[]> {
  const context = buildContext(payload.history)
  if (!context.last) return []
  const heard = heardIn(payload)
  const talk = [...localTalk(payload), { role: 'assistant' as const, content: IDEA_MARK }]
  const drafts = await Promise.all(Array.from({ length: VARIANTS }, (_, i) => poet.think(talk, { signal: stop, temperature: 0.4 + i * 0.2 })))
  const ideas = drafts.map(({ text, fluency }) => ({ idea: trimIdea(text), fluency }))
    .filter(({ idea }) => idea && !/[a-z]{3}/i.test(idea) && !factIssues([idea], heard).length)
    .map((d) => ({ ...d, score: scoreIdea(d.idea, d.fluency, context) }))
    .filter((d) => d.score > -10)
    .sort((x, y) => y.score - x.score)
  const move = planMove(context.last.lines)
  return ideas.slice(0, PLANS).map(({ idea }) => ({ ...move, idea }))
}

async function composeLocally(poet: LocalPoet, payload: AqynPayload, options: ComposeOptions): Promise<Reply> {
  const limit = AbortSignal.timeout(LOCAL_TIMEOUT)
  const stop = options.signal ? AbortSignal.any([options.signal, limit]) : limit
  preparing?.abort()
  if (poet.variants < 2) return writeVerse(poet, payload, null, options, stop)

  const plans = await makePlans(poet, payload, stop)
  const last = payload.history.at(-1)
  let calls = last ? VARIANTS : 0
  const earlier = payload.history.at(-2)
  let heardRelevance: number | null = null
  let best: Reply | null = null
  const queue = plans.length ? plans : [null]
  for (const [i, plan] of queue.entries()) {
    try {
      if (i) options.onStage?.('revising')
      const reply = await writeVerse(poet, payload, plan, options, stop)
      calls += reply.calls
      let relevance: number | null = null
      if (last) {
        options.onStage?.('checking')
        const judgeHuman = !i && earlier
        calls += judgeHuman ? 2 : 1
        const [own, human]: (number | null)[] = await Promise.all([
          poet.confirm(relevanceQuestion(last.lines, reply.lines), stop),
          // Оценка игрока вспомогательная: её сбой не должен ломать ответ.
          judgeHuman ? poet.confirm(relevanceQuestion(earlier.lines, last.lines), stop).catch(() => null) : heardRelevance,
        ])
        relevance = own
        heardRelevance = human
      }
      const off = relevance !== null && relevance < RELEVANT
      const quality = off && !reply.quality.issues.some((x) => x.kind === 'off-point')
        ? { ...reply.quality, passed: false, issues: [...reply.quality.issues, { kind: 'off-point' as const, line: null, confidence: 'medium' as const, text: 'Шумақта қарсыластың нақты сөзіне жауап көрінбейді.' }] }
        : reply.quality
      const current: Reply = { ...reply, quality, relevance, analysis: plan && { attack: plan.attack, tone: '', plan: `${plan.move} ${plan.idea}` } }
      // Среди негодных ценнее тот, что держит форму, а при равной форме тот, что точнее отвечает.
      const value = (r: Reply) => Number(r.quality.passed) * 100 + r.quality.score / 10 + (r.relevance ?? RELEVANT) * 3
      if (!best || value(current) > value(best)) best = current
      best = { ...best, calls, plans: i + 1 }
      if (quality.passed) break
    } catch (error) {
      // Второй довод сорвался: первый стих остаётся с пометкой о слабом месте.
      if (options.signal?.aborted || !best) throw error
      break
    }
  }
  return { ...best!, heardRelevance }
}

let preparing: AbortController | null = null

/** После ответа модель сразу дочитывает разговор, пока игрок сочиняет. Новый запрос отменяет подготовку. */
export async function prepareNext(poet: Poet, payload: AqynPayload, reply: string[]) {
  if (poet.name !== 'local' || poet.variants < 2) return
  preparing?.abort()
  const own = (preparing = new AbortController())
  const history = [...payload.history, ...(reply.length ? [{ side: 'ai' as const, lines: reply }] : [])]
  // Без ответа готовится только неизменное начало: слова соперника ещё неизвестны.
  const talk = localTalk({ ...payload, history })
  await poet.prepare(reply.length || !history.length ? talk : talk.slice(0, KNOWN), AbortSignal.any([own.signal, AbortSignal.timeout(60_000)])).catch(() => {})
}

export function composeReply(poet: Poet, payload: AqynPayload, options: ComposeOptions = {}): Promise<Reply> {
  options.onStage?.('thinking')
  return poet.name === 'local' ? composeLocally(poet, payload, options) : composeWithChat(poet, payload, options)
}
