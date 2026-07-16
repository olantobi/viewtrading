import type { Candle, Timeframe } from '@shared/types'
import type { MarketDataProvider } from './MarketDataProvider'
import { MockProvider } from './MockProvider'

// The active market-data provider. Milestone 4 ships the mock only; the OANDA
// provider and mock/live selection are added in Milestone 5.
const mock = new MockProvider()

export function getActiveProvider(): MarketDataProvider {
  return mock
}

export async function fetchCandles(
  symbol: string,
  timeframe: Timeframe,
  from: number,
  to: number
): Promise<Candle[]> {
  return getActiveProvider().getCandles(symbol, timeframe, from, to)
}
