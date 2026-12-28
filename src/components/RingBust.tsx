import { useEffect, useRef } from 'react'
import { useCanvasLoop } from '../hooks/useCanvasLoop'
import { hornPoints } from '../lib/ornament'
import { onPluck } from '../lib/pluck'
import { inks } from '../lib/theme'

type Kind = 'human' | 'ai'
interface Ring { y: number; rx: number; rz: number }


/**
 * Бас пен иықтың пішіні: [биіктік, ені, тереңдігі]. Бейне дыбыс сақиналарынан тұрады.
 * AI — айыр қалпақпен, адам — тақиямен.
 */
const TORSO: [number, number, number][] = [
  [0, 0.66, 0.3], [0.08, 0.64, 0.3], [0.15, 0.56, 0.27], [0.205, 0.38, 0.22], [0.24, 0.2, 0.17], [0.285, 0.155, 0.145],
  [0.325, 0.165, 0.16], [0.36, 0.205, 0.205], [0.41, 0.235, 0.24], [0.48, 0.25, 0.262], [0.55, 0.252, 0.265], [0.595, 0.25, 0.262],
]
const BRIM_TOP = 0.7
const HATS: Record<Kind, [number, number, number][]> = {
  human: [[0.61, 0.272, 0.285], [0.66, 0.27, 0.283], [0.72, 0.25, 0.262], [0.76, 0.2, 0.21], [0.785, 0.1, 0.105], [0.79, 0.02, 0.02]],
  ai: [[0.6, 0.272, 0.284], [0.65, 0.298, 0.308], [BRIM_TOP, 0.326, 0.332], [0.706, 0.266, 0.276], [0.8, 0.258, 0.264], [0.9, 0.225, 0.23], [1, 0.165, 0.168], [1.09, 0.088, 0.09], [1.15, 0.02, 0.02]],
}

function buildRings(kind: Kind, count: number): Ring[] {
  const profile = [...TORSO, ...HATS[kind]]
  const top = profile.at(-1)![0]
  return Array.from({ length: count }, (_, i) => {
    const y = (i / (count - 1)) * top
    const next = Math.max(1, profile.findIndex(([py]) => py >= y))
    const [y0, x0, z0] = profile[next - 1]
    const [y1, x1, z1] = profile[next]
    const t = (y - y0) / (y1 - y0)
    const s = t * t * (3 - 2 * t)
    return { y, rx: x0 + (x1 - x0) * s, rz: z0 + (z1 - z0) * s }
  })
}

const ringAt = (rings: Ring[], y: number): Ring => {
  const next = Math.max(1, rings.findIndex((ring) => ring.y >= y))
  const [a, b] = [rings[next - 1], rings[next]]
  const t = (y - a.y) / (b.y - a.y)
  return { y, rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t }
}

const bell = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2))

/** Бет бедері: мұрын, қабақ, ерін, иек. a — беттің ортасынан бұрыш. */
function face(y: number, a: number) {
  return (
    0.062 * bell(y, 0.452, 0.026) * bell(a, 0, 0.17) + 0.032 * bell(y, 0.495, 0.035) * bell(a, 0, 0.12) +
    0.018 * bell(y, 0.545, 0.016) * bell(Math.abs(a), 0.3, 0.32) - 0.026 * bell(y, 0.512, 0.018) * bell(Math.abs(a), 0.4, 0.2) +
    0.02 * bell(y, 0.403, 0.013) * bell(a, 0, 0.26) + 0.02 * bell(y, 0.357, 0.018) * bell(a, 0, 0.3)
  )
}

const STEPS = 72

