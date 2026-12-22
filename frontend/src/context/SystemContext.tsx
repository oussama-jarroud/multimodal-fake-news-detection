import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { registerModelNames } from '@/data/models'
import { api, toApiError } from '@/services/api'
import {
  getSettings,
  resetSettings,
  subscribeSettings,
  updateSettings,
  type RuntimeSettings,
} from '@/services/config'
import type { HealthResponse, ModelsResponse } from '@/types/api'
import type { AppMode } from '@/types/domain'

export type ConnectionState = 'demo' | 'checking' | 'connected' | 'unavailable'

export interface ConnectionProbe {
  checking: boolean
  reachable: boolean | null
  health: HealthResponse | null
  models: ModelsResponse | null
  latencyMs: number | null
  lastChecked: number | null
  error: string | null
}

interface SystemValue {
  settings: RuntimeSettings
  connection: ConnectionState
  probe: ConnectionProbe
  setMode: (mode: AppMode) => void
  setApiBaseUrl: (url: string) => void
  reset: () => void
  checkConnection: () => Promise<void>
}

const EMPTY_PROBE: ConnectionProbe = {
  checking: false,
  reachable: null,
  health: null,
  models: null,
  latencyMs: null,
  lastChecked: null,
  error: null,
}

const SystemContext = createContext<SystemValue | null>(null)

export function SystemProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<RuntimeSettings>(getSettings)
  const [probe, setProbe] = useState<ConnectionProbe>(EMPTY_PROBE)
  const requestRef = useRef(0)

  useEffect(() => subscribeSettings(setSettings), [])

  const checkConnection = useCallback(async () => {
    const id = ++requestRef.current
    setProbe((p) => ({ ...p, checking: true }))
    const started = performance.now()
    try {
      const health = await api.health()
      const latencyMs = Math.round(performance.now() - started)
      let models: ModelsResponse | null = null
      try {
        models = await api.models()
        registerModelNames(models.models)
      } catch {
        models = null
      }
      if (id !== requestRef.current) return
      const healthy = /^(ok|healthy|ready)$/i.test(health.status) && health.model_loaded !== false
      setProbe({
        checking: false,
        reachable: healthy,
        health,
        models,
        latencyMs,
        lastChecked: Date.now(),
        error: healthy
          ? null
          : health.model_loaded === false
            ? 'The server is running but reports that no model is loaded.'
            : `The server reports status “${health.status}”.`,
      })
    } catch (error) {
      if (id !== requestRef.current) return
      setProbe({ ...EMPTY_PROBE, reachable: false, lastChecked: Date.now(), error: toApiError(error).message })
    }
  }, [])

  useEffect(() => {
    if (settings.mode !== 'live') return
    void checkConnection()
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void checkConnection()
    }, 30000)
    return () => window.clearInterval(interval)
  }, [settings.mode, settings.apiBaseUrl, checkConnection])

  const setMode = useCallback((mode: AppMode) => {
    updateSettings({ mode })
  }, [])

  const setApiBaseUrl = useCallback((url: string) => {
    requestRef.current++
    setProbe(EMPTY_PROBE)
    updateSettings({ apiBaseUrl: url })
  }, [])

  const reset = useCallback(() => {
    requestRef.current++
    setProbe(EMPTY_PROBE)
    resetSettings()
  }, [])

  const connection: ConnectionState =
    settings.mode === 'demo'
      ? 'demo'
      : probe.reachable === null
        ? 'checking'
        : probe.reachable
          ? 'connected'
          : 'unavailable'

  const value = useMemo(
    () => ({ settings, connection, probe, setMode, setApiBaseUrl, reset, checkConnection }),
    [settings, connection, probe, setMode, setApiBaseUrl, reset, checkConnection],
  )

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>
}

export function useSystem(): SystemValue {
  const ctx = useContext(SystemContext)
  if (!ctx) throw new Error('useSystem must be used within SystemProvider')
  return ctx
}
