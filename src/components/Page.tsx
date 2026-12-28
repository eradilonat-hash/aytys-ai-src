import type { ReactNode } from 'react'
import { Footer } from '../sections/Footer'
import { Heading } from './Heading'
import { Nav } from './Nav'
import { Medallion, OrnamentBand } from './Ornament'

/** Ішкі беттердің ортақ қаңқасы: тақырып, өрнек жолағы, төменгі бөлім. */
export function Page({ id, title, lead, children }: { id: string; title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <>
      <Nav />
      <main className="relative overflow-hidden pt-28 pb-20 md:pt-36">
        <Medallion className="slow-spin absolute -top-52 -right-72 size-[52rem] text-gold/[0.08]" />
        <div className="shell relative">
          <h1 className="sr-only">{title}</h1>
          <div aria-hidden><Heading as="h2" lines={[title]} className="text-[clamp(2.4rem,7vw,5.6rem)] leading-[1.02] tracking-[-0.025em]" /></div>
          <div className="mt-5 max-w-3xl text-lg leading-relaxed text-milk/80">{lead}</div>
        </div>
        <OrnamentBand id={`${id}-band`} className="relative mt-8 mb-10 text-gold/35 md:mb-14" />
        <div className="shell relative">{children}</div>
      </main>
      <Footer />
    </>
  )
}
export const CARD = 'rounded-3xl border border-milk/12 bg-graphite p-5 md:p-8'
