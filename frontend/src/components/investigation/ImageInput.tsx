import { AnimatePresence, motion } from 'motion/react'
import { ClipboardPaste, ImagePlus, Maximize2, RefreshCw, TriangleAlert, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import type { WorkspaceImage } from '@/context/WorkspaceContext'
import { ENV } from '@/services/config'
import { cn } from '@/utils/cn'
import { formatBytes } from '@/utils/format'
import { ACCEPT_ATTRIBUTE, typeLabel } from '@/utils/image'
import Lightbox from '../ui/Lightbox'

interface ImageInputProps {
  image: Pick<WorkspaceImage, 'url' | 'name' | 'type' | 'size' | 'width' | 'height' | 'source'> | null
  alt: string
  error: string | null
  onFile: (file: File) => void
  onClear: () => void
  onPaste?: () => void
  clipboardSupported?: boolean
  caption?: string
  tone?: 'light' | 'dark'
  frameClassName?: string
}

function hasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

export default function ImageInput({
  image,
  alt,
  error,
  onFile,
  onClear,
  onPaste,
  clipboardSupported,
  caption,
  tone = 'light',
  frameClassName = 'aspect-[4/3]',
}: ImageInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const dark = tone === 'dark'
  const browse = () => inputRef.current?.click()

  const dragHandlers = {
    onDragEnter: (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth.current++
      setDragging(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      depth.current = 0
      setDragging(false)
      const file = e.dataTransfer.files?.[0]
      if (file) onFile(file)
    },
  }

  const toolButton =
    'label-mono inline-flex h-8 items-center gap-1.5 rounded-xs bg-ink/75 px-2.5 text-[10px] text-paper backdrop-blur-sm transition-colors hover:bg-ink'

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />

      {image ? (
        <div {...dragHandlers}>
          <div
            className={cn(
              'relative flex items-center justify-center overflow-hidden',
              dark ? 'bg-graphite' : 'bg-paper-2',
              frameClassName,
            )}
          >
            <img src={image.url} alt={alt} className="max-h-full max-w-full object-contain" />
            <div className="absolute right-2.5 top-2.5 flex flex-wrap justify-end gap-1.5">
              <button type="button" onClick={() => setExpanded(true)} className={toolButton}>
                <Maximize2 aria-hidden className="size-3" /> Expand
              </button>
              <button type="button" onClick={browse} className={toolButton}>
                <RefreshCw aria-hidden className="size-3" /> Replace
              </button>
              <button type="button" onClick={onClear} className={toolButton}>
                <X aria-hidden className="size-3" /> Remove
              </button>
            </div>
            <AnimatePresence>
              {dragging && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex items-center justify-center bg-ink/70 text-paper"
                >
                  <p className="font-serif text-[28px]">Release to replace</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <dl
            className={cn(
              'label-mono mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[10.5px]',
              dark ? 'text-ash' : 'text-quiet',
            )}
          >
            <div className="flex min-w-0 gap-1.5">
              <dt className="sr-only">File</dt>
              <dd className={cn('max-w-[16rem] truncate normal-case', dark ? 'text-paper' : 'text-ink')}>{image.name}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Dimensions</dt>
              <dd className={dark ? 'text-paper' : 'text-ink'}>
                {image.width && image.height ? `${image.width} × ${image.height} px` : '—'}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Size</dt>
              <dd className={dark ? 'text-paper' : 'text-ink'}>{formatBytes(image.size)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Type</dt>
              <dd className={dark ? 'text-paper' : 'text-ink'}>{typeLabel(image.type, image.name)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Source</dt>
              <dd className={dark ? 'text-paper' : 'text-ink'}>{image.source === 'upload' ? 'Your upload' : 'Demonstration'}</dd>
            </div>
          </dl>
          <Lightbox
            open={expanded}
            onClose={() => setExpanded(false)}
            src={image.url}
            alt={alt}
            caption={caption}
            meta={`${image.name} · ${image.width ?? '—'} × ${image.height ?? '—'} px`}
          />
        </div>
      ) : (
        <div
          {...dragHandlers}
          onClick={browse}
          className={cn(
            'crop-marks relative flex cursor-pointer flex-col items-center justify-center gap-5 border px-6 text-center transition-colors duration-200',
            frameClassName,
            dark
              ? dragging
                ? 'border-vermilion bg-vermilion/10 text-paper'
                : 'border-white/20 text-paper hover:border-white/45'
              : dragging
                ? 'border-vermilion bg-vermilion/[0.05] text-ink'
                : 'border-ink/20 text-ink hover:border-ink/45',
          )}
        >
          <ImagePlus aria-hidden className="size-7" strokeWidth={1.2} />
          <p className="font-serif text-[clamp(1.75rem,3vw,2.3rem)] leading-none">
            {dragging ? 'Release to load it' : 'Drop a photograph'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={browse}
              className={cn(
                'h-9 rounded-xs px-3.5 text-[13px] font-medium',
                dark ? 'bg-paper text-ink hover:bg-white' : 'bg-ink text-paper hover:bg-graphite',
              )}
            >
              Browse files
            </button>
            {onPaste && (
              <button
                type="button"
                onClick={onPaste}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-xs border px-3.5 text-[13px] font-medium',
                  dark ? 'border-white/30 hover:border-white/60' : 'border-ink/25 hover:border-ink/60',
                )}
              >
                <ClipboardPaste aria-hidden className="size-3.5" /> Paste image
              </button>
            )}
          </div>
          <p className={cn('label-mono', dark ? 'text-ash' : 'text-quiet')}>
            JPG · JPEG · PNG · WEBP — up to {ENV.maxUploadMb} MB
            {clipboardSupported !== false && <span className="block pt-1 normal-case tracking-normal">or press Ctrl+V / ⌘V anywhere on this page</span>}
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className={cn('mt-3 flex items-start gap-2 text-[13px]', dark ? 'text-[#f08a78]' : 'text-vermilion-ink')}>
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {error}
        </p>
      )}
    </div>
  )
}
