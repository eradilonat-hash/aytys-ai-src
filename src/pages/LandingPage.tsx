import { Nav } from '../components/Nav'
import { Demo } from '../sections/Demo'
import { Footer } from '../sections/Footer'
import { Hero } from '../sections/Hero'
import { Modes } from '../sections/Modes'
import { Steps } from '../sections/Steps'

export function LandingPage() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Demo />
        <Steps />
        <Modes />
      </main>
      <Footer />
    </>
  )
}
