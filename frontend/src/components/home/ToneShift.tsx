import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef, type ReactNode } from 'react'

/** A section whose background and text colour interpolate as it enters the viewport. */
export default function ToneShift({
  from,
  to,
  children,
  className,
  dark,
  id,
  labelledBy,
}: {
  from: [string, string]
  to: [string, string]
  children: ReactNode
  className?: string
  dark?: boolean
  id?: string
  labelledBy?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.3'] })
  const backgroundColor = useTransform(scrollYProgress, [0, 1], [from[0], to[0]])
  const color = useTransform(scrollYProgress, [0, 1], [from[1], to[1]])
  return (
    <motion.section
      ref={ref}
      id={id}
      aria-labelledby={labelledBy}
      data-nav-tone={dark ? 'dark' : undefined}
      style={reduce ? { backgroundColor: to[0], color: to[1] } : { backgroundColor, color }}
      className={className}
    >
      {children}
    </motion.section>
  )
}
