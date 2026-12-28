import { useSyncExternalStore } from 'react'
import { createApiAqyn, detectProvider, type Provider } from './apiAqyn'
import { mockAqyn } from './mockAqyn'
import type { AqynService } from './types'

export type { Stage } from './types'

/** Серверде модель болса — тірі ақын, әйтпесе демо. Бір файлдық нұсқа сервермен байланыспайды. */
let mode: Provider | 'demo' | null = null
const listeners = new Set<() => void>()

const detection: Promise<AqynService> = (import.meta.env.MODE === 'single' ? Promise.resolve(null) : detectProvider()).then((found) => {
  mode = found?.provider ?? 'demo'
  listeners.forEach((notify) => notify())
  return found ? createApiAqyn(found.judge) : mockAqyn
})

export const getAqyn = () => detection

/** Анықталғанша null. */
export const useAqynMode = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => mode,
  )
