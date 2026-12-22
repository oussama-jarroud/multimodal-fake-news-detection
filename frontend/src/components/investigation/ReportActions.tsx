import { Check, Columns2, Download, FilePlus2, PenLine, Printer, Save } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../ui/Button'
import Popover from '../ui/Popover'

export default function ReportActions({
  onTryAnother,
  onCompare,
  onSave,
  saved,
  saving,
  onPrint,
  onDownloadJson,
  onNew,
}: {
  onTryAnother: () => void
  onCompare: () => void
  onSave: () => void
  saved: boolean
  saving: boolean
  onPrint: () => void
  onDownloadJson: () => void
  onNew: () => void
}) {
  const [exportOpen, setExportOpen] = useState(false)
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Report actions">
      <Button variant="secondary" onClick={onTryAnother}>
        <PenLine aria-hidden className="size-4" /> Try another caption
      </Button>
      <Button variant="secondary" onClick={onCompare}>
        <Columns2 aria-hidden className="size-4" /> Compare models
      </Button>
      <Button variant={saved ? 'secondary' : 'primary'} onClick={onSave} disabled={saving}>
        {saved ? <Check aria-hidden className="size-4" /> : <Save aria-hidden className="size-4" />}
        {saved ? 'Saved' : saving ? 'Saving…' : 'Save investigation'}
      </Button>
      <div className="relative">
        <Button variant="secondary" onClick={() => setExportOpen((o) => !o)} aria-expanded={exportOpen} aria-haspopup="dialog">
          <Download aria-hidden className="size-4" /> Export report
        </Button>
        <Popover open={exportOpen} onClose={() => setExportOpen(false)} label="Export report" align="left" className="w-64 p-1.5">
          <button
            type="button"
            onClick={() => {
              setExportOpen(false)
              onPrint()
            }}
            className="flex w-full items-start gap-3 rounded-xs px-3 py-2.5 text-left hover:bg-ink/[0.05]"
          >
            <Printer aria-hidden className="mt-0.5 size-4" />
            <span>
              <span className="block text-[13.5px] font-medium">Print or save as PDF</span>
              <span className="block text-[12px] text-quiet">A4 report via the browser dialog</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExportOpen(false)
              onDownloadJson()
            }}
            className="flex w-full items-start gap-3 rounded-xs px-3 py-2.5 text-left hover:bg-ink/[0.05]"
          >
            <Download aria-hidden className="mt-0.5 size-4" />
            <span>
              <span className="block text-[13.5px] font-medium">Download JSON</span>
              <span className="block text-[12px] text-quiet">Full response and metadata</span>
            </span>
          </button>
        </Popover>
      </div>
      <Button variant="ghost" onClick={onNew}>
        <FilePlus2 aria-hidden className="size-4" /> New investigation
      </Button>
    </div>
  )
}
