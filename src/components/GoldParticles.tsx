import { useEffect, useRef } from 'react'
import { useCanvasLoop } from '../hooks/useCanvasLoop'
import { inks, isLight } from '../lib/theme'

interface Particle { angle: number; radius: number; speed: number; size: number; phase: number; vx: number; vy: number; x: number; y: number }

/** Алтын бөлшектер: әдетте баяу айналады, ақын ойланғанда жылдамдайды, burst өзгергенде шашырайды. */
export function GoldParticles({ active = false, burst = 0, count = 70, className = '' }: { active?: boolean; burst?: string | number; count?: number; className?: string }) {
  const list = useRef<Particle[]>([])
  const energy = useRef(0)
  const kick = useRef(0)
  const activeRef = useRef(active)
  useEffect(() => void (activeRef.current = active), [active])
  useEffect(() => void (kick.current = 1), [burst])
  if (list.current.length !== count) {
    list.current = Array.from({ length: count }, () => ({
      angle: Math.random() * Math.PI * 2, radius: 0.12 + Math.random() * 0.88, speed: 0.04 + Math.random() * 0.12,
      size: 0.5 + Math.random() ** 3 * 2.2, phase: Math.random() * 6, vx: 0, vy: 0, x: 0, y: 0,
    }))
  }

  const ref = useCanvasLoop((ctx, w, h, time, delta) => {
    energy.current += ((activeRef.current ? 1 : 0) - energy.current) * Math.min(1, delta * 2.5)
    const e = energy.current
    const burstNow = kick.current === 1
    kick.current *= 0.9
    const { spark, sparkEnd } = inks()
    // Ақ қағазда жарық қосылып көрінбейді: бөлшек сиядай түседі.
    ctx.globalCompositeOperation = isLight() ? 'source-over' : 'lighter'
    for (const p of list.current) {
      p.angle += delta * p.speed * (1 + e * 7)
      if (burstNow) {
        const force = 260 + Math.random() * 520
        const direction = Math.random() * Math.PI * 2
        p.vx = Math.cos(direction) * force
        p.vy = Math.sin(direction) * force * 0.6
      }
      p.x += p.vx * delta
      p.y += p.vy * delta
      const drag = Math.exp(-delta * 2.4)
      p.vx *= drag
      p.vy *= drag
      p.x *= Math.exp(-delta * 0.9)
      p.y *= Math.exp(-delta * 0.9)
      const reach = p.radius * (1 - e * 0.35)
      const x = w / 2 + Math.cos(p.angle) * reach * w * 0.52 + p.x
      const y = h / 2 + Math.sin(p.angle) * reach * h * 0.5 + p.y + Math.sin(time * 0.5 + p.phase) * 6
      const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 300)
      const alpha = (0.18 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.3 + p.phase))) * (1 + e * 1.1 + speed * 1.5)
      const r = p.size * (1 + speed * 0.8) * 3
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
      glow.addColorStop(0, `rgba(${spark},${Math.min(1, alpha)})`)
      glow.addColorStop(1, `rgba(${sparkEnd},0)`)
      ctx.fillStyle = glow
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    ctx.globalCompositeOperation = 'source-over'
  })
  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />
}
