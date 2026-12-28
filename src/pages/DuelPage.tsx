import { ArrowRight, Hourglass, RotateCcw, Scale, Trophy, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CHIP, chipTone } from '../components/arena/TopicPicker'
import { Confetti } from '../components/Confetti'
import { CurtainLink } from '../components/Curtain'
import { FavoriteButton } from '../components/FavoriteButton'
import { FullscreenButton } from '../components/FullscreenButton'
import { GoldButton } from '../components/GoldButton'
import { Mark } from '../components/Mark'
import { Medallion, OrnamentBand } from '../components/Ornament'
import { VictoryRays } from '../components/VictoryRays'
import { playPhrase, strum } from '../lib/audio'
import { beginTurn, canClose, DUEL_ROUNDS, duelScore, firstSeat, mark, maxPoints, nextRound, points, SECONDS, startDuel, submitVerse, type Duel, type DuelSettings, type DuelVerse, type Seat } from '../lib/duel'
import { countSyllables, splitLines } from '../lib/poetics'
import { useProfile } from '../state/ProfileProvider'
import { useProgress } from '../state/ProgressProvider'
import { useStoredState } from '../state/storage'

const ease = [0.16, 1, 0.3, 1] as const
const DRAFT = 'aytys.duel.draft'
const seatTone = (seat: Seat) => (seat ? 'text-gold-lit' : 'text-milk')

function Pick<T extends string | number>({ legend, options, value, onPick, note }: { legend: string; options: { value: T; label: string }[]; value: T; onPick: (v: T) => void; note?: string }) {
  return (
    <fieldset className="border-t border-milk/10 py-4">
      <legend className="float-left mb-3 w-full font-display text-xl">{legend}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className={`flex cursor-pointer items-center ${CHIP} ${chipTone(value === o.value)}`}>
            <input type="radio" name={legend} className="sr-only" checked={value === o.value} onChange={() => onPick(o.value)} />{o.label}
          </label>
        ))}
      </div>
      {note && <p className="mt-2.5 text-sm leading-relaxed text-ash">{note}</p>}
    </fieldset>
  )
}

function Setup({ initial, onStart }: { initial: DuelSettings; onStart: (s: DuelSettings) => void }) {
  const [s, setS] = useState(initial)
  const patch = (part: Partial<DuelSettings>) => setS((old) => ({ ...old, ...part }))
  const names = s.names.map((n) => n.trim())
  const same = names[0] !== '' && names[0].toLowerCase() === names[1].toLowerCase()
  const ready = names.every(Boolean) && !same
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (ready) onStart({ ...s, names: names as [string, string], topic: s.topic.trim() }) }}
      className="mx-auto w-full max-w-2xl"
    >
      <h1 className="text-center text-4xl md:text-6xl">Екеуара айтыс</h1>
      <p className="mx-auto mt-3 mb-7 max-w-xl text-center text-lg leading-relaxed text-ash">Бір құрылғы, екі ақын. Кезекпен шумақ жазасыңдар, уақыт біткенде сөз қарсыласқа көшеді.</p>
      <div className="grid gap-5 pb-6 sm:grid-cols-2">
        {([0, 1] as const).map((seat) => (
          <label key={seat} className="block"><span className="text-ash">{seat ? 'Екінші ақын' : 'Бірінші ақын'}</span>
            <input value={s.names[seat]} maxLength={24} autoComplete="off" onChange={(e) => patch({ names: seat ? [s.names[0], e.target.value] : [e.target.value, s.names[1]] })} placeholder={seat ? 'Мысалы, Сара' : 'Мысалы, Біржан'} className={`mt-1 block h-13 w-full border-b border-milk/25 bg-transparent font-display text-2xl outline-none placeholder:text-ash/70 focus:border-gold ${seatTone(seat)}`} />
          </label>
        ))}
      </div>
      {same && <p role="status" className="pb-4 text-gold-lit">Екі ақынның аты екі түрлі болсын.</p>}
      <Pick legend="Бір шумаққа уақыт" options={SECONDS.map((v) => ({ value: v, label: `${v} секунд` }))} value={s.seconds as (typeof SECONDS)[number]} onPick={(seconds) => patch({ seconds })} />
      <Pick legend="Раунд саны" options={DUEL_ROUNDS.map((v) => ({ value: v, label: `${v} раунд` }))} value={s.rounds as (typeof DUEL_ROUNDS)[number]} onPick={(rounds) => patch({ rounds })} />
      <Pick
        legend="Төрелік" options={[{ value: 'auto', label: 'Өлшеуіш' }, { value: 'manual', label: 'Өлшеуіш және қазы' }]} value={s.judging} onPick={(judging) => patch({ judging })}
        note={s.judging === 'auto' ? 'Буын мен ұйқас автоматты түрде саналады, барлығы 40 ұпай. Мағынасы бағаланбайды.' : 'Буын мен ұйқасты өлшеуіш санайды (40), мағына мен тапқырлыққа қазы ұпай қояды (40).'}
      />
      <label className="block border-t border-milk/10 py-4"><span className="font-display text-xl">Тақырып</span> <span className="text-ash">(міндетті емес)</span>
        <input value={s.topic} maxLength={40} onChange={(e) => patch({ topic: e.target.value })} placeholder="Мысалы, туған жер" className="mt-1 block h-12 w-full border-b border-milk/25 bg-transparent text-lg outline-none placeholder:text-ash/70 focus:border-gold" />
      </label>
      <GoldButton type="submit" disabled={!ready} className="mt-3 !min-h-16 w-full !text-xl">Айтысты бастау <ArrowRight className="size-5" aria-hidden /></GoldButton>
    </form>
  )
}

