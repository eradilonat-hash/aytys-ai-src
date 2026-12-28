import { useSyncExternalStore } from 'react'

/** Қосымша ретінде орнату және желісіз жұмыс. Файлдан (file://) ашылғанда бұлар қолжетімсіз. */
interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let offer: InstallEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function setupPwa() {
  if (!import.meta.env.PROD || !/^https?:$/.test(location.protocol)) return
  const base = import.meta.env.BASE_URL
  document.head.append(
    Object.assign(document.createElement('link'), { rel: 'manifest', href: `${base}manifest.webmanifest` }),
    Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', href: `${base}icons/apple-180.png` }),
  )
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    offer = event as InstallEvent
    notify()
  })
  addEventListener('appinstalled', () => {
    offer = null
    notify()
  })
  // Тіркелмесе, сайт бұрынғыдай желімен жұмыс істейді.
  if ('serviceWorker' in navigator) addEventListener('load', () => void navigator.serviceWorker.register(`${base}sw.js`).catch(() => {}))
}

export const useInstall = () => useSyncExternalStore(subscribe, () => offer !== null)
export async function install() {
  const event = offer
  if (!event) return
  offer = null
  notify()
  await event.prompt()
}
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches
export const isApple = () => /iPhone|iPad/.test(navigator.userAgent)

const online = (fn: () => void) => {
  addEventListener('online', fn)
  addEventListener('offline', fn)
  return () => {
    removeEventListener('online', fn)
    removeEventListener('offline', fn)
  }
}
export const useOnline = () => useSyncExternalStore(online, () => navigator.onLine)
