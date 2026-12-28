import { BookOpen, CalendarDays, Check, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FavoriteButton } from '../components/FavoriteButton'
import { GoldButton } from '../components/GoldButton'
import { CurtainLink } from '../components/Curtain'
import { CARD, Page } from '../components/Page'
import { useLexicon } from '../hooks/useLexicon'
import { checkDailyVerse, checkEnding, checkRhyme, dailyPlan, RHYMES_NEEDED } from '../lib/daily'
import { formatDay } from '../lib/dates'
import type { Lexicon } from '../lib/lexicon'
import { countSyllables, splitLines, words } from '../lib/poetics'
import { DAILY_TASKS, dayKey, XP, type DailyTask } from '../lib/progress'
import { useProgress } from '../state/ProgressProvider'
import { useStoredState } from '../state/storage'

interface Draft { day: string; verse: string; rhymes: string[]; ending: string }
type Edit = (patch: Partial<Draft>) => void
interface TaskProps { draft: Draft; edit: Edit; done: boolean; onDone: () => void; lexicon: Lexicon }

/** Түн ортасында жаңа тапсырма өзі ашылады. */
function useToday() {
  const [day, setDay] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    const timer = setInterval(() => setDay(dayKey(Date.now())), 20_000)
    return () => clearInterval(timer)
  }, [])
  return day
}

