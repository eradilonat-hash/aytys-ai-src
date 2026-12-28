import { ChevronDown } from 'lucide-react'
import { LEVELS, STYLES } from '../../data/verses'
import { formatDate } from '../../lib/dates'
import { matchWinner, tally, topicName } from '../../lib/match'
import { useProfile } from '../../state/ProfileProvider'
import { FavoriteButton } from '../FavoriteButton'
import { Sheet } from '../Sheet'

const OUTCOME = { human: 'Жеңіс', ai: 'Жеңіліс', draw: 'Тең' }

export function HistorySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { history } = useProfile()
  return (
    <Sheet open={open} onClose={onClose} title="Айтыс тарихы">
      {!history.length && <p className="text-lg leading-relaxed text-ash">Әзірге бос. Айтысты аяқтап, «Нәтижені сақтау» батырмасын бас, сонда шумақтарың осында тұрады.</p>}
      <ul>
        {history.map((match) => {
          const { human, ai } = tally(match.results)
          const winner = matchWinner(match)
          return (
            <li key={match.id} className="border-t border-milk/10">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-4 py-4">
                  <span className="font-display text-3xl whitespace-nowrap tabular-nums">{human} : {ai}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${winner === 'human' ? 'text-gold-lit' : ''}`}>{OUTCOME[winner]}</span>
                    <span className="block truncate text-sm text-ash">{formatDate(match.savedAt)}</span>
                  </span>
                  <ChevronDown className="size-5 text-ash transition-transform duration-300 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="text-sm text-ash">{topicName(match.settings.topic)}, {LEVELS[match.settings.level].name.toLowerCase()} деңгей, {STYLES[match.settings.style].name.toLowerCase()}</p>
                <div className="space-y-5 py-5">
                  {match.turns.map((turn) => (
                    <div key={turn.id} className={`pl-4 ${turn.side === 'ai' ? 'border-l border-gold' : 'border-l border-milk/50'}`}>
                      <div className="flex items-center justify-between"><p className="mb-1 text-sm text-ash">{turn.side === 'ai' ? 'AI ақын' : 'Сен'}{turn.score ? `, ${turn.score.total} ұпай` : ''}</p><FavoriteButton lines={turn.lines} author={turn.side === 'ai' ? 'AI ақын' : 'Өзім'} /></div>
                      <div className="font-display text-lg leading-snug">{turn.lines.map((line, i) => <p key={i}>{line}</p>)}</div>
                    </div>
                  ))}
                </div>
              </details>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
