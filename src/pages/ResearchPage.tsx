import { motion } from 'motion/react'
import { Nav } from '../components/Nav'
import data from '../data/research.json'
import { Footer } from '../sections/Footer'

const NAMES: Record<string, { name: string; note: string; tone: string }> = {
  local: { name: 'Модель өзі ғана', note: 'Қозғалтқышсыз, бір сұрау', tone: 'bg-ash' },
  'aytys-old': { name: 'AYTYS Engine 1', note: 'Буын мен ұйқасты түзетеді', tone: 'bg-gold-deep' },
  aytys: { name: 'AYTYS Engine 2', note: 'Алдымен уәж, сосын өлең', tone: 'bg-gold' },
}
const CRITERIA: Record<string, string> = { rhyme: 'Ұйқас', rhythm: 'Буын және ырғақ', meaning: 'Мағына', wit: 'Тапқырлық', naturalness: 'Тілдің табиғилығы', answer: 'Жауаптың дәлдігі' }
const KINDS: Record<string, string> = { mind: 'Ой сайысы', humour: 'Әзіл', philosophy: 'Философия', accuracy: 'Тарихи дәлдік', context: 'Әңгіме желісі', twist: 'Тосын жүріс' }
const number = (n: number | null) => (n === null ? '—' : String(n).replace('.', ','))
const signed = (n: number) => `${n > 0 ? '+' : ''}${number(n)}`

type System = (typeof data.systems)[number]

