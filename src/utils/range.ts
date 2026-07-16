import { TIMEFRAME_SECONDS, type Timeframe } from '@shared/types'

/** Number of bars to load by default for a fresh view. */
export const DEFAULT_BARS = 500

/**
 * Compute a [from, to] window (UTC seconds) ending at "now", spanning roughly
 * `bars` candles for the timeframe. Weekends may reduce the actual count.
 */
export function defaultRange(
  timeframe: Timeframe,
  bars: number = DEFAULT_BARS
): { from: number; to: number } {
  const step = TIMEFRAME_SECONDS[timeframe]
  const to = Math.floor(Date.now() / 1000)
  const from = to - step * bars
  return { from, to }
}
