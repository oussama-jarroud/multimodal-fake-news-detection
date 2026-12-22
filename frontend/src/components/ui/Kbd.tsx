import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export default function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-current/25 px-1 font-mono text-[10.5px] leading-none opacity-80',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
export const MOD_KEY = isMac ? '⌘' : 'Ctrl'
