import { motion, useScroll, useTransform } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useRef } from 'react'
import { CurtainLink } from '../components/Curtain'
import { DombraCanvas } from '../components/DombraCanvas'
import { GoldLink } from '../components/GoldButton'
import { Medallion } from '../components/Ornament'
import { SoundWaves } from '../components/SoundWaves'
import { currentRound, tally, visibleResults } from '../lib/match'
import { useMatch } from '../state/MatchProvider'

const ease = [0.16, 1, 0.3, 1] as const

/** Аяқталмаған айтыс болса, батырманың астында еске салады. */
function ResumeHint() {
  const { match } = useMatch()
  if (!match || match.status === 'finished') return null
  const { human, ai } = tally(visibleResults(match))
  return (
    <CurtainLink to="/arena" className="inline-flex min-h-11 items-center text-gold-lit underline decoration-gold/40 underline-offset-4 hover:decoration-gold">
      Аяқталмаған айтысың бар: {currentRound(match)}-раунд, есеп {human}&nbsp;:&nbsp;{ai}
    </CurtainLink>
  )
}

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const textY = useTransform(scrollYProgress, [0, 1], [0, -120])
  const ornamentY = useTransform(scrollYProgress, [0, 1], [0, 200])
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0])
  const appear = (delay: number) => ({
    initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1.1, delay, ease },
  })

  return (
    <section ref={ref} className="relative h-[calc(100svh-var(--bar)-env(safe-area-inset-bottom))] max-h-[1080px] min-h-[620px] md:h-svh overflow-hidden">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_60%_46%_at_50%_30%,color-mix(in_srgb,var(--color-gold)_20%,transparent),transparent_70%)] lg:bg-[radial-gradient(ellipse_40%_62%_at_74%_54%,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_70%)]" />
      <motion.div aria-hidden style={{ y: ornamentY }} className="absolute inset-y-0 right-0 flex w-full items-center justify-center max-lg:-top-[38%] lg:w-[52%]">
        <motion.div initial={{ opacity: 0, scale: 0.86 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 2.6, ease }} className="shrink-0">
          <Medallion className="slow-spin size-[min(130vw,56rem)] text-gold/[0.13]" />
        </motion.div>
      </motion.div>
      <SoundWaves className="absolute right-0 h-[44%] w-full max-lg:top-[4%] lg:top-[24%] lg:w-[52%]" />
      <DombraCanvas className="absolute right-0 top-16 h-[44%] w-full lg:top-0 lg:h-full lg:w-[52%]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink via-ink/90 to-transparent lg:h-32 lg:via-ink/30" />

      <motion.div style={{ y: textY, opacity: fade }} className="shell pointer-events-none relative flex h-full flex-col justify-end pb-7 lg:justify-center lg:pt-16 lg:pb-0">
        <h1 className="text-[clamp(2.9rem,13vw,4.6rem)] leading-[1] tracking-[-0.025em] lg:text-[clamp(4.2rem,min(7.2vw,14svh),7.6rem)]">
          {['Сөз сайысына', 'дайынсың ба?'].map((line, i) => (
            <span key={line} className="-mb-[0.18em] block overflow-hidden pb-[0.18em]">
              <motion.span className="block" initial={{ y: '115%' }} animate={{ y: 0 }} transition={{ duration: 1.3, delay: 0.25 + i * 0.13, ease }}>{line} </motion.span>
            </span>
          ))}
        </h1>
        <motion.p {...appear(0.75)} className="mt-5 max-w-[30rem] text-lg leading-relaxed text-milk/80 lg:mt-7 lg:text-xl">
          Дәстүрлі айтыс пен жасанды интеллект тоғысқан жаңа дәуір.
        </motion.p>
        <motion.div {...appear(0.9)} className="pointer-events-auto mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 lg:mt-10">
          <GoldLink to="/arena" className="cta-breathe group !min-h-[4.25rem] !px-10 !text-xl lg:!min-h-20 lg:!px-14 lg:!text-2xl">
            АЙТЫСТЫ БАСТАУ
            <ArrowRight className="size-6 transition-transform duration-500 ease-out-expo group-hover:translate-x-2" aria-hidden />
          </GoldLink>
          <CurtainLink to="/about" className="flex min-h-12 items-center justify-center rounded-full px-6 text-lg text-milk/80 transition-colors duration-300 hover:text-gold-lit">
            Жобамен танысу
          </CurtainLink>
        </motion.div>
        <motion.div {...appear(1.1)} className="pointer-events-auto lg:mt-4"><ResumeHint /></motion.div>
      </motion.div>
    </section>
  )
}
