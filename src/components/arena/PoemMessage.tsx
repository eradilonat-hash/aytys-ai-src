import { motion } from 'motion/react'
import type { Turn } from '../../lib/match'
import { CRITERIA, CRITERION_KEYS } from '../../engine/aytys-judge.service'
import { FavoriteButton } from '../FavoriteButton'
import { VerseReveal } from '../VerseReveal'

const VERSE = 'font-display text-[clamp(0.95rem,4.5vw,1.3rem)] leading-[1.6] sm:text-2xl md:text-[1.7rem] lg:text-[clamp(1.15rem,3.6cqi,1.85rem)]'

interface Props {
  turn: Turn
  name: string
  /** Осы шумақ қазір айтылып жатыр. */
  live?: boolean
  showScore?: boolean
  onRecited?: () => void
  onLine?: () => void
}

/**
 * Шумақ — хат көпіршігі емес, ішекке тартылған жазу:
 * адамдікі сол жақтағы ақ ішекке, ақындікі оң жақтағы алтын ішекке байланады.
 */
export function PoemMessage({ turn, name, live = false, showScore = true, onRecited, onLine }: Props) {
  const ai = turn.side === 'ai'
  return (
    <motion.article
      initial={{ opacity: 0, x: ai ? 36 : -36 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      aria-label={`${name}, ${turn.round ? `${turn.round}-раунд` : 'кіріспе'}`}
      className={`relative isolate w-fit max-w-full py-4 md:py-5 ${ai ? 'self-end pr-5 pl-3 sm:pr-7 sm:pl-6 md:pr-10 md:pl-14' : 'self-start pr-3 pl-5 sm:pr-6 sm:pl-7 md:pr-14 md:pl-10'}`}
    >
      <span aria-hidden className={`absolute inset-0 -z-10 ${ai ? 'bg-gradient-to-l from-gold/[0.13] to-transparent' : 'bg-gradient-to-r from-milk/[0.08] to-transparent'}`} />
      <motion.span
        aria-hidden
        className={`absolute inset-y-0 w-[7px] origin-top border-x ${ai ? 'right-0 border-gold' : 'left-0 border-milk/60'}`}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
      <div className="mb-1.5 flex h-6 items-center gap-1">
        <p className={`text-sm ${ai ? 'text-gold' : 'text-milk/65'}`}>{name}</p>
        {!live && <FavoriteButton lines={turn.lines} author={ai ? 'AI ақын' : 'Өзім'} className="-my-2" />}
      </div>
      {live ? (
        <VerseReveal lines={turn.lines} playing msPerChar={32} onDone={onRecited} onLine={onLine} lineClassName={VERSE} />
      ) : (
        <div>{turn.lines.map((line, i) => <p key={i} className={`break-words ${VERSE}`}>{line}</p>)}</div>
      )}
      {turn.warning && !live && <p className="mt-2 text-sm text-ash">Ақын бұл шумақтың ұйқасы мен буынын толық келтіре алмады.</p>}
      {turn.score && showScore && (
        <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-ash">
          <div className="flex items-baseline gap-1.5">
            <dt className="sr-only">Жалпы ұпай</dt>
            <dd className={`font-display text-2xl leading-none ${ai ? 'text-gold' : 'text-milk'}`}>{turn.score.total}</dd>
          </div>
          {CRITERION_KEYS.map((key) => (
            <div key={key} className="flex gap-1.5"><dt>{CRITERIA[key].name}</dt><dd className="text-milk/85 tabular-nums">{turn.score![key]}</dd></div>
          ))}
          {turn.assisted && <div className="text-gold-lit"><dt className="sr-only">Ескерту</dt><dd>үлгі шумақ, ұпайы 30%-ға кем</dd></div>}
          {turn.expert && <div className="text-gold-lit"><dt className="sr-only">Бағалаған</dt><dd>{turn.expert.by} бағалады</dd></div>}
        </motion.dl>
      )}
    </motion.article>
  )
}
