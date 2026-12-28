import { describe, expect, it } from 'vitest'
import { COMMON_VERSES, OPENING, SAMPLES, STYLE_VERSES, TOPIC_VERSES, type Style } from '../data/verses'
import { withTotal, type ModelOpinion } from '../engine/aytys-judge.service'
import { detectTopic } from '../engine/battle-context.service'
import { chooseVerse } from '../services/aqyn/mockAqyn'
import { analyse, DEFAULT_SETTINGS, matchReducer, matchWinner, tally, visibleResults, type Match, type MatchSettings } from './match'
import { countSyllables, findRhymes, validateVerse } from './poetics'

const everyVerse = [
  OPENING, ...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat(), ...COMMON_VERSES, ...SAMPLES,
]

describe('poetics', () => {
  it.each(everyVerse.flatMap((v) => v.lines.map((l) => [l])))('11 syllables: %s', (line) =>
    expect(countSyllables(line)).toBe(11))
  it('has no duplicate verses', () => {
    expect(new Set(everyVerse.map((v) => v.lines[0])).size).toBe(everyVerse.length)
  })
  it('validates input', () => {
    expect(validateVerse('')).toBe('too-short')
    expect(validateVerse('hello there friend\nhow are you')).toBe('not-cyrillic')
    expect(validateVerse(OPENING.lines.join('\n'), [OPENING.lines])).toBe('repeat')
    expect(validateVerse(SAMPLES[0].lines.join('\n'))).toBeNull()
  })
  it('finds rhymes', () => expect(findRhymes('шырақ', ['сұрақ', 'дала', 'жырақ'])).toEqual(expect.arrayContaining(['сұрақ', 'жырақ'])))
})

const MINE = ['Сөзімнің түбі терең, теңіз мұхит', 'Кемеңді жүздіре алмай қалма тұнып', 'Қайық пен ескек берсем, жете алмассың', 'Жағада отырғаның жөн шығар бұғып']

function play(settings: MatchSettings, verse: (round: number) => string[]) {
  let m = matchReducer(null, { type: 'start', id: 'x', settings }) as Match
  const reply = () => {
    const lines = chooseVerse({
      settings, topic: m.suggested ?? settings.topic, suggested: !!m.suggested, round: m.results.length, history: m.turns,
    }).lines
    m = matchReducer(m, { type: 'reply', matchId: 'x', lines })!
  }
  reply()
  m = matchReducer(m, { type: 'recited' })!
  for (let r = 1; r <= settings.rounds; r++) {
    expect(m.status).toBe('human')
    m = matchReducer(m, { type: 'submit', lines: verse(r) })!
    reply()
    expect(visibleResults(m)).toHaveLength(r - 1)
    m = matchReducer(m, { type: 'recited' })!
  }
  return m
}

