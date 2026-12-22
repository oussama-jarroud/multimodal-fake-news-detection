import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Command, History, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router'
import { useSystem } from '@/context/SystemContext'
import { useUI } from '@/context/UIContext'
import { useFocusTrap, useScrollLock } from '@/hooks/useFocusTrap'
import { cn } from '@/utils/cn'
import { ButtonLink } from '../ui/Button'
import { NAV_LINKS } from './navLinks'
import { CONNECTION_LABEL, ConnectionDot } from './StatusIndicator'
import Wordmark from './Wordmark'

export default function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { connection } = useSystem()
  const { setPaletteOpen, setStatusOpen } = useUI()
  useFocusTrap(ref, open)
  useScrollLock(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[90] flex flex-col bg-paper text-ink"
          initial={{ clipPath: 'inset(0 0 100% 0)' }}
          animate={{ clipPath: 'inset(0 0 0% 0)' }}
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
        >
          <div className="shell flex h-16 items-center justify-between border-b border-line">
            <Wordmark className="text-[19px]" />
            <button
              type="button"
              onClick={onClose}
              className="label-mono inline-flex items-center gap-2 rounded-xs px-2 py-2 hover:bg-ink/5"
            >
              Close <X aria-hidden className="size-4" />
            </button>
          </div>
          <nav aria-label="Mobile" className="shell flex-1 overflow-y-auto py-8">
            <ul className="space-y-1">
              {NAV_LINKS.map((link, i) => (
                <motion.li
                  key={link.to}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <NavLink
                    to={link.to}
                    end={link.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-baseline gap-4 border-b border-line py-3 font-serif text-[44px] leading-none tracking-[-0.02em] sm:text-[56px]',
                        isActive ? 'italic text-ink' : 'text-ink/75',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="label-mono w-8 text-quiet">{link.index}</span>
                        <span className="flex-1">{link.label}</span>
                        {isActive && <span aria-hidden className="size-2 rounded-full bg-vermilion" />}
                      </>
                    )}
                  </NavLink>
                </motion.li>
              ))}
            </ul>
          </nav>
          <motion.div
            className="shell grid grid-cols-2 gap-2 border-t border-line py-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45 }}
          >
            <ButtonLink to="/investigate" onClick={onClose} className="col-span-2 h-12">
              Open workspace <ArrowUpRight aria-hidden className="size-4" />
            </ButtonLink>
            <ButtonLink to="/history" variant="secondary" onClick={onClose}>
              <History aria-hidden className="size-4" /> History
            </ButtonLink>
            <button
              type="button"
              onClick={() => {
                onClose()
                setStatusOpen(true)
              }}
              className="label-mono inline-flex h-10 items-center justify-center gap-2 rounded-xs border border-ink/20"
            >
              <ConnectionDot state={connection} /> {CONNECTION_LABEL[connection]}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                setPaletteOpen(true)
              }}
              className="label-mono col-span-2 inline-flex h-10 items-center justify-center gap-2 text-quiet"
            >
              <Command aria-hidden className="size-3.5" /> Command palette
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
