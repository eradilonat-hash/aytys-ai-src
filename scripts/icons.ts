/** Қосымшаның белгішелері: сайттың таңбасынан PNG салады. Іске қосу: node scripts/icons.ts */
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { hornPoints, type Point } from '../src/lib/ornament.ts'

const INK = [8, 9, 9]
const GOLD = [214, 179, 106]
type Stroke = { points: Point[]; width: number }
const MARK: Stroke[] = [
  { points: hornPoints(16, 7, 1), width: 1.9 },
  { points: hornPoints(16, 7, -1), width: 1.9 },
  { points: [[-2.2, 6], [-2.2, -28]], width: 1.3 },
  { points: [[2.2, 6], [2.2, -28]], width: 1.3 },
]

function distance(x: number, y: number, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

/** share — белгінің кенептегі үлесі: maskable түрінде шеті қиылады, сондықтан кішірек. */
function draw(size: number, share: number) {
  const unit = (size * share) / 36
  const rows = Buffer.alloc((size * 3 + 1) * size)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5 - size / 2) / unit
      const y = (py + 0.5 - size / 2) / unit - 11
      let ink = 0
      for (const { points, width } of MARK) {
        let near = Infinity
        for (let i = 1; i < points.length; i++) near = Math.min(near, distance(x, y, points[i - 1], points[i]))
        ink = Math.max(ink, Math.min(1, Math.max(0, (width / 2 - near) * unit + 0.5)))
      }
      const at = py * (size * 3 + 1) + 1 + px * 3
      for (let c = 0; c < 3; c++) rows[at + c] = Math.round(INK[c] + (GOLD[c] - INK[c]) * ink)
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

mkdirSync('public/icons', { recursive: true })
for (const [name, size, share] of [['icon-192', 192, 0.72], ['icon-512', 512, 0.72], ['maskable-512', 512, 0.52], ['apple-180', 180, 0.64]] as const) {
  writeFileSync(`public/icons/${name}.png`, draw(size, share))
}
