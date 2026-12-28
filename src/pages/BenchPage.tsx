import { useCallback, useEffect, useState } from 'react'
import { Nav } from '../components/Nav'

const KEYS = ['rhyme', 'rhythm', 'meaning', 'wit', 'naturalness', 'answer'] as const
type Key = (typeof KEYS)[number]
const MAX = 20
const CRITERIA: Record<Key, { name: string; hint: string }> = {
  rhyme: { name: 'Ұйқас', hint: 'Тармақ соңдары құлаққа үндес естіле ме?' },
  rhythm: { name: 'Ырғақ', hint: 'Буыны тең бе, айтқанда сүрінбей ме?' },
  meaning: { name: 'Мағына', hint: 'Ойы түсінікті ме, тармақтары бір-біріне байланған ба?' },
  wit: { name: 'Тапқырлық', hint: 'Сөзі ұтымды ма, күтпеген теңеу бар ма?' },
  naturalness: { name: 'Табиғилық', hint: 'Қазақ осылай айта ма, бұрмаланған сөз жоқ па?' },
  answer: { name: 'Жауаптың дәлдігі', hint: 'Дәл осы қағытуға уәжбен жауап берді ме, әлде сөзін қайталай салды ма?' },
}
const CATEGORIES: Record<string, string> = {
  humour: 'Әзіл', philosophy: 'Философия', social: 'Қоғам', history: 'Тарих', youth: 'Жастар', jab: 'Қағытпаға жауап', rhyme: 'Күрделі ұйқас', spoken: 'Ауызекі тіл', dev: 'Баптау',
  mind: 'Ақыл сынасу', accuracy: 'Тарихи дәлдік', context: 'Әңгіме желісі', twist: 'Тосын жүріс',
}
const NAMES: Record<string, string> = { aytys: 'AYTYS AI', 'aytys-old': 'AYTYS AI (бұрынғы)', gemini: 'Gemini', gpt: 'GPT', claude: 'Claude', local: 'Жергілікті модель' }
/** Алты өлшемді сынақтардан бастап қозғалтқыштың екінші нұсқасы қатысады. */
const nameOf = (system: string, criteria = 5) => (system === 'aytys' && criteria > 5 ? 'AYTYS 2.0' : NAMES[system] ?? system)

interface Task { id: string; category: string; opponent: string[]; history?: { side: 'human' | 'ai'; lines: string[] }[] }
interface Blind { run: string | null; criteria: Key[]; tasks: Task[]; items: { id: string; task: string; lines: string[] }[]; rated: { item: string; expert: string }[] }
interface Opinions { ratings: number; experts: number; total: number | null; criteria: Partial<Record<Key, number | null>> }
interface Row {
  system: string; model: string; answers: number; failed: number; human: Opinions; ai: Opinions
  autoRhyme: number | null; autoRhythm: number | null; exact: number | null; seconds: number | null; median: number | null; calls: number | null; warned: number
  first: number | null; plans: number | null; accepted: number | null
}
interface Answer {
  id: string; task: string; system: string; lines: string[] | null; error: string | null; ms: number
  auto: { rhyme: number; rhythm: number; exact: number } | null
  opinions: { expert: string; kind: 'human' | 'ai'; total: number; comment: string }[]
}
interface Closed { system: string; model: string; reason: string }
interface Summary {
  run: string; criteria: Key[]; createdAt: string; tasks: Task[]; unavailable: Closed[]; systems: Row[]; answers: Answer[]
  experts: (Opinions & { name: string; kind: 'human' | 'ai' })[]
  pairs: { a: string; b: string; shared: number; difference: number | null; correlation: number | null }[]
  history: { id: string; createdAt: string; tasks: number; unavailable: Closed[]; max: number; systems: { system: string; human: number | null; ai: number | null; autoRhyme: number | null; autoRhythm: number | null; seconds: number | null }[] }[]
}

/** Осыдан аз баға болса, қорытынды жасауға ерте. */
const ENOUGH = 20
const EMPTY = Object.fromEntries(KEYS.map((k) => [k, 10])) as Record<Key, number>
const num = (value: number | null | undefined) => (value == null ? '—' : String(value).replace('.', ','))
const date = (iso: string) => new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const averageOf = (list: { total: number }[]) => (list.length ? list.reduce((sum, o) => sum + o.total, 0) / list.length : null)

