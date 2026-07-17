import { TIMEFRAMES, type Timeframe } from '@shared/types'
import { useChartStore } from '@/stores/chartStore'

export function TimeframeSwitcher(): JSX.Element {
  const timeframe = useChartStore((s) => s.timeframe)
  const setTimeframe = useChartStore((s) => s.setTimeframe)

  return (
    <div className="flex items-center gap-0.5 rounded bg-gray-800/60 p-0.5">
      {TIMEFRAMES.map((tf: Timeframe) => (
        <button
          key={tf}
          onClick={() => setTimeframe(tf)}
          className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
            tf === timeframe
              ? 'bg-blue-600 text-white'
              : 'text-gray-400 hover:bg-gray-700 hover:text-gray-200'
          }`}
        >
          {tf}
        </button>
      ))}
    </div>
  )
}
