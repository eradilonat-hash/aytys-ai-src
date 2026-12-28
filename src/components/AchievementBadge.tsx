import {
  Bookmark, BookOpen, CalendarCheck, Crown, Feather, Flame, Footprints, Gem, Heart, Landmark, Library, Link2, Medal, Metronome, Mountain, MountainSnow,
  PencilLine, Ruler, Scale, ShieldCheck, Sparkles, Star, Sunrise, Swords, Trophy, UsersRound, type LucideIcon,
} from 'lucide-react'
import type { Achievement } from '../lib/progress'

export const ICONS: Record<string, LucideIcon> = {
  footprints: Footprints, trophy: Trophy, medal: Medal, flame: Flame, crown: Crown, shield: ShieldCheck, mountain: Mountain, swords: Swords, users: UsersRound, scale: Scale,
  ruler: Ruler, metronome: Metronome, link: Link2, gem: Gem, feather: Feather, heart: Heart, school: Landmark, pencil: PencilLine, book: BookOpen, library: Library,
  bookmark: Bookmark, sunrise: Sunrise, calendar: CalendarCheck, 'mountain-sun': MountainSnow, star: Star, sparkles: Sparkles,
}
const points = (n: number, outer: number, inner: number) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n - Math.PI / 2
    const r = i % 2 ? inner : outer
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
/** Тобына қарай пішіні мен түсі бөлек. */
const SHAPES: Record<Achievement['group'], { shape: string; tone: string; light: string }> = {
  arena: { shape: points(8, 48, 41), tone: '#8a2f2a', light: '#f6d7a4' },
  verse: { shape: points(4, 49, 38), tone: '#8a5f1b', light: '#ffeab8' },
  learn: { shape: points(6, 48, 43), tone: '#1f567f', light: '#d5e8f6' },
  path: { shape: points(12, 48, 42), tone: '#2f6248', light: '#d8efd6' },
}

export function AchievementBadge({ item, open, className = 'size-16' }: { item: Achievement; open: boolean; className?: string }) {
  const { shape, tone, light } = SHAPES[item.group]
  const Icon = ICONS[item.icon] ?? Star
  return (
    <span aria-hidden className={`relative inline-flex shrink-0 items-center justify-center ${open ? '' : 'opacity-40 grayscale'} ${className}`}>
      <svg viewBox="-50 -50 100 100" className="absolute inset-0 size-full">
        <polygon points={shape} fill={tone} stroke={light} strokeWidth="2" strokeLinejoin="round" />
        <polygon points={shape} fill="none" stroke={light} strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="2 3" transform="scale(.84)" />
      </svg>
      <Icon className="relative size-[38%]" style={{ color: light }} strokeWidth={1.8} />
    </span>
  )
}
