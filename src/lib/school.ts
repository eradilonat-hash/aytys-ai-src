import { COMMON_VERSES, SAMPLES, STYLE_VERSES, TOPIC_VERSES, type Verse } from '../data/verses.ts'
import { measureLine, syllabify, words } from '../engine/kazakh-phonetics.ts'
import { lineRhyme, validatePoem, wordRhyme } from '../engine/poetry-validator.service.ts'

/** Ақын мектебі: жаттығулар мен кеңес. Таза функциялар, кездейсоқтық сырттан беріледі. */
export type Skill = 'count' | 'rhyme' | 'finish' | 'compose'
export const SKILLS: Record<Skill, { name: string; goal: string; why: string }> = {
  count: { name: 'Буын санау', goal: 'Тармақта неше буын барын құлақпен таны.', why: 'Айтыстағы қара өлеңнің әр тармағы 11 буын. Буын тең болса, сөз домбыраға өзі түседі.' },
  rhyme: { name: 'Ұйқас табу', goal: 'Берілген сөзге дыбысы үндес сөзді тап.', why: 'Жақсы ұйқаста соңғы екі буын үндеседі. Жалғаудың ұқсастығы жеткіліксіз.' },
  finish: { name: 'Тармақты аяқтау', goal: 'Шумақтың соңғы сөзін орнына қой.', why: 'Төртінші тармақ бірінші және екінші тармақпен ұйқасып, 11 буынға толуы керек.' },
  compose: { name: 'Шумақ құрау', goal: 'Төрт тармақты шумақ жаз. Әр тармақта 11 буын, ұйқасы а-а-ә-а.', why: 'Мұнда бәрі қосылады: буын, ұйқас және өз ойың.' },
}
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[]

export type Random = () => number
const pick = <T,>(list: T[], random: Random) => list[Math.floor(random() * list.length)]
const shuffle = <T,>(list: T[], random: Random) => list.map((value) => ({ value, at: random() })).sort((a, b) => a.at - b.at).map(({ value }) => value)

const VERSES: Verse[] = [...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat(), ...COMMON_VERSES, ...SAMPLES]
const LINES = VERSES.flatMap((v) => v.lines)
const lastWord = (line: string) => words(line).at(-1) ?? ''
const tidy = (line: string) => line.replace(/[\s,.!?;:–—-]+$/, '')
/** Кірігетін дауысты жоқ тармақ: санаудың жауабы біреу ғана болуы керек. */
const countable = (line: string) => {
  const { full, contracted } = measureLine(line)
  return full === contracted
}

export interface Choice<T> { options: T[]; answer: number; why: string }
export interface CountTask extends Choice<number> { line: string }
export interface RhymeTask extends Choice<string> { word: string }
export interface FinishTask extends Choice<string> { lines: string[]; ending: string }

const EXTRA = ['бүгін', 'міне', 'енді', 'шіркін', 'дос']

export function countTask(random: Random): CountTask {
  for (;;) {
    const list = tidy(pick(LINES, random)).split(' ').filter((w) => words(w).length)
    const turn = random()
    // Кейде соңғы сөз алынады не жаңасы қосылады: барлық жауап 11 болса, санаудың керегі жоқ.
    if (turn < 0.33) list.pop()
    else if (turn < 0.55) list.push(pick(EXTRA, random))
    const line = tidy(list.join(' '))
    const { full } = measureLine(line)
    if (!countable(line) || full < 7 || full > 14 || !hyphenateLine(line)) continue
    const first = full - Math.floor(random() * 4)
    const options = [0, 1, 2, 3].map((i) => first + i)
    return {
      line: line.charAt(0).toUpperCase() + line.slice(1), options, answer: options.indexOf(full),
      why: `${hyphenateLine(line)}: ${full} буын.${full === 11 ? ' Қара өлеңнің өлшеміне дәл келеді.' : ` Он бірге жеткізу үшін ${Math.abs(11 - full)} буын ${full > 11 ? 'қысқарту' : 'қосу'} керек.`}`,
    }
  }
}

