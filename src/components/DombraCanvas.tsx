import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../hooks/useCanvasLoop'
import { strum } from '../lib/audio'
import { hornMotif } from '../lib/ornament'

/** WebGL жоқ құрылғыға арналған сызба. */
const Fallback = () => (
  <svg viewBox="-80 -330 160 660" className="absolute inset-0 m-auto h-[92%] rotate-[8deg]" aria-hidden>
    <defs>
      <radialGradient id="dombra-body" cx=".42" cy=".6">
        <stop offset="0" stopColor="#e0a352" />
        <stop offset=".7" stopColor="#9a5c28" />
        <stop offset="1" stopColor="#371a0a" />
      </radialGradient>
    </defs>
    <path d="M-12 70C-20 120-72 160-72 232-72 290-34 312 0 312S72 290 72 232C72 160 20 120 12 70Z" fill="url(#dombra-body)" stroke="#d6b36a" strokeWidth="2" />
    <path d="M-12 90-9-250H9L12 90Z" fill="#2a160c" />
    <path d="M-10-250-16-300 0-325 16-300 10-250Z" fill="#5a3015" stroke="#d6b36a" />
    <circle cy="205" r="9" fill="#050302" stroke="#d6b36a" strokeWidth="1.5" />
    <path d={hornMotif(16, 8)} transform="translate(0 190)" fill="none" stroke="#ecca86" strokeWidth="1.6" />
    <path d="M-4-290V306M4-290V306" stroke="#f3dca4" strokeWidth="1.2" />
  </svg>
)

export function DombraCanvas({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let dispose: (() => void) | undefined
    let cancelled = false
    import('../three/dombraScene')
      .then(({ mountDombra }) => {
        if (cancelled || !ref.current) return
        dispose = mountDombra(ref.current, {
          still: prefersReducedMotion(),
          onReady: () => setState('ready'),
          onStrum: () => strum(),
        })
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
      dispose?.()
    }
  }, [])

  return (
    <div className={className}>
      {state === 'failed' && <Fallback />}
      <canvas
        ref={ref}
        aria-hidden
        className={`h-full w-full touch-pan-y transition-[opacity,scale] duration-[2200ms] ease-out-expo ${state === 'ready' ? 'scale-100 opacity-100' : 'scale-[1.08] opacity-0'}`}
      />
    </div>
  )
}
