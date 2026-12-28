import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { matchWinner } from '../lib/match'
import { applyEvent, EMPTY_PROGRESS, migrate, unlock, type Award, type Progress, type ProgressEvent } from '../lib/progress'
import { useProfile } from './ProfileProvider'
import { readStored, writeStored } from './storage'

export const PROGRESS_KEY = 'aytys.progress.v1'

interface ProgressContext {
  progress: Progress
  send: (event: ProgressEvent) => void
  awards: (Award & { key: number })[]
  dismiss: (key: number) => void
}
const Context = createContext<ProgressContext | null>(null)
const complete = (p: Progress): Progress => ({ ...EMPTY_PROGRESS, ...p, counters: { ...EMPTY_PROGRESS.counters, ...p.counters } })

/** Ұпай, дәреже, жетістік. Бәрі осы құрылғыда ғана. */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { stats, history } = useProfile()
  const [progress, setProgress] = useState<Progress>(() => {
    const stored = readStored<Progress | null>(PROGRESS_KEY, null)
    return stored ? complete(stored) : unlock(migrate(stats, history.map((m) => ({ id: m.id, outcome: matchWinner(m) }))), Date.now()).progress
  })
  const latest = useRef(progress)
  const [awards, setAwards] = useState<ProgressContext['awards']>([])
  const key = useRef(0)
  useEffect(() => writeStored(PROGRESS_KEY, latest.current), [])

  // Сайт екі бетбелгіде ашық тұрса, біреуі екіншісінің ұпайын өшірмеуі керек.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== PROGRESS_KEY || !event.newValue) return
      latest.current = complete(readStored(PROGRESS_KEY, EMPTY_PROGRESS))
      setProgress(latest.current)
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])

  const send = useCallback((event: ProgressEvent) => {
    const { progress: next, award } = applyEvent(latest.current, event, Date.now())
    if (next === latest.current) return
    latest.current = next
    writeStored(PROGRESS_KEY, next)
    setProgress(next)
    if (award.xp > 0 || award.achievements.length || award.rank !== null) setAwards((list) => [...list, { ...award, key: key.current++ }].slice(-3))
  }, [])
  const dismiss = useCallback((k: number) => setAwards((list) => list.filter((a) => a.key !== k)), [])

  const value = useMemo(() => ({ progress, send, awards, dismiss }), [progress, send, awards, dismiss])
  return <Context value={value}>{children}</Context>
}

export function useProgress() {
  const value = use(Context)
  if (!value) throw new Error('ProgressProvider is missing')
  return value
}
