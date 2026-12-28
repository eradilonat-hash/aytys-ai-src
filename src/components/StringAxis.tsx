import { motion, useScroll } from 'motion/react'
import { useRef } from 'react'

/** Бөлімдерді жалғайтын екі ішек: айналдырған сайын төмен қарай тартылады. */
export function StringAxis({ className = 'h-40' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'end 0.6'] })
  return (
    <div ref={ref} aria-hidden className={`flex justify-center ${className}`}>
      <motion.div className="strings h-full origin-top" style={{ scaleY: scrollYProgress }} />
    </div>
  )
}
