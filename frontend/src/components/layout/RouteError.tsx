import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { buttonClass } from '../ui/Button'
import Wordmark from './Wordmark'

export default function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.'
  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <div className="shell flex h-16 items-center">
        <Wordmark className="text-[19px]" />
      </div>
      <div className="shell flex flex-1 flex-col justify-center py-20">
        <p className="label-mono text-quiet">Interface error</p>
        <h1 className="mt-4 font-serif text-[clamp(3rem,8vw,7rem)] leading-[0.9] tracking-[-0.02em]">
          Something lost <em>its context.</em>
        </h1>
        <p className="mt-6 max-w-xl font-mono text-[13px] text-quiet">{message}</p>
        <div className="mt-8 flex gap-3">
          <button type="button" onClick={() => window.location.reload()} className={buttonClass('primary', 'lg')}>
            Reload the page
          </button>
          <Link to="/" className={buttonClass('secondary', 'lg')}>
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  )
}
