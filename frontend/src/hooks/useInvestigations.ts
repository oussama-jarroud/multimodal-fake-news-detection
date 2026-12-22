import { useCallback, useEffect, useState } from 'react'
import {
  clearInvestigations,
  deleteInvestigation,
  listInvestigations,
  storageAvailable,
  subscribeStorage,
} from '@/services/storage'
import type { InvestigationRecord } from '@/types/domain'

export function useInvestigations() {
  const [records, setRecords] = useState<InvestigationRecord[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!storageAvailable()) {
      setStatus('error')
      setError('Local storage (IndexedDB) is not available in this browser, so investigations cannot be saved.')
      return
    }
    try {
      setRecords(await listInvestigations())
      setStatus('ready')
      setError(null)
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'The local archive could not be read.')
    }
  }, [])

  useEffect(() => {
    void refresh()
    return subscribeStorage(() => void refresh())
  }, [refresh])

  return {
    records,
    status,
    error,
    refresh,
    remove: deleteInvestigation,
    clear: clearInvestigations,
  }
}
