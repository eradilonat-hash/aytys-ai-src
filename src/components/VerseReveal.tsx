import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../hooks/useCanvasLoop'

interface Props {
  lines: string[]
  /** false болса мәтін жасырын күтеді. */
  playing: boolean
  msPerChar?: number
  onLine?: (index: number) => void
  onDone?: () => void
  className?: string
  lineClassName?: string
}

/** Тармақтар кезекпен теріледі, айтылып жатқан тармақ алтынмен жанады. Орны алдын ала сақталады. */
export function VerseReveal({ lines, playing, msPerChar = 38, onLine, onDone, className = '', lineClassName = '' }: Props) {
  const [cursor, setCursor] = useState({ line: 0, char: 0 })
  const callbacks = useRef({ onLine, onDone })
  useEffect(() => {
    callbacks.current = { onLine, onDone }
  })
  const text = lines.join('\n')

  useEffect(() => {
    if (!playing) return
    const rows = text.split('\n')
    if (prefersReducedMotion()) {
      setCursor({ line: rows.length, char: 0 })
      callbacks.current.onDone?.()
      return
    }
    let line = 0
    let char = 0
    let timer = 0
    const step = () => {
      if (char === 0) callbacks.current.onLine?.(line)
      char++
      if (char <= rows[line].length) {
        setCursor({ line, char })
        timer = window.setTimeout(step, msPerChar)
        return
      }
      line++
      char = 0
      if (line === rows.length) {
        setCursor({ line, char })
        callbacks.current.onDone?.()
        return
      }
      setCursor({ line, char })
      timer = window.setTimeout(step, msPerChar * 9)
    }
    setCursor({ line: 0, char: 0 })
    timer = window.setTimeout(step, 250)
    return () => clearTimeout(timer)
  }, [playing, text, msPerChar])

  const finished = cursor.line >= lines.length
  return (
    <div className={className}>
      <p className="sr-only">{lines.join(' ')}</p>
      <div aria-hidden>
        {lines.map((line, i) => {
          const shown = i < cursor.line ? line.length : i === cursor.line ? cursor.char : 0
          const current = playing && i === cursor.line
          const tone = finished ? 'text-milk' : current ? 'text-gold-lit [text-shadow:0_0_38px_color-mix(in_srgb,var(--color-gold)_45%,transparent)]' : 'text-milk/45'
          return (
            <p key={line} className={`transition-colors ${current ? 'duration-150' : 'duration-700'} ${tone} ${lineClassName}`}>
              {line.slice(0, shown)}
              {current && <span className="caret relative inline-block w-0"><span className="absolute bottom-0 left-0.5 h-[0.85em] w-0.5 bg-gold" /></span>}
              <span className="opacity-0">{line.slice(shown)}</span>
            </p>
          )
        })}
      </div>
    </div>
  )
}
