import { expect, it } from 'vitest'
import { explainRound, explainTurn, judgeByRules, relevancePoints, withRelevance } from '../engine/aytys-judge.service.ts'
import { countSyllables, syllabify } from '../engine/kazakh-phonetics.ts'
import { wordRhyme } from '../engine/poetry-validator.service.ts'
import { checkVerse, countTask, EMPTY, finishTask, hyphenate, mastered, recommend, record, rhymeTask, type Progress } from './school.ts'
import { layVerse } from './voice.ts'

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const each = (check: (random: () => number) => void) => { for (let i = 1; i <= 300; i++) check(seeded(i * 7919)) }

it('asks to count only what can be counted in one way', () => {
  const seen = new Set<number>()
  each((random) => {
    const t = countTask(random)
    expect(t.options[t.answer]).toBe(countSyllables(t.line))
    seen.add(t.options[t.answer])
  })
  expect(seen.size).toBeGreaterThan(3)
})
it('offers exactly one rhyme', () => each((random) => {
  const t = rhymeTask(random)
  expect(new Set(t.options).size).toBe(4)
  expect(t.options.filter((w) => wordRhyme(t.word, w) >= 0.7)).toEqual([t.options[t.answer]])
}))
it('hides the last word that alone keeps the rhyme and the metre', () => each((random) => {
  const t = finishTask(random)
  expect(checkVerse([...t.lines.slice(0, 3), `${t.lines[3]} ${t.options[t.answer]}`]).lines[3].syllables).toBe(11)
  expect(t.options.filter((w) => wordRhyme(t.lines[0].replace(/[^а-яәғқңөұүһі]+$/i, '').split(' ').at(-1)!, w) >= 0.6)).toEqual([t.options[t.answer]])
}))
it('splits words for the eye the way they sound', () => {
  expect(['даламыз', 'жүрек', 'тауға', 'уақыт', 'айтыс', 'қауіп', 'оқу'].map(hyphenate)).toEqual(['да-ла-мыз', 'жү-рек', 'тау-ға', 'уа-қыт', 'ай-тыс', 'қа-уіп', 'о-қу'])
  expect(hyphenate('домбыра')!.split('-')).toHaveLength(syllabify('домбыра').length)
})
it('checks a verse without judging its meaning', () => {
  const good = checkVerse(['Намысым — найзағайдай жарқылдаған,', 'Қиында қалтырамай, талпындырған.', 'Жеңіс бар, жеңіліс бар айтыста да,', 'Жеңеді арын таза сақтап қалған.'])
  expect(good.passed).toBe(true)
  expect(checkVerse(['Бүгін күн жақсы', 'Мен үйге келдім', 'Нан жедім', 'Кітап оқыдым']).passed).toBe(false)
  expect(checkVerse(['Бүгін күн жақсы']).passed).toBe(false)
})
it('recommends by real verses first, then by the exercises', () => {
  expect(recommend(EMPTY, null).skill).toBe('count')
  expect(recommend(EMPTY, { rhyme: 6, rhythm: 18, verses: 3 }).skill).toBe('rhyme')
  let p: Progress = EMPTY
  for (let i = 0; i < 5; i++) p = record(p, 'count', true)
  expect(mastered(p.count)).toBe(true)
  expect(recommend(p, null).skill).toBe('rhyme')
  expect(EMPTY.count.tries).toBe(0)
})

it('lays dictated words into lines of eleven syllables', () => {
  const spoken = 'сөзімнің түбі терең білгін досым айтыста асықпаған озады ғой'
  const lines = layVerse(spoken)
  expect(lines.length).toBeGreaterThan(1)
  expect(lines.every((l) => countSyllables(l) <= 11)).toBe(true)
  expect(lines.join(' ').toLowerCase()).toBe(spoken)
  expect(layVerse('тағы бір сөз', ['Бірінші тармақ'])[0]).toBe('Бірінші тармақ')
  expect(layVerse(Array(40).fill('домбыра').join(' '))).toHaveLength(4)
})

const human = ['Намысым — найзағайдай жарқылдаған,', 'Қиында қалтырамай, талпындырған.', 'Жеңіс бар, жеңіліс бар айтыста да,', 'Жеңеді арын таза сақтап қалған.']
const weak = ['Мен бүгін үйде отырдым', 'Сосын далаға шықтым көшеге', 'Қар жауды', 'Кеш болды']
it('explains the round the same way for both sides', () => {
  const a = judgeByRules({ lines: human, opponent: weak }).score
  const b = judgeByRules({ lines: weak, opponent: human }).score
  expect(explainRound(a, b, 'Айша')).toMatch(/^Раундты Айша алды: \d+ : \d+\. Шешуші айырма: .*ұйқас|ырғақ/)
  expect(explainRound(b, a, 'Айша')).toContain('AI ақын алды')
  expect(explainRound(a, a, 'Айша')).toContain('Ұпай тең')
})
it('names what is good and what to do next', () => {
  const good = explainTurn(human, judgeByRules({ lines: human, opponent: weak }))
  expect(good.good.join(' ')).toContain('11 буыннан')
  expect(explainTurn(weak, judgeByRules({ lines: weak, opponent: human })).tips.length).toBeGreaterThan(0)
})
it('turns the opinion of the small model into points by one scale', () => {
  expect([-20, -6, -2.2, 2, 30].map(relevancePoints)).toEqual([2, 2, 10, 16, 16])
  const base = judgeByRules({ lines: human, opponent: human.slice(0, 2).map((l) => l.replace('Намысым', 'Жігерім')) })
  expect(withRelevance(base, null)).toBe(base)
  expect(withRelevance(base, 5).score.answer).toBeGreaterThan(withRelevance(base, -9).score.answer)
  expect(withRelevance(base, 5).score.rhyme).toBe(base.score.rhyme)
})
