import { useEffect, useState } from 'react'
import { useChartStore } from '@/stores/chartStore'
import { useOnline } from '@/hooks/useOnline'
import { friendlyError } from '@/utils/errorMessages'

/**
 * Non-blocking notices at the bottom of the window. Errors never crash the app
 * or hide the (cached) chart — they surface here and can be dismissed.
 */
export function Notice(): JSX.Element | null {
  const error = useChartStore((s) => s.error)
  const online = useOnline()
  const [dismissed, setDismissed] = useState<string | null>(null)

  // Reset the dismissed flag whenever a new error arrives.
  useEffect(() => {
    if (error) setDismissed(null)
  }, [error])

  const showError = error && dismissed !== error
  if (!showError && online) return null

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex flex-col items-center gap-2">
      {!online && (
        <div className="pointer-events-auto rounded-full bg-yellow-900/80 px-3 py-1 text-xs text-yellow-200 shadow">
          Offline — showing cached data
        </div>
      )}
      {showError && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-md bg-red-950/90 px-3 py-2 text-xs text-red-200 shadow-lg ring-1 ring-red-800">
          <span>{friendlyError(error)}</span>
          <button
            className="text-red-300 hover:text-white"
            onClick={() => setDismissed(error)}
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
