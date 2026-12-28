import { emitPluck } from './pluck'

/** Домбыра үні: Карплус — Стронг әдісі. Дыбыс файлы жүктелмейді. */
let ctx: AudioContext | null = null
let output: AudioNode | null = null
let analyser: AnalyserNode | null = null
const cache = new Map<number, AudioBuffer>()

function setup() {
  if (!ctx) {
    ctx = new AudioContext()
    const master = ctx.createGain()
    master.gain.value = 0.55
    const body = ctx.createBiquadFilter()
    body.type = 'peaking'
    body.frequency.value = 260
    body.Q.value = 1.1
    body.gain.value = 7
    const air = ctx.createBiquadFilter()
    air.type = 'lowpass'
    air.frequency.value = 4200
    analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    body.connect(air).connect(master).connect(analyser).connect(ctx.destination)
    output = body
  }
  void ctx.resume()
  return ctx
}

function stringBuffer(audio: AudioContext, freq: number) {
  const cached = cache.get(freq)
  if (cached) return cached
  const rate = audio.sampleRate
  const buffer = audio.createBuffer(1, Math.floor(rate * 1.6), rate)
  const data = buffer.getChannelData(0)
  const period = Math.round(rate / freq)
  const ring = Float32Array.from({ length: period }, () => Math.random() * 2 - 1)
  for (let i = 0, p = 0; i < data.length; i++) {
    const next = (p + 1) % period
    data[i] = ring[p]
    ring[p] = (ring[p] * 0.52 + ring[next] * 0.48) * 0.9945
    p = next
  }
  cache.set(freq, buffer)
  return buffer
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)

function pluckAt(audio: AudioContext, note: number, at: number, gain: number, sink: AudioScheduledSourceNode[]) {
  const source = audio.createBufferSource()
  const level = audio.createGain()
  source.buffer = stringBuffer(audio, midi(note))
  level.gain.setValueAtTime(gain, at)
  level.gain.exponentialRampToValueAtTime(0.001, at + 1.5)
  source.connect(level).connect(output!)
  source.start(at)
  sink.push(source)
}

const OPEN = { low: 50, high: 55 } // ре мен соль: квартаға күйге келтіру

export function strum(note: number = OPEN.high) {
  try {
    const audio = setup()
    pluckAt(audio, OPEN.low, audio.currentTime, 0.55, [])
    pluckAt(audio, note, audio.currentTime + 0.012, 0.7, [])
  } catch {
    // Дыбыс құрылғысы жоқ болса, анимация бәрібір жұмыс істейді.
  }
  emitPluck(1)
}

const MELODY = [62, 62, 65, 67, 65, 62, 60, 62, 57, 60, 62, 60, 57, 55, 57, 55]
const RHYTHM = [0, 0.3, 0.45] // шабыс ырғағы

/** Демо сүйемел: төрт тармаққа төрт такт. Тоқтататын функция қайтарады. */
export function playAccompaniment(seconds: number, onEnd: () => void) {
  const sources: AudioScheduledSourceNode[] = []
  const timers: number[] = []
  try {
    const audio = setup()
    const start = audio.currentTime + 0.08
    const beat = seconds / MELODY.length
    MELODY.forEach((note, i) => {
      RHYTHM.forEach((offset, r) => {
        const at = start + i * beat + offset * Math.min(beat, 0.9)
        pluckAt(audio, OPEN.low, at, r ? 0.2 : 0.42, sources)
        pluckAt(audio, note, at + 0.01, r ? 0.28 : 0.6, sources)
      })
      timers.push(window.setTimeout(() => emitPluck(0.6), i * beat * 1000 + 80))
    })
  } catch {
    // Дыбыссыз да мәтін оқыла береді.
  }
  timers.push(window.setTimeout(onEnd, seconds * 1000 + 600))
  return () => {
    timers.forEach(clearTimeout)
    sources.forEach((s) => {
      try {
        s.stop()
      } catch {
        /* әлі басталмаған */
      }
    })
  }
}

const samples = new Uint8Array(1024)
/** Қазіргі дыбыстың толқыны, -1..1. Дыбыс болмаса null. */
export function readWave() {
  if (!analyser) return null
  analyser.getByteTimeDomainData(samples)
  return samples
}
