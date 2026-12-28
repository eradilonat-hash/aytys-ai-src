import type { JabId } from '../src/engine/battle-context.service.ts'
import { detectJabs, type BattleContext, type Spoken } from '../src/engine/battle-context.service.ts'
import { words } from '../src/engine/kazakh-phonetics.ts'
import type { Issue } from '../src/engine/poetry-validator.service.ts'

/**
 * AYTYS REASONING ENGINE. До стиха движок решает, что сказать: в чём выпад, какую позицию занять,
 * каким доводом ответить. План короткий и служебный: игрок его не видит.
 */
export interface Plan {
  /** Что сделал соперник. */
  attack: string
  /** Как на это отвечает акын. */
  move: string
  /** Довод одной фразой: к нему идёт весь стих, и им он кончается. */
  idea: string
}

/** Ход зависит от выпада. Слабость не отрицается, а оборачивается силой: так позиция акына не скачет от раунда к раунду. */
const MOVES: Record<JabId, string> = {
  heartless: 'Мойында да, артықшылыққа айналдыр.',
  machine: 'Мойында да, артықшылыққа айналдыр.',
  ignorant: 'Кінәсін өзіне қайтар.',
  weak: 'Кінәсін өзіне қайтар.',
  boast: 'Мақтанын өзіне қайтар.',
  question: 'Сұрағына тура жауап бер.',
  greeting: 'Сәлемін алып, сөзге шақыр.',
}
const DEFAULT_MOVE = 'Сөзінің осал жерін тап.'

export function planMove(lines: string[]): { attack: string; move: string } {
  const jabs = detectJabs(lines)
  // Вопрос важнее остального: оставить его без ответа в айтысе хуже всего.
  const main = jabs.find((j) => j.id === 'question') ?? jabs[0]
  return { attack: jabs.slice(0, 2).map((j) => j.label).join('; '), move: main ? MOVES[main.id] : DEFAULT_MOVE }
}

const COMMON = new Set(['және', 'үшін', 'туралы', 'болса', 'болып', 'болды', 'болар', 'болма', 'емес', 'бірақ', 'менің', 'сенің', 'саған', 'маған', 'деген', 'барлы', 'жоқсы', 'осыны', 'қалай', 'қандай'])
/** Грубые основы значимых слов: первые пять букв. */
const stemsOf = (text: string) => new Set(words(text).filter((w) => w.length > 3 && !COMMON.has(w) && !COMMON.has(w.slice(0, 5))).map((w) => w.slice(0, 5)))
const shareOf = (part: Set<string>, whole: Set<string>) => (part.size ? [...part].filter((s) => whole.has(s)).length / part.size : 0)

/** Модель пишет длиннее, чем нужно стиху: остаётся законченная первая мысль. */
export function trimIdea(text: string) {
  const clean = text.replace(/[*«»"“”]/g, '').replace(/\([^)]*\)?/g, '').replace(/\s+/g, ' ').trim()
  const sentence = /^.*?[.!?](?=\s|$)/.exec(clean)?.[0] ?? clean
  const list = sentence.split(' ')
  if (list.length <= 13) return sentence
  // Обрыв посреди мысли хуже, чем короткая мысль: режем по последней запятой, но не раньше шестого слова.
  const head = list.slice(0, 13)
  const comma = head.findLastIndex((w, i) => i >= 4 && /[,–—;:]$/.test(w))
  return (comma > 0 ? head.slice(0, comma + 1) : head).join(' ').replace(/[,–—;:]$/, '')
}

const TURN = /(^|\s)(бірақ|ал|алайда|емес|болса да|болсам да|болсаң да|болғанмен|болғанымен|керек|дегенмен)(?=[\s,.!?]|$)/i
/** Канцелярит и рассказ о своём устройстве: в айтысе это не довод. */
const DULL = /(алгоритм|архитектура|модел|дерек|ақпарат|технология|логикалық|функция|құрылым|бағдарлама|жүйе|код|абстракт|деген сөз|сервер|батарея|процесс|тұжырым|контекст)/gi

/** Насколько фраза годится в довод. Проверяются только видимые признаки, а смысл проверяет отдельный вопрос модели. */
export function scoreIdea(idea: string, fluency: number, context: BattleContext) {
  const own = stemsOf(idea)
  if (own.size < 2) return -10
  const heard = stemsOf((context.last?.lines ?? []).join(' '))
  const mine = stemsOf(context.spoken.filter((t) => t.side === 'ai').flatMap((t) => t.lines).join(' '))
  const echo = shareOf(own, heard)
  return Math.max(-2.5, fluency)
    + (echo > 0 ? 0.6 : -0.6) - (echo > 0.6 ? 1.2 : 0)
    + (TURN.test(idea) ? 0.5 : 0)
    - Math.min(1.5, (idea.match(DULL)?.length ?? 0) * 0.5)
    // Слова соперника, взятые целым куском: модель сбилась на его роль.
    - (borrows(idea, context.last?.lines ?? []) ? 0.8 : 0)
    // Тот же довод второй раз не работает.
    - shareOf(own, mine) * 1.5
}

const borrows = (text: string, from: string[]) => {
  const source = ` ${words(from.join(' ')).join(' ')} `
  const list = words(text)
  return list.some((w, i) => i + 1 < list.length && source.includes(` ${w} ${list[i + 1]} `))
}

/** Строка почти целиком сложена из слов соперника. */
export function parrots(line: string, last: Spoken | null) {
  if (!last) return false
  const own = stemsOf(line)
  return own.size >= 2 && shareOf(own, stemsOf(last.lines.join(' '))) > 0.7
}

/**
 * Проверка «ответил ли»: видимые признаки. Стих, который только перебирает слова соперника, ответом не считается.
 */
export function replyIssues(lines: string[], last: Spoken | null, plan: Plan | null): Issue[] {
  if (!last) return []
  const own = stemsOf(lines.join(' '))
  const heard = stemsOf(last.lines.join(' '))
  const echo = shareOf(own, heard)
  if (echo > 0.6) return [{ kind: 'echo', line: null, confidence: 'medium', text: 'Шумақ қарсыластың сөзін қайталайды, өз уәжі жоқ.' }]
  const theirs = new Set(detectJabs(last.lines).map((j) => j.id))
  const met = echo > 0 || detectJabs(lines).some((j) => theirs.has(j.id)) || shareOf(own, stemsOf(plan?.idea ?? '')) > 0
  return met ? [] : [{ kind: 'off-point', line: null, confidence: 'medium', text: 'Шумақта қарсыластың нақты сөзіне жауап көрінбейді.' }]
}

/** Последняя строка обрывает мысль: деепричастие, «если», «когда» или союз в конце. */
export const unfinished = (line: string) => /([ғқгк][ае]нда|[ғқгк][ае]нде|[аеыі]са|[аеыі]се|[лрнтжмқкс]са|[лрнтжмқкс]се|[ыі]п|бірақ|және|үшін|сияқты|деген)$/.test(words(line).at(-1) ?? '')

/** Сколько значимых слов строка берёт из довода: по этому признаку из годных строк выбирается та, что ведёт мысль. */
export const carries = (line: string, idea: string) => {
  const goal = stemsOf(idea)
  return [...stemsOf(line)].filter((s) => goal.has(s)).length
}

export const relevanceQuestion = (opponent: string[], answer: string[]) =>
  `Айтыста бірінші ақын айтты:\n${opponent.join('\n')}\n\nЕкінші ақын айтты:\n${answer.join('\n')}\n\nЕкінші ақын біріншінің дәл осы сөзіне жауап берді ме? Тек «Иә» немесе «Жоқ» деп жауап бер.`
