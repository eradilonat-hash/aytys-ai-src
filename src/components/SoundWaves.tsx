import { useEffect, useRef } from 'react'
import { useCanvasLoop } from '../hooks/useCanvasLoop'
import { readWave } from '../lib/audio'
import { onPluck } from '../lib/pluck'
import { inks } from '../lib/theme'

/** Ортадан екі жаққа тарайтын жіңішке дыбыс толқындары. Домбыра шертілсе күшейеді. */
export function SoundWaves({ className = '', lines = 7 }: { className?: string; lines?: number }) {
  const energy = useRef(0)
  useEffect(() => onPluck((s) => void (energy.current = Math.min(1, energy.current + s))), [])

  const ref = useCanvasLoop((ctx, w, h, time, delta) => {
    energy.current *= Math.exp(-delta * 1.5)
    const mid = w / 2
    const { gold, lit } = inks()
    const fade = ctx.createLinearGradient(0, 0, w, 0)
    fade.addColorStop(0, `rgba(${gold},0)`)
    fade.addColorStop(0.3, `rgba(${gold},.75)`)
    fade.addColorStop(0.5, `rgba(${lit},1)`)
    fade.addColorStop(0.7, `rgba(${gold},.75)`)
    fade.addColorStop(1, `rgba(${gold},0)`)
    ctx.strokeStyle = fade
    ctx.lineWidth = 1
    for (let i = 0; i < lines; i++) {
      const spread = (i - (lines - 1) / 2) / lines
      ctx.globalAlpha = 0.16 + 0.2 * (1 - Math.abs(spread) * 2) + energy.current * 0.3
      ctx.beginPath()
      for (let x = 0; x <= w; x += 6) {
        const d = Math.abs(x - mid) / mid
        const envelope = Math.sin(Math.min(1, d * 1.15) * Math.PI) ** 1.4
        const amp = h * (0.07 + energy.current * 0.2) * envelope
        const y =
          h / 2 + spread * h * 0.2 * envelope +
          Math.sin(d * (13 + i * 0.7) - time * 1.5 + i * 0.42) * amp +
          Math.sin(d * 31 - time * 2.7 + i) * amp * 0.28
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  })
  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />
}

/** Дауыс толқыны. Дыбыс ойнап тұрса нақты сигналды, әйтпесе оқылу барысын көрсетеді. */
export function VoiceWave({ active, playing, read = readWave, className = '' }: { active: boolean; playing: boolean; /** Дыбыс көзі: домбыра не микрофон. */ read?: () => Uint8Array | null; className?: string }) {
  const level = useRef(0)
  const ref = useCanvasLoop((ctx, w, h, time, delta) => {
    level.current += ((active || playing ? 1 : 0.08) - level.current) * Math.min(1, delta * 4 + (delta ? 0 : 1))
    const wave = playing ? read() : null
    const { gold, lit } = inks()
    const step = 5
    const bars = Math.floor(w / step)
    for (let i = 0; i < bars; i++) {
      const t = i / bars
      const window = Math.sin(t * Math.PI) ** 0.7
      const synth = Math.abs(Math.sin(i * 0.31 + time * 3.1) * Math.sin(i * 0.083 - time * 1.7) * Math.sin(i * 1.7 + time))
      const real = wave ? Math.abs(wave[Math.floor(t * wave.length)] - 128) / 34 : 0
      const size = Math.max(1.5, Math.min(1, wave ? real : synth) * window * level.current * h)
      ctx.fillStyle = `rgba(${size > h * 0.3 ? lit : gold},${0.25 + window * 0.65})`
      ctx.fillRect(i * step, (h - size) / 2, 1.5, size)
    }
  })
  return <canvas ref={ref} aria-hidden className={className} />
}
