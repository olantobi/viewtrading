import type { Candle, Timeframe } from '@shared/types'

/**
 * Source of candle data. Implementations live in the main process only and are
 * never called from the renderer. `from`/`to` are UTC epoch seconds, inclusive.
 */
export interface MarketDataProvider {
  readonly name: 'mock' | 'oanda'
  getCandles(symbol: string, timeframe: Timeframe, from: number, to: number): Promise<Candle[]>
}
