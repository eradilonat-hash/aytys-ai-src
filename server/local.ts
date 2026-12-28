import type { Style } from '../src/data/verses.ts'
import { detectJabs } from '../src/engine/battle-context.service.ts'
import { factsFor } from './facts.service.ts'
import { planMove } from './reasoning.service.ts'
import { words } from '../src/engine/kazakh-phonetics.ts'
import { PoetError, type LocalPoet, type Talk } from './poet.ts'
import type { AqynPayload } from './schema.ts'

/**
 * Бесплатный акын на этом же компьютере через Ollama. Модель маленькая: длинные правила
 * она не удерживает, поэтому задание короткое, а лучший вариант выбирает движок.
 */

const STYLES: Record<Style, string> = {
  traditional: 'Дәстүрлі ақынсың: салмақты, терең ойлы, нақыл сөзбен сөйле.',
  modern: 'Заманауи жас ақынсың: бүгінгі тілмен, қала мен техниканың теңеуімен сөйле.',
  humorous: 'Әзілқой ақынсың: қалжыңда, күлдіріп қағыт, соңғы тармақта тапқыр түйін айт. Балағаттама.',
}

export function localPrompt({ settings, topic, round, history }: AqynPayload) {
  const last = history.at(-1)
  const jabs = last ? detectJabs(last.lines).slice(0, 2).map((j) => j.label) : []
  const mine = history.filter((turn) => turn.side === 'ai').at(-1)
  return [
    'Сен — айтыс ақынысың.',
    STYLES[settings.style],
    // Неизменная часть стоит первой: Ollama не пересчитывает её на каждом ходу.
    'Қазақша төрт тармақты бір шумақ айт. Әр тармақта 11 буын болсын, бірінші, екінші және төртінші тармақ ұйқассын. Тек шумақты жаз.',
    topic && `Тақырып: ${topic}.`,
    mine && `Сен бұған дейін былай дедің:\n${mine.lines.join('\n')}`,
    last && `Қарсыласың былай деді:\n${last.lines.join('\n')}`,
    jabs.length > 0 && `Ол: ${jabs.join('; ')}. Дәл осы сөзіне жауап бер.`,
    last
      ? 'Осы сөзіне бір шумақпен жауап бер.'
      : 'Айтысты сен бастайсың. Қарсыласыңды төрт тармақты ұйқасты шумақпен айтысқа шақыр.',
    last && round === settings.rounds && 'Бұл — соңғы сөзің, айтысты түйінде.',
  ].filter(Boolean).join('\n\n')
}

const isVerseLine = (line: string) => words(line).length >= 2 && line.length <= 90 && !/[a-z\d]/i.test(line)

/** Казахские строки из свободного ответа модели, не больше четырёх. */
export function readLines(text: string) {
  const lines = text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    // Пояснения модели о размере в скобках
    .replace(/\([^)]*\)/g, '')
    .split('\n')
    .map((line) => line.replace(/^[\s\d.)*"«–—-]+|["»*]+$/g, '').replace(/\s+/g, ' ').trim())
    // Одинокая кавычка и двойной знак в конце: обрывки разметки модели.
    .map((line) => (line.split('«').length === line.split('»').length ? line : line.replace(/[«»]/g, '')).replace(/([?!.]),$/, '$1'))
    .filter((line) => line && !line.endsWith(':'))
    .slice(0, 4)
  return lines.every(isVerseLine) ? lines : []
}

export function parseVerse(text: string) {
  const lines = readLines(text)
  return lines.length === 4 ? lines : null
}

