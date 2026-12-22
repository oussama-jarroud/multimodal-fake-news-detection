import { MAX_UPLOAD_BYTES, ENV } from '@/services/config'

export const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const
export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const
export const ACCEPT_ATTRIBUTE = [...ACCEPTED_MIME, ...ACCEPTED_EXTENSIONS].join(',')

export type ImageValidation = { ok: true } | { ok: false; reason: string }

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

export function validateImageFile(file: File, maxBytes = MAX_UPLOAD_BYTES): ImageValidation {
  const typeOk = (ACCEPTED_MIME as readonly string[]).includes(file.type)
  const extOk = (ACCEPTED_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))
  if (!typeOk && !(file.type === '' && extOk)) {
    return {
      ok: false,
      reason: `“${file.name}” is not a supported image. Use JPG, JPEG, PNG or WEBP.`,
    }
  }
  if (file.size === 0) return { ok: false, reason: 'The file is empty.' }
  if (file.size > maxBytes) {
    return {
      ok: false,
      reason: `The file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is ${ENV.maxUploadMb} MB.`,
    }
  }
  return { ok: true }
}

export function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => reject(new Error('The image could not be decoded. It may be corrupted.'))
    img.src = url
  })
}

export function typeLabel(mime: string, name = ''): string {
  if (mime === 'image/jpeg') return 'JPEG'
  if (mime === 'image/png') return 'PNG'
  if (mime === 'image/webp') return 'WEBP'
  const ext = extensionOf(name).replace('.', '').toUpperCase()
  return ext || 'IMAGE'
}
