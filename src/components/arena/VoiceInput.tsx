import { Mic, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { canListen, listen, type ListenProblem } from '../../lib/voice'
import { useProfile } from '../../state/ProfileProvider'
import { GoldButton } from '../GoldButton'
import { Sheet } from '../Sheet'
import { VoiceWave } from '../SoundWaves'

const PROBLEMS: Record<ListenProblem, string> = {
  denied: 'Микрофонға рұқсат жоқ. Браузер баптауынан рұқсат бер немесе шумақты жазып жібер.',
  'no-mic': 'Микрофон табылмады. Шумақты жазып жібере аласың.',
  language: 'Бұл браузер қазақ сөзін тани алмайды. Chrome-мен көр немесе шумақты жаз.',
  network: 'Сөз тану қызметіне қосыла алмадық. Интернетті тексер немесе шумақты жаз.',
  silence: 'Дауыс естілмеді. Микрофонға жақынырақ сөйлеп көр.',
  failed: 'Сөз тану іске қосылмады. Шумақты жазып жібере аласың.',
}

/** Микрофонның нақты толқыны. Телефонда микрофонды екі жақ бірдей ұстай алмайды, сондықтан ол жерде қосылмайды. */
function useMicWave(on: boolean) {
  const analyser = useRef<AnalyserNode | null>(null)
  const samples = useRef(new Uint8Array(1024))
  useEffect(() => {
    if (!on || matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices) return
    let stream: MediaStream | undefined
    let audio: AudioContext | undefined
    let closed = false
    const close = () => {
      closed = true
      analyser.current = null
      stream?.getTracks().forEach((track) => track.stop())
      void audio?.close()
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then((found) => {
      stream = found
      if (closed) return close()
      audio = new AudioContext()
      const node = audio.createAnalyser()
      node.fftSize = 1024
      audio.createMediaStreamSource(found).connect(node)
      analyser.current = node
    }).catch(() => {})
    return close
  }, [on])
  return useCallback(() => {
    if (!analyser.current) return null
    analyser.current.getByteTimeDomainData(samples.current)
    return samples.current
  }, [])
}

export interface Listening { active: boolean; toggle: () => void; stop: () => void; problem: string | null; asking: boolean; answer: (yes: boolean) => void; supported: boolean }

/** Микрофонның күйі: рұқсат сұрау, тыңдау, қате. */
export function useListening(onText: (text: string) => void): Listening {
  const { micConsent, update } = useProfile()
  const [active, setActive] = useState(false)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const textRef = useRef(onText)
  useEffect(() => void (textRef.current = onText), [onText])
  useEffect(() => () => stopRef.current?.(), [])

  const stop = useCallback(() => stopRef.current?.(), [])
  const begin = () => {
    setProblem(null)
    setActive(true)
    stopRef.current = listen({
      onText: (text) => textRef.current(text),
      onEnd: (issue) => {
        stopRef.current = null
        setActive(false)
        setProblem(issue && PROBLEMS[issue])
      },
    })
  }
  return {
    active, asking, problem, stop, supported: canListen(),
    toggle: () => (active ? stop() : micConsent ? begin() : setAsking(true)),
    answer: (yes) => {
      setAsking(false)
      if (!yes) return
      update({ micConsent: true })
      begin()
    },
  }
}

/** `off`: ақын сөйлеп тұрғанда микрофон оның даусын жазып қоймауы керек. */
export function MicButton({ listening, off = false }: { listening: Listening; off?: boolean }) {
  const { active, toggle, supported } = listening
  if (!supported) return null
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={off && !active}
      aria-pressed={active}
      aria-label={active ? 'Тыңдауды тоқтату' : 'Шумақты дауыстап айту'}
      title={active ? 'Тоқтату' : off ? 'Микрофон сенің кезегіңде қосылады' : 'Дауыстап айту'}
      className={`flex size-12 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-35 ${active ? 'border-gold bg-gold text-ink' : 'border-milk/18 text-milk/85 hover:border-gold/70 hover:text-gold-lit'}`}
    >
      {active ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
    </button>
  )
}

export function MicWave({ on }: { on: boolean }) {
  const read = useMicWave(on)
  return on ? <VoiceWave active playing read={read} className="mb-2 h-9 w-full" /> : null
}

export function MicConsent({ listening }: { listening: Listening }) {
  return (
    <Sheet open={listening.asking} onClose={() => listening.answer(false)} title="Дауыстап айту">
      <div className="space-y-4 text-lg leading-relaxed">
        <p>Шумағыңды қазақша айт, сайт оны мәтінге айналдырады. Жібермес бұрын қатесін түзете аласың.</p>
        <p className="text-milk/80">Сөзді браузердің өзі таниды. Көп браузер, соның ішінде Chrome, ол үшін дауысыңды өз серверіне жібереді. AYTYS AI дауысты жазып алмайды, сақтамайды.</p>
        <p className="text-milk/80">Қаламасаң, шумақты бұрынғыдай жазып жібере бер.</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <GoldButton onClick={() => listening.answer(true)}>Келісемін</GoldButton>
        <button type="button" onClick={() => listening.answer(false)} className="min-h-14 rounded-full border border-milk/20 px-6">Жазып айтысамын</button>
      </div>
    </Sheet>
  )
}
