import { describe, expect, it } from 'vitest'
import { COMMON_VERSES, OPENING, SAMPLES, STYLE_VERSES, TOPIC_VERSES } from '../data/verses'
import { judgeByRules, withOpinion, withTotal, type ModelOpinion } from './aytys-judge.service'
import { buildContext, detectJabs, findRepetition } from './battle-context.service'
import { countSyllables, measureLine, suffixDoubt, syllabify } from './kazakh-phonetics'
import { analyseRhyme, analyseRhythm, lineRhyme, validatePoem, wordRhyme } from './poetry-validator.service'

const corpus = [OPENING, ...COMMON_VERSES, ...SAMPLES, ...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat()]
const GOOD = SAMPLES[0].lines
const ACCUSED = ['Сен темірден жаралған, жүрегің жоқ,', 'Ақындықтың мәнісін білмейсің көп.']

describe('syllables', () => {
  it.each([['тау', 1], ['туу', 2], ['суық', 2], ['дәуір', 2], ['уақыт', 2], ['бару', 2], ['қиын', 2], ['оқуы', 3], ['тәуелсіз', 3], ['интеллект', 3], ['поэзия', 4], ['ауыл', 2], ['', 0]])(
    'counts %s', (word, n) => expect(countSyllables(word)).toBe(n))
  it('does not count letters', () => expect(countSyllables('шырт')).toBe(countSyllables('ол')))
  it('splits into syllables', () => {
    expect(syllabify('домбыра').map((s) => s.onset.join('') + s.nucleus + s.coda.join(''))).toEqual(['дом', 'бы', 'ра'])
  })
  it('knows that vowels merge between words', () => {
    expect(measureLine('Кемеңді жүздіре алмай қалма тұнып')).toMatchObject({ full: 12, contracted: 11 })
  })
  it('admits it cannot read Latin and digits', () => expect(validatePoem([...GOOD.slice(0, 3), 'AI менің 5 атым']).confidence).toBe('low'))
})

describe('rhyme', () => {
  it.each([['шырақ', 'сұрақ'], ['тұнып', 'бұғып'], ['жүрер', 'өнер'], ['жарқылдап', 'тарқылдап']])('%s and %s rhyme', (a, b) =>
    expect(wordRhyme(a, b)).toBeGreaterThan(0.7))
  it.each([['дала', 'кітап'], ['жүрек', 'домбыра'], ['жол', 'сезім']])('%s and %s do not', (a, b) =>
    expect(wordRhyme(a, b)).toBeLessThan(0.48))
  it('tells a rhyme from matching suffixes', () => {
    expect(lineRhyme('ол келді', 'ол барды').kind).toBe('weak')
    expect(wordRhyme('келді', 'барды')).toBeLessThan(wordRhyme('келді', 'сенді'))
  })
  it('treats repetition and redif differently', () => {
    expect(lineRhyme('мен келдім', 'олар келдім').kind).toBe('repeat')
    expect(lineRhyme('жанған шырақ бар', 'қойған сұрақ бар').kind).toBe('redif')
  })
  it('names the scheme', () => {
    expect(analyseRhyme(GOOD).scheme).toBe('а-а-ә-а')
    expect(analyseRhyme(['бір шырақ', 'екі дала', 'үш сұрақ', 'төрт қала']).scheme).toBe('а-ә-а-ә')
    expect(analyseRhyme(['бір шырақ', 'екі дала', 'үш кітап', 'төрт сезім']).scheme).toBeNull()
  })
  it.each(corpus.map((v) => [v.id, v.lines] as const))('finds a scheme in %s', (_, lines) => expect(analyseRhyme(lines).scheme).not.toBeNull())
})

