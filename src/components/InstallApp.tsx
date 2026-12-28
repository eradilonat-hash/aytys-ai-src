import { Smartphone, WifiOff } from 'lucide-react'
import { install, isApple, isInstalled, useInstall, useOnline } from '../lib/pwa'

/** Орнату ұсынысы: браузер мүмкіндік берсе — батырма, iPhone-да — қысқа нұсқау. */
export function InstallApp({ className = '' }: { className?: string }) {
  const ready = useInstall()
  const online = useOnline()
  return (
    <div className={className}>
      {!online && <p role="status" className="mb-3 flex items-center gap-2 text-gold-lit"><WifiOff className="size-5" aria-hidden /> Желісіз режим: ақын дайын шумақтармен жауап береді.</p>}
      {ready ? (
        <button type="button" onClick={() => void install()} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-gold px-6 text-gold-lit transition-colors hover:bg-gold hover:text-ink"><Smartphone className="size-5" aria-hidden /> Қосымша етіп орнату</button>
      ) : isApple() && !isInstalled() && /^https/.test(location.protocol) ? (
        <p className="text-sm leading-relaxed text-ash">Орнату үшін Safari-дегі «Бөлісу» батырмасын басып, «Басты экранға қосу» тармағын таңда.</p>
      ) : null}
    </div>
  )
}
