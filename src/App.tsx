import { useEffect, useState } from 'react'

/**
 * Temporary M2 harness: proves the typed IPC bridge + SQLite persistence work
 * end to end by writing a setting and reading it back. Replaced by the chart
 * shell in later milestones.
 */
export default function App(): JSX.Element {
  const [status, setStatus] = useState<'checking' | 'ok' | 'fail'>('checking')
  const [detail, setDetail] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const stamp = String(Date.now())
        await window.api.setSetting('m2_probe', stamp)
        const readBack = await window.api.getSetting('m2_probe')
        if (cancelled) return
        if (readBack === stamp) {
          setStatus('ok')
          setDetail(`round-trip value: ${readBack}`)
          console.log('M2 IPC round-trip OK:', readBack)
        } else {
          setStatus('fail')
          setDetail(`expected ${stamp}, got ${readBack}`)
          console.error('M2 IPC round-trip FAIL:', stamp, readBack)
        }
      } catch (err) {
        if (cancelled) return
        setStatus('fail')
        setDetail(err instanceof Error ? err.message : String(err))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-chart-bg text-gray-300">
      <h1 className="text-lg font-semibold">Forex Chart</h1>
      <p className="text-sm">
        IPC + SQLite:{' '}
        <span
          className={
            status === 'ok'
              ? 'text-bull'
              : status === 'fail'
                ? 'text-bear'
                : 'text-yellow-400'
          }
        >
          {status === 'checking' ? 'checking…' : status.toUpperCase()}
        </span>
      </p>
      {detail && <p className="text-xs text-gray-500">{detail}</p>}
    </div>
  )
}
