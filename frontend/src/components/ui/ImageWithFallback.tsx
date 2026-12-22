import { ImageOff } from 'lucide-react'
import { useState, type ImgHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export default function ImageWithFallback({ className, alt, src, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('flex flex-col items-center justify-center gap-2 bg-paper-2 p-4 text-center text-quiet', className)}
      >
        <ImageOff aria-hidden className="size-5" strokeWidth={1.5} />
        <span className="label-mono">Image unavailable</span>
      </div>
    )
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailedSrc(src)} {...props} />
}
