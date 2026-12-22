import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap, useScrollLock } from '@/hooks/useFocusTrap'
import { cn } from '@/utils/cn'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  tone?: 'light' | 'dark'
  hideHeader?: boolean
  initialFocus?: RefObject<HTMLElement | null>
  placement?: 'center' | 'top'
  panelClassName?: string
}

const SIZES = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-6xl' }

export default function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
  tone = 'light',
  hideHeader = false,
  initialFocus,
  placement = 'center',
  panelClassName,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descId = useId()
  useFocusTrap(panelRef, open, initialFocus)
  useScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 z-[100] flex justify-center p-3 sm:p-6',
            placement === 'center' ? 'items-center' : 'items-start pt-[12vh]',
          )}
        >
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-ink/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative flex max-h-[calc(100svh-1.5rem)] w-full flex-col overflow-hidden rounded-sm border shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)] outline-none sm:max-h-[calc(100svh-3rem)]',
              tone === 'dark' ? 'border-white/10 bg-ink text-paper' : 'border-line bg-paper text-ink',
              SIZES[size],
              panelClassName,
            )}
          >
            {hideHeader ? (
              <h2 id={titleId} className="sr-only">
                {title}
              </h2>
            ) : (
              <header
                className={cn(
                  'flex items-start justify-between gap-6 border-b px-5 py-4 sm:px-6',
                  tone === 'dark' ? 'border-white/10' : 'border-line',
                )}
              >
                <div className="min-w-0">
                  <h2 id={titleId} className="font-serif text-[28px] leading-[1.05] tracking-[-0.01em]">
                    {title}
                  </h2>
                  {description && (
                    <div id={descId} className={cn('mt-1.5 text-[13px]', tone === 'dark' ? 'text-ash' : 'text-quiet')}>
                      {description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="-mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xs hover:bg-current/[0.08]"
                >
                  <X aria-hidden className="size-4" strokeWidth={1.6} />
                </button>
              </header>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
