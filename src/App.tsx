import { useEffect } from 'react'
import { Chart } from './charts/Chart'
import { useChartStore } from './stores/chartStore'
import { toDisplaySymbol } from '@shared/symbols'

export default function App(): JSX.Element {
  const symbol = useChartStore((s) => s.symbol)
  const timeframe = useChartStore((s) => s.timeframe)
  const candles = useChartStore((s) => s.candles)
  const loading = useChartStore((s) => s.loading)
  const error = useChartStore((s) => s.error)
  const loadCandles = useChartStore((s) => s.loadCandles)

  useEffect(() => {
    void loadCandles()
  }, [loadCandles])

  return (
    <div className="flex h-full w-full flex-col bg-chart-bg text-gray-300">
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-gray-800 px-3 text-sm">
        <span className="font-semibold">{toDisplaySymbol(symbol)}</span>
        <span className="text-gray-500">{timeframe}</span>
        {loading && <span className="text-xs text-yellow-400">loading…</span>}
        {error && <span className="text-xs text-bear">error: {error}</span>}
        <span className="ml-auto text-xs text-gray-600">{candles.length} candles</span>
      </header>
      <main className="min-h-0 flex-1">
        <Chart candles={candles} />
      </main>
    </div>
  )
}