/** Наши примеры хода мысли: сначала довод прозой, потом стих, который к нему ведёт. */
export const SHOTS = [
  {
    heard: ['Аяғың жоқ, атың жоқ, қайтіп шабасың,', 'Бәйгеде менен қалай оза аласың?'],
    idea: 'Аяғым жоқ екені рас, бірақ сөз бәйгесінде тұяқ емес, тіл озады.',
    lines: ['Бәйгенің екі түрі болған қашан,', 'Ат шауып өте шықсаң, мен де асам.', 'Тұяғың сөз додада тайып кетсе,', 'Ренжіме, сені тілмен басып озсам.'],
  },
  {
    heard: ['Мен таудың басындағы қыран құспын,', 'Сен маған төмен жақтан қарап тұрсың.'],
    idea: 'Биікке шыққан қыранның өзі қарны ашқанда жемін жерден іздейді.',
    lines: ['Қыранмын десең, досым, мен көнейін,', 'Бір сырды құлағыңа сыбыр дейін:', 'Биікке шыққанменен қарның ашса,', 'Жерден жем іздемей ме қыран кейін?'],
  },
]
const HEAD = 'Сен — айтыс ақынысың, өзің жасанды интеллектсің. Мен саған өлеңмен сөз тастаймын. Алдымен «Уәж:» деп, қара сөзбен бір ғана сөйлем жаз: менің сөзімнің осал жерін тауып, өзіме қайтар немесе мойындап, артықшылыққа айналдыр. Сосын «Өлең:» деп, сол уәжді төрт тармақты бір шумаққа сал: әр тармақта 11 буын, 1, 2 және 4-тармақ ұйқассын.'
/** Сколько реплик разговора известно до первого слова соперника. */
export const KNOWN = SHOTS.length * 2 + 2
export const IDEA_MARK = 'Уәж:'
export const ideaLead = (idea: string) => [`${IDEA_MARK} ${idea}`, 'Өлең:']

/** Слова соперника, проверенная справка и ход, который выбрал движок. */
const said = (lines: string[]) => {
  const { attack, move } = planMove(lines)
  const facts = factsFor(lines.join('\n'))
  return [
    lines.join('\n'),
    facts.length > 0 && `Анық дерек: ${facts.join(' ')} Бұдан басқа дерек айтпа.`,
    `(${attack ? `Ол ${attack}. ` : ''}${move})`,
  ].filter(Boolean).join('\n')
}

/**
 * Бой как настоящий разговор: модель помнит все раунды, а начало текста не меняется от хода к ходу.
 * Поэтому прочитанное раньше не читается заново. Нужен построчному режиму.
 */
export function localTalk({ settings, topic, round, history }: AqynPayload): Talk {
  const talk: Talk = SHOTS.flatMap(({ heard, idea, lines }, i): Talk => [
    { role: 'user', content: (i ? '' : `${HEAD}\n\n`) + said(heard) },
    { role: 'assistant', content: [...ideaLead(idea), ...lines].join('\n') },
  ])
  // Стиль и тема стоят после примеров: примеры общие для всех боёв, а всё известное до боя читается заранее.
  talk.push({ role: 'user', content: ['Енді нағыз айтыс басталады.', STYLES[settings.style], topic && `Тақырып: ${topic}.`].filter(Boolean).join(' ') }, { role: 'assistant', content: 'Дайынмын.' })
  const turns: Talk = history[0]?.side !== 'human' ? [{ role: 'user', content: 'Айтысты сен бастайсың. Мені бір шумақпен айтысқа шақыр.' }] : []
  for (const [i, turn] of history.entries()) {
    const last = i === history.length - 1 && round === settings.rounds
    turns.push(turn.side === 'ai' ? { role: 'assistant', content: turn.lines.join('\n') } : { role: 'user', content: said(turn.lines) + (last ? '\n\nБұл — соңғы сөзің, айтысты түйінде.' : '') })
  }
  return [...talk, ...turns]
}

interface Mark { token?: string; logprob: number; top_logprobs?: { token: string; logprob: number }[] }
interface OllamaReply { message?: { content?: string }; logprobs?: Mark[]; error?: string }
const averageOf = (marks: { logprob: number }[]) => (marks.length ? marks.reduce((sum, m) => sum + m.logprob, 0) / marks.length : -2)