function Task({ title, goal, done, children }: { title: string; goal: string; done: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className={`${CARD} corner transition-colors ${done ? '!border-gold/60' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-2xl md:text-3xl">{title}</h2>
        {done ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold text-ink"><Check className="size-6" aria-label="орындалды" /></motion.span>
          : <span className="shrink-0 rounded-full border border-gold/50 px-3 py-1 tabular-nums text-gold-lit">+{XP.daily} XP</span>}
      </div>
      <p className="mt-2 leading-relaxed text-ash">{goal}</p>
      <div className="mt-5">{children}</div>
    </section>
  )
}
const Problems = ({ list }: { list: string[] | null }) => (
  <div role="status" className="mt-3">{list && list.length > 0 && <ul className="space-y-1 text-gold-lit">{list.map((p) => <li key={p}>{p}</li>)}</ul>}</div>
)
const Counts = ({ text, rows }: { text: string; rows: number }) => (
  <ol aria-label="Буын саны" className="text-right leading-[2.2rem] tabular-nums">{Array.from({ length: rows }, (_, i) => { const n = countSyllables(text.split('\n')[i] ?? ''); return <li key={i} className={n === 11 ? 'text-gold-lit' : 'text-ash'}>{n} / 11</li> })}</ol>
)
const BOX = 'grid grid-cols-[1fr_auto] gap-x-3 rounded-xl border border-milk/25 px-4 py-3 focus-within:border-gold'
const FIELD = 'min-w-0 resize-none overflow-x-auto bg-transparent font-display text-[clamp(1.05rem,3.4vw,1.4rem)] leading-[2.2rem] outline-none placeholder:text-ash'

function VerseTask({ draft, edit, done, onDone, lexicon, prompt }: TaskProps & { prompt: string }) {
  const [problems, setProblems] = useState<string[] | null>(null)
  const lines = splitLines(draft.verse)
  return (
    <Task title="Төрт тармақ, он бір буын" goal={`Тақырыбы: ${prompt.toLowerCase()}. Төрт тармақтың әрқайсысы дәл 11 буын болсын.`} done={done}>
      <div className={BOX}>
        <textarea value={draft.verse} readOnly={done} rows={4} wrap="off" spellCheck={false} aria-label="Күннің шумағы" placeholder="Шумағыңды жаз" onChange={(e) => { edit({ verse: e.target.value.split('\n').slice(0, 4).join('\n').slice(0, 320) }); setProblems(null) }} className={FIELD} />
        <Counts text={draft.verse} rows={4} />
      </div>
      {done ? <div className="mt-3 flex items-center justify-between text-gold-lit"><p>Шумағың қабылданды.</p>{lines.length > 0 && <FavoriteButton lines={lines} author="Өзім" />}</div>
        : <GoldButton disabled={!lines.length} onClick={() => { const found = checkDailyVerse(lines, lexicon.has); setProblems(found); if (!found.length) onDone() }} className="mt-4 !min-h-12 !text-base">Тексеру</GoldButton>}
      <Problems list={problems} />
    </Task>
  )
}

function RhymeTask({ draft, edit, done, onDone, lexicon, word }: TaskProps & { word: string }) {
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const add = () => {
    const wrong = checkRhyme(word, text, draft.rhymes, lexicon.has)
    setProblem(wrong)
    if (wrong) return
    const rhymes = [...draft.rhymes, words(text)[0]!]
    edit({ rhymes })
    setText('')
    if (rhymes.length >= RHYMES_NEEDED) onDone()
  }
  return (
    <Task title="Бес ұйқас" goal="Берілген сөзге үндес бес сөз тап." done={done}>
      <p className="font-display text-5xl text-gold-lit">{word}</p>
      <ul aria-label="Табылған сөздер" className="mt-4 flex min-h-11 flex-wrap gap-2">
        {draft.rhymes.map((r) => (
          <motion.li key={r} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex min-h-11 items-center gap-1 rounded-full border border-gold/60 pl-4 font-display text-lg">
            {r}{done ? <span className="pr-4" /> : <button type="button" aria-label={`${r}: өшіру`} onClick={() => edit({ rhymes: draft.rhymes.filter((x) => x !== r) })} className="flex size-11 items-center justify-center text-ash hover:text-milk"><X className="size-4" aria-hidden /></button>}
          </motion.li>
        ))}
        {Array.from({ length: Math.max(0, RHYMES_NEEDED - draft.rhymes.length) }, (_, i) => <li key={`empty-${i}`} aria-hidden className="h-11 w-20 rounded-full border border-dashed border-milk/20" />)}
      </ul>
      {!done && (
        <form className="mt-4 flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
          <input value={text} maxLength={24} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Үндес сөз" placeholder="Үндес сөз" onChange={(e) => { setText(e.target.value); setProblem(null) }} className="h-12 min-w-0 flex-1 border-b border-milk/25 bg-transparent font-display text-xl outline-none placeholder:text-ash focus:border-gold" />
          <GoldButton type="submit" disabled={!text.trim()} className="!min-h-12 !px-6 !text-base">Қосу</GoldButton>
        </form>
      )}
      <Problems list={problem ? [problem] : null} />
      {done && <CurtainLink to="/rhymes" className="mt-3 inline-flex min-h-11 items-center gap-2 text-gold-lit underline underline-offset-4"><BookOpen className="size-5" aria-hidden /> Басқа ұйқастарын сөздіктен қара</CurtainLink>}
    </Task>
  )
}

function FinishTask({ draft, edit, done, onDone, lexicon, start, known }: TaskProps & { start: string[]; known: string }) {
  const [problems, setProblems] = useState<string[] | null>(null)
  return (
    <Task title="Шумақты аяқта" goal="Төртінші тармақты өзің жаз: 11 буын, бірінші және екінші тармақпен ұйқассын." done={done}>
      <div className="font-display text-[clamp(1.05rem,3.4vw,1.4rem)] leading-[2.2rem]">{start.map((l) => <p key={l}>{l}</p>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (done || !draft.ending.trim()) return; const found = checkEnding(start, draft.ending, known, lexicon.has); setProblems(found); if (!found.length) onDone() }}>
        <div className={`${BOX} mt-2`}>
          <input value={draft.ending} readOnly={done} maxLength={90} autoComplete="off" spellCheck={false} aria-label="Төртінші тармақ" placeholder="Төртінші тармақ" onChange={(e) => { edit({ ending: e.target.value }); setProblems(null) }} className={FIELD} />
          <Counts text={draft.ending} rows={1} />
        </div>
        {done ? <div className="mt-3 flex items-center justify-between text-gold-lit"><p>Тармағың орнына келді.</p>{draft.ending && <FavoriteButton lines={[...start, draft.ending]} author="Бірлескен шумақ" />}</div>
          : <GoldButton type="submit" disabled={!draft.ending.trim()} className="mt-4 !min-h-12 !text-base">Тексеру</GoldButton>}
      </form>
      <Problems list={problems} />
      {done && <details className="mt-1 text-ash"><summary className="min-h-11 cursor-pointer py-2 hover:text-gold-lit">Шумақтың бастапқы соңы</summary><p className="font-display text-lg text-milk">{known}</p></details>}
    </Task>
  )
}

export function DailyPage() {
  const day = useToday()
  const plan = useMemo(() => dailyPlan(day), [day])
  const lexicon = useLexicon()
  const { progress, send } = useProgress()
  const done = progress.daily[day] ?? []
  const blank: Draft = { day, verse: '', rhymes: [], ending: '' }
  const [stored, setStored] = useStoredState<Draft>('aytys.daily.v1', blank)
  const draft = stored.day === day ? stored : blank
  const edit: Edit = (patch) => setStored((d) => ({ ...(d.day === day ? d : blank), ...patch }))
  const task = (id: DailyTask) => ({ draft, edit, done: done.includes(id), onDone: () => send({ type: 'daily', task: id }) })
  const week = Array.from({ length: 7 }, (_, i) => { const t = new Date(); t.setHours(12); t.setDate(t.getDate() - (6 - i)); return t.getTime() })

  return (
    <Page id="daily" title="Күндік тапсырмалар" lead={`Күн сайын үш тапсырма. Әрқайсысына ${XP.daily} XP, үшеуін де орындасаң, тағы ${XP.allDaily} XP. Түн ортасында жаңарады.`}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <p className="flex items-center gap-3 font-display text-2xl"><CalendarDays className="size-6 text-gold" aria-hidden />{formatDay(Date.now())}<span className="text-ash tabular-nums">{done.length} / {DAILY_TASKS.length}</span></p>
        <ol aria-label="Соңғы жеті күн" className="flex gap-1.5">
          {week.map((t) => { const n = (progress.daily[dayKey(t)] ?? []).length; return <li key={t} title={`${formatDay(t)}: ${n} / 3`} aria-label={`${formatDay(t)}: үш тапсырманың ${n} орындалды`} className={`flex size-10 items-center justify-center rounded-lg border text-sm tabular-nums ${n === 3 ? 'border-gold bg-gold text-ink' : n ? 'border-gold/60 text-gold-lit' : 'border-milk/15 text-ash'}`}>{new Date(t).getDate()}</li> })}
        </ol>
      </div>
      {lexicon === 'failed' ? <p className="text-lg text-gold-lit">Сөздік жүктелмеді, сондықтан жауапты тексеру мүмкін емес. Интернетті қосып, бетті жаңарт.</p>
        : !lexicon ? <p className="min-h-96 text-lg text-ash">Сөздік жүктеліп жатыр...</p>
        : (
          <div key={day} className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <VerseTask {...task('verse')} lexicon={lexicon} prompt={plan.prompt} />
            <RhymeTask {...task('rhymes')} lexicon={lexicon} word={plan.word} />
            <div className="lg:col-span-2"><FinishTask {...task('finish')} lexicon={lexicon} start={plan.start} known={plan.known} /></div>
          </div>
        )}
      <p className="mt-6 max-w-3xl leading-relaxed text-ash">Тексеру буынды, ұйқасты және сөздің сөздікте барын ғана қарайды. Мағынасын бағаламайды.</p>
    </Page>
  )
}