function Verse({ lines, tone }: { lines: string[]; tone: 'milk' | 'gold' }) {
  return <div className={`mt-1 border-l pl-4 font-display text-lg leading-relaxed ${tone === 'gold' ? 'border-gold' : 'border-milk/50'}`}>{lines.map((l, i) => <p key={i}>{l}</p>)}</div>
}

function Rate({ data, expert, onRated }: { data: Blind; expert: string; onRated: () => void }) {
  const [scores, setScores] = useState(EMPTY)
  const { criteria } = data
  const [comment, setComment] = useState('')
  const [failed, setFailed] = useState(false)
  const done = new Set(data.rated.filter((r) => r.expert === expert).map((r) => r.item))
  const item = data.items.find((i) => !done.has(i.id))
  if (!item) return <p className="text-lg">Барлық жауап бағаланды. Рақмет!</p>
  const task = data.tasks.find((t) => t.id === item.task)!
  const save = async () => {
    const response = await fetch('/api/bench', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ run: data.run, item: item.id, expert, scores: Object.fromEntries(criteria.map((k) => [k, scores[k]])), comment }),
    }).catch(() => null)
    setFailed(!response?.ok)
    if (!response?.ok) return
    setScores(EMPTY)
    setComment('')
    onRated()
  }
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <div>
        <p className="text-ash">{done.size + 1}-жауап, барлығы {data.items.length}. Кез келген жерде тоқтап, кейін жалғастыруға болады.</p>
        {task.history && <><h3 className="mt-5 text-lg text-ash">Бұған дейін</h3>{task.history.map((t, i) => <div key={i} className="mb-3 opacity-75"><Verse lines={t.lines} tone={t.side === 'ai' ? 'gold' : 'milk'} /></div>)}</>}
        <h3 className="mt-5 text-lg text-ash">Қарсыластың сөзі</h3>
        <Verse lines={task.opponent} tone="milk" />
        <h3 className="mt-6 text-lg text-gold">Жауап</h3>
        <div className="text-2xl"><Verse lines={item.lines} tone="gold" /></div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void save() }}>
        {criteria.map((key) => (
          <label key={key} className="mb-4 block">
            <span className="flex justify-between"><span>{CRITERIA[key].name}</span><span className="tabular-nums">{scores[key]} / {MAX}</span></span>
            <span className="block text-sm text-ash">{CRITERIA[key].hint}</span>
            <input type="range" min={0} max={MAX} value={scores[key]} onChange={(e) => setScores({ ...scores, [key]: Number(e.target.value) })} className="h-9 w-full accent-gold" />
          </label>
        ))}
        <label className="mb-6 block">
          <span>Пікір (міндетті емес)</span>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} rows={3} className="mt-2 w-full rounded-lg border border-milk/20 bg-transparent p-3 outline-none focus:border-gold" />
        </label>
        <button type="submit" className="min-h-12 rounded-full bg-gold px-7 text-ink">Бағаны сақтау</button>
        {failed && <p role="alert" className="mt-3 text-gold-lit">Баға сақталмады. Қайта басып көр.</p>}
      </form>
    </div>
  )
}

