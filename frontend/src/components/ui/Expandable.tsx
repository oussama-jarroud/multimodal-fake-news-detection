import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

export default function Expandable({
  index,
  title,
  meta,
  children,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  id,
  tone = 'light',
  className,
}: {
  index?: string
  title: ReactNode
  meta?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  id?: string
  tone?: 'light' | 'dark'
  className?: string
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen)
  const open = controlledOpen ?? uncontrolled
  const contentId = useId()
  const toggle = () => {
    const next = !open
    setUncontrolled(next)
    onOpenChange?.(next)
  }

  return (
    <section id={id} className={cn('border-t', tone === 'dark' ? 'border-white/15' : 'border-ink/80', className)}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={toggle}
          className="group flex w-full items-center gap-4 py-4 text-left"
        >
          {index && <span className="label-mono w-6 shrink-0 text-quiet">{index}</span>}
          <span className="flex-1 text-[17px] font-semibold tracking-[-0.02em]">{title}</span>
          {meta && <span className="hidden sm:block">{meta}</span>}
          <span
            aria-hidden
            className="inline-flex size-7 items-center justify-center rounded-xs border border-current/20 transition-colors group-hover:border-current/50"
          >
            <Plus className={cn('size-3.5 transition-transform duration-300', open && 'rotate-45')} strokeWidth={1.8} />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={contentId}
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-7">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
