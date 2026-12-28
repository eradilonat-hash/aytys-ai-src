import { detectJabs } from './battle-context.service.ts'
import { words } from './kazakh-phonetics.ts'
import { validatePoem, type Confidence, type PoetryReport } from './poetry-validator.service.ts'

/** Қазылар алқасы: бес өлшем, әрқайсысы 20 ұпайдан. Кімнің адам, кімнің ИИ екені ескерілмейді. */
export type Criterion = 'rhyme' | 'rhythm' | 'meaning' | 'wit' | 'answer'
export type Score = Record<Criterion, number> & { total: number }
export const MAX = 20

export const CRITERIA: Record<Criterion, { name: string; how: string; advice: string }> = {
  rhyme: { name: 'Ұйқас', how: 'Тармақ соңындағы буындардың дыбыстық үндестігі және ұйқас сызбасы.', advice: 'Бірінші, екінші және төртінші тармақтың соңын үндестір.' },
  rhythm: { name: 'Буын және ырғақ', how: 'Әр тармақтың буын саны, біркелкілігі және сөз арасындағы кідіріс.', advice: 'Әр тармақтың буынын он бірге жеткіз.' },
  meaning: { name: 'Мағына', how: 'Шумақтың ойы түсінікті ме, тармақтары бір-біріне байланған ба.', advice: 'Бір ойды алып, төртінші тармақта түйіндеп шық.' },
  wit: { name: 'Тапқырлық', how: 'Теңеу мен сөз ойыны тосын ба, бұрын айтылғанды қайталамай ма.', advice: 'Айтылған сөзді қайталамай, жаңа теңеу қос.' },
  answer: { name: 'Жауаптың дәлдігі', how: 'Қарсыластың нақты сөзіне, қағытуына жауап берілді ме.', advice: 'Қарсыласыңның ең өткір сөзін іліп ал да, соған жауап бер.' },
}
export const CRITERION_KEYS = Object.keys(CRITERIA) as Criterion[]

export const withTotal = (parts: Record<Criterion, number>): Score => {
  const clean = Object.fromEntries(CRITERION_KEYS.map((k) => [k, Math.round(Math.min(MAX, Math.max(0, parts[k] || 0)))])) as Record<Criterion, number>
  return { ...clean, total: CRITERION_KEYS.reduce((sum, k) => sum + clean[k], 0) }
}

export interface Evaluation {
  score: Score
  notes: Record<Criterion, string>
  best: number | null
  weak: { line: number; why: string } | null
  issues: string[]
  /** Пішін бағасының сенімділігі. */
  confidence: Confidence
  /** Мағына, тапқырлық, дәлдік: модель оқыды ма, әлде сөздік белгілерден шамаланды ма. */
  source: 'rules' | 'model'
  /** Жауаптың дәлдігін жергілікті модель де тексерген. */
  heard?: boolean
}

export interface JudgeInput {
  lines: string[]
  opponent: string[]
  earlier?: string[]
  topicStems?: string[]
}

const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)))
const stems = (lines: string[]) => new Set(words(lines.join(' ')).filter((w) => w.length > 3).map((w) => w.slice(0, 4)))
const RHYME_WORD = { full: 'толық', near: 'жақын', weak: 'әлсіз', repeat: 'қайталау', redif: 'редиф', none: 'жоқ' }

/** Ереже мағынаны түсінбейді, сондықтан бұл үш өлшемге толық ұпай бере алмайды. */
const GUESS_CAP = 16

function formNotes({ rhyme, rhythm }: PoetryReport, lines: string[]) {
  const pairs = rhyme.pairs.map(({ lines: [i, j], rhyme: r }) => `${words(lines[i]).at(-1) ?? ''} — ${words(lines[j]).at(-1) ?? ''} (${RHYME_WORD[r.kind]})`)
  return {
    rhyme: pairs.length ? `${rhyme.scheme ? `Сызбасы ${rhyme.scheme}` : 'Тұрақты сызба табылмады'}. ${pairs.join(', ')}.` : 'Ұйқасты салыстыратын екінші тармақ жоқ.',
    rhythm: `${rhythm.meter} буындық өлшем. Тармақтары: ${rhythm.lines.map((l) => (l.contracted < l.syllables && !l.off && l.syllables !== rhythm.meter ? `${l.syllables} (кірігіп ${rhythm.meter})` : l.syllables)).join(', ')} буын.`,
  }
}

