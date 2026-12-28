import { useEffect } from 'react'

/** Экран пернетақтасы ашылғанда арена қалған биіктікке сыяды (iOS оны өзі кішірейтпейді). */
export function useVisualViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const sync = () => {
      if (viewport.scale > 1.01) return
      root.style.setProperty('--app-h', `${Math.round(viewport.height)}px`)
      window.scrollTo(0, 0)
    }
    sync()
    viewport.addEventListener('resize', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      root.style.removeProperty('--app-h')
    }
  }, [])
}
