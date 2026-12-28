import { useState } from 'react'
import { TOPICS, type TopicId } from '../../data/verses'
import type { TopicChoice } from '../../lib/match'

export const CHIP = 'min-h-11 rounded-full border px-4 transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-gold-lit'
export const chipTone = (selected: boolean) =>
  selected ? 'border-gold bg-gold text-ink' : 'border-milk/18 text-milk/85 hover:border-gold/70 hover:text-gold-lit'

/** «Тақырып ұсыну» терезесінің мазмұны. */
export function TopicPicker({ current, onPick }: { current: TopicChoice | null; onPick: (topic: TopicChoice | null) => void }) {
  const [text, setText] = useState(current?.kind === 'custom' ? current.text : '')
  return (
    <>
      <p className="leading-relaxed text-ash">Ақын келесі жауабын осы тақырыпта айтады.</p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        {(Object.keys(TOPICS) as TopicId[]).map((id) => {
          const selected = current?.kind === 'topic' && current.id === id
          return (
            <button key={id} type="button" aria-pressed={selected} onClick={() => onPick(selected ? null : { kind: 'topic', id })} className={`${CHIP} ${chipTone(selected)}`}>
              {TOPICS[id].name}
            </button>
          )
        })}
      </div>
      <form
        className="mt-8"
        onSubmit={(event) => {
          event.preventDefault()
          if (text.trim()) onPick({ kind: 'custom', text: text.trim() })
        }}
      >
        <label htmlFor="own-topic" className="text-ash">Өз тақырыбың</label>
        <div className="mt-2 flex gap-3 border-b border-milk/20 focus-within:border-gold">
          <input id="own-topic" value={text} maxLength={40} onChange={(e) => setText(e.target.value)} placeholder="Мысалы, көктем" className="h-13 min-w-0 flex-1 bg-transparent font-display text-xl outline-none placeholder:text-milk/25" />
          <button type="submit" disabled={!text.trim()} className="min-h-11 px-2 text-gold-lit disabled:opacity-35">Ұсыну</button>
        </div>
      </form>
    </>
  )
}
