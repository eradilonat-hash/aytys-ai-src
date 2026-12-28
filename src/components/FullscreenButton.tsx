import { Maximize, Minimize } from 'lucide-react'
import { useFullscreen } from '../hooks/useFullscreen'

export function FullscreenButton({ className = '' }: { className?: string }) {
  const { on, toggle, supported } = useFullscreen()
  if (!supported) return null
  const label = on ? 'Толық экраннан шығу' : 'Толық экран'
  const Icon = on ? Minimize : Maximize
  return <button type="button" onClick={toggle} aria-label={label} title={label} className={`icon-btn ${className}`}><Icon className="size-5" aria-hidden /></button>
}
