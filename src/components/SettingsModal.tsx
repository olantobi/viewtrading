import { useEffect, useState } from 'react'
import type { OandaEnvironment } from '@shared/types'
import { useProviderStore } from '@/stores/providerStore'
import { useChartStore } from '@/stores/chartStore'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

export function SettingsModal({ open, onClose }: SettingsModalProps): JSX.Element | null {
  const status = useProviderStore((s) => s.status)
  const saveToken = useProviderStore((s) => s.saveToken)
  const setEnvironment = useProviderStore((s) => s.setEnvironment)
  const reload = useChartStore((s) => s.loadCandles)

  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) setToken('')
  }, [open])

  if (!open) return null

  const env: OandaEnvironment = status?.environment ?? 'practice'

  const handleSaveToken = async (): Promise<void> => {
    setBusy(true)
    try {
      await saveToken(token)
      await reload()
      setToken('')
    } finally {
      setBusy(false)
    }
  }

  const handleEnv = async (next: OandaEnvironment): Promise<void> => {
    await setEnvironment(next)
    await reload()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="w-[420px] rounded-lg border border-gray-700 bg-[#1a2233] p-5 text-sm text-gray-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Settings</h2>
          <button className="text-gray-400 hover:text-gray-200" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mb-4">
          <div className="mb-1 text-xs uppercase tracking-wide text-gray-400">Data source</div>
          <div className="flex items-center gap-2">
            <span
              className={
                status?.active === 'oanda' ? 'font-medium text-bull' : 'font-medium text-yellow-400'
              }
            >
              {status?.active === 'oanda' ? 'OANDA (live data)' : 'Mock (offline)'}
            </span>
          </div>
        </div>

        <div className="mb-4">
          <div className="mb-1 text-xs uppercase tracking-wide text-gray-400">Environment</div>
          <div className="flex gap-2">
            {(['practice', 'live'] as OandaEnvironment[]).map((e) => (
              <button
                key={e}
                onClick={() => void handleEnv(e)}
                className={`rounded px-3 py-1 text-xs ${
                  env === e
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-2">
          <label className="mb-1 block text-xs uppercase tracking-wide text-gray-400">
            OANDA API token
          </label>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={status?.hasToken ? '•••••••• (saved) — enter to replace' : 'paste token'}
            className="w-full rounded border border-gray-600 bg-[#111827] px-2 py-1.5 text-sm outline-none focus:border-blue-500"
          />
          <p className="mt-1 text-[11px] text-gray-500">
            Stored encrypted on this device via the OS keychain. Never leaves the main process.
          </p>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={handleSaveToken}
            disabled={busy || token.trim().length === 0}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Save token'}
          </button>
        </div>
      </div>
    </div>
  )
}
