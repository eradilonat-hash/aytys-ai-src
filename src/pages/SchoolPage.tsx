import { ArrowRight, Check, Lightbulb, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { MicButton, MicConsent, MicWave, useListening } from '../components/arena/VoiceInput'
import { GoldButton, GoldLink } from '../components/GoldButton'
import { Nav } from '../components/Nav'
import { Medallion } from '../components/Ornament'
import { strum } from '../lib/audio'
import { countSyllables, splitLines } from '../lib/poetics'
import {
  checkVerse, countTask, EMPTY, finishTask, mastered, mastery, PROMPTS, recommend, record, rhymeTask, SKILL_KEYS, SKILLS, type Progress, type Skill,
} from '../lib/school'
import { layVerse } from '../lib/voice'
import { Footer } from '../sections/Footer'
import { useProfile } from '../state/ProfileProvider'
import { useProgress } from '../state/ProgressProvider'
import { useStoredState } from '../state/storage'

const ease = [0.16, 1, 0.3, 1] as const

/** Төрт нұсқалы сұрақ: жауаптан кейін түсіндірме шығады. */
function Quiz({ question, options, answer, why, big = false, onAnswer, onNext }: {
  question: ReactNode; options: (string | number)[]; answer: number; why: string; big?: boolean; onAnswer: (ok: boolean) => void; onNext: () => void
}) {
  const [chosen, setChosen] = useState<number | null>(null)
  const done = chosen !== null
  return (
    <div>
      <div className="min-h-28">{question}</div>
      <div className={`mt-6 grid gap-3 ${big ? 'grid-cols-4' : 'grid-cols-2'}`} role="group" aria-label="Жауап нұсқалары">
        {options.map((option, i) => {
          const right = done && i === answer
          const wrong = done && i === chosen && i !== answer
          return (
            <motion.button
              key={option}
              type="button"
              disabled={done}
              whileTap={{ scale: 0.96 }}
              animate={wrong ? { x: [0, -7, 6, -4, 0] } : right ? { scale: [1, 1.04, 1] } : {}}
              onClick={() => {
                setChosen(i)
                onAnswer(i === answer)
              }}
              className={`flex min-h-16 items-center justify-center gap-2 rounded-xl border px-3 font-display text-2xl transition-colors ${right ? 'border-gold bg-gold text-ink' : wrong ? 'border-milk/40 text-ash line-through' : done ? 'border-milk/10 text-ash' : 'border-milk/20 hover:border-gold hover:text-gold-lit'}`}
            >
              {right && <Check className="size-5" aria-hidden />}{wrong && <X className="size-5" aria-hidden />}{option}
            </motion.button>
          )
        })}
      </div>
      <div className="mt-6 min-h-32" role="status">
        {done && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <p className="text-lg leading-relaxed"><span className="text-gold-lit">{chosen === answer ? 'Дұрыс.' : 'Қате.'}</span> {why}</p>
            <GoldButton onClick={onNext} className="mt-5 !min-h-12 !text-base">Келесі <ArrowRight className="size-4" aria-hidden /></GoldButton>
          </motion.div>
        )}
      </div>
    </div>
  )
}

const random = Math.random

function Count({ onAnswer }: { onAnswer: (ok: boolean) => void }) {
  const [n, setN] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const task = useMemo(() => countTask(random), [n])
  return <Quiz key={n} big {...task} onAnswer={onAnswer} onNext={() => setN(n + 1)} question={<><p className="text-ash">Осы тармақта неше буын бар?</p><p className="mt-3 font-display text-[clamp(1.5rem,4vw,2.4rem)] leading-snug">{task.line}</p></>} />
}
function Rhyme({ onAnswer }: { onAnswer: (ok: boolean) => void }) {
  const [n, setN] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const task = useMemo(() => rhymeTask(random), [n])
  return <Quiz key={n} {...task} onAnswer={onAnswer} onNext={() => setN(n + 1)} question={<><p className="text-ash">Қай сөз ұйқасады?</p><p className="mt-3 font-display text-[clamp(2.2rem,6vw,3.6rem)] leading-tight text-gold-lit">{task.word}</p></>} />
}
function Finish({ onAnswer }: { onAnswer: (ok: boolean) => void }) {
  const [n, setN] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const task = useMemo(() => finishTask(random), [n])
  return (
    <Quiz key={n} {...task} onAnswer={onAnswer} onNext={() => setN(n + 1)} question={(
      <div className="font-display text-[clamp(1.15rem,3.4vw,1.8rem)] leading-relaxed">
        {task.lines.map((line, i) => <p key={line}>{line}{i === 3 && <> <span className="inline-block w-24 border-b-2 border-gold align-baseline"><span className="sr-only">бос орын</span></span>{task.ending}</>}</p>)}
      </div>
    )} />
  )
}

