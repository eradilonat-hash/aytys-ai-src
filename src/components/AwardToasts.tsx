import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { ACHIEVEMENTS, type Award } from '../lib/progress'
import { RANKS } from '../lib/ranks'
import { useProgress } from '../state/ProgressProvider'
import { AchievementBadge } from './AchievementBadge'
import { RankBadge } from './RankBadge'

function Toast({ award, onDone }: { award: Award; onDone: () => void }) {
  const list = ACHIEVEMENTS.filter((a) => award.achievements.includes(a.id))
  const big = list.length > 0 || award.rank !== null
  useEffect(() => {
    const timer = setTimeout(onDone, big ? 5200 : 2400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -30, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.96 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto w-fit max-w-[min(100%,24rem)] rounded-2xl border border-gold/50 bg-graphite px-4 py-2.5 shadow-[0_18px_50px_-18px_var(--color-shade)]"
    >
      <button type="button" onClick={onDone} className="flex min-h-9 items-center gap-3 text-left" aria-label="Хабарды жабу">
        {award.rank !== null ? <RankBadge rank={award.rank} className="size-12" /> : list[0] && <AchievementBadge item={list[0]} open className="size-12" />}
        <span className="min-w-0">
          {award.rank !== null && <span className="block font-display text-lg text-gold-lit">Жаңа дәреже: {RANKS[award.rank].name}</span>}
          {list.length > 0 && <span className="block font-display text-lg leading-snug">{list.map((a) => a.name).join(', ')}</span>}
          {award.xp > 0 && <span className={`block tabular-nums ${big ? 'text-sm text-ash' : 'font-medium text-gold-lit'}`}>+{award.xp} XP</span>}
        </span>
      </button>
    </motion.li>
  )
}

/** Ұпай, жетістік пен дәреже туралы қысқа хабар. */
export function AwardToasts() {
  const { awards, dismiss } = useProgress()
  return (
    <ul role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4 max-md:bottom-[calc(var(--bar)+env(safe-area-inset-bottom)+1rem)] md:top-20 md:items-end md:px-8">
      <AnimatePresence>{awards.map((a) => <Toast key={a.key} award={a} onDone={() => dismiss(a.key)} />)}</AnimatePresence>
    </ul>
  )
}