function Bars({ title, note, rows, max, value }: { title: string; note: string; rows: Row[]; max: number; value: (row: Row) => number | null }) {
  return (
    <figure>
      <figcaption><span className="block text-lg">{title}</span><span className="text-sm text-ash">{note}</span></figcaption>
      <div className="mt-3 space-y-2">
        {rows.map((row) => {
          const v = value(row)
          return (
            <div key={row.system} title={`${nameOf(row.system, Object.keys(row.ai.criteria).length)} (${row.model}): ${num(v)}`} className="grid min-h-8 grid-cols-[9.5rem_1fr_3rem] items-center gap-3">
              <span className="text-sm leading-tight">{nameOf(row.system, Object.keys(row.ai.criteria).length)}</span>
              <span className="h-3.5 border-l border-milk/30"><span className={`block h-full rounded-r ${row.system === 'aytys' ? 'bg-gold' : 'bg-milk/45'}`} style={{ width: `${Math.min(100, ((v ?? 0) / max) * 100)}%` }} /></span>
              <span className="text-right tabular-nums">{num(v)}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

function Table({ head, rows }: { head: string[]; rows: { key: string; cells: (string | number)[] }[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[42rem] text-left tabular-nums">
        <thead className="text-sm text-ash"><tr className="border-b border-milk/20">{head.map((h) => <th key={h} className="py-3 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className="border-b border-milk/10">{r.cells.map((c, i) => <td key={i} className="py-3 pr-4">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const H2 = ({ children }: { children: string }) => <h2 className="mt-14 mb-6 text-3xl">{children}</h2>

/** Бағалар бөлімі: адам мен ИИ бағасы ешқашан қосылмайды. */
function OpinionBlock({ title, note, rows, keys, pick }: { title: string; note: string; rows: Row[]; keys: Key[]; pick: (row: Row) => Opinions }) {
  const rated = rows.filter((r) => pick(r).ratings)
  return (
    <section>
      <H2>{title}</H2>
      <p className="-mt-3 mb-6 max-w-[46rem] leading-relaxed text-ash">{note}</p>
      {rated.length === 0 ? <p>Әзірге баға жоқ.</p> : (
        <>
          {rated.some((r) => pick(r).ratings < ENOUGH) && <p className="mb-6 border-l-2 border-gold bg-gold/10 px-5 py-3">Қорытынды жасауға ерте: әр жүйеге кемінде {ENOUGH} баға керек.</p>}
          <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            <Bars title="Барлығы" note={`Ең көбі ${keys.length * MAX}`} rows={rated} max={keys.length * MAX} value={(r) => pick(r).total} />
            {keys.map((k) => <Bars key={k} title={CRITERIA[k].name} note="20-дан" rows={rated} max={MAX} value={(r) => pick(r).criteria[k] ?? null} />)}
          </div>
        </>
      )}
    </section>
  )
}

function ByCategory({ data }: { data: Summary }) {
  const categories = [...new Set(data.tasks.map((t) => t.category))]
  const cell = (system: string, category: string) => {
    const ids = new Set(data.tasks.filter((t) => t.category === category).map((t) => t.id))
    const answers = data.answers.filter((a) => a.system === system && ids.has(a.task) && a.auto)
    const form = answers.length ? Math.round(answers.reduce((s, a) => s + (a.auto!.rhyme + a.auto!.rhythm) / 2, 0) / answers.length) : null
    const seen = averageOf(answers.flatMap((a) => a.opinions.filter((o) => o.kind === 'human')))
    return `${num(form)}${seen === null ? '' : ` / ${Math.round(seen)}`}`
  }
  return (
    <section>
      <H2>Тақырып бойынша</H2>
      <p className="-mt-3 text-ash">Түр бағасы (ұйқас пен ырғақтың ортасы, 100-ден). Адам бағасы болса, қиғаш сызықтан кейін тұр.</p>
      <Table head={['Тақырып', ...data.systems.map((s) => nameOf(s.system, data.criteria.length))]} rows={categories.map((c) => ({ key: c, cells: [CATEGORIES[c] ?? c, ...data.systems.map((s) => cell(s.system, c))] }))} />
    </section>
  )
}

function Results({ data }: { data: Summary }) {
  const { systems } = data
  const slowest = Math.max(1, ...systems.map((s) => s.seconds ?? 0))
  return (
    <div>
      {data.unavailable.map((u) => (
        <div key={u.system} role="note" className="mb-8 border-l-2 border-gold bg-gold/10 px-5 py-4">
          <p className="text-lg">{nameOf(u.system)} сыналған жоқ: сервис қол жеткізуге рұқсат бермеді.</p>
          <p className="mt-1 text-sm break-words text-ash">{u.reason}</p>
        </div>
      ))}
      <OpinionBlock title="Сарапшылардың бағасы" note="Сарапшы авторды білмей баға берді. Ең маңызды көрсеткіш осы." rows={systems} keys={data.criteria} pick={(r) => r.human} />
      <OpinionBlock title="ИИ бағасы" note="Өлеңді жазбаған басқа модель авторды білмей баға берді. Бірақ қозғалтқыштың кодын сол модель жазған, сондықтан бұл толық тәуелсіз пікір емес. Модель қазақ өлеңін бағалауда қателесуі мүмкін, сондықтан бұл адам бағасының орнын баспайды." rows={systems} keys={data.criteria} pick={(r) => r.ai} />
      <section>
        <H2>Өлшеуіш көрсеткіші</H2>
        <p className="-mt-3 mb-6 max-w-[46rem] leading-relaxed text-ash">AYTYS AI жауапты осы өлшеуішпен іріктейді, сондықтан бұл сандар оның пайдасына бейім. Мағынаны өлшемейді.</p>
        <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
          <Bars title="Ұйқас" note="100-ден" rows={systems} max={100} value={(r) => r.autoRhyme} />
          <Bars title="Ырғақ" note="100-ден" rows={systems} max={100} value={(r) => r.autoRhythm} />
          <Bars title="Дәл 11 буынды тармақ" note="4 тармақтың ішінде, орташа" rows={systems} max={4} value={(r) => r.exact} />
          <Bars title="Жауап уақыты" note="Орташа, секунд. Аз болғаны жақсы" rows={systems} max={slowest} value={(r) => r.seconds} />
        </div>
      </section>
      {systems.some((r) => r.first !== null) && (
        <section>
          <H2>Жылдамдық пен талап</H2>
          <Table
            head={['Жүйе', 'Бірінші тармақ, сек.', 'Толық шумақ, сек.', 'Медиана, сек.', 'Уәж саны', 'Модельге сұраныс', 'Тексеруден өткені']}
            rows={systems.map((r) => ({ key: r.system, cells: [nameOf(r.system, data.criteria.length), num(r.first), num(r.seconds), num(r.median), num(r.plans), num(r.calls), r.accepted === null ? '—' : `${r.accepted}%`] }))}
          />
          <p className="mt-4 text-sm text-ash">Тексеруден өткенін әр жүйе өз ережесімен анықтайды. 2.0 нұсқасының ережесі қатаңырақ: ол жауаптың дәлдігі мен есімдерді де тексереді.</p>
        </section>
      )}
      <section>
        <H2>Модельдер</H2>
        <Table
          head={['Жүйе', 'Модель', 'Жауап', 'Жауапсыз', 'Әлсіз деп белгіленген', 'Орташа сек.', 'Медиана сек.', 'Сұраныс', 'Адам бағасы', 'ИИ бағасы']}
          rows={systems.map((r) => ({ key: r.system, cells: [nameOf(r.system, data.criteria.length), r.model, r.answers, r.failed, r.system.startsWith('aytys') ? r.warned : '—', num(r.seconds), num(r.median), num(r.calls), `${num(r.human.total)} (${r.human.ratings})`, `${num(r.ai.total)} (${r.ai.ratings})`] }))}
        />
        <p className="mt-4 text-sm text-ash">Тапсырма саны: {data.tasks.length}. AYTYS AI осы модельдердің бірін қозғалтқышпен бірге қолданады.</p>
      </section>
      <ByCategory data={data} />
    </div>
  )
}

function Experts({ data }: { data: Summary }) {
  if (!data.experts.length) return <p className="text-lg">Әзірге ешкім баға берген жоқ.</p>
  const label = (name: string) => `${name}${data.experts.find((e) => e.name === name)?.kind === 'ai' ? ' (ИИ)' : ''}`
  return (
    <div>
      <H2>Әр сарапшының орташа бағасы</H2>
      <Table head={['Сарапшы', 'Баға саны', ...data.criteria.map((k) => CRITERIA[k].name), 'Барлығы']} rows={data.experts.map((e) => ({ key: e.name, cells: [label(e.name), e.ratings, ...data.criteria.map((k) => num(e.criteria[k])), num(e.total)] }))} />
      <H2>Сарапшылардың келісімі</H2>
      <p className="-mt-3 max-w-[46rem] leading-relaxed text-ash">Екеуі де бағалаған жауаптар ғана алынады. Айырма аз, байланыс 1-ге жақын болса, пікірлері бір.</p>
      {data.pairs.length === 0 ? <p className="mt-6">Салыстыру үшін кемінде екі сарапшы керек.</p> : (
        <Table head={['Бірінші', 'Екінші', 'Ортақ жауап', 'Орташа айырма', 'Байланыс (−1...1)']} rows={data.pairs.map((p) => ({ key: p.a + p.b, cells: [label(p.a), label(p.b), p.shared, num(p.difference), num(p.correlation)] }))} />
      )}
    </div>
  )
}

function Examples({ data }: { data: Summary }) {
  const [system, setSystem] = useState('aytys')
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <div className="max-w-[40rem]">
        <p className="text-lg leading-relaxed">Мұнда жауаптың авторы көрінеді. Баға беретін болсаң, алдымен бағалауды аяқта.</p>
        <button type="button" onClick={() => setOpen(true)} className="mt-6 min-h-12 rounded-full border border-gold px-7 text-gold">Мысалдарды ашу</button>
      </div>
    )
  }
  const human = data.answers.some((a) => a.opinions.some((o) => o.kind === 'human'))
  const kind = human ? 'human' : data.answers.some((a) => a.opinions.length) ? 'ai' : 'auto'
  const score = (a: Answer) => (kind === 'auto' ? a.auto && (a.auto.rhyme + a.auto.rhythm) / 2 : averageOf(a.opinions.filter((o) => o.kind === kind)))
  const ranked = data.answers.filter((a) => a.system === system && a.lines).flatMap((a) => { const s = score(a); return s === null ? [] : [{ a, s }] }).sort((x, y) => y.s - x.s)
  const max = kind === 'auto' ? 100 : data.criteria.length * MAX
  const half = Math.min(10, Math.floor(ranked.length / 2))
  const list = (title: string, items: typeof ranked) => (
    <section>
      <H2>{title}</H2>
      <div className="grid gap-x-12 gap-y-12 md:grid-cols-2">
        {items.map(({ a, s }) => {
          const task = data.tasks.find((t) => t.id === a.task)!
          return (
            <article key={a.id}>
              <p className="text-sm text-ash">{CATEGORIES[task.category] ?? task.category} · {Math.round(s)} / {max} · {num(Math.round(a.ms / 100) / 10)} сек.</p>
              <Verse lines={task.opponent} tone="milk" />
              <div className="mt-3"><Verse lines={a.lines!} tone="gold" /></div>
              {a.opinions.filter((o) => o.comment).map((o) => <p key={o.expert} className="mt-3 text-sm leading-relaxed text-ash">{o.expert}: {o.comment}</p>)}
            </article>
          )
        })}
      </div>
    </section>
  )
  return (
    <div>
      <div className="mb-8 flex flex-wrap gap-3">{data.systems.map((s) => <Pill key={s.system} on={system === s.system} onClick={() => setSystem(s.system)}>{nameOf(s.system, data.criteria.length)}</Pill>)}</div>
      <p className="mb-8 text-ash">{kind === 'human' ? 'Сарапшы бағасы бойынша.' : kind === 'ai' ? 'ИИ бағасы бойынша: адам бағасы әлі жоқ.' : 'Өлшеуіш бойынша: баға әлі жоқ.'}</p>
      {list('Ең жақсы жауаптар', ranked.slice(0, half))}
      {list('Ең нашар жауаптар', ranked.slice(-half).reverse())}
    </div>
  )
}

function History({ data, onOpen }: { data: Summary; onOpen: (id: string) => void }) {
  return (
    <div>
      <H2>Сынақтар тарихы</H2>
      <p className="-mt-3 mb-8 max-w-[46rem] leading-relaxed text-ash">Барлық сынақ бүгінгі өлшеуішпен қайта есептелді. Уақыт компьютердің жүктемесіне байланысты, сондықтан оны тек бір сынақтың ішінде салыстыр.</p>
      {data.history.map((h) => (
        <section key={h.id} className="mb-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl">{date(h.createdAt)} · {h.tasks} тапсырма</h3>
            {h.id === data.run ? <span className="text-gold">Ашық тұр</span> : <button type="button" onClick={() => onOpen(h.id)} className="min-h-11 rounded-full border border-milk/20 px-5">Ашу</button>}
          </div>
          <Table head={['Жүйе', `Адам бағасы, ${h.max}`, `ИИ бағасы, ${h.max}`, 'Ұйқас', 'Ырғақ', 'Секунд']} rows={[...h.systems.map((s) => ({ key: s.system, cells: [nameOf(s.system, h.max / MAX), num(s.human), num(s.ai), num(s.autoRhyme), num(s.autoRhythm), num(s.seconds)] })), ...h.unavailable.map((u) => ({ key: `x${u.system}`, cells: [nameOf(u.system), 'Рұқсат жоқ', '—', '—', '—', '—'] }))]} />
        </section>
      ))}
    </div>
  )
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-12 rounded-full border px-6 ${on ? 'border-gold bg-gold text-ink' : 'border-milk/20'}`}>{children}</button>
}

const TABS = { results: 'Нәтиже', rate: 'Бағалау', experts: 'Сарапшылар', examples: 'Мысалдар', history: 'Тарих' } as const

/** Модельдерді салыстыру және сарапшылардың соқыр бағасы. */
export function BenchPage() {
  const [blind, setBlind] = useState<Blind | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [state, setState] = useState<'loading' | 'off' | 'empty' | 'ready'>('loading')
  const [name, setName] = useState('')
  const [expert, setExpert] = useState('')
  const [run, setRun] = useState('')
  const [tab, setTab] = useState<keyof typeof TABS>('results')

  const load = useCallback(async () => {
    const query = run && `?run=${encodeURIComponent(run)}`
    try {
      const [a, b] = await Promise.all([fetch(`/api/bench${query}`), fetch(`/api/bench/summary${query}`)])
      if (!a.ok || !b.ok) return setState('off')
      const data = (await a.json()) as Blind
      if (!data.run) return setState('empty')
      setBlind(data)
      setSummary((await b.json()) as Summary)
      setState('ready')
    } catch {
      setState('off')
    }
  }, [run])
  useEffect(() => void load(), [load])

  return (
    <>
      <Nav />
      <main className="shell min-h-dvh pt-32 pb-24">
        <h1 className="text-[clamp(2.2rem,5vw,4.4rem)] leading-tight">Модельдерді салыстыру</h1>
        <p className="mt-4 max-w-[44rem] text-lg leading-relaxed text-ash">Барлық модель бірдей тапсырма алады. Сарапшы жауаптың кімдікі екенін көрмейді.</p>
        {state === 'off' && <p className="mt-10 text-lg">Бұл бет жабық. Оны әкімші сервер баптауында ашады.</p>}
        {state === 'empty' && <p className="mt-10 text-lg">Әзірге нәтиже жоқ. Алдымен сервер жағында салыстыруды іске қосу керек.</p>}
        {state === 'ready' && blind && summary && (
          <>
            <p className="mt-6 text-ash">Сынақ: {date(summary.createdAt)}, {summary.tasks.length} тапсырма</p>
            <div className="mt-6 mb-12 flex flex-wrap gap-3">
              {(Object.keys(TABS) as (keyof typeof TABS)[]).map((id) => <Pill key={id} on={tab === id} onClick={() => setTab(id)}>{TABS[id]}</Pill>)}
            </div>
            {tab === 'results' && <Results data={summary} />}
            {tab === 'experts' && <Experts data={summary} />}
            {tab === 'examples' && <Examples data={summary} />}
            {tab === 'history' && <History data={summary} onOpen={(id) => { setRun(id); setTab('results') }} />}
            {tab === 'rate' && (expert ? <Rate data={blind} expert={expert} onRated={load} /> : (
              <form onSubmit={(e) => { e.preventDefault(); setExpert(name.trim()) }} className="max-w-md">
                <label htmlFor="bench-expert" className="text-ash">Сарапшының аты</label>
                <input id="bench-expert" required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className="h-13 w-full border-b border-milk/20 bg-transparent text-xl outline-none focus:border-gold" />
                <p className="mt-3 text-sm leading-relaxed text-ash">Кейін жалғастыру үшін дәл осы атты қайта жаз.</p>
                <button type="submit" className="mt-6 min-h-12 rounded-full bg-gold px-7 text-ink">Бағалауды бастау</button>
              </form>
            ))}
          </>
        )}
      </main>
    </>
  )
}
