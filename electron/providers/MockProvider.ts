import type { Candle, Timeframe } from '@shared/types'
import { TIMEFRAME_SECONDS } from '@shared/types'
import type { MarketDataProvider } from './MarketDataProvider'

// Rough per-instrument base prices, so mock data looks plausible per symbol.
const BASE_PRICE: Record<string, number> = {
  EUR_USD: 1.08,
  GBP_USD: 1.27,
  USD_JPY: 150,
  GBP_JPY: 190,
  AUD_USD: 0.66,
  USD_CAD: 1.36,
  USD_CHF: 0.88,
  XAU_USD: 2000
}

function stringHash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic pseudo-random in [0, 1) from an integer seed. */
function seeded(n: number): number {
  let x = n | 0
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  return ((x >>> 0) % 1_000_000) / 1_000_000
}

/** Continuous-ish smooth price at a given timestamp (deterministic). */
function priceAt(symbol: string, ts: number, step: number): number {
  const base = BASE_PRICE[symbol] ?? 1
  const symSeed = stringHash(symbol)
  const slow = Math.sin((ts / (step * 120)) + symSeed) // long swing
  const fast = 0.4 * Math.sin(ts / (step * 17) + symSeed * 0.3)
  const noise = seeded(symSeed ^ Math.floor(ts / step)) * 2 - 1
  return base * (1 + 0.015 * (slow + fast) + 0.0015 * noise)
}

/** Forex/metals markets are closed on weekends (UTC Sat/Sun). */
function isWeekend(ts: number): boolean {
  const day = new Date(ts * 1000).getUTCDay()
  return day === 6 || day === 0
}

/**
 * Generates deterministic synthetic candles — same inputs always yield the same
 * output. Unblocks all chart/drawing work with no network or credentials and is
 * what the unit tests run against. Weekends are omitted to mirror real markets
 * (so the cache layer's "absent != missing" logic gets exercised).
 */
export class MockProvider implements MarketDataProvider {
  readonly name = 'mock' as const

  async getCandles(
    symbol: string,
    timeframe: Timeframe,
    from: number,
    to: number
  ): Promise<Candle[]> {
    const step = TIMEFRAME_SECONDS[timeframe]
    const start = Math.ceil(from / step) * step
    const candles: Candle[] = []

    for (let ts = start; ts <= to; ts += step) {
      if (isWeekend(ts)) continue
      const open = priceAt(symbol, ts, step)
      const close = priceAt(symbol, ts + step, step)
      const wick = Math.abs(open) * 0.001 * (0.5 + seeded(stringHash(symbol) + ts))
      const high = Math.max(open, close) + wick
      const low = Math.min(open, close) - wick
      const volume = 100 + Math.floor(seeded(ts ^ stringHash(symbol)) * 900)
      const digits = symbol.includes('JPY') || symbol.includes('XAU') ? 3 : 5
      const round = (v: number): number => Number(v.toFixed(digits))
      candles.push({
        time: ts,
        open: round(open),
        high: round(high),
        low: round(low),
        close: round(close),
        volume
      })
    }
    return candles
  }
}