const BANK = [...new Set([...LINES.map(lastWord), ...'қазына жазыла шырақ сұрақ бұлақ құлақ арман қорған заман жаман дала бала қала сана өнер көнер шебер намыс қарыс жарыс таныс жүрек тілек білек керек аспан бастан достан тастан жыраулар жылаулар күміс жеміс теңіз егіз сөзім төзім көзім өзім'.split(' ')])].filter((w) => syllabify(w).length > 1)

export function rhymeTask(random: Random): RhymeTask {
  for (;;) {
    const word = pick(BANK, random)
    const scored = BANK.filter((w) => w !== word).map((w) => ({ w, score: wordRhyme(word, w) }))
    const good = scored.filter((s) => s.score >= 0.82)
    const bad = scored.filter((s) => s.score < 0.45)
    if (!good.length || bad.length < 3) continue
    const right = pick(good, random).w
    const options = shuffle([right, ...shuffle(bad, random).slice(0, 3).map((s) => s.w)], random)
    return { word, options, answer: options.indexOf(right), why: `${word} — ${right}: соңғы буындары үндес (${hyphenate(word) ?? word}, ${hyphenate(right) ?? right}). Қалған сөздердің соңғы буыны бөлек естіледі.` }
  }
}

export function finishTask(random: Random): FinishTask {
  for (;;) {
    const { lines } = pick(VERSES, random)
    const ending = lastWord(lines[3])
    const head = tidy(lines[3]).split(' ').slice(0, -1).join(' ')
    const rhymes = (word: string) => [0, 1].map((i) => lineRhyme(lines[i], `${head} ${word}`))
    if (measureLine(lines[3]).full !== 11 || !rhymes(ending).every((r) => r.score >= 0.7 && r.kind !== 'repeat')) continue
    const size = syllabify(ending).length
    const taken = new Set(words(lines.join(' ')))
    // Дұрыс емес сөз буынымен де, ұйқасымен де адастырмауы үшін ұйқасы анық бөлек сөздер ғана алынады.
    const wrong = BANK.filter((w) => !taken.has(w) && Math.abs(syllabify(w).length - size) <= 1 && rhymes(w).every((r) => r.score < 0.45))
    if (wrong.length < 3) continue
    const options = shuffle([ending, ...shuffle(wrong, random).slice(0, 3)], random)
    return { lines: [...lines.slice(0, 3), head], ending: /[.!?]$/.exec(lines[3])?.[0] ?? '.', options, answer: options.indexOf(ending), why: `${lastWord(lines[0])} — ${lastWord(lines[1])} — ${ending}: ұйқас сақталды, тармақ 11 буынға толды.` }
  }
}

/** Шумақ құрауға арналған алғашқы сөз: ойды бастап береді, шумақты жазбайды. */
export const PROMPTS = ['Туған жер', 'Ана тілім', 'Ең жақын досым', 'Мектептегі бір күн', 'Телефон мен кітап', 'Қысқы таң', 'Әжемнің шайы', 'Болашақ мамандығым', 'Домбыра үні', 'Жеңіс пен жеңіліс']

export interface VerseCheck { lines: { text: string; syllables: number; off: number }[]; scheme: string | null; pairs: string[]; issues: string[]; passed: boolean }

/** Шумақты бірден өлшейді. Мағынасын бағаламайды. */
export function checkVerse(lines: string[]): VerseCheck {
  const { rhythm, rhyme, issues } = validatePoem(lines, { meter: 11, scheme: 'а-а-ә-а' })
  const KIND = { full: 'толық', near: 'жақын', weak: 'әлсіз', repeat: 'бір сөз', redif: 'толық', none: 'жоқ' }
  return {
    lines: lines.map((text, i) => ({ text, syllables: rhythm.lines[i].syllables, off: rhythm.lines[i].off })),
    scheme: rhyme.scheme,
    pairs: rhyme.pairs.map(({ lines: [i, j], rhyme: r }) => `${lastWord(lines[i])} — ${lastWord(lines[j])}: ${KIND[r.kind]}`),
    issues: issues.filter((i) => i.confidence !== 'low').map((i) => i.text),
    passed: lines.length === 4 && rhythm.exact === 4 && rhyme.scheme !== null && rhyme.pairs.every((p) => p.rhyme.kind !== 'repeat' && p.rhyme.score >= 0.6),
  }
}

