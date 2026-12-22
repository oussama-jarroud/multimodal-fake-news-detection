import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSystem } from '@/context/SystemContext'
import { toApiError } from '@/services/api'
import { fetchResearch, loadLocalResearch, loadPreviewResearch } from '@/services/research'
import type { ResearchBundle } from '@/types/research'

interface ResearchState {
  bundle: ResearchBundle | null
  status: 'loading' | 'ready' | 'error'
  error: string | null
  warnings: string[]
  apiFailed: boolean
}

/**
 * Demo mode reads the local verified results file. Live mode requests
 * GET /api/research/results; if that fails the page says so explicitly and
 * offers the local file instead of switching silently.
 */
export function useResearchData() {
  const { settings } = useSystem()
  const [useLocal, setUseLocal] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<ResearchState>({
    bundle: null,
    status: 'loading',
    error: null,
    warnings: [],
    apiFailed: false,
  })

  useEffect(() => {
    if (settings.mode === 'demo' || useLocal) {
      try {
        setState((s) => ({ ...s, bundle: loadLocalResearch(), status: 'ready', error: null, warnings: [] }))
      } catch (error) {
        setState((s) => ({ ...s, bundle: null, status: 'error', error: toApiError(error).message }))
      }
      return
    }
    const controller = new AbortController()
    setState((s) => ({ ...s, status: 'loading', error: null }))
    fetchResearch({ signal: controller.signal })
      .then(({ bundle, warnings }) => setState({ bundle, status: 'ready', error: null, warnings, apiFailed: false }))
      .catch((error) => {
        if (controller.signal.aborted) return
        setState({ bundle: null, status: 'error', error: toApiError(error).message, warnings: [], apiFailed: true })
      })
    return () => controller.abort()
  }, [settings.mode, settings.apiBaseUrl, useLocal, attempt])

  const preview = useMemo(() => loadPreviewResearch(), [])
  const retry = useCallback(() => {
    setUseLocal(false)
    setAttempt((a) => a + 1)
  }, [])
  const loadLocal = useCallback(() => setUseLocal(true), [])

  return { ...state, preview, retry, loadLocal, usingLocalFallback: useLocal && settings.mode === 'live' }
}