function Compose({ onAnswer }: { onAnswer: (ok: boolean) => void }) {
  const [text, setText] = useStoredState('aytys.school.draft', '')
  const [prompt, setPrompt] = useState(() => PROMPTS[Math.floor(random() * PROMPTS.length)])
  const [checked, setChecked] = useState<string | null>(null)
  const lines = splitLines(text)
  const report = checked === text && lines.length ? checkVerse(lines) : null
  const [typed, setTyped] = useState<string[]>([])
  const listening = useListening((spoken) => setText(layVerse(spoken, typed).join('\n')))
  const toggle = () => {
    if (!listening.active) setTyped(lines.length < 4 ? lines : [])
    listening.toggle()
  }
  const rows = text.split('\n')
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-4 text-lg"><span className="text-ash">Тақырып:</span> <span className="font-display text-2xl text-gold-lit">{prompt}</span>
        <button type="button" onClick={() => setPrompt(PROMPTS[(PROMPTS.indexOf(prompt) + 1) % PROMPTS.length])} className="min-h-11 text-base text-ash underline underline-offset-4 hover:text-gold-lit">Басқасы</button>
      </p>
      <MicWave on={listening.active} />
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-x-3 rounded-xl border border-milk/20 px-4 py-3 focus-within:border-gold">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.split('\n').slice(0, 4).join('\n').slice(0, 320))}
          rows={4}
          aria-label="Шумағың"
          placeholder="Төрт тармақ жаз"
          wrap="off"
          className="resize-none overflow-x-auto bg-transparent font-display text-[clamp(1.05rem,3.2vw,1.5rem)] leading-[2.2rem] outline-none placeholder:text-ash"
        />
        <ol aria-label="Буын саны" className="text-right leading-[2.2rem] tabular-nums">
          {[0, 1, 2, 3].map((i) => {
            const n = countSyllables(rows[i] ?? '')
            return <li key={i} className={n === 11 ? 'text-gold-lit' : 'text-ash'}>{n} / 11</li>
          })}
        </ol>
      </div>
      {listening.problem && <p className="mt-2 text-gold-lit">{listening.problem}</p>}
      <div className="mt-4 flex items-center gap-3">
        <MicButton listening={{ ...listening, toggle }} />
        <GoldButton
          disabled={lines.length < 2}
          onClick={() => {
            listening.stop()
            setChecked(text)
            onAnswer(checkVerse(lines).passed)
          }}
          className="!min-h-12 !text-base"
        >Тексеру</GoldButton>
      </div>
      <MicConsent listening={listening} />
      <div role="status" className="mt-6">
        {report && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="space-y-3 text-lg leading-relaxed">
            <p className="text-gold-lit">{report.passed ? 'Пішіні дұрыс: төрт тармақ та 11 буын, ұйқасы орнында.' : 'Әлі өңдеу керек.'}</p>
            {report.pairs.length > 0 && <p><span className="text-ash">Ұйқас:</span> {report.pairs.join('; ')}</p>}
            {report.issues.length > 0 && <ul className="space-y-1 text-milk/85">{report.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
            <p className="text-base text-ash">Өлшеуіш тек пішінді тексереді. Мағынасы мен көркемдігін ұстазыңа не досыңа оқып бер.</p>
          </motion.div>
        )}
      </div>
    </div>
  )
}

const VIEW = { count: Count, rhyme: Rhyme, finish: Finish, compose: Compose }