describe('match', () => {
  it.each(['traditional', 'modern', 'humorous'] as Style[])('plays 10 rounds without repeats: %s', (style) => {
    const m = play({ ...DEFAULT_SETTINGS, style, rounds: 10 }, () => MINE)
    expect(m.status).toBe('finished')
    const spoken = m.turns.filter((t) => t.side === 'ai').map((t) => t.lines[0])
    expect(spoken).toHaveLength(11)
    expect(new Set(spoken).size).toBe(11)
  })
  it('a good verse wins, a weak one loses', () => {
    const good = play(DEFAULT_SETTINGS, () => MINE)
    expect(tally(good.results).human).toBeGreaterThan(0)
    const weak = play(DEFAULT_SETTINGS, () => ['мен үйге қайттым', 'сен қайда барасың ертең кешке достарыңмен'])
    expect(matchWinner(weak)).toBe('ai')
    expect(analyse(weak).human.rhyme).toBeLessThan(12)
  })
  it('discounts ready-made samples', () => {
    const m = play({ ...DEFAULT_SETTINGS, level: 'pro' }, (r) => SAMPLES[r - 1].lines)
    expect(m.turns[1].assisted).toBe(true)
    expect(m.turns[1].score!.total).toBe(Math.round(m.turns[1].evaluation!.score.total * 0.7))
  })
  it('judges both sides by the same measure', () => {
    const lines = MINE
    const at = (side: 'human' | 'ai') => {
      let m = matchReducer(null, { type: 'start', id: 'x', settings: DEFAULT_SETTINGS })!
      m = matchReducer(matchReducer(m, { type: 'reply', matchId: 'x', lines: OPENING.lines }), { type: 'recited' })!
      const first = side === 'human' ? lines : ['Мен бүгін үйге қайттым']
      m = matchReducer(m, { type: 'submit', lines: first })!
      return matchReducer(m, { type: 'reply', matchId: 'x', lines: side === 'ai' ? lines : ['Мен бүгін үйге қайттым'] })!.turns.find((t) => t.side === side && t.round)!.score!
    }
    expect(at('human').rhyme).toBe(at('ai').rhyme)
    expect(at('human').rhythm).toBe(at('ai').rhythm)
  })
  it('breaks a tie in rounds by total points', () => {
    const round = (n: number, human: number, ai: number) => ({ round: n, human, ai, winner: human > ai ? 'human' as const : 'ai' as const })
    expect(matchWinner({ results: [round(1, 80, 50), round(2, 60, 62)] })).toBe('human')
    expect(matchWinner({ results: [round(1, 80, 50), round(2, 50, 80)] })).toBe('draw')
  })

  const opinion = (n: number): ModelOpinion => ({ meaning: n, meaningWhy: '', wit: n, witWhy: '', answer: n, answerWhy: '', bestLine: 1, weakLine: 0, weakWhy: '', grammar: [] })
  function awaiting() {
    let m = matchReducer(null, { type: 'start', id: 'x', settings: { ...DEFAULT_SETTINGS, rounds: 1 } })!
    m = matchReducer(m, { type: 'reply', matchId: 'x', lines: OPENING.lines, awaiting: true })!
    m = matchReducer(matchReducer(m, { type: 'recited' }), { type: 'submit', lines: MINE })!
    return matchReducer(m, { type: 'reply', matchId: 'x', lines: SAMPLES[0].lines, awaiting: true })!
  }
  it('waits for the model judge before showing the round', () => {
    const recited = matchReducer(awaiting(), { type: 'recited' })!
    expect([recited.status, visibleResults(recited).length]).toEqual(['judging', 0])
    const judged = matchReducer(recited, { type: 'opinion', matchId: 'x', round: 1, opinions: { human: opinion(20), ai: opinion(0) } })!
    expect([judged.status, judged.results[0].winner, judged.turns[1].evaluation!.source]).toEqual(['finished', 'human', 'model'])
  })
  it('keeps the measured score when the model judge fails', () => {
    const early = matchReducer(awaiting(), { type: 'opinion', matchId: 'x', round: 1, opinions: null })!
    expect(early.status).toBe('reciting')
    expect(matchReducer(early, { type: 'recited' })!.status).toBe('finished')
    expect(early.turns[1].evaluation!.source).toBe('rules')
  })
  it('lets a teacher overrule the round and take it back', () => {
    const before = matchReducer(matchReducer(awaiting(), { type: 'opinion', matchId: 'x', round: 1, opinions: null }), { type: 'recited' })!
    const all = (n: number) => withTotal({ rhyme: n, rhythm: n, meaning: n, wit: n, answer: n })
    const after = matchReducer(before, { type: 'expert', round: 1, by: 'Ұстаз', scores: { human: all(5), ai: all(19) } })!
    expect([after.results[0].human, after.results[0].ai, matchWinner(after)]).toEqual([25, 95, 'ai'])
    expect(matchReducer(after, { type: 'expert', round: 1, by: '', scores: null })!.results).toEqual(before.results)
  })
  it('opens and answers on the chosen topic', () => {
    expect(detectTopic(['Туған жер, кең дала'])).toBe('dala')
    const topic = { kind: 'topic', id: 'til' } as const
    const request = { settings: { ...DEFAULT_SETTINGS, topic }, topic, suggested: false, round: 0, history: [] }
    expect(chooseVerse(request).id).toBe('til')
    expect(chooseVerse({ ...request, topic: { kind: 'topic', id: 'namys' }, suggested: true, history: [{ side: 'human', lines: ['Домбыра күйі'] }] }).id).toBe('namys')
    expect(chooseVerse({ ...request, history: [{ side: 'human', lines: ['Домбыра күйі'] }] }).id).toBe('dombyra')
  })
  it('ignores a late reply from an abandoned match', () => {
    const m = matchReducer(null, { type: 'start', id: 'new', settings: DEFAULT_SETTINGS })!
    expect(matchReducer(m, { type: 'reply', matchId: 'old', lines: MINE })).toBe(m)
  })
})
