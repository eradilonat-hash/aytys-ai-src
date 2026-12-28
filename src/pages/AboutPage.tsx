import { Heading } from '../components/Heading'
import { Nav } from '../components/Nav'
import { Medallion } from '../components/Ornament'
import { LEVELS, type Level } from '../data/verses'
import { CRITERIA, CRITERION_KEYS } from '../engine/aytys-judge.service'
import { Duel } from '../sections/Duel'
import { Footer } from '../sections/Footer'
import { useAqynMode } from '../services/aqyn'

const H2 = 'text-[clamp(2.1rem,4.4vw,4rem)] leading-[1.05] tracking-[-0.02em]'

export function AboutPage() {
  const mode = useAqynMode()
  const isDemo = mode === null || mode === 'demo'
  return (
    <>
      <Nav />
      <main>
        <section className="relative overflow-hidden pt-36 pb-16 md:pt-52 md:pb-24">
          <Medallion className="slow-spin absolute -top-40 -right-60 size-[52rem] text-gold/[0.1]" />
          <div className="shell relative">
            <h1 className="max-w-[16ch] text-[clamp(2.6rem,7vw,6.6rem)] leading-[1.02] tracking-[-0.025em]">Айтыс өнері жаңа қарсылас тапты</h1>
            <p className="mt-8 max-w-[42rem] text-lg leading-relaxed text-milk/80 md:text-xl">
              Айтыс — екі ақынның домбырамен бетпе-бет отырып, өлеңді табан астында шығарып жарысуы. 2015 жылы ол ЮНЕСКО-ның адамзаттың материалдық емес мәдени мұрасы тізіміне енді. AYTYS AI осы өнерді кез келген адам кез келген уақытта сынап көретін аренаға айналдырады.
            </p>
          </div>
        </section>

        <Duel />

        <section className="bg-graphite py-24 md:py-32">
          <div className="shell grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-20">
            <div>
              <Heading lines={['Төреші —', 'алгоритм']} className={H2} />
              <p className="mt-6 max-w-[30rem] text-lg leading-relaxed text-ash">
                Әр шумақ бес өлшеммен бағаланады, әрқайсысы 20 ұпайдан. Екі жаққа талап бірдей. Көп раунд алған жақ жеңеді, раунд саны тең болса, жалпы ұпай шешеді. Ұстаз бағаны өз қолымен өзгерте алады.
              </p>
              <dl className="mt-8 max-w-[26rem]">
                {(Object.keys(LEVELS) as Level[]).map((id) => (
                  <div key={id} className="flex justify-between gap-6 border-t border-milk/10 py-3">
                    <dt>{LEVELS[id].name}</dt>
                    <dd className="text-ash">{LEVELS[id].note}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <dl className="grid content-start gap-x-12 gap-y-10 sm:grid-cols-2">
              {CRITERION_KEYS.map((key) => (
                <div key={key}>
                  <dt className="font-display text-3xl text-gold">{CRITERIA[key].name}</dt>
                  <dd className="mt-3 text-lg leading-relaxed text-milk/75">{CRITERIA[key].how}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="shell py-24 md:py-32">
          <Heading lines={['Қазір не жұмыс істейді']} className={H2} />
          <div className="mt-8 grid gap-10 text-lg leading-relaxed text-milk/80 md:grid-cols-2 md:gap-16">
            <p>
              {isDemo
                ? 'Арена, раундтар, баға мен тарих толық жұмыс істейді. Ақынның шумақтары әзірге алдын ала жазылған: жүйе тақырып пен мәнерге сай шумақты таңдайды.'
                : 'Арена, раундтар, баға мен тарих толық жұмыс істейді. Ақынның шумақтарын тілдік модель шығарады.'}
            </p>
            <p>
              Өлшеуіш буын мен ұйқасты дыбыстық ережемен есептейді, бірақ қателесуі мүмкін. Мағына, тапқырлық және жауаптың дәлдігін мүмкіндік болса тілдік модель бағалайды, әйтпесе олар сөздік белгілерден шамаланады. Шумақты дауыстап айтуға болады, оны браузер таниды. Ақынның шумағы қазақша дауыс бар құрылғыда ғана дауысталады, қалғанында мәтінмен шығады.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
