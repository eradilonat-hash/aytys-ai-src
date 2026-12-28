import { motion } from 'motion/react'
import { Medallion } from './Ornament'

/** Жеңімпаздың артындағы күн шапағы мен өрнек. */
export function VictoryRays({ className = '' }: { className?: string }) {
  return (
    <motion.div aria-hidden initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} className={`pointer-events-none flex items-center justify-center ${className}`}>
      <div className="rays absolute size-[46rem] shrink-0 rounded-full" />
      <Medallion className="slow-spin absolute size-[34rem] shrink-0 text-gold/25" />
    </motion.div>
  )
}
