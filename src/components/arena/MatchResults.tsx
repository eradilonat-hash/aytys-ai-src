import { Check, RotateCcw, Save, SlidersHorizontal } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../hooks/useCanvasLoop'
import { analyse, matchWinner, tally, totals, type Match } from '../../lib/match'
import { CRITERIA, CRITERION_KEYS, MAX, type Criterion } from '../../engine/aytys-judge.service'
import { GoldButton } from '../GoldButton'
import { GoldParticles } from '../GoldParticles'
import { RingBust } from '../RingBust'
import { playPhrase } from '../../lib/audio'
import { useProfile } from '../../state/ProfileProvider'
import { Confetti } from '../Confetti'
import { Shashu } from '../Shashu'
import { VictoryRays } from '../VictoryRays'
import { RoundReview } from './RoundReview'
import { Scoreboard } from './Scoreboard'

const ease = [0.16, 1, 0.3, 1] as const

function MetricBar({ metric, human, ai, delay }: { metric: Criterion; human: number; ai: number; delay: number }) {
  const bar = (value: number, tone: string, offset: number) => (
    <div className="h-1.5 overflow-hidden rounded-full bg-milk/10">
      <motion.div className={`h-full origin-left rounded-full ${tone}`} initial={{ scaleX: 0 }} animate={{ scaleX: value / MAX }} transition={{ duration: 1.2, delay: delay + offset, ease }} />
    </div>
  )
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h4 className="font-display text-xl">{CRITERIA[metric].name}</h4>
        <p className="tabular-nums"><span className="text-milk">{human}</span><span className="mx-2 text-ash">:</span><span className="text-gold">{ai}</span></p>
      </div>
      <div className="space-y-1.5">{bar(human, 'bg-milk', 0)}{bar(ai, 'bg-gold', 0.12)}</div>
      <p className="mt-2 text-sm leading-snug text-ash">{CRITERIA[metric].how}</p>
    </div>
  )
}

