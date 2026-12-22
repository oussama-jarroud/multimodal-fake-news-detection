import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect } from 'react'
import { useLocation, useNavigation, useOutlet } from 'react-router'
import { useUI } from '@/context/UIContext'
import CommandPalette from './CommandPalette'
import Footer from './Footer'
import Nav from './Nav'

function RouteProgress({ active }: { active: boolean }) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          aria-hidden
          className="fixed inset-x-0 top-0 z-[80] h-[2px] origin-left bg-vermilion"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 0.85, transition: { duration: 2.4, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ scaleX: 1, opacity: 0, transition: { duration: 0.25 } }}
        />
      )}
    </AnimatePresence>
  )
}

function scrollToHash(hash: string) {
  if (!hash) return false
  const el = document.getElementById(decodeURIComponent(hash.slice(1)))
  if (!el) return false
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  return true
}

export default function RootLayout() {
  const location = useLocation()
  const outlet = useOutlet()
  const navigation = useNavigation()
  const { paletteOpen, setPaletteOpen } = useUI()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(!paletteOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, setPaletteOpen])

  // Same-page hash navigation (e.g. from the command palette).
  useEffect(() => {
    if (location.hash) window.setTimeout(() => scrollToHash(location.hash), 60)
  }, [location.hash, location.key])

  return (
    <MotionConfig reducedMotion="user">
      <div className="paper-grain min-h-screen">
        <a
          href="#main"
          className="fixed left-3 top-3 z-[120] -translate-y-24 rounded-xs bg-ink px-3 py-2 text-[13px] text-paper focus:translate-y-0"
        >
          Skip to content
        </a>
        <RouteProgress active={navigation.state === 'loading'} />
        <Nav />
        <AnimatePresence
          mode="wait"
          initial={false}
          onExitComplete={() => {
            if (!scrollToHash(window.location.hash)) window.scrollTo(0, 0)
          }}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.18, ease: 'easeIn' } }}
            onAnimationComplete={() => window.dispatchEvent(new Event('context:page'))}
          >
            <main id="main" tabIndex={-1} className="outline-none">
              {outlet}
            </main>
            <Footer />
          </motion.div>
        </AnimatePresence>
        <CommandPalette />
      </div>
    </MotionConfig>
  )
}
