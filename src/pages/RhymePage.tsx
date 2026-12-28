import { Bookmark, Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CHIP, chipTone } from '../components/arena/TopicPicker'
import { Page } from '../components/Page'
import { useLexicon } from '../hooks/useLexicon'
import { PARTS, searchRhymes, type Match } from '../lib/lexicon'
import { countSyllables, words } from '../lib/poetics'
import { hyphenate } from '../lib/school'
import { useProgress } from '../state/ProgressProvider'

const PAGE = 48
const FULL = 0.8

function Word({ word, detail }: { word: string; detail?: string }) {
  const { progress, send } = useProgress()
  const on = progress.words.includes(word)
  const label = on ? `${word}: сақталғаннан алып тастау` : `${word}: сақтау`
  return (
    <li className="flex items-center gap-2 border-t border-milk/10 py-1.5">
      <div className="min-w-0 flex-1"><p className="font-display text-2xl leading-tight break-words">{word}</p><p className="text-sm text-ash">{detail ?? `${countSyllables(word)} буын`}</p></div>
      <button type="button" aria-pressed={on} aria-label={label} title={on ? 'Алып тастау' : 'Сақтау'} onClick={() => send({ type: 'word', word })} className={`icon-btn ${on ? '!text-gold-lit' : ''}`}><Bookmark className={`size-5 ${on ? 'fill-current' : ''}`} aria-hidden /></button>
    </li>
  )
}
const detail = (m: Match) => `${m.syllables} буын, ${m.parts.map((p) => PARTS[p]).join(', ')}`

function Group({ title, list }: { title: string; list: Match[] }) {
  const [shown, setShown] = useState(PAGE)
  if (!list.length) return null
  return (
    <section className="mt-9">
      <h2 className="font-display text-2xl text-gold">{title} <span className="ml-1 text-lg text-ash tabular-nums">{list.length}</span></h2>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.slice(0, shown).map((m) => <Word key={m.word} word={m.word} detail={detail(m)} />)}</ul>
      {list.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={`mt-4 ${CHIP} ${chipTone(false)}`}>Тағы көрсету</button>}
    </section>
  )
}

export function RhymePage() {
  const lexicon = useLexicon()
  const { progress } = useProgress()
  const [params] = useSearchParams()
  const [input, setInput] = useState(params.get('s') ?? '')
  const [size, setSize] = useState(0)
  const word = words(useDeferredValue(input)).at(-1) ?? ''
  const found = useMemo(() => (lexicon && lexicon !== 'failed' && word ? searchRhymes(lexicon, word) : []), [lexicon, word])
  const sizes = [...new Set(found.map((m) => m.syllables))].sort((a, b) => a - b)
  const list = size && sizes.includes(size) ? found.filter((m) => m.syllables === size) : found
  const listed = lexicon && lexicon !== 'failed' && word ? lexicon.find(word) : undefined
  const latin = /[a-z]/i.test(input)

  return (
    <Page id="rhymes" title="Ұйқас сөздігі" lead="Сөз жаз, үндес сөздерді тап. Іздеу осы құрылғының өзінде жүреді, интернет керек емес.">
      <label htmlFor="rhyme" className="text-lg text-ash">Қай сөзге ұйқас керек?</label>
      <div className="mt-1 flex max-w-2xl items-center gap-3 border-b-2 border-milk/25 focus-within:border-gold">
        <Search className="size-6 shrink-0 text-gold" aria-hidden />
        <input id="rhyme" type="search" value={input} maxLength={40} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => { setInput(e.target.value); setSize(0) }} placeholder="Мысалы, дала" className="h-16 min-w-0 flex-1 bg-transparent font-display text-3xl outline-none placeholder:text-ash/70 md:text-4xl" />
      </div>
      <div role="status" className="mt-4 min-h-14 text-lg leading-relaxed">
        {lexicon === 'failed' ? 'Сөздік жүктелмеді. Интернетті қосып, бетті жаңарт.'
          : latin ? 'Сөзді қазақ кирилл әрпімен жаз.'
          : !word ? <span className="text-ash">Сөз тіркесін жазсаң, соңғы сөзі алынады.</span>
          : lexicon === null ? <span className="text-ash">Сөздік жүктеліп жатыр...</span>
          : (
            <p><span className="font-display text-2xl text-gold-lit">{hyphenate(word) ?? word}</span> <span className="ml-2 text-ash">{countSyllables(word)} буын{listed ? `, ${listed.parts.map((p) => PARTS[p]).join(', ')}` : ', бұл тұлғасы сөздікте жоқ'}.</span> {found.length ? `Үндес ${found.length} сөз табылды.` : 'Үндес сөз табылмады. Сөздің басқа тұлғасымен көр.'}</p>
          )}
      </div>
      {sizes.length > 1 && (
        <div role="group" aria-label="Буын саны бойынша сүзу" className="mt-3 flex flex-wrap gap-2">
          {[0, ...sizes].map((n) => <button key={n} type="button" aria-pressed={size === n} onClick={() => setSize(n)} className={`${CHIP} ${chipTone(size === n)}`}>{n ? `${n} буын` : 'Бәрі'}</button>)}
        </div>
      )}
      <Group key={`f-${word}-${size}`} title="Толық ұйқас" list={list.filter((m) => m.score >= FULL)} />
      <Group key={`n-${word}-${size}`} title="Жақын ұйқас" list={list.filter((m) => m.score < FULL)} />

      <section aria-labelledby="saved" className="mt-16 border-t border-gold/40 pt-8">
        <h2 id="saved" className="text-3xl md:text-4xl">Сақталған сөздер</h2>
        {progress.words.length ? <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{progress.words.map((w) => <Word key={w} word={w} />)}</ul>
          : <p className="mt-3 text-lg text-ash">Ұнаған сөздің қасындағы белгіні бас, ол осында жиналады.</p>}
      </section>
      <p className="mt-10 max-w-3xl leading-relaxed text-ash">
        Сөздер <a href="https://en.wiktionary.org/wiki/Category:Kazakh_lemmas" target="_blank" rel="noreferrer" className="underline decoration-gold/50 underline-offset-4 hover:text-gold-lit">Уикисөздіктің қазақ бөлімінен</a> алынды{lexicon && lexicon !== 'failed' ? `, барлығы ${lexicon.entries.length} сөз` : ''}. Лицензиясы <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.kk" target="_blank" rel="noreferrer" className="underline decoration-gold/50 underline-offset-4 hover:text-gold-lit">CC BY-SA 4.0</a>. Онда сөздің бастапқы тұлғасы ғана бар. Буын мен үндестікті сайттың өлшеуіші есептейді.
      </p>
    </Page>
  )
}
