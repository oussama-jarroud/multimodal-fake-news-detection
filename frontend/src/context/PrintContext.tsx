import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import PrintReport, { type PrintJob } from '@/components/investigation/PrintReport'

interface PrintValue {
  printReport: (job: PrintJob) => void
}

const PrintContext = createContext<PrintValue | null>(null)

function waitForImages(root: HTMLElement, timeoutMs = 2000): Promise<void> {
  const pending = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete)
  if (pending.length === 0) return Promise.resolve()
  return Promise.race([
    Promise.all(
      pending.map(
        (img) =>
          new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
          }),
      ),
    ).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ])
}

export function PrintProvider({ children }: { children: ReactNode }) {
  const [job, setJob] = useState<PrintJob | null>(null)
  const root = typeof document !== 'undefined' ? document.getElementById('print-root') : null

  useEffect(() => {
    if (!job || !root) return
    let cancelled = false
    const done = () => setJob(null)
    window.addEventListener('afterprint', done, { once: true })
    void waitForImages(root).then(() => {
      if (cancelled) return
      requestAnimationFrame(() => {
        window.print()
      })
    })
    return () => {
      cancelled = true
      window.removeEventListener('afterprint', done)
    }
  }, [job, root])

  const printReport = useCallback((next: PrintJob) => setJob(next), [])
  const value = useMemo(() => ({ printReport }), [printReport])

  return (
    <PrintContext.Provider value={value}>
      {children}
      {job && root ? createPortal(<PrintReport job={job} />, root) : null}
    </PrintContext.Provider>
  )
}

export function usePrint(): PrintValue {
  const ctx = useContext(PrintContext)
  if (!ctx) throw new Error('usePrint must be used within PrintProvider')
  return ctx
}
