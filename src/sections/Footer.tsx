import { CurtainLink } from '../components/Curtain'
import { GoldLink } from '../components/GoldButton'
import { Heading } from '../components/Heading'
import { Mark } from '../components/Mark'
import { OrnamentBand } from '../components/Ornament'
import { SoundWaves } from '../components/SoundWaves'
import { useAqynMode } from '../services/aqyn'

export function Footer() {
  const mode = useAqynMode()
  const live = mode !== null && mode !== 'demo'
  return (
    <footer className="relative overflow-hidden">
      <div className="relative py-28 text-center md:py-44">
        <SoundWaves className="absolute inset-0 h-full w-full" lines={5} />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_50%_50%,color-mix(in_srgb,var(--color-ink)_75%,transparent),transparent)]" />
        <div className="shell relative">
          <Heading lines={['Кезек сенде, ақын']} className="text-[clamp(2.6rem,8.4vw,8rem)] leading-none tracking-[-0.025em]" />
          <GoldLink to="/arena" className="mt-10 !min-h-16 !px-10 !text-xl md:mt-14">АЙТЫСТЫ БАСТАУ</GoldLink>
        </div>
      </div>
      <OrnamentBand id="footer-band" className="text-gold/40" />
      <div className="shell flex flex-col gap-6 py-10 text-ash md:flex-row md:items-center md:justify-between">
        <span className="flex items-center gap-2.5 text-gold">
          <Mark />
          <span className="font-display text-xl font-bold text-milk">AYTYS AI</span>
        </span>
        <p className="max-w-[34rem] text-[0.95rem] leading-relaxed">
          {live
            ? 'Ақынның шумақтарын тілдік модель шығарады. Рейтинг шартты түрде есептеледі.'
            : 'Бұл — демо нұсқа. Ақынның жауаптары алдын ала жазылған, рейтинг шартты түрде есептеледі.'}
        </p>
        <nav aria-label="Төменгі мәзір" className="flex flex-wrap gap-x-6">
          <CurtainLink to="/arena" className="flex min-h-11 items-center transition-colors duration-300 hover:text-gold-lit">Айтыс аренасы</CurtainLink>
          <CurtainLink to="/library" className="flex min-h-11 items-center transition-colors duration-300 hover:text-gold-lit">Кітапхана</CurtainLink>
          <CurtainLink to="/school" className="flex min-h-11 items-center transition-colors duration-300 hover:text-gold-lit">Ақын мектебі</CurtainLink>
          <CurtainLink to="/about" className="flex min-h-11 items-center transition-colors duration-300 hover:text-gold-lit">Жоба туралы</CurtainLink>
        </nav>
      </div>
    </footer>
  )
}
