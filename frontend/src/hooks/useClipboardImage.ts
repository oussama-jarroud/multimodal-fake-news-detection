import { useCallback, useEffect } from 'react'

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

/**
 * Listens for pasted images (Cmd/Ctrl+V) while enabled, and exposes an
 * explicit clipboard read for browsers that support the async Clipboard API.
 */
export function useClipboardImage(onFile: (file: File) => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      // Let text pastes into fields behave normally; only intercept image data.
      if (isEditable(event.target) && (event.clipboardData?.getData('text/plain') ?? '') !== '') return
      event.preventDefault()
      onFile(files[0])
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [onFile, enabled])

  const supported = typeof navigator !== 'undefined' && !!navigator.clipboard && 'read' in navigator.clipboard

  const readClipboard = useCallback(async (): Promise<{ ok: true } | { ok: false; message: string }> => {
    if (!supported) {
      return { ok: false, message: 'This browser cannot read images from the clipboard. Press Ctrl+V or ⌘V instead.' }
    }
    try {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'))
        if (type) {
          const blob = await item.getType(type)
          const ext = type.split('/')[1] ?? 'png'
          onFile(new File([blob], `pasted-image.${ext}`, { type }))
          return { ok: true }
        }
      }
      return { ok: false, message: 'The clipboard does not contain an image.' }
    } catch {
      return { ok: false, message: 'Clipboard access was blocked. Press Ctrl+V or ⌘V on this page instead.' }
    }
  }, [onFile, supported])

  return { readClipboard, clipboardSupported: supported }
}
