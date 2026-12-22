import { useEffect, useRef, type Ref, type KeyboardEvent } from 'react'
import { LONG_CAPTION_HINT, MAX_CAPTION_LENGTH } from '@/services/config'
import { cn } from '@/utils/cn'

interface CaptionInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  textareaRef?: Ref<HTMLTextAreaElement>
  id?: string
  label?: string
  placeholder?: string
  disabled?: boolean
  tone?: 'light' | 'dark'
  size?: 'lg' | 'md'
  className?: string
}

export default function CaptionInput({
  value,
  onChange,
  onSubmit,
  textareaRef,
  id = 'caption',
  label = '02 — Caption',
  placeholder = 'Write or paste the caption published with this photograph…',
  disabled,
  tone = 'light',
  size = 'lg',
  className,
}: CaptionInputProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null)
  const dark = tone === 'dark'

  useEffect(() => {
    const el = innerRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight, size === 'lg' ? 132 : 84)}px`
  }, [value, size])

  const setRefs = (el: HTMLTextAreaElement | null) => {
    innerRef.current = el
    if (typeof textareaRef === 'function') textareaRef(el)
    else if (textareaRef) (textareaRef as { current: HTMLTextAreaElement | null }).current = el
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && onSubmit) {
      event.preventDefault()
      onSubmit()
    }
  }

  const length = value.length
  const long = value.trim().length > LONG_CAPTION_HINT

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className={cn('label-mono', dark ? 'text-paper' : 'text-ink')}>
          {label}
        </label>
        <button
          type="button"
          onClick={() => {
            onChange('')
            innerRef.current?.focus()
          }}
          disabled={!value || disabled}
          className={cn('label-mono underline-offset-4 hover:underline disabled:opacity-35 disabled:hover:no-underline', dark ? 'text-ash' : 'text-quiet')}
        >
          Clear
        </button>
      </div>
      <textarea
        ref={setRefs}
        id={id}
        value={value}
        disabled={disabled}
        maxLength={MAX_CAPTION_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-describedby={`${id}-meta`}
        rows={size === 'lg' ? 4 : 2}
        className={cn(
          'mt-3 w-full resize-none border-0 border-b bg-transparent pb-3 font-serif outline-none transition-colors placeholder:opacity-60 focus-visible:outline-none',
          size === 'lg' ? 'text-[clamp(1.45rem,2.1vw,1.85rem)] leading-[1.2]' : 'text-[20px] leading-[1.25]',
          dark
            ? 'border-white/25 text-paper placeholder:text-ash focus:border-paper'
            : 'border-ink/25 text-ink placeholder:text-muted focus:border-ink',
        )}
      />
      <div id={`${id}-meta`} className={cn('label-mono mt-2 flex flex-wrap justify-between gap-2', dark ? 'text-ash' : 'text-quiet')}>
        <span className={cn(length >= MAX_CAPTION_LENGTH && 'text-vermilion-ink')}>
          {length} / {MAX_CAPTION_LENGTH} characters
        </span>
        {onSubmit && <span className="hidden sm:inline">Ctrl / ⌘ + Enter to analyse</span>}
      </div>
      {long && (
        <p className={cn('mt-2 text-[12.5px] leading-snug', dark ? 'text-ash' : 'text-quiet')}>
          Long caption. CLIP's text encoder reads at most 77 tokens, so the end of this caption may be truncated.
        </p>
      )}
    </div>
  )
}
