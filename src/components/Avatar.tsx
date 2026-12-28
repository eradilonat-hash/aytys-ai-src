import type { ReactNode } from 'react'
import { hornMotif } from '../lib/ornament'

const horn = hornMotif(20, 9)
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30)

/** Ақынның таңбасы: суреттің орнына ұлттық нышан. Бояуы кілемнің қанық түстерінен алынған. */
export const AVATARS: { id: string; name: string; tone: string; art: ReactNode }[] = [
  { id: 'dombyra', name: 'Домбыра', tone: '#7a2a23', art: <><path d="M0 30C-13 30-15 17-9 9L-2 0H2L9 9C15 17 13 30 0 30Z" /><path d="M-1.6 0V-28M1.6 0V-28M-1.6-28H1.6M-6-24H-1.6M1.6-20H6" /><circle cy="16" r="2.6" /></> },
  { id: 'shanyraq', name: 'Шаңырақ', tone: '#1f4d78', art: <><circle r="27" /><circle r="22" /><path d="M-22-4C-8 1 8 1 22-4M-22 4C-8-1 8-1 22 4M-4-22C1-8 1 8-4 22M4-22C-1-8-1 8 4 22" /></> },
  { id: 'sun', name: 'Күн', tone: '#a5641a', art: <><circle r="11" />{RAYS.map((a) => <path key={a} transform={`rotate(${a})`} d="M0-15C4-20 3-25 0-29C-3-25-4-20 0-15Z" />)}</> },
  { id: 'yurt', name: 'Киіз үй', tone: '#2f5d43', art: <><path d="M-24 22V2H24V22ZM-24 2C-18-8-9-15-5-17H5C9-15 18-8 24 2" /><path d="M-5-17C-3-21 3-21 5-17M-6 22V7H6V22M-24 8H-6M6 8H24" /><path d="M-18 15L-15 11.500L-12 15L-15 18.500ZM12 15L15 11.500L18 15L15 18.500Z" /></> },
  { id: 'tulip', name: 'Қызғалдақ', tone: '#8f2d4b', art: <><path d="M0-24C-4-18-6-20-11-23C-14-8-9 1 0 2C9 1 14-8 11-23C6-20 4-18 0-24Z" /><path d="M0 2V28M0 24C-9 23-14 16-15 9C-6 11-1 16 0 24ZM0 24C9 23 14 16 15 9C6 11 1 16 0 24Z" /></> },
  { id: 'moon', name: 'Ай', tone: '#3b3570', art: <><path d="M8-24A24 24 0 1 0 22 12A19 19 0 0 1 8-24Z" /><path d="M16-10L18-4L24-2L18 0L16 6L14 0L8-2L14-4Z" /></> },
  { id: 'mountain', name: 'Алатау', tone: '#23616a', art: <><path d="M-29 20L-11-10L-3 3L7-20L29 20Z" /><path d="M-16-1L-11 2L-7-3M1-6L6-2L11-7L14-6" /><path d="M-24 26H24" /></> },
  { id: 'horn', name: 'Қошқар мүйіз', tone: '#6b3f1d', art: <><path d={horn} transform="translate(0 6) scale(1.15)" /><path d={horn} transform="translate(0 -6) scale(.8 -.8)" /></> },
  { id: 'feather', name: 'Қауырсын', tone: '#4c5a2a', art: <><path d="M-18 26C-10 8 0-8 20-27C24-8 14 12-8 14" /><path d="M-13 15C-14 0-4-16 20-27M-2 0L10-1M4-8L16-10M-8 8L2 8" /></> },
  { id: 'spring', name: 'Бұлақ', tone: '#1d5a87', art: <><path d="M0-27C11-12 17-4 17 5A17 17 0 0 1-17 5C-17-4-11-12 0-27Z" /><path d="M-10 5C-6 1-4 9 0 5S6 1 10 5M-8 12C-5 9-3 15 0 12S5 9 8 12" /></> },
]
const known = (id: string) => AVATARS.find((a) => a.id === id) ?? AVATARS[0]

export function Avatar({ id, className = 'size-10' }: { id: string; className?: string }) {
  const { tone, art } = known(id)
  return (
    <svg viewBox="-50 -50 100 100" className={`shrink-0 ${className}`} aria-hidden>
      <circle r="48" fill={tone} />
      <circle r="48" fill="none" stroke="#e7c987" strokeWidth="2.5" />
      <circle r="42" fill="none" stroke="#e7c987" strokeOpacity=".5" strokeDasharray="1 5.6" strokeLinecap="round" strokeWidth="2" />
      <g fill="none" stroke="#fbeecb" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{art}</g>
    </svg>
  )
}
