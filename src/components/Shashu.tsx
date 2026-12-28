import { useRef } from 'react'
import { useCanvasLoop } from '../hooks/useCanvasLoop'
import { hornPoints } from '../lib/ornament'
import { inks } from '../lib/theme'

interface Piece { x: number; speed: number; sway: number; spin: number; size: number; delay: number; kind: 'horn' | 'rhomb' | 'coin' }
const FALL_SECONDS = 9

/** Шашу: жеңімпаздың үстінен тиын, ромб пен мүйіз өрнегі жауады. */
export function Shashu({ className = '', count = 46 }: { className?: string; count?: number }) {
  const start = useRef(0)
  const pieces = useRef<Piece[]>([])
  if (!pieces.current.length) {
    pieces.current = Array.from({ length: count }, (_, i) => ({
      x: Math.random(), speed: 0.16 + Math.random() * 0.16, sway: Math.random() * 6, spin: (Math.random() - 0.5) * 4,
      size: 6 + Math.random() * 9, delay: Math.random() * 3.2, kind: (['horn', 'rhomb', 'coin'] as const)[i % 3],
    }))
  }
  const ref = useCanvasLoop((ctx, w, h, time) => {
    start.current ||= time
    const age = time - start.current
    if (age > FALL_SECONDS) return
    const { gold, lit } = inks()
    ctx.lineCap = 'round'
    for (const p of pieces.current) {
      const fallen = (age - p.delay) * p.speed
      if (fallen < 0 || fallen > 1) continue
      const fade = Math.min(1, fallen * 12, (1 - fallen) * 4)
      ctx.save()
      ctx.translate(p.x * w + Math.sin(age * 1.3 + p.sway) * 18, fallen * (h + 40) - 20)
      ctx.rotate(p.sway + age * p.spin)
      // Айналған тиын жұқарып көрінеді.
      ctx.scale(Math.cos(age * 3 + p.sway) * 0.75 + 0.25, 1)
      ctx.strokeStyle = ctx.fillStyle = `rgba(${p.kind === 'coin' ? lit : gold},${fade})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      if (p.kind === 'horn') {
        for (const side of [1, -1] as const) hornPoints(p.size, p.size * 0.5, side, 1.35, 16).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
        ctx.stroke()
      } else if (p.kind === 'rhomb') {
        ctx.moveTo(0, -p.size)
        ctx.lineTo(p.size * 0.62, 0)
        ctx.lineTo(0, p.size)
        ctx.lineTo(-p.size * 0.62, 0)
        ctx.closePath()
        ctx.stroke()
      } else {
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  })
  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />
}
