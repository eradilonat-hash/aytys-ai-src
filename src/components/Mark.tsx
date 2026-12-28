import { hornMotif } from '../lib/ornament'

const horn = hornMotif(16, 7)

export function Mark({ className = 'h-9' }: { className?: string }) {
  return (
    <svg viewBox="-18 -30 36 38" className={className} fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden>
      <path d={horn} strokeWidth="1.7" />
      <path d="M-2.2 6V-28M2.2 6V-28" strokeWidth="1.1" />
    </svg>
  )
}
