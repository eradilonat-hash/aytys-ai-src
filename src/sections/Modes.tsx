import { ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { CurtainLink } from '../components/Curtain'
import { LINKS } from '../components/links'
import { OrnamentBand } from '../components/Ornament'
import { RankBadge } from '../components/RankBadge'
import { DAILY_TASKS, dayKey } from '../lib/progress'
import { levelOf, RANKS, rankIndex } from '../lib/ranks'
import { useProgress } from '../state/ProgressProvider'

const TEXT: Record<string, string> = {
  '/duel': 'Екі ақын, бір құрылғы. Кезекпен шумақ, уақыт шектеулі.',
  '/daily': 'Күн сайын үш жаңа жаттығу: шумақ, ұйқас, аяқталмаған өлең.',
  '/rhymes': 'Тоғыз мыңнан астам сөздің ішінен үндесін табады.',
  '/library': 'Айтыстың тарихы мен төрт ақынның өмірі, дереккөзімен.',
}

/** Аренадан бөлек не бар екені: ақынның дәрежесі және төрт бөлім. */
export function Modes() {
  const { progress } = useProgress()
  const rank = rankIndex(progress.xp)
  const done = (progress.daily[dayKey(Date.now())] ?? []).length
  return (
    <section aria-labelledby="modes" className="pb-24 md:pb-32">
      <OrnamentBand id="modes-band" className="text-gold/35" />
      <div className="shell mt-16 grid gap-12 md:mt-24 lg:grid-cols-[22rem_1fr] lg:gap-20">
        <div className="flex flex-col items-start">
          <h2 id="modes" className="text-4xl md:text-5xl">Аренадан бөлек</h2>
          <CurtainLink to="/profile" className="group mt-8 flex items-center gap-5">
            <RankBadge rank={rank} className="size-24 transition-transform duration-500 ease-out-expo group-hover:scale-105" />
            <span>
              <span className="block font-display text-2xl text-gold-lit">{RANKS[rank].name}</span>
              <span className="mt-1 block tabular-nums text-ash">{levelOf(progress.xp)}-деңгей, {progress.xp} XP</span>
              <span className="mt-2 block underline decoration-gold/50 underline-offset-4 group-hover:text-gold-lit">Профильді ашу</span>
            </span>
          </CurtainLink>
        </div>
        <ul>
          {LINKS.filter((l) => TEXT[l.to]).map(({ to, label, Icon }, i) => (
            <motion.li key={to} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }} className="border-t border-milk/15 last:border-b">
              <CurtainLink to={to} className="group flex items-center gap-5 py-6 transition-colors hover:text-gold-lit md:gap-7">
                <Icon className="size-8 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-2xl md:text-3xl">{label}{to === '/daily' && <span className="ml-3 text-lg tabular-nums text-ash">{done} / {DAILY_TASKS.length}</span>}</span>
                  <span className="mt-1 block leading-relaxed text-ash">{TEXT[to]}</span>
                </span>
                <ArrowUpRight className="size-6 shrink-0 text-gold transition-transform duration-500 ease-out-expo group-hover:translate-x-1 group-hover:-translate-y-1" aria-hidden />
              </CurtainLink>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
