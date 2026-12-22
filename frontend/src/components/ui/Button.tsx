import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cn } from '@/utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'inverse' | 'outline-inverse' | 'danger' | 'accent'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] select-none whitespace-nowrap transition-[background-color,color,border-color,transform,opacity,box-shadow] duration-200 ease-snap disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'rounded-xs bg-ink text-paper hover:bg-graphite active:translate-y-px',
  secondary: 'rounded-xs border border-ink/75 text-ink hover:bg-ink hover:text-paper active:translate-y-px',
  ghost: 'rounded-xs text-current hover:bg-current/[0.07]',
  quiet:
    'text-quiet underline decoration-current/30 underline-offset-[5px] hover:text-ink hover:decoration-current',
  inverse: 'rounded-xs bg-paper text-ink hover:bg-white active:translate-y-px',
  'outline-inverse': 'rounded-xs border border-paper/55 text-paper hover:bg-paper hover:text-ink active:translate-y-px',
  danger: 'rounded-xs border border-vermilion-ink/70 text-vermilion-ink hover:bg-vermilion-ink hover:text-white',
  accent: 'rounded-xs bg-vermilion text-ink hover:bg-[#ec5d45] active:translate-y-px',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[12.5px]',
  md: 'h-10 px-4 text-[13.5px]',
  lg: 'h-12 px-5 text-[15px]',
}

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(BASE, VARIANTS[variant], variant === 'quiet' ? 'h-auto px-0 text-[13.5px]' : SIZES[size], className)
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function ButtonLink({ variant = 'primary', size = 'md', className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, typeof className === 'string' ? className : undefined)} {...props} />
}
