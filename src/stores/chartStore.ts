import { create } from 'zustand'
import type { Candle, Timeframe } from '@shared/types'
import { TIMEFRAMES, TIMEFRAME_SECONDS } from '@shared/types'
import { SYMBOLS } from '@shared/symbols'
import { SETTING_KEYS } from '@shared/ipc'
import { defaultRange } from '@/utils/range'

/** How many older bars to pull each time the user scrolls near the left edge. */
const HISTORY_CHUNK_BARS = 500

/** Merge two candle lists by time (ascending), de-duplicating on timestamp. */
function mergeCandles(older: Candle[], newer: Candle[]): Candle[] {
  const byTime = new Map<number, Candle>()
  for (const c of older) byTime.set(c.time, c)
  for (const c of newer) byTime.set(c.time, c)
  return [...byTime.values()].sort((a, b) => a.time - b.time)
}

interface ChartState {
  symbol: string
  timeframe: Timeframe
  candles: Candle[]
  loading: boolean
  loadingOlder: boolean
  noMoreHistory: boolean
  error: string | null
  ready: boolean
  init: () => Promise<void>
  setSymbol: (symbol: string) => void
  setTimeframe: (timeframe: Timeframe) => void
  loadCandles: () => Promise<void>
  loadOlder: () => Promise<void>
}

export const useChartStore = create<ChartState>((set, get) => ({
  symbol: 'EUR_USD',
  timeframe: 'H1',
  candles: [],
  loading: false,
  loadingOlder: false,
  noMoreHistory: false,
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
    set({ loading: true, error: null, noMoreHistory: false })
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
  },

  // Fetch an older chunk and prepend it (for scroll-back history).
  loadOlder: async () => {
    const { symbol, timeframe, candles, loadingOlder, noMoreHistory } = get()
    if (loadingOlder || noMoreHistory || candles.length === 0) return
    set({ loadingOlder: true })
    try {
      const step = TIMEFRAME_SECONDS[timeframe]
      const to = candles[0].time - step
      const from = to - HISTORY_CHUNK_BARS * step
      const older = await window.api.getCandles({ symbol, timeframe, from, to })
      if (get().symbol !== symbol || get().timeframe !== timeframe) return
      const merged = mergeCandles(older, get().candles)
      // No new bars before the current oldest → we've reached the start.
      const grew = merged.length > get().candles.length
      set({ candles: grew ? merged : get().candles, loadingOlder: false, noMoreHistory: !grew })
    } catch {
      set({ loadingOlder: false })
    }
  }
}))
