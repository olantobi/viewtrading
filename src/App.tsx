import { useEffect, useState } from 'react'
import { Chart } from './charts/Chart'
import { SettingsModal } from './components/SettingsModal'
import { SymbolSearch } from './components/SymbolSearch'
import { TimeframeSwitcher } from './components/TimeframeSwitcher'
import { DrawingToolbar } from './components/DrawingToolbar'
import { Notice } from './components/Notice'
import { ErrorBoundary } from './components/ErrorBoundary'
import { useChartStore } from './stores/chartStore'
import { useProviderStore } from './stores/providerStore'

export default function App(): JSX.Element {
  const symbol = useChartStore((s) => s.symbol)
  const timeframe = useChartStore((s) => s.timeframe)
  const candles = useChartStore((s) => s.candles)
  const loading = useChartStore((s) => s.loading)
  const init = useChartStore((s) => s.init)

  const providerStatus = useProviderStore((s) => s.status)
  const refreshProvider = useProviderStore((s) => s.refresh)

  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    void refreshProvider()
    void init()
  }, [refreshProvider, init])

  return (
    <div className="flex h-full w-full flex-col bg-chart-bg text-gray-300">
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-gray-800 px-3 text-sm">
        <SymbolSearch />
        <TimeframeSwitcher />
        <DrawingToolbar />
        {loading && <span className="text-xs text-yellow-400">loading…</span>}
        <span className="ml-auto flex items-center gap-3">
          <span className="text-xs text-gray-600">{candles.length} candles</span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
              providerStatus?.active === 'oanda'
                ? 'bg-green-900/50 text-bull'
                : 'bg-yellow-900/40 text-yellow-400'
            }`}
            title={
              providerStatus?.active === 'oanda'
                ? `OANDA (${providerStatus.environment})`
                : 'Mock provider — no OANDA token'
            }
          >
            {providerStatus?.active === 'oanda' ? `OANDA · ${providerStatus.environment}` : 'MOCK'}
          </span>
          <button
            className="text-gray-400 hover:text-gray-200"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            ⚙
          </button>
        </span>
      </header>
      <main className="relative min-h-0 flex-1">
        <ErrorBoundary>
          <Chart candles={candles} symbol={symbol} timeframe={timeframe} />
        </ErrorBoundary>
        <Notice />
      </main>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
