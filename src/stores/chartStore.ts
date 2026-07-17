import { create } from 'zustand'
import type { Candle, Timeframe } from '@shared/types'
import { TIMEFRAMES } from '@shared/types'
import { SYMBOLS } from '@shared/symbols'
import { SETTING_KEYS } from '@shared/ipc'
import { defaultRange } from '@/utils/range'

interface ChartState {
  symbol: string
  timeframe: Timeframe
  candles: Candle[]
  loading: boolean
  error: string | null
  ready: boolean
  init: () => Promise<void>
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
  ready: false,

  // Restore the last symbol/timeframe from settings, then load.
  init: async () => {
    const [savedSymbol, savedTf] = await Promise.all([
      window.api.getSetting(SETTING_KEYS.lastSymbol),
      window.api.getSetting(SETTING_KEYS.lastTimeframe)
    ])
    const symbol = savedSymbol && SYMBOLS.includes(savedSymbol) ? savedSymbol : get().symbol
    const timeframe =
      savedTf && (TIMEFRAMES as readonly string[]).includes(savedTf)
        ? (savedTf as Timeframe)
        : get().timeframe
    set({ symbol, timeframe, ready: true })
    await get().loadCandles()
  },

  setSymbol: (symbol) => {
    if (symbol === get().symbol) return
    set({ symbol })
    void window.api.setSetting(SETTING_KEYS.lastSymbol, symbol)
    void get().loadCandles()
  },

  setTimeframe: (timeframe) => {
    if (timeframe === get().timeframe) return
    set({ timeframe })
    void window.api.setSetting(SETTING_KEYS.lastTimeframe, timeframe)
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
