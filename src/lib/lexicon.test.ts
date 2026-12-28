import { expect, it } from 'vitest'
import raw from '../data/lexicon.json'
import { COMMON_VERSES, SAMPLES, STYLE_VERSES, TOPIC_VERSES } from '../data/verses.ts'
import { wordRhyme } from '../engine/poetry-validator.service.ts'
import { checkDailyVerse, checkEnding, checkRhyme, dailyPlan, RHYME_OK, RHYME_WORDS } from './daily.ts'
import { beginTurn, canClose, duelScore, firstSeat, mark, nextRound, startDuel, submitVerse, type Duel, type Judging } from './duel.ts'
import { buildLexicon, searchRhymes } from './lexicon.ts'
import { countSyllables } from './poetics.ts'

const lex = buildLexicon(raw.words)
const VERSES = [...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat(), ...COMMON_VERSES, ...SAMPLES]

it('holds clean dictionary words with syllables', () => {
  expect(lex.entries.length).toBeGreaterThan(9000)
  expect(lex.entries.filter((e) => !/^[а-яёәғқңөұүһі]{2,}$/.test(e.word) || e.syllables < 1).map((e) => e.word)).toEqual([])
  expect(lex.find('дала')).toMatchObject({ syllables: 2, parts: ['n'] })
})
it('knows inflected words but not noise', () => {
  const unknown = ['далам', 'даланың', 'балалар', 'кітабы', 'жүрегім', 'домбыраның', 'достарым', 'арманға', 'теңізге', 'сөзімді', 'барды', 'оқыды', 'елімнің', 'тауларда'].filter((w) => !lex.has(w))
  expect(unknown).toEqual([])
  expect(['йцукен', 'фывап', 'ааааа', 'ләблаблә', 'құрқұрқұр', 'бджғл', 'ололол'].filter(lex.has)).toEqual([])
  const share = VERSES.map((v) => { const w = v.lines.join(' ').toLowerCase().match(/[а-яёәғқңөұүһі]+/g)!; return w.filter(lex.has).length / w.length })
  expect(Math.min(...share)).toBeGreaterThanOrEqual(0.5)
})
it('finds rhymes, best first', () => {
  const found = searchRhymes(lex, 'дала')
  expect(found.map((m) => m.word)).toContain('бала')
  expect(found.every((m, i) => !i || found[i - 1].score >= m.score)).toBe(true)
  expect(searchRhymes(lex, 'туған дала')[0].word).toBe(found[0].word)
  expect(searchRhymes(lex, '')).toEqual([])
})
it('offers daily words that have enough rhymes in the dictionary', () => {
  expect(RHYME_WORDS.map((w) => [w, lex.entries.filter((e) => e.word !== w && wordRhyme(w, e.word) >= RHYME_OK).length] as const).filter(([, n]) => n < 20)).toEqual([])
})
it('gives the same plan all day and an unfinished verse that can be finished', () => {
  expect(dailyPlan('2026-12-29')).toEqual(dailyPlan('2026-12-29'))
  expect(dailyPlan('2026-12-30')).not.toEqual(dailyPlan('2026-12-29'))
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10))
  for (const day of days) {
    const { start, known } = dailyPlan(day)
    expect(start).toHaveLength(3)
    expect(checkEnding(start, known, '', lex.has).filter((p) => !p.includes('ұйқас')), known).toEqual([])
    expect(checkEnding(start, known, known, lex.has).length).toBeGreaterThan(0)
  }
})
it('checks the daily verse and rhymes', () => {
  const own = ['Ауылым алыста тұр таудан асып,', 'Барамын сол ауылға мен адасып.', 'Жолымда самал желдер есіп тұрса,', 'Жүремін армандармен араласып.']
  expect(own.map(countSyllables)).toEqual([11, 11, 11, 11])
  expect(checkDailyVerse(own, lex.has)).toEqual([])
  expect(checkDailyVerse(own.slice(0, 3), lex.has)).toHaveLength(1)
  expect(checkDailyVerse(Array(4).fill('ла ла ла ла ла ла ла ла ла ла ла'), lex.has).length).toBeGreaterThan(0)
  expect(checkRhyme('дала', 'бала', [], lex.has)).toBeNull()
  expect(checkRhyme('дала', 'бала', ['бала'], lex.has)).toContain('бар')
  expect(checkRhyme('дала', 'жүрек', [], lex.has)).toContain('ұйқаспайды')
  expect(checkRhyme('дала', 'фшала', [], lex.has)).toContain('сөздікте')
})

const settings = (judging: Judging, rounds = 1) => ({ names: ['Айша', 'Ерлан'] as [string, string], seconds: 30, rounds, judging, topic: '' })
const good = ['Намысым — найзағайдай жарқылдаған,', 'Қиында қалтырамай, талпындырған.', 'Жеңіс бар, жеңіліс бар айтыста да,', 'Жеңеді арын таза сақтап қалған.']
const poor = ['Мен үйге келдім', 'Күн суық']
const say = (d: Duel, lines: string[]) => submitVerse(beginTurn(d, 1000), lines, false)
it('runs a duel of two people to the scoreboard', () => {
  let d = startDuel('d', settings('auto', 3))
  expect(beginTurn(d, 1000).deadline).toBe(31_000)
  expect(submitVerse(d, good, false)).toBe(d)
  for (let r = 1; r <= 3; r++) {
    expect(d.seat).toBe(firstSeat(r))
    const line = (seat: number) => (seat ? poor.map((l) => `${l} ${r}`) : r === 1 ? good : [])
    d = say(d, line(d.seat))
    expect(d.status).toBe('ready')
    d = say(d, line(d.seat))
    expect(d.status).toBe('review')
    d = nextRound(d)
  }
  expect(d.status).toBe('finished')
  const { rounds, won } = duelScore(d)
  expect(rounds).toHaveLength(3)
  expect(rounds[0].winner).toBe(0)
  expect(won[0] + won[1]).toBeLessThanOrEqual(3)
})
it('waits for the judge in the manual mode', () => {
  let d = say(say(startDuel('d', settings('manual')), good), poor)
  expect(canClose(d)).toBe(false)
  expect(nextRound(d)).toBe(d)
  d = mark(mark(d, 0, { meaning: 0, wit: 0 }), 1, { meaning: 20, wit: 20 })
  expect(duelScore(d).rounds[0].winner).toBe(1)
  expect(nextRound(d).status).toBe('finished')
})
it('gives nothing for a repeated or empty verse', () => {
  const d = say(say(startDuel('d', settings('auto')), good), good)
  expect(duelScore(d).rounds[0].points[1]).toBe(0)
  expect(duelScore(say(say(startDuel('d', settings('auto')), []), [])).winner).toBeNull()
})
