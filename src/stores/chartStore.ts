import { create } from 'zustand'
import type { Candle, Timeframe } from '@shared/types'
import { defaultRange } from '@/utils/range'

interface ChartState {
  symbol: string
  timeframe: Timeframe
  candles: Candle[]
  loading: boolean
  error: string | null
  setSymbol: (symbol: string) => void
  setTimeframe: (timeframe: Timeframe) => void
  loadCandles: () => Promise<void>
}

export const useChartStore = create<ChartState>((set, get) => ({
  symbol: 'EUR_USD',
  timeframe: 'H1',
  candles: [],
  loading: false,
  error: null,

  setSymbol: (symbol) => {
    if (symbol === get().symbol) return
    set({ symbol })
    void get().loadCandles()
  },

  setTimeframe: (timeframe) => {
    if (timeframe === get().timeframe) return
    set({ timeframe })
    void get().loadCandles()
  },

  loadCandles: async () => {
    const { symbol, timeframe } = get()
    set({ loading: true, error: null })
    try {
      const { from, to } = defaultRange(timeframe)
      const candles = await window.api.getCandles({ symbol, timeframe, from, to })
      // Guard against races: only apply if selection hasn't changed meanwhile.
      if (get().symbol === symbol && get().timeframe === timeframe) {
        set({ candles, loading: false })
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err)
      })
    }
  }
}))
