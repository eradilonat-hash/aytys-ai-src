import { emitPluck } from './pluck'

/** Домбыра үні: Карплус — Стронг әдісі. Дыбыс файлы жүктелмейді. */
let ctx: AudioContext | null = null
let output: AudioNode | null = null
let analyser: AnalyserNode | null = null
let master: GainNode | null = null
let volume = 0.7

/** 0..1. Ойнап тұрған әуенге де бірден әсер етеді. */
export function setVolume(value: number) {
  volume = Math.min(1, Math.max(0, value))
  if (master && ctx) master.gain.setTargetAtTime(volume * LOUDEST, ctx.currentTime, 0.03)
}
const LOUDEST = 0.8
const cache = new Map<number, AudioBuffer>()

function setup() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = volume * LOUDEST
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
  return () => halt(sources, timers)
}

function halt(sources: AudioScheduledSourceNode[], timers: number[]) {
  timers.forEach(clearTimeout)
  sources.forEach((s) => {
    try {
      s.stop()
    } catch {
      /* әлі басталмаған */
    }
  })
}

/** Әуеннің бір нотасы: дыбыс биіктігі, басталу сәті (секунд), күші. */
type Note = [pitch: number, at: number, gain: number]

/** Өзіміз жазған қысқа қайырымдар. Халық күйінің көшірмесі емес. */
const PHRASES = {
  /** Айтыс алдындағы кіріспе: төменнен өрлеп, шабысқа шығады. */
  intro: [[50, 0, 0.8], [57, 0.02, 0.6], [57, 0.32, 0.5], [60, 0.5, 0.6], [62, 0.68, 0.7], [62, 0.98, 0.5], [65, 1.12, 0.65], [67, 1.26, 0.75], [65, 1.48, 0.55], [62, 1.62, 0.65], [50, 1.9, 0.7], [62, 1.92, 0.8]],
  /** Раунд аралығы. */
  turn: [[62, 0, 0.55], [60, 0.16, 0.5], [57, 0.32, 0.55], [50, 0.56, 0.6], [57, 0.58, 0.5]],
  win: [[50, 0, 0.8], [62, 0.02, 0.8], [65, 0.18, 0.7], [67, 0.34, 0.75], [69, 0.5, 0.8], [67, 0.74, 0.6], [69, 0.88, 0.75], [74, 1.04, 0.9], [50, 1.4, 0.8], [62, 1.42, 0.7], [74, 1.44, 0.8]],
  end: [[62, 0, 0.6], [60, 0.24, 0.55], [57, 0.48, 0.55], [55, 0.76, 0.5], [50, 1.08, 0.7], [57, 1.1, 0.5]],
} satisfies Record<string, Note[]>

/** Қысқа қайырым ойнайды. Тоқтататын функция қайтарады. */
export function playPhrase(name: keyof typeof PHRASES) {
  const sources: AudioScheduledSourceNode[] = []
  const timers: number[] = []
  try {
    const audio = setup()
    const start = audio.currentTime + 0.05
    for (const [note, at, gain] of PHRASES[name]) {
      pluckAt(audio, note, start + at, gain, sources)
      timers.push(window.setTimeout(() => emitPluck(gain * 0.7), at * 1000 + 50))
    }
  } catch {
    // Дыбыс құрылғысы жоқ.
  }
  return () => halt(sources, timers)
}

/** Ақын сөйлегенде баяу, тыныш сүйемел: тоқтатылғанша қайталанады. */
export function startBacking() {
  const sources: AudioScheduledSourceNode[] = []
  const timers: number[] = []
  let bar = 0
  const loop = () => {
    try {
      const audio = setup()
      const start = audio.currentTime + 0.05
      const note = MELODY[bar % MELODY.length]
      pluckAt(audio, OPEN.low, start, 0.16, sources)
      pluckAt(audio, note, start + 0.012, 0.15, sources)
      pluckAt(audio, note, start + 0.42, 0.09, sources)
      sources.splice(0, Math.max(0, sources.length - 12))
      emitPluck(0.25)
    } catch {
      return
    }
    bar++
    timers[0] = window.setTimeout(loop, 700)
  }
  loop()
  return () => halt(sources, timers)
}

const samples = new Uint8Array(1024)
/** Қазіргі дыбыстың толқыны, -1..1. Дыбыс болмаса null. */
export function readWave() {
  if (!analyser) return null
  analyser.getByteTimeDomainData(samples)
  return samples
}
