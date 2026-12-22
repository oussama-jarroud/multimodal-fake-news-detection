import { RefreshCw } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useSystem, type ConnectionState } from '@/context/SystemContext'
import { useUI } from '@/context/UIContext'
import { DEFAULT_SETTINGS, ENV } from '@/services/config'
import { cn } from '@/utils/cn'
import { formatTime } from '@/utils/format'
import { Button } from '../ui/Button'
import Popover from '../ui/Popover'
import SegmentedControl from '../ui/SegmentedControl'

export const CONNECTION_LABEL: Record<ConnectionState, string> = {
  demo: 'Demo mode',
  checking: 'Connecting',
  connected: 'Model connected',
  unavailable: 'Server unavailable',
}

export function ConnectionDot({ state, className }: { state: ConnectionState; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-[7px] shrink-0 rounded-full',
        state === 'demo' && 'hatch border border-current',
        state === 'checking' && 'animate-pulse bg-muted',
        state === 'connected' && 'bg-forest shadow-[0_0_0_3px_rgba(39,99,77,0.18)]',
        state === 'unavailable' && 'bg-vermilion shadow-[0_0_0_3px_rgba(229,75,50,0.18)]',
        className,
      )}
    />
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-0">
      <dt className="label-mono text-quiet">{label}</dt>
      <dd className="min-w-0 truncate text-right font-mono text-[12px]">{children}</dd>
    </div>
  )
}

export function StatusPanelBody() {
  const { settings, connection, probe, setMode, setApiBaseUrl, reset, checkConnection } = useSystem()
  const [url, setUrl] = useState(settings.apiBaseUrl)
  const [urlError, setUrlError] = useState<string | null>(null)
  useEffect(() => setUrl(settings.apiBaseUrl), [settings.apiBaseUrl])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!/^https?:\/\/[^\s]+$/i.test(url.trim())) {
      setUrlError('Enter a full URL, for example http://localhost:8000')
      return
    }
    setUrlError(null)
    setApiBaseUrl(url)
  }

  const reachability =
    probe.lastChecked === null ? 'Not checked' : probe.checking ? 'Checking…' : probe.reachable ? 'Healthy' : 'Unreachable'

  return (
    <div className="space-y-5 p-5">
      <div>
        <p className="label-mono mb-2 text-quiet">Inference mode</p>
        <SegmentedControl
          label="Inference mode"
          value={settings.mode}
          onChange={setMode}
          options={[
            { value: 'demo', label: 'Demo fixtures' },
            { value: 'live', label: 'Live model server' },
          ]}
        />
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-quiet">
          {settings.mode === 'demo'
            ? 'No backend is needed. Only demonstration examples can be analysed, and their predictions are explicit fixture values, not model outputs.'
            : 'Every analysis is sent to the model server. If a request fails, the error is shown and no demonstration data is used instead.'}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="api-base-url" className="label-mono block text-quiet">
          API base URL
        </label>
        <div className="flex gap-2">
          <input
            id="api-base-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            spellCheck={false}
            className="h-9 min-w-0 flex-1 rounded-xs border border-line bg-white/60 px-2.5 font-mono text-[12px] outline-none focus-visible:border-ink"
          />
          <Button type="submit" size="sm" variant="secondary" className="h-9">
            Apply
          </Button>
        </div>
        {urlError && <p className="text-[12px] text-vermilion-ink">{urlError}</p>}
      </form>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="label-mono text-quiet">Model server</p>
          <button
            type="button"
            onClick={() => void checkConnection()}
            disabled={probe.checking}
            className="label-mono inline-flex items-center gap-1.5 text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink disabled:opacity-50"
          >
            <RefreshCw aria-hidden className={cn('size-3', probe.checking && 'animate-spin')} />
            Test connection
          </button>
        </div>
        <dl>
          <Row label="Status">
            <span className="inline-flex items-center gap-2">
              <ConnectionDot state={connection === 'demo' ? (probe.reachable ? 'connected' : probe.lastChecked ? 'unavailable' : 'demo') : connection} />
              {connection === 'demo' ? `${reachability} (demo active)` : CONNECTION_LABEL[connection]}
            </span>
          </Row>
          <Row label="Latency">{probe.latencyMs != null ? `${probe.latencyMs} ms` : '—'}</Row>
          <Row label="Last check">{probe.lastChecked ? formatTime(probe.lastChecked) : '—'}</Row>
          {probe.health && (
            <>
              <Row label="Health">{probe.health.status}</Row>
              <Row label="Model loaded">
                {probe.health.model_loaded === null ? 'not reported' : probe.health.model_loaded ? 'yes' : 'no'}
              </Row>
              {probe.health.version && <Row label="Version">{probe.health.version}</Row>}
              {probe.health.device && <Row label="Device">{probe.health.device}</Row>}
            </>
          )}
          {probe.models && probe.models.models.length > 0 && (
            <Row label="Models">
              {probe.models.models.map((m) => (m.name === probe.models?.primary_model ? `${m.name}*` : m.name)).join(', ')}
            </Row>
          )}
        </dl>
        {probe.error && <p className="mt-2 text-[12px] leading-snug text-vermilion-ink">{probe.error}</p>}
      </div>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <p className="font-mono text-[10.5px] leading-relaxed text-quiet">
          ENV · VITE_DEMO_MODE={String(ENV.demoMode)}
          <br />
          VITE_API_BASE_URL={DEFAULT_SETTINGS.apiBaseUrl}
        </p>
        <Button variant="quiet" onClick={reset}>
          Reset
        </Button>
      </div>
    </div>
  )
}

export default function StatusIndicator({ tone }: { tone: 'light' | 'dark' }) {
  const { connection } = useSystem()
  const { statusOpen, setStatusOpen } = useUI()
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={statusOpen}
        aria-controls="status-panel"
        onClick={() => setStatusOpen(!statusOpen)}
        className={cn(
          'label-mono inline-flex h-8 items-center gap-2 rounded-xs border px-2.5 text-[10.5px] transition-colors',
          tone === 'dark' ? 'border-white/15 hover:border-white/40' : 'border-ink/15 hover:border-ink/40',
        )}
      >
        <ConnectionDot state={connection} />
        <span className="hidden xl:inline">{CONNECTION_LABEL[connection]}</span>
        <span className="sr-only xl:hidden">System status: {CONNECTION_LABEL[connection]}</span>
      </button>
      <Popover
        id="status-panel"
        label="System status"
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        className="fixed inset-x-3 top-16 max-h-[calc(100svh-5rem)] overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-[400px]"
      >
        <div className="flex items-center justify-between border-b border-line px-5 pb-3 pt-4">
          <p className="font-serif text-[26px] leading-none">System status</p>
          <p className="label-mono inline-flex items-center gap-2 text-quiet">
            <ConnectionDot state={connection} /> {CONNECTION_LABEL[connection]}
          </p>
        </div>
        <StatusPanelBody />
      </Popover>
    </div>
  )
}
