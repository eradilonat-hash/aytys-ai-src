import { History, Settings2, UserRound } from 'lucide-react'
import { FullscreenButton } from '../FullscreenButton'
import { CurtainLink } from '../Curtain'
import { Mark } from '../Mark'

export type ArenaSheet = 'profile' | 'history' | 'settings'

const ACTIONS = [
  ['profile', 'Профиль', UserRound],
  ['history', 'Айтыс тарихы', History],
  ['settings', 'Баптаулар', Settings2],
] as const

export function ArenaHeader({ onOpen }: { onOpen: (sheet: ArenaSheet) => void }) {
  return (
    <header className="short:hidden relative z-20 grid h-14 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-milk/10 bg-ink/80 px-3 md:h-16 md:grid-cols-[1fr_auto_1fr] md:px-6">
      <CurtainLink to="/" aria-label="AYTYS AI, басты бет" className="flex min-h-11 items-center gap-2.5 justify-self-start text-gold">
        <Mark className="h-8 md:h-9" />
        <span className="font-display text-lg font-bold tracking-wide text-milk max-md:hidden">AYTYS AI</span>
      </CurtainLink>
      <h1 className="text-[1.05rem] tracking-[0.06em] whitespace-nowrap text-gold-lit md:text-xl">АЙТЫС АРЕНАСЫ</h1>
      <div className="flex justify-self-end">
        <FullscreenButton className="max-md:hidden" />
        {ACTIONS.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => onOpen(id)} aria-label={label} title={label} className="icon-btn">
            <Icon className="size-5" aria-hidden />
          </button>
        ))}
      </div>
    </header>
  )
}
