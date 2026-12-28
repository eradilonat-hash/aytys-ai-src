import { countSyllables, words } from '../engine/kazakh-phonetics.ts'

/**
 * Дауыс: сөйлегенді тану және ақынның шумағын оқу. Екеуі де міндетті емес:
 * браузер қолдамаса, арена мәтінмен толық жұмыс істейді.
 */

interface RecognitionResult { readonly isFinal: boolean; readonly 0: { readonly transcript: string } }
interface RecognitionEvent { readonly results: ArrayLike<RecognitionResult> }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void; abort(): void
}
type RecognitionClass = new () => Recognition

const recognitionClass = () => {
  const scope = globalThis as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}
export const canListen = () => recognitionClass() !== undefined

export type ListenProblem = 'denied' | 'no-mic' | 'language' | 'network' | 'silence' | 'failed'
const PROBLEMS: Record<string, ListenProblem> = {
  'not-allowed': 'denied', 'service-not-allowed': 'denied', 'audio-capture': 'no-mic',
  'language-not-supported': 'language', network: 'network', 'no-speech': 'silence',
}

/** Микрофонды тыңдайды. onText әр жолы осы сәтке дейінгі бүкіл мәтінді береді. */
export function listen({ onText, onEnd }: { onText: (text: string) => void; onEnd: (problem: ListenProblem | null) => void }) {
  const Recognition = recognitionClass()
  if (!Recognition) {
    onEnd('failed')
    return () => {}
  }
  const session = new Recognition()
  let problem: ListenProblem | null = null
  session.lang = 'kk-KZ'
  session.continuous = true
  session.interimResults = true
  session.onresult = ({ results }) => onText(Array.from(results, (r) => r[0].transcript.trim()).join(' '))
  session.onerror = ({ error }) => {
    if (error !== 'aborted') problem = PROBLEMS[error] ?? 'failed'
  }
  session.onend = () => onEnd(problem)
  try {
    session.start()
  } catch {
    onEnd('failed')
  }
  return () => session.stop()
}

/** Танылған сөзде жол жоқ: сөздер он бір буыннан тармаққа бөлінеді, артығы төртінші тармақта қалады. */
export function layVerse(text: string, before: string[] = []) {
  const lines = before.map((line) => line.trim()).filter(Boolean).slice(0, 4)
  let open = false
  for (const word of text.trim().split(/\s+/).filter((w) => words(w).length)) {
    const last = lines.length - 1
    if (open && (lines.length === 4 || countSyllables(`${lines[last]} ${word}`) <= 11)) lines[last] += ` ${word}`
    else if (lines.length < 4) lines.push(word)
    else lines[last] += ` ${word}`
    open = true
  }
  return lines.map((line, i) => (i < before.length ? line : line.charAt(0).toUpperCase() + line.slice(1)))
}

export type Speaker = 'browser' | 'server'
const VOICE_URL = '/api/voice'

/** Браузер дауыстарды кешігіп жүктейді. */
const voicesReady = () =>
  new Promise<SpeechSynthesisVoice[]>((resolve) => {
    if (typeof speechSynthesis === 'undefined') return resolve([])
    const now = speechSynthesis.getVoices()
    if (now.length) return resolve(now)
    const done = () => resolve(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
const kazakhVoice = async () => (await voicesReady()).find((voice) => /^kk\b/i.test(voice.lang.replace('_', '-')))

let detected: Promise<Speaker | null> | null = null
/** Қазақша оқи алатын дауыс бар ма. Орысша не ағылшынша дауыспен қазақ өлеңі оқылмайды. */
export const findSpeaker = () =>
  (detected ??= (async () => {
    // Өз серверіміздің дауысы бірінші: мәтін ешқайда кетпейді.
    if (import.meta.env.MODE !== 'single') {
      try {
        const response = await fetch(VOICE_URL, { signal: AbortSignal.timeout(3000) })
        if (response.ok && ((await response.json()) as { ready?: unknown }).ready === true) return 'server'
      } catch {
        // Сервер жоқ: браузердің дауысы қалады.
      }
    }
    return (await kazakhVoice()) ? 'browser' : null
  })())

/** Бір тармақ бұдан ұзақ оқылса, дауыс тұрып қалған. */
const LINE_LIMIT = 12_000

/** Шумақты тармақтап оқиды. Қате болса да аяқталады: айтыс дауысқа байланып қалмайды. */
export async function speak(lines: string[], { signal, volume }: { signal: AbortSignal; volume: number }) {
  const speaker = await findSpeaker()
  if (!speaker || signal.aborted) return
  if (speaker === 'server') return playFromServer(lines, signal, volume)
  const voice = await kazakhVoice()
  for (const line of lines) {
    if (signal.aborted) return
    await new Promise<void>((resolve) => {
      const phrase = new SpeechSynthesisUtterance(line)
      const finish = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        resolve()
      }
      const cancel = () => {
        speechSynthesis.cancel()
        finish()
      }
      const timer = setTimeout(cancel, LINE_LIMIT)
      phrase.voice = voice ?? null
      phrase.lang = 'kk-KZ'
      phrase.rate = 0.88
      phrase.volume = volume
      phrase.onend = finish
      phrase.onerror = finish
      signal.addEventListener('abort', cancel, { once: true })
      speechSynthesis.speak(phrase)
    })
  }
}

async function playFromServer(lines: string[], signal: AbortSignal, volume: number) {
  try {
    const response = await fetch(VOICE_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    })
    if (!response.ok) return
    const url = URL.createObjectURL(await response.blob())
    const audio = new Audio(url)
    audio.volume = volume
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        audio.pause()
        URL.revokeObjectURL(url)
        resolve()
      }
      const timer = setTimeout(finish, LINE_LIMIT * 4)
      audio.onended = finish
      audio.onerror = finish
      signal.addEventListener('abort', finish, { once: true })
      audio.play().catch(finish)
    })
  } catch {
    // Дауыссыз да мәтін көрініп тұр.
  }
}
