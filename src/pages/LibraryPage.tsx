import { Check, ExternalLink } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CARD, Page } from '../components/Page'
import { Medallion } from '../components/Ornament'
import { CHAPTERS, FACTS, type Chapter, type Source } from '../data/library'
import { useProgress } from '../state/ProgressProvider'

const SourceLink = ({ title, url }: Source) => (
  <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-ash underline decoration-gold/50 underline-offset-4 hover:text-gold-lit">{title}<ExternalLink className="size-3.5 shrink-0" aria-label="жаңа бетте ашылады" /></a>
)

function Quiz({ chapter }: { chapter: Chapter }) {
  const { progress, send } = useProgress()
  const [chosen, setChosen] = useState<number | null>(null)
  const { question, options, answer, why } = chapter.quiz
  const read = progress.read.includes(chapter.id)
  const right = chosen === answer
  return (
    <section aria-label="Бақылау сұрағы" className="mt-10 rounded-2xl border border-gold/40 bg-gold/[0.06] p-5 md:p-6">
      <p className="text-gold-lit">{read ? 'Бұл тарау аяқталған' : 'Оқығаныңды тексер'}</p>
      <h3 className="mt-1 font-display text-2xl">{question}</h3>
      <div className="mt-4 flex flex-col gap-2">
        {options.map((option, i) => (
          <button
            key={option} type="button" disabled={right}
            onClick={() => { setChosen(i); if (i === answer) send({ type: 'chapter', id: chapter.id }) }}
            className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2 text-left text-lg transition-colors ${right && i === answer ? 'border-gold bg-gold text-ink' : chosen === i ? 'border-milk/40 text-ash line-through' : 'border-milk/20 enabled:hover:border-gold enabled:hover:text-gold-lit'}`}
          >{right && i === answer && <Check className="size-5" aria-hidden />}{option}</button>
        ))}
      </div>
      <p role="status" className="mt-4 min-h-7 leading-relaxed">{chosen !== null && (right ? `Дұрыс. ${why}` : 'Қате. Мәтінді қайта қарап, тағы көр.')}</p>
    </section>
  )
}

export function LibraryPage() {
  const { progress } = useProgress()
  const [params, setParams] = useSearchParams()
  const chapter = CHAPTERS.find((c) => c.id === params.get('t')) ?? CHAPTERS[0]
  const article = useRef<HTMLElement>(null)
  const first = useRef(true)
  // Телефонда тізім жоғарыда тұрады, сондықтан таңдалған тарауға өзі жылжиды.
  useEffect(() => {
    if (first.current) return void (first.current = false)
    article.current?.scrollIntoView({ block: 'start' })
  }, [chapter.id])

  return (
    <Page id="library" title="Айтыс кітапханасы" lead="Айтыстың тарихы, түрлері, тәртібі және төрт ақынның өмірі. Әр тараудың соңында қысқа сұрақ пен дереккөз бар.">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[19rem_1fr] lg:gap-14">
        <nav aria-label="Тараулар" className="lg:sticky lg:top-24 lg:self-start">
          {(['art', 'aqyn'] as const).map((group) => (
            <div key={group} className="mb-6">
              <p className="mb-2 font-display text-xl text-gold">{group === 'art' ? 'Айтыс өнері' : 'Ақындар'}</p>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {CHAPTERS.filter((c) => c.group === group).map((c) => (
                  <li key={c.id}>
                    <button type="button" aria-current={c.id === chapter.id ? 'page' : undefined} onClick={() => setParams({ t: c.id }, { replace: true, preventScrollReset: true })} className={`flex min-h-13 w-full items-center justify-between gap-3 rounded-xl border px-4 py-2 text-left font-display text-lg transition-colors ${c.id === chapter.id ? 'border-gold bg-gold/10' : 'border-milk/12 hover:border-gold/60'}`}>
                      {c.title}{progress.read.includes(c.id) && <Check className="size-5 shrink-0 text-gold" aria-label="аяқталды" />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <article ref={article} className={`${CARD} corner relative scroll-mt-24 overflow-hidden md:!p-12`}>
          <Medallion className="pointer-events-none absolute -right-32 -bottom-32 size-[26rem] text-gold/[0.07]" />
          <AnimatePresence mode="wait">
            <motion.div key={chapter.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="relative">
              <h2 className="text-3xl md:text-5xl">{chapter.title}</h2>
              {chapter.years && <p className="mt-2 font-display text-2xl text-gold tabular-nums">{chapter.years}</p>}
              <p className="mt-5 max-w-[42rem] font-display text-xl leading-relaxed text-gold-lit md:text-2xl">{chapter.lead}</p>
              <div className="mt-5 max-w-[42rem] space-y-4 text-lg leading-relaxed">{chapter.body.map((p) => <p key={p}>{p}</p>)}</div>
              {chapter.items && (
                <dl className="mt-7 max-w-[46rem]">
                  {chapter.items.map((item) => <div key={item.name} className="grid gap-x-6 gap-y-1 border-t border-milk/12 py-4 sm:grid-cols-[11rem_1fr]"><dt className="font-display text-xl text-gold">{item.name}</dt><dd className="text-lg leading-relaxed">{item.text}</dd></div>)}
                </dl>
              )}
              {chapter.caution && <p className="mt-6 max-w-[42rem] border-l border-gold pl-4 leading-relaxed text-ash">{chapter.caution}</p>}
              <Quiz key={chapter.id} chapter={chapter} />
              <h3 className="mt-8 font-display text-xl">Дереккөздер</h3>
              <ul className="mt-2">{chapter.sources.map((s) => <li key={s.url}><SourceLink {...s} /></li>)}</ul>
            </motion.div>
          </AnimatePresence>
        </article>
      </div>
      <section aria-labelledby="facts" className="mt-20">
        <h2 id="facts" className="text-3xl md:text-4xl">Қызық деректер</h2>
        <ul className="mt-6 grid gap-x-12 md:grid-cols-2">
          {FACTS.map((f) => <li key={f.text} className="border-t border-gold/35 py-5"><p className="font-display text-xl leading-relaxed">{f.text}</p><SourceLink {...f.source} /></li>)}
        </ul>
        <p className="mt-6 max-w-3xl leading-relaxed text-ash">Деректердің көбі Уикипедиядан алынған, оны кез келген адам өзгерте алады. Ғылыми жұмысқа қолданбас бұрын баспа еңбектермен салыстыр.</p>
      </section>
    </Page>
  )
}
