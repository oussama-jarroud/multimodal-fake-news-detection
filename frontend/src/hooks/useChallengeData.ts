import { useCallback, useEffect, useState } from 'react'
import { useSystem } from '@/context/SystemContext'
import { toApiError } from '@/services/api'
import { fetchChallenge, loadLocalChallenge } from '@/services/challenge'
import type { ChallengeSet } from '@/types/domain'

/** Loads challenge pairs from the backend in live mode, or the local JSON file in demo mode. */
export function useChallengeData() {
  const { settings } = useSystem()
  const [useLocal, setUseLocal] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ data: ChallengeSet | null; status: 'loading' | 'ready' | 'error'; error: string | null }>({
    data: null,
    status: 'loading',
    error: null,
  })

  useEffect(() => {
    if (settings.mode === 'demo' || useLocal) {
      try {
        setState({ data: loadLocalChallenge(), status: 'ready', error: null })
      } catch (error) {
        setState({ data: null, status: 'error', error: toApiError(error).message })
      }
      return
    }
    const controller = new AbortController()
    setState((s) => ({ ...s, status: 'loading', error: null }))
    fetchChallenge({ signal: controller.signal })
      .then((data) => {
        if (data.items.length === 0) throw new Error('The backend returned an empty challenge set.')
        setState({ data, status: 'ready', error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState({ data: null, status: 'error', error: toApiError(error).message })
      })
    return () => controller.abort()
  }, [settings.mode, settings.apiBaseUrl, useLocal, attempt])

  const retry = useCallback(() => {
    setUseLocal(false)
    setAttempt((a) => a + 1)
  }, [])

  return { ...state, retry, loadLocal: () => setUseLocal(true), usingLocalFallback: useLocal && settings.mode === 'live' }
}
