import type { Candle, Timeframe } from '@shared/types'

/**
 * Source of candle data. Implementations live in the main process only and are
 * never called from the renderer. `from`/`to` are UTC epoch seconds, inclusive.
 */
export interface MarketDataProvider {
  readonly name: 'mock' | 'oanda'
  getCandles(symbol: string, timeframe: Timeframe, from: number, to: number): Promise<Candle[]>
  /**
   * The latest candle for live display — INCLUDING the still-forming one — or
   * null if unsupported/unavailable. Best-effort: must not throw. Never cached.
   */
  getLatestCandle?(symbol: string, timeframe: Timeframe): Promise<Candle | null>
}