/** Тек мәтіннен есептелетін баға: ұйқас пен ырғақ өлшенеді, қалғаны шамаланады. */
export function judgeByRules({ lines, opponent, earlier = [], topicStems = [] }: JudgeInput): Evaluation {
  const report = validatePoem(lines)
  const all = words(lines.join(' '))
  const own = stems(lines)
  const heard = stems(opponent)
  const known = stems(earlier)
  const said = new Set([...earlier, ...opponent].map((line) => words(line).join(' ')))
  const fresh = lines.length ? lines.filter((line) => !said.has(words(line).join(' '))).length / lines.length : 0
  const complete = Math.min(1, lines.length / 4)
  const length = Math.min(1, all.length / 14)

  const shared = [...own].filter((s) => heard.has(s)).length
  const onTopic = all.some((word) => topicStems.some((stem) => word.startsWith(stem)))
  const direct = all.some((w) => /^(сен|саған|сені|сенің|сенен)$/.test(w) || /(сың|сің|ңыз|ңіз)$/.test(w))
  const theirs = new Set(detectJabs(opponent).map((j) => j.id))
  const sameJab = detectJabs(lines).some((j) => j.id !== 'greeting' && theirs.has(j.id))
  const variety = all.length ? new Set(all).size / all.length : 0
  const novelty = own.size ? [...own].filter((s) => !known.has(s)).length / own.size : 0

  const rhyme = share(report.rhyme.score, 0.35, 0.9) * (report.rhyme.scheme ? 1 : 0.6) * complete
  const guess = (value: number) => GUESS_CAP * value * length * fresh
  const score = withTotal({
    rhyme: MAX * rhyme,
    rhythm: MAX * report.rhythm.score * (0.5 + 0.5 * complete),
    meaning: guess(0.55 + (topicStems.length ? (onTopic ? 0.45 : 0) : 0.2 + Math.min(1, shared / 2) * 0.25)),
    wit: guess(0.45 * variety + 0.55 * novelty),
    answer: guess(0.2 + Math.min(1, shared / 2) * 0.45 + (direct ? 0.15 : 0) + (sameJab ? 0.2 : 0)),
  })

  const faults = lines.map((_, i) => report.issues.filter((issue) => issue.line === i && issue.confidence !== 'low'))
  const worst = faults.reduce((top, list, i) => (list.length > faults[top].length ? i : top), 0)
  const freshness = lines.map((line, i) => (faults[i].length ? -1 : [...stems([line])].filter((s) => !known.has(s)).length))
  const top = freshness.indexOf(Math.max(...freshness))
  return {
    score,
    notes: {
      ...formNotes(report, lines),
      meaning: topicStems.length ? (onTopic ? 'Тақырыптың түйін сөзі бар.' : 'Тақырыптың түйін сөзі кездеспеді.') : 'Еркін тақырып: шумақтың толықтығы мен байланысы ғана ескерілді.',
      wit: `Жаңа сөздің үлесі ${Math.round(novelty * 100)}%.`,
      answer: shared || sameJab ? 'Қарсыластың сөзі іліп алынған.' : 'Қарсыластың сөзіне тікелей сілтеме табылмады.',
    },
    best: lines.length && freshness[top] > 0 ? top : null,
    weak: lines.length && faults[worst].length ? { line: worst, why: faults[worst][0].text } : null,
    issues: report.issues.map((issue) => issue.text),
    confidence: report.confidence,
    source: 'rules',
  }
}

/** Тілдік модельдің пікірі. Пішінді бәрібір өлшеуіш бағалайды. */
export interface ModelOpinion {
  meaning: number; meaningWhy: string
  wit: number; witWhy: string
  answer: number; answerWhy: string
  /** 1-ден басталатын тармақ нөмірі, жоқ болса 0. */
  bestLine: number
  weakLine: number; weakWhy: string
  grammar: string[]
}

export function withOpinion(rules: Evaluation, opinion: ModelOpinion, lines: number): Evaluation {
  const inside = (n: number) => Number.isInteger(n) && n >= 1 && n <= lines
  return {
    ...rules,
    score: withTotal({ ...rules.score, meaning: opinion.meaning, wit: opinion.wit, answer: opinion.answer }),
    notes: { ...rules.notes, meaning: opinion.meaningWhy, wit: opinion.witWhy, answer: opinion.answerWhy },
    best: inside(opinion.bestLine) ? opinion.bestLine - 1 : rules.best,
    weak: inside(opinion.weakLine) ? { line: opinion.weakLine - 1, why: opinion.weakWhy } : rules.weak,
    issues: [...rules.issues, ...opinion.grammar],
    source: 'model',
  }
}

