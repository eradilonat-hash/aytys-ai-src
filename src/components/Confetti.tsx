import { useRef } from 'react'
import { useCanvasLoop } from '../hooks/useCanvasLoop'

const COLORS = ['#e2b552', '#fff1c9', '#b23a34', '#2c79ad', '#3c8a5f', '#7d58a8']
const LIFE = 6.5
interface Piece { side: 0 | 1; vx: number; vy: number; spin: number; tilt: number; w: number; h: number; color: string; delay: number; drift: number }

/** Жеңіс конфеттиі: екі бұрыштан атылып, баяу қалықтап түседі. Қозғалыс азайтылса, салынбайды. */
export function Confetti({ className = '', count = 150 }: { className?: string; count?: number }) {
  const start = useRef(0)
  const pieces = useRef<Piece[] | null>(null)
  pieces.current ??= Array.from({ length: count }, (_, i) => ({
    side: (i % 2) as 0 | 1, vx: 0.25 + Math.random() * 0.75, vy: 0.75 + Math.random() * 0.75, spin: 2 + Math.random() * 7, tilt: Math.random() * 6,
    w: 5 + Math.random() * 6, h: 8 + Math.random() * 9, color: COLORS[i % COLORS.length], delay: Math.floor(i / 50) * 0.55 + Math.random() * 0.25, drift: Math.random() * 6,
  }))
  const ref = useCanvasLoop((ctx, w, h, time, delta) => {
    if (!delta && !start.current) return
    start.current ||= time
    for (const p of pieces.current!) {
      const t = time - start.current - p.delay
      if (t < 0 || t > LIFE) continue
      // Ауа кедергісі: алғашқы серпін тез өшеді, сосын қағаз қалықтайды.
      const push = (1 - Math.exp(-2.2 * t)) / 2.2
      const x = (p.side ? w : 0) + (p.side ? -1 : 1) * p.vx * w * 1.15 * push + Math.sin(t * 2 + p.drift) * 14 * Math.min(1, t)
      const y = h * 0.82 - p.vy * h * 1.75 * push + h * 0.055 * t * t * (1 - t / 22)
      if (y > h + 20) continue
      ctx.save()
      ctx.globalAlpha = Math.min(1, (LIFE - t) / 1.2)
      ctx.translate(x, y)
      ctx.rotate(p.tilt + t * p.spin * 0.35)
      ctx.scale(1, Math.cos(t * p.spin + p.tilt))
      ctx.fillStyle = p.color
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }
  })
  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />
}
