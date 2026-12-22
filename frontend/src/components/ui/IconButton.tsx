import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'

const BASE =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-xs text-current transition-colors duration-200 hover:bg-current/[0.08] disabled:pointer-events-none disabled:opacity-35'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  size?: 'sm' | 'md'
}

export function IconButton({ icon: Icon, label, size = 'md', className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} title={label} className={cn(BASE, size === 'sm' && 'size-7', className)} {...props}>
      <Icon aria-hidden className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={1.6} />
    </button>
  )
}

export function IconLink({ icon: Icon, label, to, className }: { icon: LucideIcon; label: string; to: string; className?: string }) {
  return (
    <Link to={to} aria-label={label} title={label} className={cn(BASE, className)}>
      <Icon aria-hidden className="size-4" strokeWidth={1.6} />
    </Link>
  )
}
