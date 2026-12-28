import { useEffect, useRef } from 'react'

export type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number, delta: number) => void

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** 2D canvas циклі: экраннан тыс жерде тоқтайды, reduced motion кезінде бір-ақ кадр салады. */
export function useCanvasLoop(draw: Draw) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef(draw)
  useEffect(() => {
    drawRef.current = draw
  })

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = prefersReducedMotion()
    let frame = 0
    let last = 0
    let visible = false

    const paint = (time: number, delta: number) => {
      const { clientWidth: w, clientHeight: h } = canvas
      const dpr = Math.min(devicePixelRatio, 2)
      const pw = Math.round(w * dpr)
      const ph = Math.round(h * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      drawRef.current(ctx, w, h, time, delta)
    }
    const tick = (now: number) => {
      paint(now / 1000, Math.min((now - last) / 1000, 0.05))
      last = now
      frame = requestAnimationFrame(tick)
    }
    const viewport = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return
      visible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (!visible) return
      if (still) paint(2, 0)
      else frame = requestAnimationFrame(tick)
    }, { rootMargin: '80px' })
    viewport.observe(canvas)
    const resize = new ResizeObserver(() => still && visible && paint(2, 0))
    resize.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      viewport.disconnect()
      resize.disconnect()
    }
  }, [])

  return ref
}
