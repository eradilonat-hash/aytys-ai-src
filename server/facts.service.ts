import { words } from '../src/engine/kazakh-phonetics.ts'
import type { Issue } from '../src/engine/poetry-validator.service.ts'
import { knownEntries } from './cultural-knowledge.service.ts'

/**
 * Проверка фактов. Модель легко путает имена, поэтому имя, которого не было в разговоре, в стих не проходит,
 * а произведение нельзя приписать другому автору. О том, чего нет в базе, движок не судит: он просто не даёт это утверждать.
 */

/** Имена с обычным значением («төле», «абайла») считаются именем только с большой буквы и без этих окончаний. */
const NOT_NAMES = /^(абайла|абайсыз|қасымда|ақанд?ай$)/
/** Слова, которые пишутся с большой буквы и не являются чужим именем. */
const FREE = /^(қазақ|алаш|алла|тәңір|құдай|жаратқан|отан|наурыз|алматы|астана|алатау|сарыарқ|еділ|жайық|ертіс|каспий|балқаш|көкшетау|түркістан|жер|күн|ай|интернет|айтыс|ақын|ата|ана|мен|сен|біз|сіз)/

const people = () => knownEntries().filter((e) => e.names?.length)
const nameIn = (word: string, stem: string) => word.startsWith(stem) && !NOT_NAMES.test(word)

/** Люди, названные в тексте. */
export function peopleIn(text: string) {
  const list = words(text)
  return people().filter((p) => p.names!.some((name) => {
    const parts = words(name)
    return list.some((_, i) => parts.every((part, k) => list[i + k] !== undefined && nameIn(list[i + k], part)))
  }))
}

const worksIn = (text: string) => {
  const flat = words(text).join(' ')
  return people().filter((p) => p.works?.some((work) => flat.includes(words(work).join(' '))))
}

/** Слова с большой буквы внутри предложения: так пишутся только имена и названия. */
function capitals(line: string) {
  return [...line.matchAll(/(?<=[а-яёәғқңөұүһі,–—-]\s)[А-ЯЁӘҒҚҢӨҰҮҺІ][а-яёәғқңөұүһі]+/g)].map((m) => m[0].toLowerCase())
}

const DATED = /(^|\s)((бір|екі|үш|төрт|бес|алты|жеті|сегіз|тоғыз|он|жиырма|отыз|қырық|елу)([\s-](бір|екі|үш|төрт|бес|алты|жеті|сегіз|тоғыз|он))?[\s-]*(мыңжылд|ғасыр)|мың\s(бес|алты|жеті|сегіз|тоғыз)\sжүз)|(ыншы|інші|[хіvx]{2,}) ғасыр/

/** heard: всё, что уже прозвучало, вместе с темой. Повторить названное соперником можно, добавить своё нельзя. */
export function factIssues(lines: string[], heard: string): Issue[] {
  const allowed = new Set(peopleIn(heard).map((p) => p.id))
  // Автора названного произведения назвать можно: это проверенная связь.
  for (const p of worksIn(heard)) allowed.add(p.id)
  const spoken = words(heard)
  const known = (word: string) => FREE.test(word) || spoken.some((w) => w.slice(0, 5) === word.slice(0, 5))
  return lines.flatMap((line, i): Issue[] => {
    const issue = (text: string): Issue[] => [{ kind: 'fact', line: i, confidence: 'high', text }]
    const named = peopleIn(line).filter((p) => !allowed.has(p.id))
    if (named.length) return issue(`${i + 1}-тармақта әңгімеде жоқ есім бар: ${named[0].names![0]}.`)
    const stranger = capitals(line).find((word) => !known(word) && !peopleIn(word).length)
    if (stranger) return issue(`${i + 1}-тармақтағы «${stranger}» есімі тексерілмеген.`)
    if (DATED.test(line.toLowerCase()) && !DATED.test(heard.toLowerCase())) return issue(`${i + 1}-тармақтағы мерзім тексерілмеген.`)
    const owners = worksIn(line)
    const others = peopleIn(lines.join(' ')).filter((p) => !owners.includes(p))
    if (owners.length && others.length && !peopleIn(lines.join(' ')).some((p) => owners.includes(p))) return issue(`${i + 1}-тармақта шығарма басқа авторға телінген.`)
    return []
  })
}

/** Проверенная справка о тех, кого назвал соперник. Без неё маленькая модель догадывается. */
export function factsFor(text: string, limit = 2) {
  const found = [...worksIn(text), ...peopleIn(text)]
  const flat = words(text)
  const events = knownEntries().filter((e) => e.kind === 'event' && e.keys?.some((key) => flat.some((w) => w.startsWith(key))))
  return [...new Set([...found, ...events])].slice(0, limit).map((e) => e.text)
}