export function MatchResults({ match, name, saved, onSave, onAgain, onSetup }: {
  match: Match; name: string; saved: boolean; onSave: () => void; onAgain: () => void; onSetup: () => void
}) {
  const [revealed, setRevealed] = useState(prefersReducedMotion)
  useEffect(() => {
    if (revealed) return
    const timer = setTimeout(() => setRevealed(true), 2500)
    return () => clearTimeout(timer)
  }, [revealed])

  const [review, setReview] = useState<number | null>(null)
  const { sound, effects } = useProfile()
  const score = tally(match.results)
  const points = totals(match.results)
  const byModel = match.turns.some((t) => t.evaluation?.source === 'model')
  const winner = matchWinner(match)
  // Жеңіс әуені нәтиже жарияланған сәтте ойналады. Ескі нәтиже ашылғанда үнсіз.
  const waited = useRef(false)
  useEffect(() => {
    if (!revealed) return void (waited.current = true)
    if (waited.current && sound) return playPhrase(winner === 'ai' ? 'end' : 'win')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed])
  const { human, ai, strongest, weakest, best, assisted } = analyse(match)
  const glow = (side: 'human' | 'ai') => (!revealed ? 0.6 : winner === side || winner === 'draw' ? 1 : 0.28)

  return (
    <motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
      <GoldParticles count={90} burst={revealed ? 'win' : 'wait'} active={!revealed} className="absolute inset-x-0 top-0 h-[32rem] w-full" />
      {revealed && winner === 'human' && <VictoryRays className="absolute inset-x-0 top-0 h-[34rem] overflow-hidden" />}
      {revealed && effects && winner === 'human' && <Confetti className="fixed inset-0 z-30 h-full w-full" />}
      {revealed && effects && <Shashu className="absolute inset-x-0 top-0 z-10 h-[38rem] w-full" />}
      <div className="relative mx-auto max-w-5xl px-4 pt-7 pb-36 md:px-8 md:pt-10 md:pb-14">
        <h2 className="text-center text-[clamp(1.9rem,4.6vw,3.6rem)] leading-tight tracking-[0.02em]">АЙТЫС АЯҚТАЛДЫ</h2>

        <div className="relative mx-auto mt-3 grid max-w-3xl grid-cols-[1fr_auto_1fr] items-end gap-2">
          {(['human', 'ai'] as const).map((side) => (
            <motion.div key={side} className={`${side === 'ai' ? 'order-3' : 'order-1'} min-w-0 text-center`} animate={{ opacity: glow(side), scale: revealed && winner === side ? 1.06 : 1 }} transition={{ duration: 0.9, ease }}>
              <RingBust kind={side} yaw={side === 'ai' ? -0.45 : 0.45} active={!revealed || winner === side} speaking={revealed && winner === side && side === 'ai'} className="h-36 w-full md:h-60" />
              <p className={`truncate font-display text-xl md:text-2xl ${side === 'ai' ? 'text-gold' : ''}`}>{side === 'ai' ? 'AI АҚЫН' : name}</p>
            </motion.div>
          ))}
          <div className="order-2 self-center text-center">
            <p className="font-display text-6xl leading-none whitespace-nowrap tabular-nums md:text-8xl">{score.human}<span className="mx-2 text-gold">:</span>{score.ai}</p>
            <p className="mt-2 text-ash">{match.settings.rounds} раунд</p>
            {revealed && <p className="mt-1 text-sm text-ash tabular-nums">жалпы ұпай {points.human} : {points.ai}</p>}
          </div>
        </div>

        {/* Түйін екі жақтың арасында тербеліп, жеңімпазға тоқтайды. */}
        <div aria-hidden className="relative mx-auto mt-6 h-1.5 max-w-3xl border-y border-gold/35">
          <motion.span
            className="absolute top-1/2 h-3 w-20 -translate-1/2 rounded-full bg-gradient-to-r from-transparent via-gold-lit to-transparent shadow-[0_0_34px_6px_color-mix(in_srgb,var(--color-gold-lit)_55%,transparent)]"
            initial={{ left: '50%' }}
            animate={{ left: revealed ? { human: '16%', ai: '84%', draw: '50%' }[winner] : ['50%', '10%', '90%', '14%', '86%', '30%', '70%', '50%'] }}
            transition={revealed ? { type: 'spring', stiffness: 90, damping: 14 } : { duration: 2.5, ease: 'easeInOut' }}
          />
        </div>

        <div className="mt-5 min-h-14 text-center md:min-h-24" role="status">
          <AnimatePresence mode="wait">
            {revealed ? (
              <motion.p key="winner" initial={{ opacity: 0, scale: 1.3, filter: 'blur(12px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease }} className="font-display text-[clamp(2.2rem,6vw,4.6rem)] leading-tight text-gold-lit">
                {winner === 'draw' ? 'Күш тең түсті' : `Жеңімпаз — ${winner === 'human' ? name : 'AI ақын'}`}
              </motion.p>
            ) : (
              <motion.p key="wait" exit={{ opacity: 0 }} className="pt-4 text-xl text-ash">Қазылар шешім шығарып жатыр</motion.p>
            )}
          </AnimatePresence>
        </div>

        {revealed && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.35, ease }}>
            <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
              <section aria-label="Бағалар">
                <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 border-b border-milk/12 pb-3">
                  <h3 className="text-2xl">Бағалар</h3>
                  <p className="text-sm text-ash"><span className="text-milk">{name}</span> және <span className="text-gold">AI ақын</span>, орташа ұпай, {MAX}-дан</p>
                </div>
                <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
                  {CRITERION_KEYS.map((key, i) => <MetricBar key={key} metric={key} human={human[key]} ai={ai[key]} delay={0.5 + i * 0.12} />)}
                </div>
              </section>

              <section aria-label="Қысқаша талдау">
                <h3 className="mb-5 border-b border-milk/12 pb-3 text-2xl">Қысқаша талдау</h3>
                <div className="space-y-4 text-lg leading-relaxed">
                  <p>Ең мықты жағың — {CRITERIA[strongest].name.toLowerCase()}, {human[strongest]} ұпай.</p>
                  {strongest !== weakest && human[weakest] < MAX - 1 && <p className="text-milk/80">{CRITERIA[weakest].name} — {human[weakest]} ұпай. {CRITERIA[weakest].advice}</p>}
                  {best && (
                    <figure className="border-l border-gold pl-5">
                      <figcaption className="mb-1 text-base text-gold">{best.round}-раунд: ең жоғары ұпай, {best.score!.total}</figcaption>
                      <blockquote className="font-display text-xl leading-snug">{best.lines.map((line, i) => <p key={i}>{line}</p>)}</blockquote>
                    </figure>
                  )}
                  {assisted && <p className="text-base text-ash">Үлгі шумақ қолдандың, сол раундтың ұпайы 30%-ға кемітілді.</p>}
                </div>
              </section>
            </div>
            <section aria-label="Раундтар" className="mt-10">
              <h3 className="border-b border-milk/12 pb-3 text-2xl">Раундтар</h3>
              <Scoreboard results={match.results} name={name} onReview={setReview} />
            </section>
            <p className="mt-8 max-w-3xl text-sm leading-relaxed text-ash">
              {byModel
                ? 'Ұйқас пен ырғақты өлшеуіш, мағына, тапқырлық және дәлдікті тілдік модель бағалады. Екеуі де қателесуі мүмкін: соңғы сөз — ұстаздікі.'
                : 'Ұйқас пен ырғақты өлшеуіш есептейді. Мағына, тапқырлық және дәлдік — сөздік белгілерден шамаланған баға: алгоритм өлеңнің мәнін түсінбейді.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:mt-0 max-md:border-t max-md:border-milk/10 max-md:bg-ink/92 max-md:px-4 max-md:pt-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:backdrop-blur-lg">
              <GoldButton onClick={onAgain} className="max-md:w-full"><RotateCcw className="size-5" aria-hidden /> ҚАЙТА АЙТЫСУ</GoldButton>
              <button type="button" onClick={onSave} disabled={saved} className="flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-milk/22 px-6 whitespace-nowrap transition-colors hover:border-gold hover:text-gold-lit disabled:border-gold/40 disabled:text-gold-lit max-md:flex-1 max-md:px-3 max-md:text-[0.85rem] md:min-h-14">
                {saved ? <Check className="size-5 shrink-0" aria-hidden /> : <Save className="size-5 shrink-0" aria-hidden />}
                {saved ? 'НӘТИЖЕ САҚТАЛДЫ' : 'НӘТИЖЕНІ САҚТАУ'}
              </button>
              <button type="button" onClick={onSetup} className="flex min-h-12 items-center gap-2 rounded-full px-4 text-milk/75 transition-colors hover:text-gold-lit md:min-h-14"><SlidersHorizontal className="size-5" aria-hidden /> Баптау</button>
            </div>
          </motion.div>
        )}
      </div>
      <RoundReview match={match} name={name} round={review} onClose={() => setReview(null)} />
    </motion.main>
  )
}
