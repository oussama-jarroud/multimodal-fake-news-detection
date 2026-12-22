import { allExamples } from '@/services/fixtures'
import { getPhoto } from '@/data/photos'
import Dialog from '../ui/Dialog'
import ProvenanceTag from '../ui/ProvenanceTag'

export default function ExamplePicker({
  open,
  onClose,
  onSelect,
}: {
  open: boolean
  onClose: () => void
  onSelect: (photoId: string, caption: string) => void
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title="Demonstration examples"
      description={
        <span className="flex flex-wrap items-center gap-2">
          Choose a photograph and one of its captions. In demo mode these are the only pairs that can be analysed.
          <ProvenanceTag kind="fixture" />
        </span>
      }
    >
      <ul className="grid gap-x-6 gap-y-10 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
        {allExamples().map((example) => {
          const photo = getPhoto(example.photo)
          if (!photo) return null
          return (
            <li key={example.id}>
              <div className="relative aspect-[3/2] overflow-hidden bg-paper-2">
                <img src={photo.srcSm} alt={photo.alt} className="size-full object-cover" loading="lazy" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <p className="text-[15px] font-semibold tracking-[-0.01em]">{photo.title}</p>
                <p className="label-mono text-quiet">{photo.subject}</p>
              </div>
              <ul className="mt-2 border-t border-line">
                {example.captions.map((caption) => (
                  <li key={caption.id} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(example.photo, caption.text)
                        onClose()
                      }}
                      className="grid w-full grid-cols-[1.75rem_1fr] gap-2 py-2.5 text-left transition-colors hover:bg-ink/[0.04]"
                    >
                      <span className="label-mono pt-[3px] text-quiet">{caption.label}</span>
                      <span className="font-serif text-[16.5px] leading-snug">{caption.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
