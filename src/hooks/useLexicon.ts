import { useEffect, useState } from 'react'
import { loadLexicon, type Lexicon } from '../lib/lexicon'

/** Сөздік: жүктелгенше null, жүктелмесе 'failed'. */
export function useLexicon() {
  const [lexicon, setLexicon] = useState<Lexicon | null | 'failed'>(null)
  useEffect(() => {
    let alive = true
    loadLexicon().then((l) => alive && setLexicon(l), () => alive && setLexicon('failed'))
    return () => void (alive = false)
  }, [])
  return lexicon
}
