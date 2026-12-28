import type { ReactNode } from 'react'
import { hornMotif } from '../lib/ornament'
import { RANKS } from '../lib/ranks'

const horn = hornMotif(13, 6)
const wing = hornMotif(20, 8.5)
const around = (n: number, draw: (angle: number) => ReactNode) => Array.from({ length: n }, (_, i) => draw((i * 360) / n))
const star = (n: number, outer: number, inner: number) =>
  `M${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n - Math.PI / 2
    const r = i % 2 ? inner : outer
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`
  }).join('L')}Z`

/** Әр дәреженің өз таңбасы: жиегі де, ортасы да біртіндеп күрделенеді. */
const FRAMES: ReactNode[] = [
  <circle key="f" r="40" />,
  <><circle r="42" /><circle r="37" /></>,
  <><path d={star(8, 46, 40)} /><circle r="35" /></>,
  <><path d="M0-47L41-23.500V23.500L0 47L-41 23.500V-23.500Z" /><path d="M0-41L35.5-20.500V20.500L0 41L-35.5 20.500V-20.500Z" /></>,
  <><path d={star(4, 48, 36)} /><path d={star(4, 48, 36)} transform="rotate(45)" /><circle r="32" /></>,
  <><circle r="36" /><circle r="31" />{around(8, (a) => <path key={a} d={horn} transform={`rotate(${a}) translate(0 -36) scale(.75)`} />)}</>,
  <><circle r="33" /><circle r="29" />{around(12, (a) => <path key={a} d="M0-34C5-39 3-45 0-49C-3-45-5-39 0-34Z" transform={`rotate(${a})`} />)}</>,
]
const HEARTS: ReactNode[] = [
  // Өскін
  <><path d="M0 20V-6" /><path d="M0-2C-3-14-13-17-19-15C-18-5-10 0 0-2ZM0 6C3-6 13-9 19-7C18 3 10 8 0 6Z" /></>,
  // Қауырсын қалам
  <><path d="M-14 20C-7 6 2-8 17-21C20-6 12 9-6 11" /><path d="M-10 12C-10 0-2-12 17-21" /></>,
  // Домбыра
  <><path d="M0 24C-10 24-11 14-7 8L-1.5 1H1.500L7 8C11 14 10 24 0 24Z" /><path d="M-1.2 1V-24M1.2 1V-24M-5-20H-1.200M1.2-17H5" /></>,
  // Екі ішек пен мүйіз
  <><path d={wing} transform="translate(0 12)" /><path d="M-2 20V-24M2 20V-24" /></>,
  // Жауһар
  <><path d="M-20-6L-11-17H11L20-6L0 20Z" /><path d="M-20-6H20M-11-17L-7-6L0 20L7-6L11-17M-7-6L0-17L7-6" /></>,
  // Шаңырақ
  <><circle r="22" /><path d="M-22-4C-8 1 8 1 22-4M-22 4C-8-1 8-1 22 4M-4-22C1-8 1 8-4 22M4-22C-1-8-1 8 4 22" /></>,
  // Күн мен қыранның қанаты
  <><circle cy="-8" r="6.5" /><path d="M0 4C-6-4-16-7-24-6C-20-1-19 0-21 3C-16 4-15 6-15 9C-10 8-7 10-6 13L0 21L6 13C7 10 10 8 15 9C15 6 16 4 21 3C19 0 20-1 24-6C16-7 6-4 0 4Z" /></>,
]
/** Қоладан алтынға дейін. */
const TONES = [['#8b7355', '#d8c3a0'], ['#8d6a3e', '#e6c896'], ['#4f6f5b', '#cfe3cd'], ['#3f6886', '#cfe2f0'], ['#6a4c8a', '#e3d5f3'], ['#96322f', '#f7d9b8'], ['#a8751c', '#fff0c4']]

export function RankBadge({ rank, locked = false, className = 'size-20' }: { rank: number; locked?: boolean; className?: string }) {
  const [base, light] = TONES[rank]
  return (
    <svg viewBox="-52 -52 104 104" role="img" aria-label={`${RANKS[rank].name}${locked ? ', әлі ашылмаған' : ''}`} className={`shrink-0 ${locked ? 'opacity-35 grayscale' : ''} ${className}`}>
      <g fill={base} stroke={light} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{FRAMES[rank]}</g>
      <g fill="none" stroke={light} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{HEARTS[rank]}</g>
    </svg>
  )
}
