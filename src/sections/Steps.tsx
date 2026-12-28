import { motion, useInView } from 'motion/react'
import { useRef, useState } from 'react'
import { Heading } from '../components/Heading'

const EASE = [0.16, 1, 0.3, 1] as const
type VisualProps = { on: boolean }

/** Төрт тармақ, әрқайсысы он бір буын. */
function SyllableVisual({ on }: VisualProps) {
  return (
    <svg viewBox="0 0 320 180" className="w-full" aria-hidden>
      {Array.from({ length: 44 }, (_, i) => {
        const row = Math.floor(i / 11)
        const col = i % 11
        return (
          <motion.rect
            key={i}
            x={8 + col * 28}
            y={18 + row * 42}
            width="20"
            height="3"
            rx="1.5"
            fill={col === 10 && row !== 2 ? 'var(--color-gold-lit)' : 'var(--color-milk)'}
            initial={false}
            animate={{ opacity: on ? 0.95 : 0.16, scaleX: on ? 1 : 0.35 }}
            transition={{ duration: 0.35, delay: on ? i * 0.022 : 0 }}
          />
        )
      })}
    </svg>
  )
}

/** Тармақ соңдарын жалғайтын ұйқас доғалары. */
function RhymeVisual({ on }: VisualProps) {
  const rows = [28, 70, 112, 154]
  const words = ['жақтан', 'айтыспаған', 'намысың бар', 'маған']
  return (
    <svg viewBox="0 0 320 180" className="w-full" aria-hidden>
      {words.map((word, i) => (
        <motion.text
          key={word}
          x="186"
          y={rows[i] + 7}
          textAnchor="end"
          fontSize="24"
          style={{ fontFamily: 'var(--font-display)' }}
          initial={false}
          animate={{ fill: on && i !== 2 ? 'var(--color-gold-lit)' : 'var(--color-ash)' }}
          transition={{ duration: 0.5, delay: on ? i * 0.12 : 0 }}
        >
          {word}
        </motion.text>
      ))}
      {[[0, 1, 34], [1, 3, 66], [0, 3, 108]].map(([a, b, bulge]) => (
        <motion.path
          key={bulge}
          d={`M198 ${rows[a]}C${198 + bulge} ${rows[a]} ${198 + bulge} ${rows[b]} 198 ${rows[b]}`}
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="1.5"
          initial={false}
          animate={{ pathLength: on ? 1 : 0.02, opacity: on ? 1 : 0 }}
          transition={{ duration: 0.9, delay: on ? 0.25 : 0, ease: EASE }}
        />
      ))}
    </svg>
  )
}

/** Үш өлшем үш ішекке тағылған тиектей жылжиды. */
function JudgeVisual({ on }: VisualProps) {
  const rows: [string, number][] = [['Сапа', 238], ['Ұйқас', 284], ['Тапқырлық', 196]]
  return (
    <svg viewBox="0 0 320 180" className="w-full" aria-hidden>
      {rows.map(([label, to], i) => {
        const y = 44 + i * 54
        return (
          <g key={label}>
            <text x="8" y={y - 13} fontSize="15" fill="var(--color-ash)">{label}</text>
            <path d={`M8 ${y}H312`} stroke="var(--color-milk)" strokeOpacity=".18" />
            <motion.path d={`M8 ${y}H${to}`} stroke="var(--color-gold)" strokeWidth="1.5" initial={false} animate={{ pathLength: on ? 1 : 0.1 }} transition={{ duration: 1, delay: i * 0.1, ease: EASE }} />
            <motion.circle cy={y} r="6" fill="var(--color-gold-lit)" initial={false} animate={{ cx: on ? to : 30 }} transition={{ duration: 1, delay: i * 0.1, ease: EASE }} />
          </g>
        )
      })}
    </svg>
  )
}

const STEPS = [
  { number: '01', title: 'СӨЗ ТАСТА', text: 'Өз ойыңды айт немесе ақынға тақырып бер.', Visual: SyllableVisual },
  { number: '02', title: 'AI ЖАУАП БЕРЕДІ', text: 'Жасанды интеллект саған ұйқаспен жауап береді.', Visual: RhymeVisual },
  { number: '03', title: 'ЖЕҢІМПАЗДЫ АНЫҚТА', text: 'Айтыстың сапасын, ұйқасын және тапқырлығын бағала.', Visual: JudgeVisual },
]

function StepPanel({ step, open, onOpen }: { step: (typeof STEPS)[number]; open: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLLIElement>(null)
  const light = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.6 })
  // Тінтуірі жоқ экранда панель көрінген кезде өзі жанады.
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 1023px)').matches
  const on = touch ? inView : open
  const { Visual } = step

  return (
    <li
      ref={ref}
      onPointerEnter={onOpen}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        light.current?.style.setProperty('translate', `${event.clientX - box.left}px ${event.clientY - box.top}px`)
      }}
      className={`group relative flex min-w-0 flex-col justify-between overflow-hidden border-milk/10 px-1 py-9 transition-[flex-grow] duration-1000 ease-out-expo max-lg:border-t lg:h-[34rem] lg:basis-0 lg:border-l lg:px-9 lg:py-8 lg:last:border-r ${on ? 'lg:grow-[1.55]' : 'lg:grow'}`}
    >
      <div ref={light} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-700 lg:group-hover:opacity-100">
        <div className="size-[34rem] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-gold)_15%,transparent),transparent)]" />
      </div>
      <div className="relative flex items-start justify-between gap-4 lg:block">
        <span className={`font-display text-6xl leading-none transition-colors duration-700 lg:text-8xl ${on ? 'text-gold' : 'text-milk/20'}`}>{step.number}</span>
        <div className="w-44 shrink-0 sm:w-64 lg:mt-10 lg:w-[19rem] lg:max-w-full"><Visual on={on} /></div>
      </div>
      <div className="relative mt-7">
        <h3 className="text-[1.7rem] leading-tight md:text-3xl">{step.title}</h3>
        <p className="mt-3 max-w-[22rem] text-lg leading-relaxed text-ash">{step.text}</p>
      </div>
    </li>
  )
}

export function Steps() {
  const [open, setOpen] = useState(0)
  return (
    <section id="qalay" className="shell py-24 md:py-36">
      <Heading lines={['Үш қадам,', 'бір айтыс']} className="text-[clamp(2.4rem,5.6vw,5.2rem)] leading-[1.02] tracking-[-0.02em]" />
      <ol className="mt-12 flex flex-col max-lg:border-b max-lg:border-milk/10 md:mt-20 lg:flex-row">
        {STEPS.map((step, i) => (
          <StepPanel key={step.number} step={step} open={open === i} onOpen={() => setOpen(i)} />
        ))}
      </ol>
    </section>
  )
}
