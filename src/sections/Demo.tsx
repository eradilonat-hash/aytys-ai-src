import { motion, useInView, useScroll, useTransform } from 'motion/react'
import { Play, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Medallion } from '../components/Ornament'
import { VoiceWave } from '../components/SoundWaves'
import { VerseReveal } from '../components/VerseReveal'
import { GoldLink } from '../components/GoldButton'
import { OPENING } from '../data/verses'
import { playAccompaniment } from '../lib/audio'

const SPEED = 62
const DURATION = (OPENING.lines.join('').length * SPEED + OPENING.lines.length * SPEED * 9) / 1000

/** Қай тармақтар өзара ұйқасатынын көрсететін жақша: а-а-ә-а. */
function RhymeBracket({ shown }: { shown: boolean }) {
  const rows = [12.5, 37.5, 87.5]
  return (
    <div className="relative hidden w-9 shrink-0 text-gold lg:block">
    <svg viewBox="0 0 20 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" aria-hidden>
      {rows.map((y, i) => (
        <motion.path
          key={y}
          d={`M0 ${y}H18V${rows[i + 1] ?? y}`}
          vectorEffect="non-scaling-stroke"
          strokeWidth="1.5"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0 }}
          transition={{ duration: 0.6, delay: shown ? i * 0.35 : 0 }}
        />
      ))}
    </svg>
    </div>
  )
}

export function Demo() {
  const ref = useRef<HTMLElement>(null)
  const verseRef = useRef<HTMLDivElement>(null)
  const seen = useInView(verseRef, { once: true, amount: 0.6 })
  const near = useInView(ref)
  const [run, setRun] = useState(0)
  const [done, setDone] = useState(false)
  const [sounding, setSounding] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const drift = useTransform(scrollYProgress, [0, 1], [140, -140])

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setSounding(false)
  }, [])
  useEffect(() => {
    if (!near) stop()
  }, [near, stop])
  useEffect(() => stop, [stop])

  const toggle = () => {
    if (sounding) return stop()
    setDone(false)
    setRun((r) => r + 1)
    setSounding(true)
    stopRef.current = playAccompaniment(DURATION, () => setSounding(false))
  }

  return (
    <section id="sayys" ref={ref} className="relative overflow-hidden bg-graphite py-24 md:py-36">
      <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink to-transparent" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
      <motion.div aria-hidden style={{ y: drift }} className="absolute -right-[18rem] top-0 text-gold/[0.09]">
        <Medallion className="slow-spin size-[58rem]" />
      </motion.div>

      <div className="shell relative">
        <h2 className="text-2xl text-gold md:text-3xl">AI ақын саған сөз тастады</h2>
        <div ref={verseRef} className="mt-8 flex w-fit max-w-full gap-6 md:mt-12">
          <VerseReveal
            key={run}
            lines={OPENING.lines}
            playing={seen}
            msPerChar={SPEED}
            onDone={() => setDone(true)}
            className="font-display"
            lineClassName="text-[clamp(1.05rem,4.75vw,4rem)] leading-[1.5] tracking-[-0.01em] md:text-[clamp(2rem,4.25vw,4rem)] md:leading-[1.42]"
          />
          <RhymeBracket shown={done} />
        </div>
        <p className={`mt-6 max-w-[44rem] leading-relaxed text-ash transition-opacity duration-1000 md:text-lg ${done ? 'opacity-100' : 'opacity-0'}`}>
          Қара өлең өлшемі: әр тармақта он бір буын, бірінші, екінші және төртінші тармақ өзара ұйқасады.
        </p>

        <div className="mt-10 flex items-center gap-5 md:mt-14 md:gap-8">
          <motion.button
            type="button"
            onClick={toggle}
            whileTap={{ scale: 0.92 }}
            aria-label={sounding ? 'Тоқтату' : 'Дауыс демосын тыңдау'}
            className="group relative flex size-20 shrink-0 items-center justify-center rounded-full border border-gold/60 text-gold-lit transition-colors duration-500 hover:bg-gold hover:text-ink md:size-24"
          >
            {sounding && (
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border border-gold"
                animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
              />
            )}
            {sounding ? <Square className="size-6 fill-current" aria-hidden /> : <Play className="ml-1 size-7 fill-current" aria-hidden />}
          </motion.button>
          <VoiceWave active={seen && !done} playing={sounding} className="h-20 min-w-0 flex-1 md:h-28" />
        </div>
        <p className="mt-5 text-ash">Дауыс демосы: ақынның даусы әлі қосылған жоқ, әзірге домбыра сүйемелі ойнайды.</p>
        <GoldLink to="/arena" className="mt-10">Жауап қайтару</GoldLink>
      </div>
    </section>
  )
}
