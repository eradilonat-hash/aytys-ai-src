import { hornMotif } from '../lib/ornament'

const big = hornMotif(46, 17)
const small = hornMotif(20, 9)
const EIGHT = Array.from({ length: 8 }, (_, i) => i * 45)

/** Шаңырақ пен қошқар мүйізден құралған дөңгелек өрнек. */
export function Medallion({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-200 -200 400 400" className={className} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" aria-hidden>
      {[196, 190, 104, 54].map((r) => (
        <circle key={r} r={r} vectorEffect="non-scaling-stroke" />
      ))}
      {EIGHT.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d={big} transform="translate(0 -108)" vectorEffect="non-scaling-stroke" />
          <path d={small} transform="translate(0 -58)" vectorEffect="non-scaling-stroke" />
          <path d="M0 0V-54" vectorEffect="non-scaling-stroke" />
          <path d={small} transform="rotate(22.5) translate(0 -188) scale(1 -1)" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  )
}

/** Кілем жиегіндей қайталанатын жолақ. */
export function OrnamentBand({ className = '', id }: { className?: string; id: string }) {
  return (
    <svg className={`block h-11 w-full ${className}`} aria-hidden fill="none" stroke="currentColor" strokeLinecap="round">
      <defs>
        <pattern id={id} width="88" height="44" patternUnits="userSpaceOnUse">
          <path d={small} transform="translate(22 38)" />
          <path d={small} transform="translate(66 6) scale(1 -1)" />
          <path d="M0 43.5H88M0 .5H88" />
        </pattern>
      </defs>
      <rect width="100%" height="44" fill={`url(#${id})`} stroke="none" />
    </svg>
  )
}
