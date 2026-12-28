import { Menu, Moon, Sun, UserRound } from 'lucide-react'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { useProfile } from '../state/ProfileProvider'
import { CurtainLink } from './Curtain'
import { Mark } from './Mark'
import { ProfileSheet } from './ProfileSheet'
import { Sheet } from './Sheet'

const LINKS = [
  ['/arena', 'Айтыс аренасы'],
  ['/school', 'Ақын мектебі'],
  ['/research', 'Зерттеу'],
  ['/about', 'Жоба туралы'],
] as const

export function Nav() {
  const { pathname } = useLocation()
  const { name, theme, update } = useProfile()
  const { scrollY } = useScroll()
  const [solid, setSolid] = useState(false)
  const [sheet, setSheet] = useState<'menu' | 'profile' | null>(null)
  useMotionValueEvent(scrollY, 'change', (y) => setSolid(y > 40))

  return (
    <motion.header className="fixed inset-x-0 top-0 z-40" initial={{ y: -90 }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
      <div className={`absolute inset-0 border-b border-milk/10 bg-ink/75 backdrop-blur-xl transition-opacity duration-500 ${solid ? 'opacity-100' : 'opacity-0'}`} />
      <nav className="shell relative flex h-18 items-center justify-between gap-6" aria-label="Негізгі мәзір">
        <CurtainLink to="/" className="flex min-h-11 items-center gap-2.5 text-gold" aria-label="AYTYS AI, басты бет">
          <Mark />
          <span className="font-display text-xl font-bold tracking-wide text-milk">AYTYS AI</span>
        </CurtainLink>
        <ul className="hidden items-center gap-6 whitespace-nowrap lg:flex xl:gap-9">
          {LINKS.map(([to, label]) => (
            <li key={to}>
              <CurtainLink
                to={to}
                aria-current={pathname === to ? 'page' : undefined}
                className={`relative py-3 transition-colors duration-300 after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:bg-gold after:transition-transform after:duration-500 hover:text-milk hover:after:scale-x-100 ${pathname === to ? 'text-milk after:scale-x-100' : 'text-ash after:scale-x-0'}`}
              >
                {label}
              </CurtainLink>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => update({ theme: theme === 'light' ? 'dark' : 'light' })} aria-label={theme === 'light' ? 'Қараңғы тақырып' : 'Жарық тақырып'} title={theme === 'light' ? 'Қараңғы тақырып' : 'Жарық тақырып'} className="icon-btn">
            {theme === 'light' ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
          </button>
          <button type="button" onClick={() => setSheet('profile')} className="flex min-h-11 max-w-44 items-center gap-2 rounded-full border border-milk/20 px-5 text-milk/90 transition-colors duration-300 hover:border-gold/70 hover:text-gold-lit">
            {name && <UserRound className="size-4 shrink-0 text-gold" aria-hidden />}
            <span className="truncate">{name || 'Кіру'}</span>
          </button>
          <button type="button" onClick={() => setSheet('menu')} aria-label="Мәзір" className="icon-btn lg:hidden"><Menu className="size-6" aria-hidden /></button>
        </div>
      </nav>
      <ProfileSheet open={sheet === 'profile'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title="Мәзір">
        <ul>
          {LINKS.map(([to, label]) => (
            <li key={to} className="border-t border-milk/10">
              <CurtainLink to={to} onClick={() => setSheet(null)} aria-current={pathname === to ? 'page' : undefined} className={`block py-5 font-display text-2xl ${pathname === to ? 'text-gold-lit' : ''}`}>{label}</CurtainLink>
            </li>
          ))}
        </ul>
      </Sheet>
    </motion.header>
  )
}