/** Модельдің «жауап берді ме» деген сұраққа сенімі (логарифм айырмасы) ұпайға ауысады. Екі жаққа бір өлшем. */
export function relevancePoints(value: number) {
  const steps: [number, number][] = [[-6, 2], [-2.2, 10], [2, GUESS_CAP]]
  if (value <= steps[0][0]) return steps[0][1]
  for (let i = 1; i < steps.length; i++) {
    const [[x0, y0], [x1, y1]] = [steps[i - 1], steps[i]]
    if (value <= x1) return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0)
  }
  return GUESS_CAP
}

/** Шағын жергілікті модель баға қоя алмайды, бірақ жауаптың дәл-дәл еместігін сезеді: оның пікірі ереженің бағасымен тең бөлінеді. */
export function withRelevance(rules: Evaluation, value: number | null | undefined): Evaluation {
  if (value === null || value === undefined || !Number.isFinite(value) || !rules.score.answer) return rules
  const points = relevancePoints(value)
  const verdict = points >= 12 ? 'қарсыластың сөзіне дәл жауап деп оқыды' : points >= 8 ? 'жауапты жартылай ғана көрді' : 'қарсыластың сөзіне жауап көрмеді'
  return {
    ...rules,
    score: withTotal({ ...rules.score, answer: (rules.score.answer + points) / 2 }),
    notes: { ...rules.notes, answer: `${rules.notes.answer} Тілдік модель ${verdict}.` },
    heard: true,
  }
}

/** Шумақтың жақсы жері мен түзететін жері, қарапайым сөзбен. */
export function explainTurn(lines: string[], evaluation: Evaluation) {
  const { rhyme, rhythm } = validatePoem(lines)
  const good: string[] = []
  if (evaluation.best !== null && lines[evaluation.best]) good.push(`«${lines[evaluation.best].replace(/[.,!?;:]+$/, '')}» — ең сәтті тармақ.`)
  if (rhythm.lines.length >= 4 && rhythm.exact === rhythm.lines.length) good.push(`Барлық тармақ ${rhythm.meter} буыннан: ырғағы бұзылмаған.`)
  const strong = rhyme.pairs.filter(({ rhyme: r }) => r.kind === 'full' || r.kind === 'redif').map(({ lines: [i, j] }) => `${words(lines[i]).at(-1)} — ${words(lines[j]).at(-1)}`)
  if (rhyme.scheme && strong.length) good.push(`Ұйқасы анық: ${strong.slice(0, 2).join(', ')}.`)
  if (evaluation.score.answer >= 12) good.push('Қарсыластың сөзін іліп алып, жауап қайтарған.')

  const weakest = [...CRITERION_KEYS].sort((a, b) => evaluation.score[a] - evaluation.score[b]).filter((k) => evaluation.score[k] < 14).slice(0, 2)
  return { good, tips: weakest.map((k) => CRITERIA[k].advice) }
}

/** Раундты кім және не үшін алды. Есеп екі жаққа бірдей жүреді. */
export function explainRound(human: Score, ai: Score, name: string, assisted = false) {
  if (human.total === ai.total) return `Ұпай тең: ${human.total} : ${ai.total}. Екі жақтың артығы мен кемі бірін-бірі өтеді.`
  const sign = human.total > ai.total ? 1 : -1
  const [winner, loser] = sign > 0 ? [name, 'AI ақын'] : ['AI ақын', name]
  const gaps = CRITERION_KEYS.map((k) => ({ name: CRITERIA[k].name.toLowerCase(), gap: (human[k] - ai[k]) * sign }))
  const list = (rows: typeof gaps) => rows.map(({ name: n, gap }) => `${n} (+${Math.abs(gap)})`).join(', ')
  const won = gaps.filter((g) => g.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 3)
  const lost = gaps.filter((g) => g.gap < 0).sort((a, b) => a.gap - b.gap).slice(0, 2)
  return [
    `Раундты ${winner} алды: ${human.total} : ${ai.total}.`,
    won.length ? `Шешуші айырма: ${list(won)}.` : '',
    lost.length ? `${loser} мына жерде басым болды: ${list(lost)}.` : '',
    assisted ? 'Үлгі шумақ қолданылғаны үшін адамның ұпайы 30%-ға кемітілді.' : '',
  ].filter(Boolean).join(' ')
}
