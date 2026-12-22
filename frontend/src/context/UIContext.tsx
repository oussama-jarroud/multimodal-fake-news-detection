import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

interface UIValue {
  paletteOpen: boolean
  setPaletteOpen: (open: boolean) => void
  statusOpen: boolean
  setStatusOpen: (open: boolean) => void
}

const UIContext = createContext<UIValue | null>(null)

export function UIProvider({ children }: { children: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const value = useMemo(() => ({ paletteOpen, setPaletteOpen, statusOpen, setStatusOpen }), [paletteOpen, statusOpen])
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI(): UIValue {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI must be used within UIProvider')
  return ctx
}