describe('rhythm and language', () => {
  it('fits every verse of the corpus to 11 syllables', () => {
    for (const { lines } of corpus) {
      const { meter, lines: rows } = analyseRhythm(lines)
      expect([meter, ...rows.map((r) => r.off)]).toEqual([11, 0, 0, 0, 0])
    }
  })
  it('points at the broken line and says what to do', () => {
    const { issues } = validatePoem([GOOD[0], `${GOOD[1]} және тағы`, GOOD[2], GOOD[3]], { meter: 11 })
    expect(issues.find((i) => i.kind === 'syllables')).toMatchObject({ line: 1, confidence: 'high' })
    expect(issues.find((i) => i.kind === 'syllables')!.text).toContain('қысқарт')
  })
  it('accepts another metre', () => {
    const lines = ['Атадан ұл туса игі', 'Ата жолын қуса игі']
    expect(analyseRhythm(lines, 7).lines.every((l) => l.off === 0)).toBe(true)
    expect(analyseRhythm(lines, 11).score).toBeLessThan(analyseRhythm(lines, 7).score)
  })
  it('only suspects suffixes, never the corpus words', () => {
    expect(suffixDoubt('жердан')).not.toBeNull()
    expect(suffixDoubt('кітаплар')).not.toBeNull()
    expect(suffixDoubt('мұғалімнің')).toBeNull()
    const doubts = corpus.flatMap((v) => validatePoem(v.lines).issues.filter((i) => i.kind === 'suffix'))
    expect(doubts).toEqual([])
    expect(validatePoem(['Туған жердан кетпеймін', 'x']).issues.find((i) => i.kind === 'suffix')?.confidence).toBe('low')
  })
  it('survives empty input', () => expect(validatePoem([]).issues).toHaveLength(1))
})

describe('battle context', () => {
  it('sees the accusation', () => expect(detectJabs(ACCUSED).map((j) => j.id)).toEqual(['heartless', 'machine', 'ignorant']))
  it('remembers ten rounds, themes and rhymes', () => {
    const history = corpus.slice(0, 20).map((v, i) => ({ side: i % 2 ? 'human' : 'ai', lines: v.lines }) as const)
    const context = buildContext(history)
    expect(context.spoken).toHaveLength(20)
    expect(findRepetition(corpus[0].lines, context).map((i) => i.kind)).toEqual(Array(4).fill('repeat-line'))
    expect(findRepetition(['Мүлде жаңа айтылған бір сөз еді'], context)).toEqual([])
    expect(findRepetition([`Басқаша басталады ${corpus[0].lines[0].split(' ').at(-1)}`], context)[0].kind).toBe('repeat-rhyme')
  })
  it('follows a theme across turns', () => {
    const lines = ['Туған жерім, кең далам']
    expect(buildContext([{ side: 'human', lines }, { side: 'ai', lines }, { side: 'human', lines }]).thread).toEqual({ topic: 'dala', turns: 3 })
  })
})

describe('judge', () => {
  const prose = ['Мен бүгін дүкенге бардым', 'нан']
  it('sums five criteria of twenty', () => {
    const { score } = judgeByRules({ lines: GOOD, opponent: OPENING.lines })
    expect(score.rhyme + score.rhythm + score.meaning + score.wit + score.answer).toBe(score.total)
    expect(score.rhyme).toBeGreaterThan(15)
    expect(withTotal({ rhyme: 99, rhythm: -4, meaning: 20, wit: NaN, answer: 20 })).toMatchObject({ rhyme: 20, rhythm: 0, wit: 0, total: 60 })
  })
  it('ranks verse above prose', () => {
    expect(judgeByRules({ lines: GOOD, opponent: [] }).score.total).toBeGreaterThan(judgeByRules({ lines: prose, opponent: [] }).score.total + 20)
  })
  it('never gives full marks for what it cannot understand', () => {
    for (const { lines } of corpus) for (const key of ['meaning', 'wit', 'answer'] as const) expect(judgeByRules({ lines, opponent: lines.slice(0, 1) }).score[key]).toBeLessThanOrEqual(16)
  })
  it('rewards an answer to the accusation, not a copy of it', () => {
    const reply = ['Жүрегім жоқ деп маған таға салма,', 'Темірді жылытқан жан сенде бар ма?']
    const to = (lines: string[]) => judgeByRules({ lines, opponent: ACCUSED, earlier: ACCUSED }).score.answer
    expect(to(reply)).toBeGreaterThan(to(['Көктемде гүл жайнайды бау-бақшада,', 'Бұлбұлдар сайрап жатыр ақ таңсәрі']))
    expect(to(ACCUSED)).toBe(0)
  })
  it('lets the model judge sense but not form', () => {
    const rules = judgeByRules({ lines: GOOD, opponent: [] })
    const opinion: ModelOpinion = { meaning: 18, meaningWhy: 'м', wit: 44, witWhy: 'т', answer: 3, answerWhy: 'ж', bestLine: 2, weakLine: 9, weakWhy: '', grammar: ['қате'] }
    const result = withOpinion(rules, opinion, 4)
    expect(result.score).toMatchObject({ rhyme: rules.score.rhyme, rhythm: rules.score.rhythm, meaning: 18, wit: 20, answer: 3 })
    expect([result.best, result.weak, result.source]).toEqual([1, rules.weak, 'model'])
    expect(result.issues).toContain('қате')
  })
})