/** Аренада айтылған шумақтардың орташа ұйқасы мен ырғағы. */
function useArenaForm() {
  const { history } = useProfile()
  return useMemo(() => {
    const scores = history.flatMap((m) => m.turns).filter((t) => t.side === 'human' && !t.assisted && t.evaluation).slice(0, 12).map((t) => t.evaluation!.score)
    const mean = (key: 'rhyme' | 'rhythm') => scores.reduce((sum, s) => sum + s[key], 0) / scores.length
    return scores.length ? { rhyme: mean('rhyme'), rhythm: mean('rhythm'), verses: scores.length } : null
  }, [history])
}

export function SchoolPage() {
  const [stored, setProgress] = useStoredState<Progress>('aytys.school.v1', EMPTY)
  const progress = { ...EMPTY, ...stored }
  const { sound } = useProfile()
  const { send } = useProgress()
  const advice = recommend(progress, useArenaForm())
  const [skill, setSkill] = useState<Skill>(advice.skill)
  const Exercise = VIEW[skill]
  const answer = (ok: boolean) => {
    setProgress((p) => record({ ...EMPTY, ...p }, skill, ok))
    send({ type: 'exercise', skill, ok })
    if (ok && sound) strum(62)
  }
  const complete = SKILL_KEYS.every((k) => mastered(progress[k]))
  return (
    <>
      <Nav />
      <main className="relative overflow-hidden pt-28 pb-20 md:pt-36">
        <Medallion className="slow-spin absolute -top-52 -right-72 size-[52rem] text-gold/[0.08]" />
        <div className="shell relative">
          <h1 className="text-[clamp(2.6rem,7vw,5.6rem)] leading-[1.02] tracking-[-0.025em]">Ақын мектебі</h1>
          <div className="mt-6 flex max-w-3xl items-start gap-4 text-lg leading-relaxed">
            <Lightbulb className="mt-1 size-5 shrink-0 text-gold" aria-hidden />
            <p>{advice.reason}{advice.skill !== skill && <> <button type="button" onClick={() => setSkill(advice.skill)} className="min-h-11 text-gold-lit underline underline-offset-4">Соған өту</button></>}</p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[20rem_1fr] lg:gap-14">
            <nav aria-label="Жаттығулар" className="grid grid-cols-2 content-start gap-2 lg:grid-cols-1">
              {SKILL_KEYS.map((key) => {
                const p = progress[key]
                return (
                  <button key={key} type="button" onClick={() => setSkill(key)} aria-current={skill === key ? 'step' : undefined} className={`rounded-xl border px-4 py-3 text-left transition-colors ${skill === key ? 'border-gold bg-gold/10' : 'border-milk/12 hover:border-gold/60'}`}>
                    <span className="flex items-center justify-between gap-2 font-display text-lg md:text-xl">{SKILLS[key].name}{mastered(p) && <Check className="size-5 shrink-0 text-gold" aria-label="меңгерілді" />}</span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-milk/10"><motion.span className="block h-full origin-left bg-gold" initial={false} animate={{ scaleX: mastery(p) * Math.min(1, p.recent.length / 5) }} transition={{ duration: 0.7, ease }} /></span>
                    <span className="mt-1.5 block text-sm text-ash tabular-nums">{p.tries ? `${p.right} / ${p.tries} дұрыс` : 'Әлі басталмаған'}</span>
                  </button>
                )
              })}
              {complete && <GoldLink to="/arena" className="col-span-full mt-2 !min-h-12 !text-base">Аренаға шығу</GoldLink>}
            </nav>

            <section aria-label={SKILLS[skill].name} className="min-w-0 rounded-3xl border border-milk/12 bg-graphite p-5 md:p-10">
              <AnimatePresence mode="wait">
                <motion.div key={skill} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease }}>
                  <h2 className="text-3xl md:text-4xl">{SKILLS[skill].name}</h2>
                  <p className="mt-3 mb-8 max-w-[44rem] leading-relaxed text-ash">{SKILLS[skill].goal} {SKILLS[skill].why}</p>
                  <Exercise onAnswer={answer} />
                </motion.div>
              </AnimatePresence>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
