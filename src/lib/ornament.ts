/** «Қошқар мүйіз» өрнегі: сабақтан екі жаққа иірілген мүйіз. */
export type Point = [number, number]

export function hornPoints(height: number, radius: number, side: 1 | -1, turns = 1.35, steps = 44): Point[] {
  const points: Point[] = [[0, 0]]
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const angle = Math.PI + t * turns * Math.PI * 2
    const r = radius * (1 - 0.8 * t)
    // Центр мүйіздің ішіне қарай жылжиды, сонда иірім бір-біріне жабыспайды.
    const cx = radius + radius * 0.12 * t
    points.push([side * (cx + r * Math.cos(angle)), -height + r * Math.sin(angle)])
  }
  return points
}

export const toPath = (points: Point[]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('')

export const hornMotif = (height: number, radius: number, turns?: number) =>
  toPath(hornPoints(height, radius, 1, turns)) + toPath(hornPoints(height, radius, -1, turns))
