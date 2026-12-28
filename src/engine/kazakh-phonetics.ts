/** Қазақ сөзінің дыбыстық құрылымы. Әріп емес, дыбыс пен буын есептеледі. */

export const words = (text: string) => text.toLowerCase().match(/[а-яёәғқңөұүһі]+/g) ?? []

export type Harmony = 'back' | 'front' | 'neutral'

interface Vowel { harmony: Harmony; open: boolean; round: boolean }
const VOWELS: Record<string, Vowel> = {
  а: { harmony: 'back', open: true, round: false },
  ә: { harmony: 'front', open: true, round: false },
  е: { harmony: 'front', open: true, round: false },
  о: { harmony: 'back', open: true, round: true },
  ө: { harmony: 'front', open: true, round: true },
  ы: { harmony: 'back', open: false, round: false },
  і: { harmony: 'front', open: false, round: false },
  ұ: { harmony: 'back', open: false, round: true },
  ү: { harmony: 'front', open: false, round: true },
  у: { harmony: 'neutral', open: false, round: true },
  и: { harmony: 'neutral', open: false, round: false },
}
const isVowel = (sound: string) => sound in VOWELS

/** Йотталған әріптер екі дыбысқа жіктеледі, «э» — «е»-нің нұсқасы. */
const IOTATED: Record<string, string> = { я: 'йа', ю: 'йу', ё: 'йо', э: 'е', щ: 'ш', ъ: '', ь: '', в: 'у̯', ф: 'п', х: 'қ', һ: 'қ', ц: 'с', ч: 'ш' }

/** Дауыссыз «у» (тау, уақыт) W болып белгіленеді. */
export function toSounds(word: string): string[] {
  const letters = [...word.toLowerCase()].flatMap((c) => (c in IOTATED ? (IOTATED[c] === 'у̯' ? ['W'] : [...IOTATED[c]]) : [c]))
  const sounds: string[] = []
  letters.forEach((c, i) => {
    if (c !== 'у') return void sounds.push(c)
    const before = sounds.at(-1)
    const afterVowel = before !== undefined && isVowel(before) && before !== 'у'
    const opensBeforeVowel = i === 0 && letters[1] !== undefined && isVowel(letters[1])
    sounds.push(afterVowel || opensBeforeVowel ? 'W' : 'у')
  })
  return sounds
}

export interface Syllable { onset: string[]; nucleus: string; coda: string[] }

/** Буынға бөлу: екі дауыстының арасындағы соңғы дауыссыз келесі буынға кетеді. */
export function syllabify(word: string): Syllable[] {
  const sounds = toSounds(word)
  const centres = sounds.flatMap((s, i) => (isVowel(s) ? [i] : []))
  return centres.map((at, n) => {
    const previous = n ? centres[n - 1] : -1
    const next = centres[n + 1]
    const start = n === 0 ? 0 : at - previous > 1 ? at - 1 : at
    const end = next === undefined ? sounds.length : next - at > 1 ? next - 1 : next
    return { onset: sounds.slice(start, at), nucleus: sounds[at], coda: sounds.slice(at + 1, end) }
  })
}

export const countSyllables = (line: string) => words(line).reduce((sum, word) => sum + syllabify(word).length, 0)

export interface SyllableCount {
  /** Әр сөз бөлек айтылғандағы саны. */
  full: number
  /** Сөз аралығында дауыстылар кірігіп айтылса («жүздіре алмай» — «жүздіралмай»). */
  contracted: number
  /** Санға кірмей қалған таңба бар: латын әрпі не цифр. */
  unreadable: boolean
  /** Сөз соңындағы буын шекаралары. */
  breaks: number[]
}

export function measureLine(line: string): SyllableCount {
  const list = words(line)
  const breaks: number[] = []
  let full = 0
  let elisions = 0
  list.forEach((word, i) => {
    full += syllabify(word).length
    breaks.push(full)
    const next = list[i + 1]
    if (next && syllabify(word).length > 1 && isVowel(toSounds(word).at(-1) ?? '') && isVowel(toSounds(next)[0] ?? '')) elisions++
  })
  return { full, contracted: full - elisions, unreadable: /[a-z\d]/i.test(line), breaks }
}

/** Дауыстылардың жақындығы: жуан-жіңішке сыңары, ашық-қысаң, еріндік белгілері. */
export function vowelLikeness(a: string, b: string) {
  if (a === b) return 1
  // «А» мен «е» жалғауда сыңар (-лар/-лер), бірақ құлаққа екі бөлек естіледі.
  if (a + b === 'ае' || a + b === 'еа') return 0.55
  const x = VOWELS[a]
  const y = VOWELS[b]
  if (!x || !y) return 0
  if (x.open === y.open && x.round === y.round) return x.harmony !== y.harmony ? 0.85 : 0.75
  if (x.open === y.open) return 0.45
  return x.round === y.round ? 0.3 : 0.1
}

const PAIRS = ['қғ', 'кг', 'қк', 'ғг', 'пб', 'тд', 'сз', 'шж', 'ғк', 'қг']
const GROUPS: [string, number][] = [['мнң', 0.7], ['лрйW', 0.5], ['сзшж', 0.5], ['птқк', 0.4], ['бдғг', 0.4]]

/** Дауыссыздардың жақындығы: ұяң-қатаң сыңары, жасалу тәсілі. */
export function consonantLikeness(a: string, b: string) {
  if (a === b) return 1
  if (PAIRS.some((p) => p.includes(a) && p.includes(b))) return 0.8
  return GROUPS.find(([g]) => g.includes(a) && g.includes(b))?.[1] ?? 0
}

const VOICELESS = new Set('пткқсшщчцхфһ')
const HARMONIC_SUFFIX = /^(.*?)([лдт][ае]р|[ндт][ыі]ң|[ндт][ае]н|[ғқ]а|[гк]е)$/

/**
 * Қосымшаның үндестік заңына қайшы көрінетін жері. Сөздік жоқ, сондықтан бұл — күдік, үкім емес.
 */
export function suffixDoubt(word: string): string | null {
  const match = HARMONIC_SUFFIX.exec(word)
  if (!match) return null
  const [, stem, suffix] = match
  const stemSyllables = syllabify(stem)
  if (stem.length < 3 || !stemSyllables.length) return null
  const last = stemSyllables.at(-1)!.nucleus
  const own = [...suffix].find(isVowel)!
  // «ә», «и», «у» соңында қосымша екі түрлі де жалғана береді.
  const known = last !== 'ә' && VOWELS[last].harmony !== 'neutral'
  if (known && VOWELS[last].harmony !== VOWELS[own].harmony) return 'үндестік заңы'
  if (/^л[ае]р$/.test(suffix) && VOICELESS.has(stem.at(-1)!)) return 'көптік жалғауы'
  return null
}
