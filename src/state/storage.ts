import { useEffect, useState } from 'react'

/** localStorage-ке сақталатын күй. Сақтау қолжетімсіз болса, жадта жұмыс істейді. */
export function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readStored(key, initial))
  useEffect(() => writeStored(key, value), [key, value])
  return [value, setValue] as const
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* жеке режим не орын жоқ */
  }
}
