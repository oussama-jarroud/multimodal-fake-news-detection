import type { AppMode } from '@/types/domain'

export interface RuntimeSettings {
  mode: AppMode
  apiBaseUrl: string
}

function envBool(value: string | undefined, fallback: boolean): boolean {
  if (value == null || value.trim() === '') return fallback
  return !/^(false|0|no|off)$/i.test(value.trim())
}

function envNumber(value: string | undefined, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const trimUrl = (url: string) => url.trim().replace(/\/+$/, '')

/** Build-time configuration from Vite environment variables (see .env.example). */
export const ENV = {
  apiBaseUrl: trimUrl(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'),
  demoMode: envBool(import.meta.env.VITE_DEMO_MODE, true),
  maxUploadMb: envNumber(import.meta.env.VITE_MAX_UPLOAD_MB, 10),
  timeoutMs: envNumber(import.meta.env.VITE_API_TIMEOUT_MS, 30000),
} as const

export const MAX_UPLOAD_BYTES = ENV.maxUploadMb * 1024 * 1024
export const MAX_CAPTION_LENGTH = 400
/** Captions beyond this length are likely to exceed CLIP's 77-token text context. */
export const LONG_CAPTION_HINT = 280

export const DEFAULT_SETTINGS: RuntimeSettings = {
  mode: ENV.demoMode ? 'demo' : 'live',
  apiBaseUrl: ENV.apiBaseUrl,
}

const STORAGE_KEY = 'context.settings.v1'
const listeners = new Set<(settings: RuntimeSettings) => void>()

function load(): RuntimeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<RuntimeSettings>
    return {
      mode: parsed.mode === 'live' || parsed.mode === 'demo' ? parsed.mode : DEFAULT_SETTINGS.mode,
      apiBaseUrl:
        typeof parsed.apiBaseUrl === 'string' && parsed.apiBaseUrl.trim()
          ? trimUrl(parsed.apiBaseUrl)
          : DEFAULT_SETTINGS.apiBaseUrl,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

let current: RuntimeSettings = load()

/** Runtime settings are read at call time so services stay independent of React. */
export function getSettings(): RuntimeSettings {
  return current
}

export function updateSettings(patch: Partial<RuntimeSettings>): RuntimeSettings {
  current = {
    mode: patch.mode ?? current.mode,
    apiBaseUrl: trimUrl(patch.apiBaseUrl ?? current.apiBaseUrl) || DEFAULT_SETTINGS.apiBaseUrl,
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    /* storage may be unavailable in private browsing */
  }
  listeners.forEach((listener) => listener(current))
  return current
}

export function resetSettings(): RuntimeSettings {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  current = { ...DEFAULT_SETTINGS }
  listeners.forEach((listener) => listener(current))
  return current
}

export function subscribeSettings(listener: (settings: RuntimeSettings) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
