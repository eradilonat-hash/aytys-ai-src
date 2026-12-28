import { motion } from 'motion/react'
import type { Side } from '../../lib/match'
import { hornMotif } from '../../lib/ornament'
import { RingBust } from '../RingBust'

const horn = hornMotif(13, 6)

/** VS белгісі: ромб ішінде, екі жағында қошқар мүйіз. */
export function VsBadge({ className = '', pulse }: { className?: string; pulse: string }) {
  return (
    <motion.div
      key={pulse}
      aria-hidden
      className={`relative flex items-center justify-center text-gold ${className}`}
      initial={{ scale: 1.25 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 14 }}
    >
      <svg viewBox="-60 -34 120 68" className="h-full" fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M0-30 30 0 0 30-30 0Z" fill="var(--color-ink)" strokeWidth="1.2" />
        <path d="M0-24 24 0 0 24-24 0Z" strokeWidth=".6" opacity=".6" />
        <path d={horn} transform="translate(-31 0) rotate(-90)" strokeWidth="1.2" />
        <path d={horn} transform="translate(31 0) rotate(90)" strokeWidth="1.2" />
        <text textAnchor="middle" y="6.5" fontSize="19" fill="var(--color-gold-lit)" stroke="none" fontStyle="italic" style={{ fontFamily: 'var(--font-display)' }}>VS</text>
      </svg>
    </motion.div>
  )
}

/** Кезекті көрсететін ішек: алтын түйін сөйлейтін жаққа сырғиды. */
export function TurnString({ side }: { side: Side }) {
  return (
    <div aria-hidden className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 border-y border-gold/30">
      <motion.span
        className="absolute top-1/2 h-2.5 w-14 -translate-1/2 rounded-full bg-gradient-to-r from-transparent via-gold-lit to-transparent shadow-[0_0_26px_4px_color-mix(in_srgb,var(--color-gold-lit)_50%,transparent)]"
        initial={false}
        animate={{ left: side === 'human' ? '7%' : '93%' }}
        transition={{ type: 'spring', stiffness: 60, damping: 15 }}
      />
    </div>
  )
}

export interface TrackProps { side: Side; round: number; total: number; pulse: string }

/** Десктоптағы орталық жолақ. */
export function DuelTrack({ side, round, total, pulse }: TrackProps) {
  return (
    <div className="relative hidden h-24 shrink-0 items-center justify-center lg:flex">
      <TurnString side={side} />
      <VsBadge className="h-20" pulse={pulse} />
      <p className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border border-gold/30 bg-graphite px-4 py-1 text-sm whitespace-nowrap">
        <span className="text-gold-lit">{round}-раунд</span> <span className="text-ash">/ {total}</span>
      </p>
    </div>
  )
}

function MiniFighter({ kind, name, status, active, thinking, speaking }: { kind: Side; name: string; status: string; active: boolean; thinking?: boolean; speaking?: boolean }) {
  const ai = kind === 'ai'
  return (
    <div className={`flex min-w-0 flex-col items-center text-center sm:gap-3 ${ai ? 'sm:flex-row-reverse sm:text-right' : 'sm:flex-row sm:text-left'}`}>
      <div className={`short:hidden h-13 w-20 shrink-0 transition-opacity sm:h-16 duration-500 ${active ? '' : 'opacity-50'}`}>
        <RingBust kind={kind} rings={26} zoom={1.15} yaw={ai ? -0.4 : 0.4} active={thinking} speaking={speaking} className="h-full w-full" />
      </div>
      <div className="w-full min-w-0 sm:w-auto">
        <p className={`truncate font-display text-lg leading-tight ${ai ? 'text-gold' : ''}`}>{name}</p>
        <p className={`truncate text-[0.8rem] ${active ? (ai ? 'text-gold-lit' : 'text-milk/85') : 'text-ash'}`}>{status}</p>
      </div>
    </div>
  )
}

/** Телефон мен планшеттегі ықшам блок: екі қатысушы, есеп және раунд. */
export function CompactVersus({ side, round, total, name, humanStatus, aiStatus, thinking, speaking, score }: TrackProps & {
  name: string; humanStatus: string; aiStatus: string; thinking: boolean; speaking: boolean; score: { human: number; ai: number }
}) {
  return (
    <div className="relative shrink-0 border-b border-milk/10 bg-graphite/70 px-3 pt-2 pb-3 lg:hidden">
      <div className="mx-auto grid max-w-3xl grid-cols-[1fr_auto_1fr] items-center gap-2">
        <MiniFighter kind="human" name={name} status={humanStatus} active={side === 'human'} />
        <div className="px-1 text-center">
          <p className="font-display text-3xl leading-none tabular-nums" aria-label={`Есеп ${score.human} де ${score.ai}`}>
            {score.human}<span className="mx-1 text-gold">:</span>{score.ai}
          </p>
          <p className="mt-1 text-[0.8rem] whitespace-nowrap text-ash">{round}-раунд / {total}</p>
        </div>
        <MiniFighter kind="ai" name="AI АҚЫН" status={aiStatus} active={side === 'ai'} thinking={thinking} speaking={speaking} />
      </div>
      <div className="absolute inset-x-0 bottom-0"><TurnString side={side} /></div>
    </div>
  )
}