/** Кесте: әр жолдағы ең жоғары мән алтынмен белгіленеді. */
function Table({ caption, rows, lowest = false }: { caption: string; rows: { label: string; note?: string; value: (s: System) => number | null; lowest?: boolean }[]; lowest?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left">
        <caption className="pb-4 text-left font-display text-3xl">{caption}</caption>
        <thead><tr className="border-b border-milk/20 text-ash"><th scope="col" className="py-3 pr-4 font-normal"><span className="sr-only">Көрсеткіш</span></th>{data.systems.map((s) => <th key={s.system} scope="col" className="py-3 pr-4 font-normal">{NAMES[s.system].name}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => {
            const values = data.systems.map((s) => row.value(s))
            const best = (row.lowest ?? lowest ? Math.min : Math.max)(...values.filter((v) => v !== null))
            return (
              <tr key={row.label} className="border-b border-milk/10">
                <th scope="row" className="py-3 pr-4 font-normal">{row.label}{row.note && <span className="block text-sm text-ash">{row.note}</span>}</th>
                {values.map((v, i) => <td key={data.systems[i].system} className={`py-3 pr-4 text-xl tabular-nums ${v === best ? 'text-gold-lit' : 'text-milk/75'}`}>{number(v)}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function ResearchPage() {
  const [engine, version] = data.comparisons
  const plain = data.systems[0]
  const sure = (c: typeof engine) => c.low > 0
  return (
    <>
      <Nav />
      <main className="shell pt-28 pb-20 md:pt-36">
        <h1 className="max-w-[18ch] text-[clamp(2.4rem,6.4vw,5.4rem)] leading-[1.03] tracking-[-0.025em]">Қозғалтқыш ақынды жақсарта ма?</h1>
        <p className="mt-7 max-w-[46rem] text-lg leading-relaxed text-milk/85 md:text-xl">
          Бір компьютердегі бір тілдік модельге бірдей {data.tasks} тапсырма берілді: алдымен өзіне ғана, сосын AYTYS Engine арқылы. Барлығы {data.answers} шумақ шықты. Шумақтар аты жасырылып, араластырылып бағаланды.
        </p>

        <section aria-label="Жалпы ұпай" className="mt-14">
          <h2 className="text-3xl">Жалпы ұпай, {data.max}-дан</h2>
          <div className="mt-6 space-y-6">
            {data.systems.map((s, i) => (
              <div key={s.system}>
                <div className="flex items-baseline justify-between gap-4"><p className="text-lg">{NAMES[s.system].name} <span className="text-ash max-sm:block">{NAMES[s.system].note}</span></p><p className="font-display text-3xl tabular-nums">{number(s.total)}</p></div>
                <div className="mt-2 h-3 rounded-r-[4px] bg-milk/8"><motion.div className={`h-full origin-left rounded-r-[4px] ${NAMES[s.system].tone}`} style={{ width: `${((s.total ?? 0) / data.max) * 100}%` }} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Қорытынды" className="mt-14 grid gap-8 border-y border-milk/15 py-10 text-lg leading-relaxed md:grid-cols-2 md:gap-14">
          <p><span className="font-display text-4xl text-gold-lit tabular-nums">{signed(engine.gap)}</span> ұпай: 2-нұсқа мен модельдің өзінің айырмасы. 95% аралығы {signed(engine.low)} … {signed(engine.high)}. {engine.better} тапсырмада қозғалтқыш жақсы, {engine.worse} тапсырмада нашар шықты. {sure(engine) ? 'Аралық нөлден жоғары, айырма осы тапсырмаларда тұрақты.' : 'Аралықта нөл бар, сондықтан бұл әлі болжам ғана.'}</p>
          <p><span className="font-display text-4xl text-gold-lit tabular-nums">{signed(version.gap)}</span> ұпай: 2-нұсқа мен 1-нұсқаның айырмасы. 95% аралығы {signed(version.low)} … {signed(version.high)}. Есесіне 2-нұсқа баяуырақ: бір шумаққа орташа {number(data.systems[2].seconds)} секунд кетеді, модельдің өзі {number(plain.seconds)} секундта жазады.</p>
        </section>

        <div className="mt-14 space-y-14">
          <Table caption="Алты өлшем, әрқайсысы 20-дан" rows={Object.entries(CRITERIA).map(([key, label]) => ({ label, value: (s) => (s.criteria as Record<string, number | null>)[key] }))} />
          <Table caption="Өлшеуішпен саналғаны" rows={[
            { label: 'Ұйқас, 100-ден', value: (s) => s.rhyme }, { label: 'Ырғақ, 100-ден', value: (s) => s.rhythm }, { label: '11 буынға дәл түскен тармақ, 4-тен', value: (s) => s.exact },
            { label: 'Бір шумаққа кеткен уақыт, секунд', note: 'Аз болғаны жақсы', value: (s) => s.seconds, lowest: true },
          ]} />
          <Table caption="Тапсырма түрлері, жалпы ұпай" rows={Object.entries(KINDS).map(([key, label]) => ({ label: `${label} (${(data.categories as Record<string, number>)[key]})`, value: (s) => (s.categories as Record<string, number>)[key] }))} />
        </div>

        <section className="mt-16 max-w-[52rem]">
          <h2 className="text-3xl">Бұл нәтижеге қаншалық сенуге болады</h2>
          <ul className="mt-6 space-y-4 text-lg leading-relaxed text-milk/85">
            <li>Бағаны Claude Opus 5.6 тілдік моделі қойды. Ол авторларды көрген жоқ, бірақ қозғалтқыш пен тапсырмаларды да сол жазған. Сондықтан бұл тәуелсіз сараптама емес.</li>
            <li>{data.humanRatings ? `Адамдар қойған баға саны: ${data.humanRatings}. Ол ИИ бағасымен араластырылмайды.` : 'Кәсіби ақындар мен ұстаздар әлі баға қойған жоқ. Олардың бағасы ИИ бағасымен араластырылмайды.'}</li>
            <li>Екі тапсырманың (twist-1, twist-4) кей жауабы бағаға дейін атымен көрініп қалған. Оларды алып тастағанда да қорытынды өзгермейді.</li>
            <li>Тек бір жергілікті модель (Soz, 4 миллиард параметр) тексерілді. GPT, Claude, Gemini секілді ірі модельдермен салыстыру жүргізілген жоқ.</li>
            <li>Уақыт бір ноутбукте өлшенді, тест кезінде ол батареямен де, басқа жұмыспен де жүрді. Секундтар шамамен алынғаны жөн.</li>
          </ul>
        </section>
      </main>
      <Footer />
    </>
  )
}
