import { createContext, use, useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { setVolume } from '../lib/audio'
import type { Match } from '../lib/match'
import { useStoredState } from './storage'

export type SavedMatch = Pick<Match, 'id' | 'settings' | 'turns' | 'results'> & { savedAt: number }

export type Theme = 'dark' | 'light'

interface Profile {
  name: string
  sound: boolean
  effects: boolean
  theme: Theme
  /** Домбыраның дауысы, 0..1. */
  volume: number
  /** Ақынның шумағын дауыстап оқу. */
  voice: boolean
  /** Микрофонның қалай жұмыс істейтінін оқып, келіскен. */
  micConsent: boolean
  stats: { played: number; won: number; lastId: string | null; lastWon?: boolean }
}

interface ProfileContext extends Profile {
  /** Көрсетілетін ат: кірмеген адам — қонақ. */
  displayName: string
  history: SavedMatch[]
  update: (patch: Partial<Omit<Profile, 'stats'>>) => void
  recordResult: (id: string, won: boolean) => void
  saveMatch: (match: Match) => void
  /** Сақталған айтыстың бағасы кейін өзгерсе, тарихтағысы да жаңарады. */
  syncMatch: (match: Match) => void
}

const Context = createContext<ProfileContext | null>(null)
const HISTORY_LIMIT = 30
const DEFAULTS: Profile = {
  name: '', sound: true, effects: true, theme: 'dark', volume: 0.7, voice: true, micConsent: false, stats: { played: 0, won: 0, lastId: null },
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [stored, setProfile] = useStoredState<Profile>('aytys.profile.v1', DEFAULTS)
  // Ескі нұсқада сақталған профильде жаңа баптаулар жоқ.
  const profile = useMemo(() => ({ ...DEFAULTS, ...stored }), [stored])
  useEffect(() => void (document.documentElement.dataset.theme = profile.theme), [profile.theme])
  useEffect(() => setVolume(profile.volume), [profile.volume])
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
