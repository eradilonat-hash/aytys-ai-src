import { useMemo, useState } from 'react'
import { COMMON_VERSES, OPENING, SAMPLES, STYLE_VERSES, TOPIC_VERSES } from '../../data/verses'
import { CRITERIA, CRITERION_KEYS } from '../../engine/aytys-judge.service'
import { findRhymes, sameVerse, splitLines, words } from '../../lib/poetics'
import { CHIP, chipTone } from './TopicPicker'

const CORPUS = [OPENING, ...COMMON_VERSES, ...SAMPLES, ...Object.values(TOPIC_VERSES).flat(), ...Object.values(STYLE_VERSES).flat()]
  .flatMap((verse) => words(verse.lines.join(' ')))
  .filter((word) => word.length > 3)

/** «Көмек»: ұйқас іздеу, үлгі шумақ және бағалау тәртібі. */
export function HelpPanel({ draft, spoken, onRhyme, onSample }: {
  draft: string; spoken: string[][]; onRhyme: (word: string) => void; onSample: (text: string) => void
}) {
  const [word, setWord] = useState(() => words(splitLines(draft)[0] ?? '').at(-1) ?? '')
  const rhymes = useMemo(() => findRhymes(word, CORPUS), [word])
  const sample = SAMPLES.find((s) => !spoken.some((verse) => sameVerse(verse, s.lines)))

  return (
    <div className="space-y-9">
      <section>
        <h3 className="text-xl text-gold">Ұйқас тап</h3>
        <label htmlFor="rhyme-word" className="mt-3 block text-ash">Қай сөзге ұйқас керек?</label>
        <input id="rhyme-word" value={word} maxLength={24} onChange={(e) => setWord(e.target.value)} placeholder="Мысалы, шырақ" className="h-13 w-full border-b border-milk/20 bg-transparent font-display text-xl outline-none placeholder:text-milk/25 focus:border-gold" />
        <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2" aria-live="polite">
          {rhymes.map((rhyme) => (
            <button key={rhyme} type="button" onClick={() => onRhyme(rhyme)} className={`${CHIP} ${chipTone(false)}`}>{rhyme}</button>
          ))}
          {!rhymes.length && <p className="text-ash">{word.trim() ? 'Сөздікте үндес сөз табылмады. Басқа сөзбен көр.' : 'Сөз жазсаң, үндес сөздер шығады.'}</p>}
        </div>
      </section>

      <section>
        <h3 className="text-xl text-gold">Үлгі шумақ</h3>
        {sample ? (
          <>
            <div className="mt-3 border-l border-milk/30 pl-4 font-display text-lg leading-relaxed">{sample.lines.map((l) => <p key={l}>{l}</p>)}</div>
            <button type="button" onClick={() => onSample(sample.lines.join('\n'))} className={`mt-4 ${CHIP} ${chipTone(false)}`}>Өріске қою</button>
            <p className="mt-3 text-sm text-ash">Өзгертпей жіберсең, ұпайы 30%-ға кемиді.</p>
          </>
        ) : <p className="mt-3 text-ash">Үлгі шумақтар бітті. Енді өз сөзіңмен айт.</p>}
      </section>

      <section>
        <h3 className="text-xl text-gold">Ұпай қалай есептеледі</h3>
        <dl className="mt-3 space-y-3">
          {CRITERION_KEYS.map((key) => (
            <div key={key}><dt>{CRITERIA[key].name}</dt><dd className="leading-relaxed text-ash">{CRITERIA[key].how}</dd></div>
          ))}
        </dl>
        <p className="mt-4 leading-relaxed text-ash">
          Әр өлшемге 20 ұпай, барлығы 100. Екі жаққа бірдей талап қойылады: ақынға жеңілдік те, кеміту де жоқ.
        </p>
      </section>
    </div>
  )
}