export interface SkillProgress { tries: number; right: number; /** Соңғы он жауап. */ recent: boolean[] }
export type Progress = Record<Skill, SkillProgress>
export const EMPTY: Progress = { count: { tries: 0, right: 0, recent: [] }, rhyme: { tries: 0, right: 0, recent: [] }, finish: { tries: 0, right: 0, recent: [] }, compose: { tries: 0, right: 0, recent: [] } }

export const record = (progress: Progress, skill: Skill, ok: boolean): Progress => {
  const { tries, right, recent } = progress[skill] ?? EMPTY[skill]
  return { ...progress, [skill]: { tries: tries + 1, right: right + (ok ? 1 : 0), recent: [...recent, ok].slice(-10) } }
}
/** Соңғы он жауаптың дұрыс үлесі. */
export const mastery = ({ recent }: SkillProgress) => (recent.length ? recent.filter(Boolean).length / recent.length : 0)
const MASTERED = { need: 5, share: 0.8 }
export const mastered = (p: SkillProgress) => p.recent.length >= MASTERED.need && mastery(p) >= MASTERED.share

/** Жеке кеңес: алдымен аренадағы шын шумақтардың әлсіз жері, сосын мектептегі нәтиже. */
export function recommend(progress: Progress, arena: { rhyme: number; rhythm: number; verses: number } | null): { skill: Skill; reason: string } {
  if (arena && arena.verses >= 2) {
    const [weak, value] = arena.rhythm <= arena.rhyme ? (['count', arena.rhythm] as const) : (['rhyme', arena.rhyme] as const)
    if (value < 14 && !mastered(progress[weak])) {
      return { skill: weak, reason: `Аренадағы ${arena.verses} шумағыңда ${weak === 'count' ? 'буын мен ырғақ' : 'ұйқас'} орта есеппен 20-дан ${Math.round(value)} ұпай алды. Осыдан баста.` }
    }
  }
  const next = SKILL_KEYS.find((k) => !mastered(progress[k]))
  if (!next) return { skill: 'compose', reason: 'Барлық жаттығуды меңгердің. Енді өз шумағыңды жазып, аренада айтысып көр.' }
  const p = progress[next]
  return {
    skill: next,
    reason: !p.tries ? `Келесі саты: ${SKILLS[next].name.toLowerCase()}. ${SKILLS[next].goal}`
      : `${SKILLS[next].name}: соңғы ${p.recent.length} жауаптың ${p.recent.filter(Boolean).length} дұрыс. Меңгеру үшін кемінде бес жауаптың оннан сегізі дұрыс болуы керек.`,
  }
}

const VOWEL = /[аәеёиоөұүыіэюя]/
/** Сөзді көзге көрсетуге буындайды: да-ла-мыз. Дыбыстық санмен сәйкес келмесе, null. */
export function hyphenate(word: string): string | null {
  const letters = [...word.toLowerCase()]
  const vowel = letters.map((c, i) => {
    if (c !== 'у') return VOWEL.test(c)
    const before = letters[i - 1]
    if (before && VOWEL.test(before)) return false
    return !(i === 0 && letters[1] && VOWEL.test(letters[1]))
  })
  const centres = vowel.flatMap((v, i) => (v ? [i] : []))
  if (!centres.length || centres.length !== syllabify(word).length) return null
  let out = ''
  letters.forEach((c, i) => {
    const next = centres.findIndex((at) => at >= i)
    const at = centres[next]
    const previous = centres[next - 1]
    // Екі дауыстының арасындағы соңғы дауыссыз келесі буынға кетеді.
    if (next > 0 && i === (at - previous > 1 ? at - 1 : at)) out += '-'
    out += c
  })
  return out
}
export function hyphenateLine(line: string): string | null {
  const parts = words(line).map(hyphenate)
  return parts.every((p) => p !== null) ? parts.join(' ') : null
}
