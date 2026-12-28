import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../hooks/useCanvasLoop'
import { hornMotif } from '../../lib/ornament'
import { onPluck } from '../../lib/pluck'

/** Ақынның домбырасы: әр шертілгенде екі ішегі дірілдейді. */
export function HeldDombra({ className = '' }: { className?: string }) {
  const strings = useRef<SVGGElement>(null)
  useEffect(() => onPluck((strength) => {
    if (prefersReducedMotion()) return
    const reach = 1.2 + strength * 3
    strings.current?.animate(
      [reach, -reach * 0.8, reach * 0.55, -reach * 0.35, reach * 0.18, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 260 + strength * 260, easing: 'ease-out' },
    )
  }), [])
  return (
    <svg viewBox="-90 -330 180 650" aria-hidden className={className} fill="none">
      <path d="M-12 70C-20 120-72 160-72 232-72 290-34 312 0 312S72 290 72 232C72 160 20 120 12 70Z" fill="var(--color-graphite-2)" stroke="var(--color-gold)" strokeWidth="4" />
      <path d="M-12 90-9-250H9L12 90ZM-10-250-16-300 0-325 16-300 10-250Z" fill="var(--color-graphite)" stroke="var(--color-gold)" strokeWidth="3" />
      {[-200, -150, -104, -62, -24, 10, 40].map((y) => <path key={y} d={`M-11 ${y}H11`} stroke="var(--color-gold)" strokeWidth="2.5" />)}
      <circle cy="205" r="11" fill="var(--color-ink)" stroke="var(--color-gold)" strokeWidth="3" />
      <path d={hornMotif(26, 13)} transform="translate(0 292)" stroke="var(--color-gold-lit)" strokeWidth="3" strokeLinecap="round" />
      <g ref={strings} stroke="var(--color-gold-lit)" strokeWidth="2.4"><path d="M-4.5-290V262" /><path d="M4.5-290V262" /></g>
    </svg>
  )
}
