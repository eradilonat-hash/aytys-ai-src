import { motion } from 'motion/react'
import { VsBadge } from './DuelTrack'

const ease = [0.16, 1, 0.3, 1] as const

/** Айтыс алдындағы таныстыру: екі есім ортада түйіседі. */
export function ArenaIntro({ name, detail }: { name: string; detail: string }) {
  return (
    <motion.div className="absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden bg-ink/92" exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.55 }} role="status">
      <div className="grid w-full items-center gap-4 px-6 md:grid-cols-[1fr_auto_1fr] md:gap-8">
        <motion.p initial={{ x: '-60%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.9, ease }} className="truncate text-center font-display text-[clamp(2.4rem,6vw,5.5rem)] leading-tight md:text-right">{name}</motion.p>
        <motion.div initial={{ scale: 3.2, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ duration: 0.6, delay: 0.55, ease }} className="flex justify-center">
          <VsBadge className="h-32 md:h-44" pulse="intro" />
        </motion.div>
        <motion.p initial={{ x: '60%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.9, ease }} className="text-center font-display text-[clamp(2.4rem,6vw,5.5rem)] leading-tight text-gold md:text-left">AI АҚЫН</motion.p>
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.6 }} className="mt-8 px-6 text-center text-lg text-ash">{detail}</motion.p>
    </motion.div>
  )
}
