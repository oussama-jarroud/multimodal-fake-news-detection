import Wordmark from './Wordmark'

export default function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-4">
        <Wordmark className="text-[22px]" />
        <p className="label-mono text-quiet">Loading</p>
      </div>
    </div>
  )
}
