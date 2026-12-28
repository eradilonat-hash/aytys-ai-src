import { expect, it } from 'vitest'
import { buildContext } from '../src/engine/battle-context.service.ts'
import { factIssues, factsFor, peopleIn } from './facts.service.ts'
import { planMove, replyIssues, scoreIdea, trimIdea, unfinished } from './reasoning.service.ts'
import { readTasks } from './benchmark.service.ts'

const jab = ['Сен темірден жаралған, жүрегің жоқ,', 'Ақындықтың мәнісін білмейсің көп.']
const context = buildContext([{ side: 'human', lines: jab }])

it('chooses the move by the kind of jab', () => {
  expect(planMove(jab).move).toContain('артықшылыққа')
  expect(planMove(['Махамбет кім еді, айтшы?']).move).toContain('Сұрағына')
  expect(planMove(['Көктем келді, гүл жайнады']).attack).toBe('')
})
it('prefers an argument of its own to an echo', () => {
  const own = scoreIdea('Жүрегім болмаса да, сөзім тасты ерітеді', -1.2, context)
  expect(own).toBeGreaterThan(scoreIdea('Темірден жаралған, жүрегің жоқ, мәнісін білмейсің', -1.2, context))
  expect(own).toBeGreaterThan(scoreIdea('Менің алгоритмім мен деректерім сіздің жүйеден артық', -1.2, context))
})
it('cuts a long thought at a natural place', () => {
  expect(trimIdea('Бір екі үш төрт бес алты, жеті сегіз тоғыз он он бір он екі он үш он төрт')).toBe('Бір екі үш төрт бес алты')
  expect(trimIdea('Жүйріктің бәрі бәйгеден келмейді. Екінші сөйлем.')).toBe('Жүйріктің бәрі бәйгеден келмейді.')
})
it('tells an answer from an echo and from a stray verse', () => {
  const last = context.last
  expect(replyIssues(['Жүрегім болмаса да, тілім өткір,', 'Сөзімді тыңдап алып, ойың жеткір.'], last, null)).toEqual([])
  expect(replyIssues(jab, last, null)[0].kind).toBe('echo')
  expect(replyIssues(['Көктемде қызғалдақтар гүлін ашар,', 'Бұлақтар таудан төмен қарай асар.'], last, null)[0].kind).toBe('off-point')
})
it('sees a last line that breaks off', () => {
  expect(unfinished('Сенде жүрек болса, мен жаралғанда,')).toBe(true)
  expect(unfinished('Ендігі намыс — кітап пен сөз жыры.')).toBe(false)
})
it('knows people by any ending but not everyday words', () => {
  expect(peopleIn('Махамбеттің найзасы').map((p) => p.id)).toEqual(['p-mahambet'])
  expect(peopleIn('Абайлап жүр, абайсызда құлама')).toEqual([])
})
it('stops a foreign name, a wrong author and an unchecked date', () => {
  const kinds = (line: string, heard = '') => factIssues([line], heard).map((i) => i.kind)
  expect(kinds('Найза ұстап Мұқағали ақын едің', 'Махамбет найза ұстап өткен')).toEqual(['fact'])
  expect(kinds('Махамбет жырлаған намыс', 'Махамбет найза ұстап өткен')).toEqual([])
  expect(kinds('«Мұнар күн» — Мұқағали жазған жыр ғой', 'Мұқағали не жазған?')).toEqual(['fact'])
  expect(kinds('Он бес ғасыр бұрын туған елім')).toEqual(['fact'])
  expect(kinds('Сөзімді Серікболсын айтып кеткен')).toEqual(['fact'])
  expect(kinds('Қазақтың сөзін Алатау естіген')).toEqual([])
})
it('gives a checked note about the work and the person', () => {
  expect(factsFor('Мұқағали «Қара сөзді» жазған').join(' ')).toMatch(/Абай.*Мұқағали/s)
  expect(factsFor('Көктем келді')).toEqual([])
})
it('has 60 new control tasks that repeat no earlier one', () => {
  const tasks = readTasks('bench-tasks-60.json')
  const old = new Set([...readTasks(), ...readTasks('bench-tasks.json')].flatMap((t) => t.opponent))
  const count = (c: string) => tasks.filter((t) => t.category === c).length
  expect(['mind', 'humour', 'philosophy', 'accuracy', 'context', 'twist'].map(count)).toEqual([15, 10, 10, 10, 10, 5])
  expect(tasks.flatMap((t) => t.opponent).filter((l) => old.has(l))).toEqual([])
  expect(tasks.filter((t) => t.category === 'context').every((t) => t.history?.length === 2)).toBe(true)
})
