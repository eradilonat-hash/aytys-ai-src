import { useState } from 'react'
import { CRITERIA, CRITERION_KEYS, explainRound, explainTurn, MAX, withTotal, type Criterion, type Score } from '../../engine/aytys-judge.service'
import type { Match, Side, Turn } from '../../lib/match'
import { useMatch } from '../../state/MatchProvider'
import { Sheet } from '../Sheet'

const CONFIDENCE = { high: 'жоғары', medium: 'орташа', low: 'төмен' }

function Verse({ turn }: { turn: Turn }) {
  const { evaluation: e } = turn
  return (
    <div className="font-display text-lg leading-relaxed">
      {turn.lines.map((line, i) => (
        <p key={i} className={e?.best === i ? 'text-gold-lit' : ''}>{line}</p>
      ))}
    </div>
  )
}

function Notes({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-4">
      <h4 className="text-gold">{title}</h4>
      <ul className="mt-1 space-y-1 leading-relaxed text-milk/85">{items.map((text) => <li key={text}>{text}</li>)}</ul>
    </div>
  )
}

function TurnReview({ turn, name }: { turn: Turn; name: string }) {
  const { evaluation: e, score, expert } = turn
  if (!e || !score) return null
  const { good, tips } = explainTurn(turn.lines, e)
  return (
    <section className="border-t border-milk/10 py-6">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h3 className={`text-xl ${turn.side === 'ai' ? 'text-gold' : ''}`}>{name}</h3>
        <p className="font-display text-2xl tabular-nums">{score.total}<span className="text-base text-ash"> / 100</span></p>
      </div>
      <Verse turn={turn} />
      {good.length > 0 && <Notes title="Жақсы жері" items={good} />}
      {expert && <p className="mt-4 text-gold-lit">Бағаны қойған: {expert.by}</p>}
      <dl className="mt-4 space-y-3">
        {CRITERION_KEYS.map((key) => (
          <div key={key}>
            <div className="flex justify-between gap-4"><dt>{CRITERIA[key].name}</dt><dd className="tabular-nums">{score[key]} / {MAX}</dd></div>
            {!expert && <dd className="text-sm leading-relaxed text-ash">{e.notes[key]}</dd>}
          </div>
        ))}
      </dl>
      {turn.assisted && !expert && <p className="mt-3 text-sm text-ash">Үлгі шумақ қолданылды: жалпы ұпай 30%-ға кемітілді.</p>}
      {(e.weak || e.issues.length > 0) && (
        <Notes title="Қатесі" items={[...new Set([...(e.weak && !e.issues.includes(e.weak.why) ? [`${e.weak.line + 1}-тармақ: ${e.weak.why}`] : []), ...e.issues])]} />
      )}
      {tips.length > 0 && <Notes title="Қалай жақсартуға болады" items={tips} />}
      <p className="mt-4 text-sm leading-relaxed text-ash">
        {e.source === 'model'
          ? 'Ұйқас пен ырғақты өлшеуіш, қалған үш өлшемді тілдік модель бағалады. Модель де қателесуі мүмкін.'
          : `Ұйқас пен ырғақ өлшенді. Мағына, тапқырлық және дәлдік сөздік белгілерден шамаланды${e.heard ? ', дәлдігін шағын тілдік модель де тексерді' : ''}. Сондықтан әрқайсысына 16-дан артық қойылмайды.`}
        {' '}Өлшеудің сенімділігі: {CONFIDENCE[e.confidence]}.
      </p>
    </section>
  )
}

const LABEL: Record<Side, string> = { human: 'Адам', ai: 'AI ақын' }

/** Ұстаздың не кәсіби ақынның бағасы алгоритм бағасын ауыстырады. */
function ExpertForm({ round, turns, onDone }: { round: number; turns: Record<Side, Turn>; onDone: () => void }) {
  const { dispatch } = useMatch()
  const [by, setBy] = useState(turns.human.expert?.by ?? '')
  const [draft, setDraft] = useState<Record<Side, Score>>({ human: turns.human.score!, ai: turns.ai.score! })
  const change = (side: Side, key: Criterion, value: number) => setDraft((d) => ({ ...d, [side]: withTotal({ ...d[side], [key]: value }) }))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        dispatch({ type: 'expert', round, by: by.trim(), scores: { human: withTotal(draft.human), ai: withTotal(draft.ai) } })
        onDone()
      }}
      className="border-t border-gold/40 py-6"
    >
      <h3 className="text-xl text-gold">Ұстаз бағасы</h3>
      <label htmlFor="expert-name" className="mt-3 block text-ash">Бағалаушының аты</label>
      <input id="expert-name" required maxLength={40} value={by} onChange={(e) => setBy(e.target.value)} className="h-12 w-full border-b border-milk/20 bg-transparent text-lg outline-none focus:border-gold" />
      {(['human', 'ai'] as const).map((side) => (
        <fieldset key={side} className="mt-6">
          <legend className="flex w-full justify-between text-lg"><span>{LABEL[side]}</span><span className="font-display tabular-nums">{withTotal(draft[side]).total}</span></legend>
          {CRITERION_KEYS.map((key) => (
            <label key={key} className="mt-2 grid min-h-11 grid-cols-[9.5rem_1fr_2rem] items-center gap-3 text-sm">
              {CRITERIA[key].name}
              <input type="range" min={0} max={MAX} value={draft[side][key]} onChange={(e) => change(side, key, Number(e.target.value))} className="w-full accent-gold" />
              <span className="text-right tabular-nums">{draft[side][key]}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" className="min-h-12 rounded-full bg-gold px-6 text-ink">Бағаны бекіту</button>
        <button type="button" onClick={onDone} className="min-h-12 rounded-full border border-milk/20 px-6">Болдырмау</button>
      </div>
    </form>
  )
}

export function RoundReview({ match, name, round, onClose }: { match: Match; name: string; round: number | null; onClose: () => void }) {
  const { dispatch } = useMatch()
  const [editing, setEditing] = useState(false)
  const human = match.turns.find((t) => t.round === round && t.side === 'human')
  const ai = match.turns.find((t) => t.round === round && t.side === 'ai')
  const close = () => {
    setEditing(false)
    onClose()
  }
  return (
    <Sheet open={round !== null} onClose={close} title={`${round ?? ''}-раунд талдауы`}>
      {human && ai && round !== null && (editing ? (
        <ExpertForm round={round} turns={{ human, ai }} onDone={() => setEditing(false)} />
      ) : (
        <>
          <p className="border-l border-gold pl-5 font-display text-xl leading-snug">{explainRound(human.score!, ai.score!, name, human.assisted && !human.expert)}</p>
          <div className="h-6" />
          <TurnReview turn={human} name={name} />
          <TurnReview turn={ai} name="AI ақын" />
          <div className="flex flex-wrap gap-3 border-t border-milk/10 pt-6">
            <button type="button" onClick={() => setEditing(true)} className="min-h-12 rounded-full border border-milk/20 px-6 transition-colors hover:border-gold hover:text-gold-lit">Ұстаз бағасын қою</button>
            {human.expert && <button type="button" onClick={() => dispatch({ type: 'expert', round, by: '', scores: null })} className="min-h-12 px-3 text-ash hover:text-gold-lit">Алгоритм бағасына қайту</button>}
          </div>
        </>
      ))}
    </Sheet>
  )
}
