import Lenis from 'lenis'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { prefersReducedMotion } from './useCanvasLoop'

let lenis: Lenis | null = null

/** Жұмсақ айналдыру. Арена өз ішінде айналады, сондықтан ол жерде сөндіріледі. */
export function useSmoothScroll() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    window.scrollTo(0, 0)
  }, [pathname])

  const enabled = pathname !== '/arena'
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return
    const instance = new Lenis({ lerp: 0.1 })
    lenis = instance
    let frame = requestAnimationFrame(function tick(time) {
      instance.raf(time)
      frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      instance.destroy()
      lenis = null
    }
  }, [enabled])
}
