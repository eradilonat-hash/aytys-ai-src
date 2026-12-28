import { useCallback, useSyncExternalStore } from 'react'

const subscribe = (notify: () => void) => {
  document.addEventListener('fullscreenchange', notify)
  return () => document.removeEventListener('fullscreenchange', notify)
}
/** iPhone-да толық экран жоқ, ол жерде батырма көрсетілмейді. */
const supported = typeof document !== 'undefined' && document.fullscreenEnabled === true

export function useFullscreen() {
  const on = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null)
  const toggle = useCallback(() => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    // Браузер рұқсат бермесе, бет сол күйінде қалады.
    change.catch(() => {})
  }, [])
  return { on, toggle, supported }
}
