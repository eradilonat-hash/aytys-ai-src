import { RotateCcw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { visibleResults, type Match, type RoundResult } from '../../lib/match'
import { hornMotif } from '../../lib/ornament'
import type { Stage } from '../../services/aqyn'
import { VoiceWave } from '../SoundWaves'
import { PoemMessage } from './PoemMessage'
import { RoundReview } from './RoundReview'

const horn = hornMotif(11, 5)

function RoundDivider({ round }: { round: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-center gap-4 py-2 text-gold"
    >
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/45" />
      <svg viewBox="-12 -18 24 20" className="h-5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden><path d={horn} /></svg>
      <h3 className="text-xl">{round}-раунд</h3>
      <svg viewBox="-12 -18 24 20" className="h-5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden><path d={horn} /></svg>
      <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/45" />
    </motion.div>
  )
}

const OUTCOME = { human: 'Раунд сенікі', ai: 'Раунд ақындікі', draw: 'Раунд тең' }

function RoundOutcome({ result, onReview }: { result: RoundResult; onReview: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.2 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      className="flex flex-wrap items-center justify-center self-center rounded-full border border-gold/35 bg-ink/60 py-1 pr-2 pl-6"
    >
      <span className={result.winner === 'ai' ? 'text-gold' : 'text-milk'}>{OUTCOME[result.winner]}</span>
      <span className="ml-3 font-display text-xl tabular-nums">{result.human} : {result.ai}</span>
      <button type="button" onClick={onReview} className="ml-2 min-h-11 rounded-full px-4 text-gold-lit underline-offset-4 hover:underline">Талдау</button>
    </motion.div>
  )
}

const STAGES: Record<Stage, string> = {
  thinking: 'AI ақын ойланып жатыр...',
  checking: 'Ұйқас тексерілуде...',
  revising: 'Тармақтар қайта өңделуде...',
  ready: 'Жауап дайын!',
}

function Thinking({ stage, draft }: { stage: Stage; draft: string[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 36 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className={`relative max-w-full self-end transition-[width] duration-500 ${draft.length ? 'w-[34rem]' : 'w-72'} bg-gradient-to-l from-gold/[0.13] to-transparent py-4 pr-7 pl-6 text-right md:pr-10`}
    >
      <span aria-hidden className="absolute inset-y-0 right-0 w-[7px] border-x border-gold" />
      <div role="status" className="relative h-6 text-gold-lit">
        <AnimatePresence initial={false}>
          <motion.p key={stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }} className="absolute inset-x-0 whitespace-nowrap">{STAGES[stage]}</motion.p>
        </AnimatePresence>
      </div>
      {draft.length > 0 && (
        <div aria-hidden className="mt-3 font-display text-lg leading-relaxed text-milk/70 md:text-xl">
          {draft.map((line, i) => <motion.p key={`${i}${line}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>{line}</motion.p>)}
        </div>
      )}
      <VoiceWave active playing={stage === 'ready'} className="mt-2 h-10 w-full" />
    </motion.div>
  )
}

export function DuelHistory({ match, stage, draft, name, paused, onRecited, onRetry }: {
  match: Match; stage: Stage; draft: string[]; name: string; paused: boolean; onRecited: () => void; onRetry: () => void
}) {
  const [review, setReview] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const follow = useCallback(() => {
    requestAnimationFrame(() => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }))
  }, [])
  useEffect(follow, [follow, match.turns.length, match.status, draft.length])

  // Экран пернетақтасы ашылғанда соңғы шумақ көрініп тұруы керек.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => el.scrollTo({ top: el.scrollHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const results = visibleResults(match)
  const last = match.turns.at(-1)

  return (
    <>
    <div
      ref={box}
      tabIndex={0}
      role="log"
      aria-label="Айтыс барысы"
      className="@container relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 [mask-image:linear-gradient(transparent,#000_1.5rem,#000_calc(100%-1rem),transparent)] [scrollbar-color:var(--color-gold-deep)_transparent] [scrollbar-width:thin] focus-visible:outline-offset-[-3px] sm:px-6"
    >
      <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-end gap-5 py-6">
        {!paused && match.turns.map((turn) => {
          const live = turn === last && match.status === 'reciting'
          const result = turn.side === 'ai' ? results.find((r) => r.round === turn.round) : undefined
          return (
            <Fragment key={turn.id}>
              {turn.side === 'human' && <RoundDivider round={turn.round} />}
              <PoemMessage turn={turn} name={turn.side === 'ai' ? 'AI ақын' : name} live={live} showScore={!live && !(turn === last && match.status === 'judging')} onRecited={onRecited} onLine={follow} />
              {result && <RoundOutcome result={result} onReview={() => setReview(result.round)} />}
            </Fragment>
          )
        })}
        {match.status === 'thinking' && !paused && <Thinking stage={stage} draft={draft} />}
        {match.status === 'judging' && <p role="status" className="self-center py-2 text-gold-lit">Қазылар бағалап жатыр...</p>}
        {match.status === 'error' && (
          <div role="alert" className="flex flex-wrap items-center gap-x-5 gap-y-3 self-end border-r-2 border-gold bg-gold/10 px-6 py-4">
            <p>Ақынның жауабы жетпеді. Сәл күтіп, қайта сұра.</p>
            <button type="button" onClick={onRetry} className="flex min-h-11 items-center gap-2 text-gold-lit underline-offset-4 hover:underline"><RotateCcw className="size-4" aria-hidden /> Қайта сұрау</button>
          </div>
        )}
      </div>
    </div>
    <RoundReview match={match} name={name} round={review} onClose={() => setReview(null)} />
    </>
  )
}
