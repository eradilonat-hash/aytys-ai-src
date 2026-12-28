import { AnimatePresence, motion, useInView, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Heading } from '../components/Heading'
import { Medallion } from '../components/Ornament'
import { RingBust } from '../components/RingBust'
import { StringAxis } from '../components/StringAxis'

/** Ақынның жауап дайындау кезеңдері: бейне осыған қарай тыныстайды. */
const STAGES = [
  { text: 'Сөзіңді тыңдап тұр', active: false, ms: 3200 },
  { text: 'Ұйқас іздеп жатыр', active: true, ms: 3600 },
  { text: 'Жауабы дайын', active: false, ms: 2600 },
]

const TRAITS: [string, string][] = [
  ['Жүрегімен сөйлейді', 'Ырғақпен ойлайды'],
  ['Табан астында суырып салады', 'Ұйқасты әп-сәтте табады'],
  ['Намысына сүйенеді', 'Дәстүрге сүйенеді'],
]

export function Duel() {
  const ref = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const inView = useInView(stageRef, { amount: 0.3 })
  const [stage, setStage] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const left = useTransform(scrollYProgress, [0.05, 0.42], [-110, 0])
  const right = useTransform(scrollYProgress, [0.05, 0.42], [110, 0])
  const halo = useTransform(scrollYProgress, [0, 1], [-60, 80])

  useEffect(() => {
    if (!inView) return
    const timer = setTimeout(() => setStage((s) => (s + 1) % STAGES.length), STAGES[stage].ms)
    return () => clearTimeout(timer)
  }, [inView, stage])

  const { active, text } = STAGES[stage]
  return (
    <section id="aqyn" ref={ref} className="relative overflow-hidden pb-24 md:pb-36">
      <StringAxis className="h-20 md:h-28" />
      <div className="shell pt-12 text-center md:pt-16">
        <Heading lines={['Бір сахна, екі ақын']} className="text-[clamp(2.4rem,5.6vw,5.2rem)] leading-[1.02] tracking-[-0.02em]" />
        <p className="mx-auto mt-6 max-w-[36rem] text-lg leading-relaxed text-ash">
          Ғасырлар бойы екі ақын бетпе-бет отырып сөз жарыстырған. Енді қарсыңда цифрлық ақын отыр.
        </p>
      </div>

      <div ref={stageRef} className="shell relative mt-10 grid grid-cols-[1fr_auto_1fr] md:mt-14">
        <motion.div style={{ x: left }} className="min-w-0">
          <div className="relative h-[clamp(11.5rem,44vw,37rem)]">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-milk)_7%,transparent),transparent)]" />
            <RingBust kind="human" yaw={0.5} className="relative h-full w-full" />
          </div>
          <h3 className="mt-6 text-center text-[clamp(1.7rem,5vw,4.4rem)] leading-none text-milk">АДАМ</h3>
        </motion.div>

        <div className="flex w-10 flex-col items-center md:w-28">
          <div className="strings flex-1" />
          <span className="py-4 font-display text-2xl text-gold italic md:text-4xl">vs</span>
          <div className="strings flex-1" />
        </div>

        <motion.div style={{ x: right }} className="min-w-0">
          <div className="relative h-[clamp(11.5rem,44vw,37rem)]">
            <motion.div aria-hidden style={{ y: halo }} className="absolute inset-0 flex items-center justify-center">
              <motion.div
                animate={{ scale: active ? [1, 1.06, 1] : 1, opacity: active ? [0.35, 0.75, 0.35] : 0.3 }}
                transition={active ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 1 }}
              >
                <Medallion className="slow-spin size-[clamp(11.5rem,42vw,36rem)] text-gold/50" />
              </motion.div>
            </motion.div>
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-gold)_20%,transparent),transparent)]" />
            <RingBust kind="ai" yaw={-0.5} active={active} className="relative h-full w-full" />
          </div>
          <h3 className="mt-6 text-center text-[clamp(1.7rem,5vw,4.4rem)] leading-none text-gold">AI АҚЫН</h3>
          <div className="mt-3 h-12 text-center text-sm text-gold-lit/80 md:h-7 md:text-lg" aria-hidden>
            <AnimatePresence mode="wait">
              <motion.p key={text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
                {text}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      <table className="mx-auto mt-10 w-full max-w-[1100px] table-fixed text-center text-[0.95rem] leading-snug md:mt-14 md:text-xl">
        <caption className="sr-only">Адам мен AI ақынның күші</caption>
        <thead className="sr-only">
          <tr><th scope="col">Адам</th><th scope="col">AI ақын</th></tr>
        </thead>
        <tbody>
          {TRAITS.map(([human, ai]) => (
            <tr key={human} className="group border-t border-milk/10 last:border-b">
              <td className="px-4 py-5 text-milk/80 transition-colors duration-500 group-hover:text-milk">{human}</td>
              <td className="px-4 py-5 text-gold/80 transition-colors duration-500 group-hover:text-gold-lit">{ai}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