function Ready({ duel, onBegin }: { duel: Duel; onBegin: () => void }) {
  const { names, seconds, topic } = duel.settings
  const answer = duel.seat !== firstSeat(duel.round)
  const last = duel.verses.at(-1)
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-lg text-ash">{duel.round}-раунд{topic && `, тақырыбы: ${topic}`}</p>
      <h1 className={`mt-4 text-[clamp(2.8rem,9vw,6rem)] leading-none break-words ${seatTone(duel.seat)}`}>{names[duel.seat]}</h1>
      <p className="mt-4 text-xl">{answer ? 'Жауап беру кезегі сенде' : 'Сөзді сен бастайсың'}</p>
      {answer && last && last.lines.length > 0 && (
        <blockquote className="mx-auto mt-6 w-fit border-l border-gold pl-5 text-left font-display text-xl leading-relaxed">{last.lines.map((l, i) => <p key={i}>{l}</p>)}</blockquote>
      )}
      <GoldButton onClick={onBegin} className="cta-breathe mt-9 !min-h-16 !px-12 !text-xl">Дайынмын</GoldButton>
      <p className="mt-4 text-ash">Батырманы басқан соң {seconds} секунд басталады.</p>
    </div>
  )
}

function Writing({ duel, onDone }: { duel: Duel; onDone: (lines: string[], late: boolean) => void }) {
  const [text, setText] = useStoredState(DRAFT, '')
  const [left, setLeft] = useState(() => Math.max(0, duel.deadline - Date.now()))
  const latest = useRef(text)
  latest.current = text
  const done = useRef(onDone)
  done.current = onDone
  // Уақыт сағатпен есептеледі: бет жабылып ашылса да, тоқтап қалмайды.
  useEffect(() => {
    let sent = false
    const tick = () => {
      const rest = duel.deadline - Date.now()
      setLeft(Math.max(0, rest))
      if (rest <= 0 && !sent) {
        sent = true
        clearInterval(timer)
        done.current(splitLines(latest.current), true)
      }
    }
    const timer = setInterval(tick, 200)
    return () => clearInterval(timer)
  }, [duel.deadline])

  const rows = text.split('\n')
  const seconds = Math.ceil(left / 1000)
  const hurry = seconds <= 10
  const opponent = duel.seat !== firstSeat(duel.round) ? duel.verses.at(-1) : undefined
  return (
    <form className="mx-auto w-full max-w-3xl" onSubmit={(e) => { e.preventDefault(); if (splitLines(text).length >= 2) onDone(splitLines(text), false) }}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0"><p className="text-ash">{duel.round}-раунд</p><h1 className={`truncate text-3xl md:text-5xl ${seatTone(duel.seat)}`}>{duel.settings.names[duel.seat]}</h1></div>
        <motion.p role="timer" aria-label={`${seconds} секунд қалды`} animate={hurry ? { scale: [1, 1.1, 1] } : {}} transition={{ duration: 0.4 }} key={hurry ? seconds : 'calm'} className={`flex shrink-0 items-center gap-2 font-display text-5xl tabular-nums md:text-7xl ${hurry ? 'text-gold-lit' : ''}`}>
          <Hourglass className="size-7 text-gold" aria-hidden />{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </motion.p>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-milk/10"><div className="h-full origin-left bg-gold transition-transform duration-200 ease-linear" style={{ transform: `scaleX(${left / (duel.settings.seconds * 1000)})` }} /></div>
      {opponent && opponent.lines.length > 0 && <div className="short:hidden mt-5 border-l border-gold/60 pl-4 font-display text-lg leading-snug text-ash">{opponent.lines.map((l, i) => <p key={i}>{l}</p>)}</div>}
      <div className="mt-5 grid grid-cols-[1fr_auto] gap-x-3 rounded-2xl border border-milk/25 bg-graphite px-4 py-3 focus-within:border-gold">
        <textarea autoFocus value={text} rows={4} wrap="off" spellCheck={false} aria-label="Шумағың" placeholder="Төрт тармақ жаз" onChange={(e) => setText(e.target.value.split('\n').slice(0, 4).join('\n').slice(0, 320))} className="resize-none overflow-x-auto bg-transparent font-display text-[clamp(1.05rem,3.6vw,1.7rem)] leading-[2.5rem] outline-none placeholder:text-ash" />
        <ol aria-label="Буын саны" className="text-right leading-[2.5rem] tabular-nums">{[0, 1, 2, 3].map((i) => { const n = countSyllables(rows[i] ?? ''); return <li key={i} className={n === 11 ? 'text-gold-lit' : 'text-ash'}>{n} / 11</li> })}</ol>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ash">Уақыт бітсе, жазылған жері сол күйінде қабылданады.</p>
        <GoldButton type="submit" disabled={splitLines(text).length < 2} className="!min-h-13 max-sm:w-full">Айттым</GoldButton>
      </div>
    </form>
  )
}

function VerseCard({ verse, name, children }: { verse: DuelVerse; name: string; children?: ReactNode }) {
  const { form } = verse
  return (
    <article className="corner rounded-3xl border border-milk/12 bg-graphite p-5 md:p-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className={`truncate text-2xl ${seatTone(verse.seat)}`}>{name}</h2>
        <p className="font-display text-4xl tabular-nums">{points(verse)}</p>
      </div>
      {verse.lines.length ? (
        <div className="mt-3 flex items-start justify-between gap-3">
          <ol className="min-w-0 flex-1 font-display text-lg leading-relaxed md:text-xl">
            {verse.lines.map((l, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 break-words">{l}</span><span aria-label={`${form.syllables[i] ?? 0} буын`} className={`shrink-0 font-sans text-base tabular-nums ${form.syllables[i] === 11 ? 'text-gold-lit' : 'text-ash'}`}>{form.syllables[i] ?? 0}</span></li>)}
          </ol>
        </div>
      ) : <p className="mt-3 text-ash">Шумақ айтылмады.</p>}
      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-milk/10 pt-3 text-ash">
        <div className="flex gap-2"><dt>Ұйқас</dt><dd className="text-milk tabular-nums">{form.rhyme} / 20</dd></div>
        <div className="flex gap-2"><dt>Буын</dt><dd className="text-milk tabular-nums">{form.rhythm} / 20</dd></div>
        {verse.late && <div className="text-gold-lit"><dt className="sr-only">Ескерту</dt><dd>уақыт бітті</dd></div>}
      </dl>
      {form.pairs.length > 0 && <p className="mt-2 text-sm text-ash">Ұйқасқаны: {form.pairs.join('; ')}</p>}
      {form.issues.length > 0 && <ul className="mt-2 space-y-0.5 text-sm text-ash">{form.issues.slice(0, 3).map((x) => <li key={x}>{x}</li>)}</ul>}
      {verse.lines.length > 0 && <div className="-mb-2 flex justify-end"><FavoriteButton lines={verse.lines} author={name} /></div>}
      {children}
    </article>
  )
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-4"><span className="w-28 shrink-0">{label}</span>
      <input type="range" min={0} max={20} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 min-w-0 flex-1 accent-gold" /><span className="w-8 text-right tabular-nums">{value}</span>
    </label>
  )
}

function Review({ duel, onChange }: { duel: Duel; onChange: (d: Duel) => void }) {
  const verses = ([0, 1] as const).map((seat) => duel.verses.find((v) => v.round === duel.round && v.seat === seat)!)
  const open = canClose(duel)
  const result = duelScore(duel).rounds.find((r) => r.round === duel.round)
  const last = duel.round >= duel.settings.rounds
  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="text-center text-3xl md:text-5xl">{duel.round}-раунд қорытындысы</h1>
      <p role="status" className="mt-2 text-center text-lg text-gold-lit">
        {!open ? 'Қазы, екі ақынға да ұпай қой.' : !result || result.winner === null ? 'Раунд тең бітті' : `Раундты ${duel.settings.names[result.winner]} алды`}
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {verses.map((v) => (
          <VerseCard key={v.seat} verse={v} name={duel.settings.names[v.seat]}>
            {duel.settings.judging === 'manual' && (
              <div className="mt-4 border-t border-gold/40 pt-3">
                <p className="mb-1 flex items-center gap-2 text-gold-lit"><Scale className="size-4" aria-hidden /> Қазының бағасы</p>
                <Slider label="Мағына" value={v.marks?.meaning ?? 0} onChange={(meaning) => onChange(mark(duel, v.seat, { wit: v.marks?.wit ?? 0, meaning }))} />
                <Slider label="Тапқырлық" value={v.marks?.wit ?? 0} onChange={(wit) => onChange(mark(duel, v.seat, { meaning: v.marks?.meaning ?? 0, wit }))} />
                {!v.marks && <button type="button" onClick={() => onChange(mark(duel, v.seat, { meaning: 0, wit: 0 }))} className="min-h-11 text-ash underline underline-offset-4 hover:text-gold-lit">Ұпай қоймау</button>}
              </div>
            )}
          </VerseCard>
        ))}
      </div>
      <div className="mt-7 text-center"><GoldButton disabled={!open} onClick={() => onChange(nextRound(duel))} className="max-sm:w-full">{last ? 'Жеңімпазды жариялау' : 'Келесі раунд'} <ArrowRight className="size-5" aria-hidden /></GoldButton></div>
    </div>
  )
}

function Final({ duel, onAgain, onSetup }: { duel: Duel; onAgain: () => void; onSetup: () => void }) {
  const { names, judging } = duel.settings
  const { rounds, won, total, winner } = duelScore(duel)
  const { effects, sound } = useProfile()
  useEffect(() => {
    if (sound) return playPhrase('win')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="mx-auto w-full max-w-4xl text-center">
      {effects && winner !== null && <Confetti className="fixed inset-0 z-30 h-full w-full" />}
      <div className="relative">
        {winner !== null && <VictoryRays className="absolute inset-x-0 -top-40 h-[36rem]" />}
        <motion.div className="relative" initial={{ opacity: 0, scale: 1.2, filter: 'blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease }}>
          <Trophy className="mx-auto size-16 text-gold" strokeWidth={1.4} aria-hidden />
          <p className="mt-3 text-xl text-ash">{winner === null ? 'Айтыс аяқталды' : 'Жеңімпаз'}</p>
          <h1 className="mt-1 text-[clamp(2.8rem,10vw,6.5rem)] leading-none break-words text-gold-lit">{winner === null ? 'Күш тең түсті' : names[winner]}</h1>
          <p className="mt-6 font-display text-5xl tabular-nums md:text-7xl">{won[0]}<span className="mx-3 text-gold">:</span>{won[1]}</p>
        </motion.div>
      </div>
      <OrnamentBand id="duel-band" className="mt-8 text-gold/40" />
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-lg">
          <caption className="sr-only">Раундтар бойынша ұпай</caption>
          <thead><tr className="text-ash"><th className="py-2 pr-3 font-normal">Раунд</th>{names.map((n) => <th key={n} className="max-w-40 truncate px-3 py-2 text-right font-normal">{n}</th>)}</tr></thead>
          <tbody className="tabular-nums">
            {rounds.map((r) => <tr key={r.round} className="border-t border-milk/10"><td className="py-3 pr-3">{r.round}-раунд</td>{r.points.map((p, i) => <td key={i} className={`px-3 py-3 text-right font-display text-2xl ${r.winner === i ? 'text-gold-lit' : ''}`}>{p}</td>)}</tr>)}
            <tr className="border-t border-gold/50"><td className="py-3 pr-3">Жалпы ұпай</td>{total.map((p, i) => <td key={i} className="px-3 py-3 text-right font-display text-3xl">{p}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-left text-sm leading-relaxed text-ash">Бір раундта ең көбі {maxPoints(judging)} ұпай. Алдымен жеңген раунд саны, тең болса, жалпы ұпай есептеледі. {judging === 'auto' ? 'Өлшеуіш тек буын мен ұйқасты тексереді.' : 'Мағына мен тапқырлықты қазы бағалады.'}</p>
      <div className="mt-10 grid gap-4 text-left md:grid-cols-2">{duel.verses.filter((v) => v.lines.length).map((v) => <VerseCard key={`${v.round}-${v.seat}`} verse={v} name={names[v.seat]} />)}</div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <GoldButton onClick={onAgain}><RotateCcw className="size-5" aria-hidden /> Қайта айтысу</GoldButton>
        <button type="button" onClick={onSetup} className="min-h-14 rounded-full border border-milk/25 px-7 hover:border-gold hover:text-gold-lit">Басқа ақындар</button>
      </div>
    </div>
  )
}

export function DuelPage() {
  const { name, sound } = useProfile()
  const { send } = useProgress()
  const [duel, setDuel] = useStoredState<Duel | null>('aytys.duel.v1', null)
  const [last, setLast] = useState<DuelSettings>(duel?.settings ?? { names: [name, ''], seconds: 60, rounds: 3, judging: 'auto', topic: '' })
  const [leaving, setLeaving] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const start = (settings: DuelSettings) => {
    setLast(settings)
    setDuel(startDuel(crypto.randomUUID?.() ?? String(Date.now()), settings))
  }
  const quit = () => { setLeaving(false); setDuel(null) }
  const submit = useCallback((lines: string[], late: boolean) => {
    localStorage.removeItem(DRAFT)
    setDuel((d) => d && submitVerse(d, lines, late))
  }, [setDuel])
  const step = duel ? `${duel.id}-${duel.round}-${duel.seat}-${duel.status}` : 'setup'
  useEffect(() => {
    top.current?.scrollTo(0, 0)
  }, [step])
  useEffect(() => {
    if (duel?.status === 'finished') send({ type: 'duel', id: duel.id, judged: duel.settings.judging === 'manual' })
  }, [duel, send])

  return (
    <div ref={top} data-lenis-prevent className="fixed inset-0 overflow-x-hidden overflow-y-auto bg-ink">
      <Medallion className="slow-spin pointer-events-none fixed top-1/2 left-1/2 size-[56rem] -translate-1/2 text-gold/[0.06]" />
      <header className="relative z-10 flex h-16 items-center justify-between gap-3 border-b border-milk/10 px-4 md:px-8">
        <CurtainLink to="/" aria-label="AYTYS AI, басты бет" className="flex min-h-11 items-center gap-2.5 text-gold"><Mark className="h-8" /><span className="font-display text-lg font-bold text-milk max-sm:hidden">AYTYS AI</span></CurtainLink>
        {duel && duel.status !== 'finished' && <p className="truncate tabular-nums text-ash">{duel.settings.names[0]} {duelScore(duel.status === 'review' && !canClose(duel) ? { ...duel, verses: duel.verses.filter((v) => v.round < duel.round) } : duel).won.join(' : ')} {duel.settings.names[1]}</p>}
        <div className="flex">
          <FullscreenButton />
          {duel && <button type="button" onClick={() => (duel.status === 'finished' ? quit() : setLeaving(true))} aria-label="Айтысты тоқтату" title="Айтысты тоқтату" className="icon-btn"><X className="size-5" aria-hidden /></button>}
        </div>
      </header>
      {leaving && (
        <div role="alertdialog" aria-label="Айтысты тоқтату" className="relative z-20 flex flex-wrap items-center justify-center gap-3 border-b border-gold bg-graphite px-4 py-3">
          <p>Айтыс тоқтайды, ұпайлар сақталмайды.</p>
          <button type="button" onClick={quit} className="min-h-11 rounded-full bg-gold px-5 text-ink">Тоқтату</button>
          <button type="button" autoFocus onClick={() => setLeaving(false)} className="min-h-11 rounded-full border border-milk/25 px-5">Жалғастыру</button>
        </div>
      )}
      <main className="relative flex min-h-[calc(100dvh-4rem)] flex-col justify-center px-4 py-8 md:px-8 md:py-12">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease }}>
            {!duel ? <Setup initial={last} onStart={start} />
              : duel.status === 'ready' ? <Ready duel={duel} onBegin={() => { if (sound) strum(62); localStorage.removeItem(DRAFT); setDuel(beginTurn(duel, Date.now())) }} />
              : duel.status === 'writing' ? <Writing duel={duel} onDone={submit} />
              : duel.status === 'review' ? <Review duel={duel} onChange={setDuel} />
              : <Final duel={duel} onAgain={() => start(duel.settings)} onSetup={quit} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
