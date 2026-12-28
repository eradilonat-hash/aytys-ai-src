import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { TOPICS, type TopicId } from '../src/data/verses.ts'
import { words } from '../src/engine/kazakh-phonetics.ts'

/**
 * База знаний: файлы server/knowledge/*.json. Администратор добавляет записи туда
 * и проверяет их командой `npm run knowledge`. Запись без источника не принимается.
 */
const topicIds = Object.keys(TOPICS) as [TopicId, ...TopicId[]]
export const entrySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(['proverb', 'idiom', 'tradition', 'aitys', 'aqyn', 'theme', 'rhyme', 'person', 'event']),
  text: z.string().min(5).max(400),
  topics: z.array(z.enum(topicIds)),
  /** Как человека называют в речи: первые буквы, по которым узнаётся имя с любым окончанием. */
  names: z.array(z.string().min(3)).optional(),
  /** Произведения, которые нельзя приписать другому. */
  works: z.array(z.string().min(3)).optional(),
  /** Слова, по которым узнаётся событие. */
  keys: z.array(z.string().min(4)).optional(),
  source: z.strictObject({ title: z.string().min(3), url: z.url().optional() }),
  /** folklore: народное; fact: пересказ факта; own: наше; licensed: есть разрешение автора. */
  rights: z.enum(['folklore', 'fact', 'own', 'licensed']),
})
export type Entry = z.infer<typeof entrySchema>

const DIR = 'server/knowledge'

/** Ошибки собираются по файлам, чтобы одна опечатка не выключала всю базу. */
export function readKnowledge(dir = DIR) {
  const entries: Entry[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json')).sort()) {
    try {
      const list = z.array(z.unknown()).parse(JSON.parse(readFileSync(join(dir, file), 'utf8')))
      list.forEach((raw, i) => {
        const entry = entrySchema.safeParse(raw)
        if (!entry.success) errors.push(`${file}, запись ${i + 1}: ${z.prettifyError(entry.error).replace(/\s+/g, ' ')}`)
        else if (seen.has(entry.data.id)) errors.push(`${file}, запись ${i + 1}: id «${entry.data.id}» уже есть`)
        else {
          seen.add(entry.data.id)
          entries.push(entry.data)
        }
      })
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message.slice(0, 200) : error}`)
    }
  }
  return { entries, errors }
}

let cache: { stamp: string; entries: Entry[] } | null = null
function load(): Entry[] {
  try {
    const stamp = readdirSync(DIR).map((name) => `${name}${statSync(join(DIR, name)).mtimeMs}`).join()
    if (cache?.stamp !== stamp) cache = { stamp, entries: readKnowledge().entries }
    return cache.entries
  } catch {
    return []
  }
}

export const knownEntries = () => load()

/** Пословицы, близкие к словам соперника и теме. Пусто, если подходящих нет: притягивать их не нужно. */
export function findProverbs(lines: string[], topics: TopicId[], limit = 3): Entry[] {
  const heard = new Set(words(lines.join(' ')).filter((w) => w.length > 3).map((w) => w.slice(0, 4)))
  return load()
    .filter((entry) => entry.kind === 'proverb' || entry.kind === 'idiom')
    .map((entry) => ({
      entry,
      score: new Set(words(entry.text).filter((w) => heard.has(w.slice(0, 4)))).size + 2 * entry.topics.filter((t) => topics.includes(t)).length,
    }))
    .filter(({ score }) => score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { entries, errors } = readKnowledge()
  const kinds = Object.entries(Object.groupBy(entries, (e) => e.kind)).map(([kind, list]) => `${kind}: ${list?.length}`)
  console.log(`Записей: ${entries.length} (${kinds.join(', ')})`)
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  }
}
