import { motion } from 'motion/react'
import { useLocation } from 'react-router'
import { useMatch } from '../state/MatchProvider'
import { CurtainLink } from './Curtain'
import { BAR } from './links'

/** Телефондағы төменгі мәзір. Айтыс жүріп жатқанда жазу өрісіне орын беріп, жасырынады. */
export function BottomBar() {
  const { pathname } = useLocation()
  const { match } = useMatch()
  if (pathname === '/duel' || (pathname === '/arena' && match)) return null
  return (
    <nav aria-label="Төменгі жылдам мәзір" className="short:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gold/25 bg-graphite/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <ul className="grid h-[var(--bar)] grid-cols-5">
        {BAR.map(({ to, short, Icon }) => {
          const here = pathname === to
          return (
            <li key={to} className="relative">
              {here && <motion.span layoutId="bar" aria-hidden className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-gold" />}
              <CurtainLink to={to} aria-current={here ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors ${here ? 'text-gold-lit' : 'text-ash'}`}>
                <Icon className="size-[1.35rem]" strokeWidth={here ? 2.2 : 1.8} aria-hidden />
                {short}
              </CurtainLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
