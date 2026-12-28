import { motion } from 'motion/react'
import { tally, totals, type RoundResult, type Side } from '../../lib/match'

/** Есеп тақтасы: әр раундтың ұпайы, жеңген жағы алтын жиекпен белгіленеді. */
export function Scoreboard({ results, name, onReview }: { results: RoundResult[]; name: string; onReview: (round: number) => void }) {
  const won = tally(results)
  const sum = totals(results)
  const row = (side: Side, label: string) => (
    <tr className="border-t border-milk/10">
      <th scope="row" className={`max-w-32 truncate py-3 pr-4 text-left font-display text-xl font-normal ${side === 'ai' ? 'text-gold' : ''}`}>{label}</th>
      {results.map((r, i) => (
        <td key={r.round} className="px-1 py-2 text-center">
          <motion.span
            initial={{ opacity: 0, rotateX: 90 }}
            animate={{ opacity: 1, rotateX: 0 }}
            transition={{ duration: 0.6, delay: 0.3 + i * 0.12 + (side === 'ai' ? 0.06 : 0), ease: [0.16, 1, 0.3, 1] }}
            className={`inline-flex h-11 min-w-12 items-center justify-center rounded-lg px-2 font-display text-xl tabular-nums ${r.winner === side ? 'bg-gold/15 ring-1 ring-gold' : 'text-ash'}`}
          >
            {r[side]}<span className="sr-only">{r.winner === side ? ', раундты алды' : ''}</span>
          </motion.span>
        </td>
      ))}
      <td className="pl-4 text-center font-display text-xl tabular-nums">{sum[side]}</td>
      <td className={`pl-4 text-right font-display text-4xl leading-none tabular-nums ${side === 'ai' ? 'text-gold' : ''}`}>{won[side]}</td>
    </tr>
  )
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse">
        <caption className="sr-only">Раундтар бойынша есеп</caption>
        <thead>
          <tr className="text-sm text-ash">
            <th scope="col" className="text-left font-normal"><span className="sr-only">Ақын</span></th>
            {results.map((r) => (
              <th key={r.round} scope="col" className="px-1 font-normal">
                <button type="button" onClick={() => onReview(r.round)} className="min-h-11 px-2 whitespace-nowrap text-gold-lit underline decoration-gold/40 underline-offset-4 hover:decoration-gold" aria-label={`${r.round}-раунд талдауы`}>{r.round}-раунд</button>
              </th>
            ))}
            <th scope="col" className="pl-4 font-normal">Ұпай</th>
            <th scope="col" className="pl-4 text-right font-normal">Раунд</th>
          </tr>
        </thead>
        <tbody>{row('human', name)}{row('ai', 'AI ақын')}</tbody>
      </table>
    </div>
  )
}
