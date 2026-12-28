import { createContext, use, useCallback, useMemo, type ReactNode } from 'react'
import type { Match } from '../lib/match'
import { useStoredState } from './storage'

export type SavedMatch = Pick<Match, 'id' | 'settings' | 'turns' | 'results'> & { savedAt: number }

interface Profile {
  name: string
  sound: boolean
  effects: boolean
  stats: { played: number; won: number; lastId: string | null; lastWon?: boolean }
}

interface ProfileContext extends Profile {
  /** Көрсетілетін ат: кірмеген адам — қонақ. */
  displayName: string
  history: SavedMatch[]
  update: (patch: Partial<Pick<Profile, 'name' | 'sound' | 'effects'>>) => void
  recordResult: (id: string, won: boolean) => void
  saveMatch: (match: Match) => void
  /** Сақталған айтыстың бағасы кейін өзгерсе, тарихтағысы да жаңарады. */
  syncMatch: (match: Match) => void
}

const Context = createContext<ProfileContext | null>(null)
const HISTORY_LIMIT = 30

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useStoredState<Profile>('aytys.profile.v1', {
    name: '', sound: true, effects: true, stats: { played: 0, won: 0, lastId: null },
  })
  const [history, setHistory] = useStoredState<SavedMatch[]>('aytys.history.v1', [])

  const update = useCallback<ProfileContext['update']>((patch) => setProfile((p) => ({ ...p, ...patch })), [setProfile])
  const recordResult = useCallback((id: string, won: boolean) => {
    setProfile((p) =>
      p.stats.lastId !== id
        ? { ...p, stats: { played: p.stats.played + 1, won: p.stats.won + (won ? 1 : 0), lastId: id, lastWon: won } }
        // Ұстаз бағаны өзгертсе, жеңімпаз ауысуы мүмкін.
        : p.stats.lastWon === undefined || p.stats.lastWon === won
          ? p
          : { ...p, stats: { ...p.stats, won: p.stats.won + (won ? 1 : -1), lastWon: won } },
    )
  }, [setProfile])
  const saveMatch = useCallback(({ id, settings, turns, results }: Match) => {
    setHistory((list) =>
      list.some((m) => m.id === id) ? list : [{ id, settings, turns, results, savedAt: Date.now() }, ...list].slice(0, HISTORY_LIMIT),
    )
  }, [setHistory])
  const syncMatch = useCallback(({ id, turns, results }: Match) => {
    setHistory((list) => (list.some((m) => m.id === id && m.turns !== turns) ? list.map((m) => (m.id === id ? { ...m, turns, results } : m)) : list))
  }, [setHistory])

  const value = useMemo(
    () => ({ ...profile, displayName: profile.name || 'Қонақ ақын', history, update, recordResult, saveMatch, syncMatch }),
    [profile, history, update, recordResult, saveMatch, syncMatch],
  )
  return <Context value={value}>{children}</Context>
}

export function useProfile() {
  const value = use(Context)
  if (!value) throw new Error('ProfileProvider is missing')
  return value
}
