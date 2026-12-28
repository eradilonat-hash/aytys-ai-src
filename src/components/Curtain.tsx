import { motion } from 'motion/react'
import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, type LinkProps } from 'react-router'
import { prefersReducedMotion } from '../hooks/useCanvasLoop'
import { Mark } from './Mark'

const Context = createContext<(to: string) => void>(() => {})
const ease = [0.76, 0, 0.24, 1] as const

/** Беттер арасындағы шымылдық: екі жақтан жабылып, ортадағы екі ішектің бойынан ашылады. */
export function CurtainProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [phase, setPhase] = useState<'idle' | 'closing' | 'opening'>('idle')
  const target = useRef<string | null>(null)

  const go = useCallback((to: string) => {
    if (to === pathname) return void window.scrollTo({ top: 0, behavior: 'smooth' })
    if (prefersReducedMotion()) return void navigate(to)
    target.current = to
    setPhase('closing')
  }, [navigate, pathname])

  const settled = () => {
    if (phase === 'closing' && target.current) {
      void navigate(target.current)
      target.current = null
      setPhase('opening')
    } else if (phase === 'opening') setPhase('idle')
  }

  return (
    <Context value={go}>
      {children}
      {phase !== 'idle' && (
        <div className="fixed inset-0 z-[70]" aria-hidden>
          {(['left', 'right'] as const).map((side) => (
            <motion.div
              key={side}
              className={`absolute inset-y-0 w-1/2 bg-graphite ${side === 'left' ? 'left-0 border-r border-gold/60' : 'right-0 border-l border-gold/60'}`}
              initial={{ x: side === 'left' ? '-101%' : '101%' }}
              animate={{ x: phase === 'closing' ? 0 : side === 'left' ? '-101%' : '101%' }}
              transition={{ duration: phase === 'closing' ? 0.5 : 0.75, delay: phase === 'opening' ? 0.18 : 0, ease }}
              onAnimationComplete={side === 'right' ? settled : undefined}
            />
          ))}
          <motion.div
            className="absolute inset-0 flex items-center justify-center text-gold"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: phase === 'closing' ? 1 : 0, scale: phase === 'closing' ? 1 : 1.25 }}
            transition={{ duration: 0.35, delay: phase === 'closing' ? 0.2 : 0 }}
          >
            <Mark className="h-24" />
          </motion.div>
        </div>
      )}
    </Context>
  )
}

export const useGo = () => use(Context)

/** Кәдімгі сілтеме, тек шымылдықпен ашылады. Ctrl мен ортаңғы батырма әдеттегідей жұмыс істейді. */
export function CurtainLink({ to, onClick, ...props }: LinkProps & { to: string }) {
  const go = useGo()
  return (
    <Link
      to={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        go(to)
      }}
      {...props}
    />
  )
}
