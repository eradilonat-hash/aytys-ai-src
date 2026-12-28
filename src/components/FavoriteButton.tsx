import { Heart } from 'lucide-react'
import { words } from '../lib/poetics'
import { useProgress } from '../state/ProgressProvider'

export const favoriteId = (lines: string[]) => words(lines.join(' ')).join(' ')

export function FavoriteButton({ lines, author, className = '' }: { lines: string[]; author: string; className?: string }) {
  const { progress, send } = useProgress()
  const id = favoriteId(lines)
  const on = progress.favorites.some((f) => f.id === id)
  const label = on ? 'Таңдаулыдан алып тастау' : 'Таңдаулыға сақтау'
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={() => send({ type: 'favorite', verse: { id, lines, author } })} className={`icon-btn ${on ? '!text-gold-lit' : ''} ${className}`}>
      <Heart className={`size-5 transition-transform ${on ? 'scale-110 fill-current' : ''}`} aria-hidden />
    </button>
  )
}
