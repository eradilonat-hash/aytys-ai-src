import { motion, type HTMLMotionProps } from 'motion/react'
import { CurtainLink } from './Curtain'

const CLASS =
  'btn-gold relative isolate inline-flex min-h-14 items-center justify-center gap-3 overflow-hidden whitespace-nowrap rounded-full bg-gold px-8 text-lg font-medium text-ink shadow-[0_18px_50px_-18px_rgb(214_179_106/.65),inset_0_1px_0_rgb(255_255_255/.45)] transition-[background-color,box-shadow,opacity,scale] duration-500 hover:bg-gold-lit hover:shadow-[0_22px_70px_-16px_rgb(214_179_106/.9),inset_0_1px_0_rgb(255_255_255/.6)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40'

const Glint = () => (
  <span aria-hidden className="glint absolute inset-y-0 left-0 -z-10 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
)

export function GoldButton({ children, className = '', ...props }: HTMLMotionProps<'button'> & { children: React.ReactNode }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.96 }} {...props} className={`${CLASS} ${className}`}>
      <Glint />
      {children}
    </motion.button>
  )
}

/** Аренаға немесе басқа бетке апаратын алтын батырма. */
export function GoldLink({ to, children, className = '' }: { to: string; children: React.ReactNode; className?: string }) {
  return (
    <CurtainLink to={to} className={`${CLASS} ${className}`}>
      <Glint />
      {children}
    </CurtainLink>
  )
}
