import { motion } from 'motion/react'

const rise = {
  hidden: { y: '115%' },
  shown: (i: number) => ({ y: 0, transition: { duration: 1.2, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] as const } }),
}

/** Тақырып жолдары перденің астынан көтеріледі. */
export function Heading({
  lines, as = 'h2', className = '', delay = 0,
}: { lines: string[]; as?: 'h2' | 'h3'; className?: string; delay?: number }) {
  const Tag = motion[as]
  return (
    <Tag className={className} initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.5 }}>
      {lines.map((line, i) => (
        <span key={line} className="-mb-[0.18em] block overflow-hidden pb-[0.18em]">
          <motion.span className="block" variants={rise} custom={i + delay}>
            {line}
            {i < lines.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </Tag>
  )
}
