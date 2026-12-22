import { motion, useInView, useReducedMotion } from 'motion/react'
import { useRef, type ElementType, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const
export const EASE_CINEMATIC = [0.16, 1, 0.3, 1] as const

interface MaskedLinesProps {
  lines: ReactNode[]
  as?: ElementType
  className?: string
  lineClassName?: string | ((index: number) => string)
  delay?: number
  stagger?: number
  duration?: number
  trigger?: 'mount' | 'inView'
  label?: string
}

/** Editorial text reveal: each line rises out of its own mask. */
export function MaskedLines({
  lines,
  as: Tag = 'div',
  className,
  lineClassName,
  delay = 0,
  stagger = 0.09,
  duration = 0.85,
  trigger = 'inView',
  label,
}: MaskedLinesProps) {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const reduce = useReducedMotion()
  const show = trigger === 'mount' || inView
  const lc = (i: number) => (typeof lineClassName === 'function' ? lineClassName(i) : lineClassName)

  return (
    <Tag ref={ref} className={className} aria-label={label}>
      {lines.map((line, i) => (
        <span key={i} aria-hidden={label ? true : undefined} className="block overflow-hidden pb-[0.12em] pr-[0.06em] -mb-[0.12em]">
          {reduce ? (
            <span className={cn('block', lc(i))}>{line}</span>
          ) : (
            <motion.span
              className={cn('block will-change-transform', lc(i))}
              initial={{ y: '112%' }}
              animate={show ? { y: '0%' } : { y: '112%' }}
              transition={{ duration, ease: EASE_CINEMATIC, delay: delay + i * stagger }}
            >
              {line}
            </motion.span>
          )}
        </span>
      ))}
    </Tag>
  )
}

/** Fades and lifts content once when it enters the viewport. */
export function FadeIn({
  children,
  className,
  delay = 0,
  y = 18,
  duration = 0.6,
  as = 'div',
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
  duration?: number
  as?: 'div' | 'section' | 'li' | 'figure' | 'article' | 'p'
}) {
  const reduce = useReducedMotion()
  const Component = motion[as]
  return (
    <Component
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration, ease: EASE_EDITORIAL, delay }}
    >
      {children}
    </Component>
  )
}