/** variants: сколько ответов Ollama пишет одновременно (её настройка OLLAMA_NUM_PARALLEL). */
export function createLocal(model: string, baseUrl: string, variants = 1): LocalPoet {
  const chat = async (messages: object[], options: object, signal: AbortSignal, extra: object = {}): Promise<OllamaReply> => {
    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ model, stream: false, think: false, keep_alive: '30m', messages, ...extra, options: { num_ctx: 2048, temperature: 0.8, ...options } }),
      })
      const data = (await response.json()) as OllamaReply
      if (response.status === 404) throw new PoetError('no-access', `в Ollama нет модели ${model}`)
      if (!response.ok) throw new PoetError('upstream', `Ollama, ${response.status}: ${data.error ?? ''}`)
      return data
    } catch (error) {
      if (error instanceof PoetError) throw error
      throw new PoetError('connection', 'Ollama не отвечает. Запустите приложение Ollama.')
    }
  }
  return {
    name: 'local',
    variants,
    async draft(prompt, signal) {
      // После строфы модель любит дописывать примечания: пустая строка или скобка останавливает её.
      const data = await chat([{ role: 'user', content: prompt }], { num_predict: 72, stop: ['\n\n', '(', '*'] }, signal)
      return data.message?.content ?? ''
    },
    async think(talk, { signal, temperature }) {
      const data = await chat(talk, { num_predict: 28, stop: ['\n', 'Өлең:', '.', '?', '!'], temperature }, signal, { logprobs: true })
      return { text: data.message?.content ?? '', fluency: averageOf(data.logprobs ?? []) }
    },
    async confirm(question, signal) {
      const data = await chat([{ role: 'user', content: question }], { num_predict: 1, temperature: 0 }, signal, { logprobs: true, top_logprobs: 10 })
      const top = data.logprobs?.[0]?.top_logprobs
      if (!top?.length) return null
      const best = (start: RegExp) => Math.max(-15, ...top.filter((t) => start.test(t.token.trim())).map((t) => t.logprob))
      return best(/^и/i) - best(/^ж/i)
    },
    async nextLine(talk, before, { signal, temperature, goOn }) {
      const cut = new AbortController()
      const messages = [...talk, ...(before.length ? [{ role: 'assistant', content: `${before.join('\n')}\n` }] : [])]
      let text = ''
      const marks: Mark[] = []
      try {
        const response = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.any([signal, cut.signal]),
          body: JSON.stringify({ model, stream: true, think: false, logprobs: true, keep_alive: '30m', messages, options: { num_ctx: 2048, num_predict: 30, stop: ['\n', '(', '*'], temperature } }),
        })
        if (!response.ok || !response.body) throw new PoetError('upstream', `Ollama, ${response.status}`)
        let rest = ''
        for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
          const rows = (rest + chunk).split('\n')
          rest = rows.pop() ?? ''
          for (const row of rows.filter(Boolean)) {
            const data = JSON.parse(row) as OllamaReply
            text += data.message?.content ?? ''
            marks.push(...(data.logprobs ?? []))
          }
          // Строка уже сломана: дописывать её незачем, закрытое соединение останавливает модель.
          if (!goOn(text)) {
            cut.abort()
            return null
          }
        }
      } catch (error) {
        if (error instanceof PoetError) throw error
        throw new PoetError('connection', 'Ollama не отвечает. Запустите приложение Ollama.')
      }
      return { text, fluency: averageOf(marks) }
    },
    async prepare(talk, signal) {
      // Каждый из параллельных ответов читает разговор сам, поэтому готовятся все.
      // Ollama запоминает место перед последней репликой игрока, поэтому за ответом ставится временная реплика.
      const messages = talk.at(-1)?.role === 'assistant' ? [...talk, { role: 'user', content: '...' }] : talk
      await Promise.all(Array.from({ length: variants }, () => chat(messages, { num_predict: 1 }, signal)))
    },
    async warm() {
      await fetch(`${baseUrl}/api/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({ model, keep_alive: '30m', options: { num_ctx: 2048 } }),
      })
    },
  }
}