export function RingBust({ kind, active = false, speaking = false, yaw = 0, className = '', rings = 74, zoom = 1 }: {
  kind: Kind; active?: boolean; /** Өлең айтып тұр: ерні қимылдап, басы ырғаққа изеледі. */ speaking?: boolean; yaw?: number; className?: string; rings?: number; zoom?: number
}) {
  const shape = useRef<Ring[]>([])
  const excitement = useRef(0)
  const activeRef = useRef(active)
  const speakingRef = useRef(speaking)
  const voice = useRef(0)
  const beat = useRef(0)
  useEffect(() => void (speakingRef.current = speaking), [speaking])
  useEffect(() => onPluck((s) => void (beat.current = Math.min(1, beat.current + s * 0.6))), [])
  useEffect(() => {
    activeRef.current = active
  }, [active])
  if (shape.current.length !== rings) shape.current = buildRings(kind, rings)

  const ref = useCanvasLoop((ctx, w, h, time, delta) => {
    excitement.current += ((activeRef.current ? 1 : 0) - excitement.current) * Math.min(1, delta * 3)
    const e = excitement.current
    const scale = Math.min(w / 1.45, h / 1.36) * zoom
    voice.current += ((speakingRef.current ? 1 : 0) - voice.current) * Math.min(1, delta * 5)
    beat.current *= Math.exp(-delta * 4)
    const v = voice.current
    // Буынға ұқсас біркелкі емес қимыл: ауыз ашылып-жабылады.
    const mouth = v * Math.max(0, 0.5 + 0.5 * Math.sin(time * 11) * Math.sin(time * 4.3 + 1))
    const nod = v * (0.012 * Math.sin(time * 2.2) + beat.current * 0.018)
    const colors = inks()
    const turn = yaw + v * Math.sin(time * 0.9) * 0.1 + Math.sin(time * 0.45 + (kind === 'ai' ? 1.5 : 0)) * 0.16
    const tilt = 0.24
    const baseY = h * 0.97 - scale * 0.06
    const tint = colors[kind]
    const breath = 1 + Math.sin(time * (1.1 + e * 3)) * (0.004 + e * 0.012)

    const project = (ring: Ring, a: number, lift = 0): [number, number, number] => {
      const swell = kind === 'ai' && !lift ? 1 + e * 0.045 * Math.sin(a * 6 + time * 7 - ring.y * 26) : 1
      const wave = 0.0035 * Math.sin(a * 5 + ring.y * 40 + time * 1.4)
      const radius = (1 + lift) * swell * breath
      const x0 = ring.rx * Math.sin(a) * radius
      const z0 = (ring.rz * Math.cos(a) + (face(ring.y, a) - mouth * 0.055 * bell(ring.y, 0.39, 0.016) * bell(a, 0, 0.24)) * 1.5) * radius
      // Айыр қалпақтың қайырмасы: алды-артында биік, екі жанында ойық.
      const brim = kind === 'ai' && !lift && ring.y > 0.6 && ring.y <= BRIM_TOP ? ((ring.y - 0.6) / 0.1) * 0.026 * Math.cos(a * 2) : 0
      const x = x0 * Math.cos(turn) + z0 * Math.sin(turn)
      const z = -x0 * Math.sin(turn) + z0 * Math.cos(turn)
      return [w / 2 + x * scale, baseY - (ring.y + wave + brim - (ring.y > 0.3 ? nod : 0)) * scale + z * tilt * scale, z]
    }

    const scan = (time * (0.22 + e * 0.5)) % 1.4
    ctx.lineJoin = 'round'
    // Төменнен жоғары: әр сақинаның іші фонмен боялып, артқысын жабады.
    for (const ring of shape.current) {
      const points = Array.from({ length: STEPS }, (_, i) => project(ring, (i / STEPS) * Math.PI * 2 - Math.PI))
      ctx.beginPath()
      points.forEach(([x, y]) => ctx.lineTo(x, y))
      ctx.closePath()
      ctx.fillStyle = `rgba(${colors.body},.93)`
      ctx.fill()
      const sweep = kind === 'ai' ? bell(ring.y, scan, 0.07) : bell(ring.y, scan, 0.05) * 0.4
      const fade = Math.min(1, ring.y / 0.16 + 0.04)
      const left = w / 2 - ring.rx * scale
      const light = ctx.createLinearGradient(left, 0, left + ring.rx * 2 * scale, 0)
      const lit = kind === 'ai' ? [0.95, 0.62, 0.2] : [0.18, 0.5, 0.82]
      lit.forEach((alpha, i) =>
        light.addColorStop(i / 2, `rgba(${tint},${Math.min(1, (alpha + sweep * 0.6 + e * 0.12) * fade).toFixed(3)})`),
      )
      ctx.strokeStyle = light
      ctx.lineWidth = 0.9 + sweep * 1.1
      ctx.stroke()
    }

    // Бас киім мен шапандағы қошқар мүйіз.
    const drawHorn = (y0: number, height: number, size: number, center: number, flip = 1) => {
      for (const side of [1, -1] as const) {
        ctx.beginPath()
        for (const [px, py] of hornPoints(height, size, side)) {
          const y = y0 - py * 0.01 * flip
          const ring = ringAt(shape.current, y)
          const [sx, sy] = project(ring, center + (px * 0.01) / Math.max(ring.rx, 0.1), 0.02)
          ctx.lineTo(sx, sy)
        }
        ctx.strokeStyle = `rgba(${kind === 'ai' ? colors.horn : tint},${kind === 'ai' ? 0.95 : 0.8})`
        ctx.lineWidth = Math.max(1.2, scale * 0.0045)
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }
    /** Бас киімді айнала шыққан үздіксіз өрнек. */
    const band = (y: number, height: number, size: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const center = (i / count) * Math.PI * 2
        if (Math.cos(center + turn) > 0.12) drawHorn(y, height, size, center)
      }
    }
    if (kind === 'ai') {
      // Қалпақтың тігістері төбесінде түйіседі.
      for (const seam of [-Math.PI / 2, 0, Math.PI / 2]) {
        if (Math.cos(seam + turn) < 0.05) continue
        ctx.beginPath()
        for (let y = 0.84; y < 1.149; y += 0.02) {
          const [sx, sy] = project(ringAt(shape.current, y), seam, 0.02)
          ctx.lineTo(sx, sy)
        }
        ctx.strokeStyle = `rgba(${colors.horn},.85)`
        ctx.lineWidth = Math.max(1.2, scale * 0.0045)
        ctx.stroke()
      }
      band(0.745, 5, 2.5, 13)
      drawHorn(0.045, 7, 4, 0)
    } else {
      band(0.64, 3.4, 1.9, 12)
    }
  })

  return <canvas ref={ref} aria-hidden className={className} />
}
