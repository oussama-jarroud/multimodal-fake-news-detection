import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap, useScrollLock } from '@/hooks/useFocusTrap'

export default function Lightbox({
  open,
  onClose,
  src,
  alt,
  caption,
  meta,
}: {
  open: boolean
  onClose: () => void
  src: string
  alt: string
  caption?: string
  meta?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, open)
  useScrollLock(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen image preview"
          className="fixed inset-0 z-[110] flex flex-col bg-ink/[0.97] text-paper"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div className="flex items-center justify-between px-5 py-4">
            <p className="label-mono text-ash">{meta ?? 'Full-screen preview'}</p>
            <button
              type="button"
              onClick={onClose}
              className="label-mono inline-flex items-center gap-2 rounded-xs border border-paper/30 px-3 py-2 hover:bg-paper hover:text-ink"
            >
              Close <X aria-hidden className="size-3.5" />
            </button>
          </div>
          <motion.div
            className="flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-10"
            initial={{ scale: 0.97, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.target === e.currentTarget && onClose()}
          >
            <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
          </motion.div>
          {caption && (
            <p className="mx-auto max-w-3xl px-6 pb-8 text-center font-serif text-[22px] italic leading-snug text-paper/90">
              “{caption}”
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
