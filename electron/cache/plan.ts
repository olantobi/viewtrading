import { subtractIntervals, type Interval } from '@shared/intervals'

export interface PlannedFetch {
  /** Time window to request from the provider. */
  range: Interval
  /**
   * Portion of `range` that is safe to record as permanently synced (i.e. only
   * fully-closed candles). Null when the fetch covers only the still-forming
   * head, which must never be marked synced.
   */
  syncPortion: Interval | null
}

/**
 * Decide what to fetch for a request, given what is already synced.
 *
 * - Historical gaps (up to the last closed candle) are fetched once, then never
 *   again — this is what makes a warm reload cost zero API calls.
 * - The live "head" (anything past the last closed candle) is ALWAYS refetched,
 *   because the most recent candle is still forming and must not be cached.
 *
 * `closedBoundary` is the timestamp of the last fully-closed candle; requests
 * beyond it touch the forming candle.
 */
export function planCacheFetches(
  request: Interval,
  synced: Interval[],
  closedBoundary: number
): PlannedFetch[] {
  const plans: PlannedFetch[] = []

  // 1. Cacheable (closed) portion → fetch only the gaps not yet synced.
  const coverable: Interval = { from: request.from, to: Math.min(request.to, closedBoundary) }
  if (coverable.from <= coverable.to) {
    for (const gap of subtractIntervals(coverable, synced)) {
      plans.push({ range: gap, syncPortion: gap })
    }
  }

  // 2. Live head → always refetch, never mark the forming candle as synced.
  if (request.to > closedBoundary) {
    const headFrom = Math.max(request.from, closedBoundary)
    const range: Interval = { from: headFrom, to: request.to }
    const syncPortion: Interval | null =
      headFrom <= closedBoundary ? { from: headFrom, to: closedBoundary } : null
    plans.push({ range, syncPortion })
  }

  return plans
}
