import { motion } from 'motion/react'
import { Upload } from 'lucide-react'
import { useRef } from 'react'
import { PHOTOS, getPhoto } from '@/data/photos'
import type { PlaygroundUpload } from '@/hooks/usePlayground'
import { playgroundSetFor } from '@/services/fixtures'
import { cn } from '@/utils/cn'
import { formatBytes } from '@/utils/format'
import { ACCEPT_ATTRIBUTE } from '@/utils/image'
import ProvenanceTag from '../ui/ProvenanceTag'

export default function PhotoPanel({
  photoId,
  upload,
  uploadError,
  onSelectPhoto,
  onUpload,
}: {
  photoId: string | null
  upload: PlaygroundUpload | null
  uploadError: string | null
  onSelectPhoto: (id: string) => void
  onUpload: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const photo = getPhoto(photoId)
  const src = upload?.url ?? photo?.src ?? null
  const alt = upload ? `Uploaded photograph: ${upload.name}` : (photo?.alt ?? '')
  const ordered = [...PHOTOS].sort((a, b) => Number(!!playgroundSetFor(b.id)) - Number(!!playgroundSetFor(a.id)))

  return (
    <aside
      aria-label="Photograph"
      className="relative flex flex-col bg-ink text-paper transition-[top,height] duration-300 lg:sticky lg:top-[var(--nav-offset,64px)] lg:h-[calc(100svh-var(--nav-offset,64px))]"
    >
      <div className="label-mono flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3 text-ash">
        <span>
          Image · <span className="text-paper">fixed</span>
        </span>
        <span className="truncate">{upload ? upload.name : photo?.title}</span>
      </div>

      <div className="relative flex min-h-[46vw] flex-1 items-center justify-center p-4 sm:min-h-[340px] lg:min-h-0 lg:p-8">
        {src && (
          <motion.img
            key={src}
            src={src}
            alt={alt}
            className="max-h-full max-w-full object-contain"
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
        <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-2">
          {upload ? (
            <span className="label-mono text-ash">
              {upload.width} × {upload.height} px · {formatBytes(upload.size)} · your upload
            </span>
          ) : (
            <>
              <ProvenanceTag kind="synthetic" tone="dark" className="bg-ink/60" />
              {photo && <span className="label-mono text-ash">{photo.subject}</span>}
            </>
          )}
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="label-mono text-ash">Choose a photograph</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="label-mono inline-flex items-center gap-1.5 text-paper underline decoration-paper/30 underline-offset-4 hover:decoration-paper"
          >
            <Upload aria-hidden className="size-3" /> Upload
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onUpload(file)
              e.target.value = ''
            }}
          />
        </div>
        <ul className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label="Demonstration photographs">
          {ordered.map((p) => {
            const active = !upload && p.id === photoId
            const hasSet = !!playgroundSetFor(p.id)
            return (
              <li key={p.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectPhoto(p.id)}
                  aria-pressed={active}
                  aria-label={`${p.title}${hasSet ? ' — includes recorded caption variations' : ''}`}
                  title={p.title}
                  className={cn(
                    'relative block h-14 w-20 overflow-hidden rounded-[2px] outline-offset-2 transition-opacity',
                    active ? 'ring-2 ring-vermilion ring-offset-2 ring-offset-ink' : 'opacity-55 hover:opacity-100',
                  )}
                >
                  <img src={p.srcSm} alt="" className="size-full object-cover" loading="lazy" />
                  {hasSet && <span aria-hidden className="absolute right-1 top-1 size-1.5 rounded-full bg-vermilion" />}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="label-mono mt-2 flex items-center gap-1.5 text-[10px] text-ash">
          <span aria-hidden className="size-1.5 rounded-full bg-vermilion" /> Recorded facet variations available
        </p>
        {uploadError && <p className="mt-2 text-[12.5px] text-[#f08a78]">{uploadError}</p>}
      </div>
    </aside>
  )
}
