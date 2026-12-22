import { motion } from 'motion/react'
import { ArrowUpRight, Command, History, Menu } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useUI } from '@/context/UIContext'
import { cn } from '@/utils/cn'
import { ButtonLink } from '../ui/Button'
import { IconButton, IconLink } from '../ui/IconButton'
import { MOD_KEY } from '../ui/Kbd'
import MobileMenu from './MobileMenu'
import { NAV_LINKS } from './navLinks'
import StatusIndicator from './StatusIndicator'
import Wordmark from './Wordmark'

const NAV_HEIGHT = 64

/** The nav inverts while a section marked data-nav-tone="dark" sits beneath it. */
function useNavTone(pathname: string): 'light' | 'dark' {
  const [tone, setTone] = useState<'light' | 'dark'>('light')
  useEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      const probe = NAV_HEIGHT / 2
      let dark = false
      document.querySelectorAll<HTMLElement>('[data-nav-tone="dark"]').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top <= probe && r.bottom >= probe) dark = true
      })
      setTone(dark ? 'dark' : 'light')
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    check()
    const timer = window.setTimeout(check, 450)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('context:page', schedule)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('context:page', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [pathname])
  return tone
}

export default function Nav() {
  const location = useLocation()
  const tone = useNavTone(location.pathname)
  const { setPaletteOpen, statusOpen } = useUI()
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const lastY = useRef(0)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const dy = y - lastY.current
      setScrolled(y > 8)
      if (y < 140) setHidden(false)
      else if (dy > 8) setHidden(true)
      else if (dy < -8) setHidden(false)
      lastY.current = y
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setHidden(false)
  }, [location.pathname])

  const concealed = hidden && !statusOpen && !menuOpen

  useEffect(() => {
    document.documentElement.style.setProperty('--nav-offset', concealed ? '0px' : `${NAV_HEIGHT}px`)
  }, [concealed])

  const dark = tone === 'dark'

  return (
    <>
      <motion.header
        initial={false}
        animate={{ y: concealed ? -NAV_HEIGHT - 2 : 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        onFocusCapture={() => setHidden(false)}
        className={cn(
          'fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,color] duration-300',
          dark ? 'text-paper' : 'text-ink',
          scrolled
            ? dark
              ? 'border-white/10 bg-ink/85 backdrop-blur-[8px]'
              : 'border-line bg-paper/88 backdrop-blur-[8px]'
            : 'border-transparent bg-transparent',
        )}
      >
        <div className="shell flex h-16 items-center gap-4">
          <Link to="/" aria-label="CONTEXT — overview" className="shrink-0 rounded-xs py-1">
            <Wordmark className="text-[19px]" />
          </Link>

          <nav aria-label="Primary" className="mx-auto hidden lg:block">
            <ul className="flex items-center gap-0.5">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      cn(
                        'relative block rounded-xs px-3.5 py-2 text-[13.5px] font-medium tracking-[-0.01em] transition-colors duration-200',
                        isActive
                          ? dark
                            ? 'text-paper'
                            : 'text-ink'
                          : dark
                            ? 'text-paper/60 hover:text-paper'
                            : 'text-quiet hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="nav-active-dot"
                            aria-hidden
                            className="absolute left-[5px] top-1/2 size-[5px] -translate-y-1/2 rounded-full bg-vermilion"
                            transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                          />
                        )}
                        {link.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <IconButton
              icon={Command}
              label={`Command palette (${MOD_KEY} K)`}
              onClick={() => setPaletteOpen(true)}
              className="hidden md:inline-flex"
            />
            <IconLink icon={History} to="/history" label="Investigation history" />
            <StatusIndicator tone={tone} />
            <ButtonLink
              to="/investigate"
              size="sm"
              variant={dark ? 'inverse' : 'primary'}
              className="ml-1.5 hidden sm:inline-flex"
            >
              Open workspace <ArrowUpRight aria-hidden className="size-3.5" />
            </ButtonLink>
            <IconButton
              icon={Menu}
              label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="lg:hidden"
            />
          </div>
        </div>
      </motion.header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
