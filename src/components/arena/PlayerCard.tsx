import { motion } from 'motion/react'
import { RingBust } from '../RingBust'
import { HeldDombra } from './HeldDombra'

export interface FighterProps {
  name: string
  status: string
  /** Кезегі келген немесе сөйлеп тұрған жақ. */
  active: boolean
  wins: number
  total: number
}

/** Жеңген раундтар: толған белгі — жеңіс. */
export function WinPips({ wins, total, tone }: { wins: number; total: number; tone: 'milk' | 'gold' }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <motion.span
          key={i}
          className={`h-1.5 w-4 rounded-full ${i < wins ? (tone === 'gold' ? 'bg-gold' : 'bg-milk') : 'bg-milk/15'}`}
          animate={{ scaleY: i < wins ? [1, 2.6, 1] : 1 }}
          transition={{ duration: 0.6 }}
        />
      ))}
    </div>
  )
}

/** Аренаның екі шетіндегі қатысушы бағанының ортақ сұлбасы. */
export function FighterColumn({ kind, name, status, active, wins, total, thinking = false, speaking = false }: FighterProps & { kind: 'human' | 'ai'; thinking?: boolean; speaking?: boolean }) {
  const ai = kind === 'ai'
  return (
    <motion.aside
      initial={{ opacity: 0, x: ai ? 60 : -60 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      aria-label={name}
      className="relative hidden min-h-0 flex-col items-center justify-center overflow-hidden px-4 py-6 text-center lg:flex"
    >
      <motion.div
        aria-hidden
        className={`absolute top-1/2 size-[26rem] -translate-y-[62%] ${ai ? 'bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-gold)_30%,transparent),transparent)]' : 'bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-milk)_14%,transparent),transparent)]'}`}
        animate={{ opacity: thinking ? [0.4, 1, 0.4] : active ? 0.9 : 0.25 }}
        transition={thinking ? { duration: 1.3, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.8 }}
      />
      {/* Сахна жарығы сөйлейтін жаққа түседі. */}
      <motion.div
        aria-hidden
        className="absolute inset-x-0 -top-4 h-[80%] origin-top blur-lg"
        initial={false}
        animate={{ opacity: active ? 0.75 : 0.08, scaleX: active ? 1 : 0.7 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className={`block h-full bg-gradient-to-b to-transparent [clip-path:polygon(40%_0,60%_0,96%_100%,4%_100%)] ${ai ? 'from-beam-gold' : 'from-beam-milk'}`} />
      </motion.div>
      <div className={`relative w-full transition-opacity duration-700 ${active ? 'opacity-100' : 'opacity-55'}`}>
        <RingBust kind={kind} yaw={ai ? -0.45 : 0.45} active={thinking} speaking={speaking} rings={60} zoom={1.12} className="h-[clamp(9rem,34vh,17rem)] w-full" />
        {ai && <HeldDombra className="absolute bottom-[6%] left-1/2 h-[54%] origin-bottom -translate-x-[95%] rotate-[52deg]" />}
      </div>
      <h2 className={`relative mt-4 max-w-full truncate text-2xl ${ai ? 'text-gold' : 'text-milk'}`}>{name}</h2>
      <p className={`relative mt-1 min-h-6 transition-colors duration-500 ${active ? (ai ? 'text-gold-lit' : 'text-milk') : 'text-ash'}`}>{status}</p>
      <p className="relative mt-5 font-display text-6xl leading-none tabular-nums">
        <motion.span key={wins} className="inline-block" initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
          {wins}
        </motion.span>
      </p>
      <p className="relative mt-1 mb-3 text-sm text-ash">жеңген раунд</p>
      <WinPips wins={wins} total={total} tone={ai ? 'gold' : 'milk'} />
    </motion.aside>
  )
}

/** Сол жақ: адам. */
export const PlayerCard = (props: FighterProps) => <FighterColumn kind="human" {...props} />
