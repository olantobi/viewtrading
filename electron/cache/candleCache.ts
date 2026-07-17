import type { Candle, Timeframe } from '@shared/types'
import { TIMEFRAME_SECONDS } from '@shared/types'
import type { Interval } from '@shared/intervals'
import type { MarketDataProvider } from '../providers/MarketDataProvider'
import { candleRepo as realCandleRepo } from '../db/candleRepo'
import { syncedRangeRepo as realSyncedRangeRepo } from '../db/syncedRangeRepo'
import { planCacheFetches } from './plan'

/**
 * Timestamp of the last fully-closed candle for a timeframe (candles at or
 * before this are final; anything later is still forming).
 */
export function closedBoundary(timeframe: Timeframe, now: number): number {
  const step = TIMEFRAME_SECONDS[timeframe]
  return Math.floor(now / step) * step - step
}

/** Repository surface the cache depends on (injectable for tests). */
export interface CacheRepos {
  candleRepo: {
    read(source: string, symbol: string, timeframe: Timeframe, from: number, to: number): Candle[]
    upsertMany(source: string, symbol: string, timeframe: Timeframe, candles: Candle[]): void
  }
  syncedRangeRepo: {
    read(source: string, symbol: string, timeframe: Timeframe): Interval[]
    add(source: string, symbol: string, timeframe: Timeframe, ranges: Interval[]): void
  }
}

const defaultRepos: CacheRepos = {
  candleRepo: realCandleRepo,
  syncedRangeRepo: realSyncedRangeRepo
}

export interface CacheOptions {
  now?: number
  repos?: CacheRepos
}

/**
 * Cache-first candle access. Fetches only unsynced sub-ranges from the provider,
 * always refetches the live head, records synced windows, and serves everything
 * from SQLite. Fully offline when the requested range is already cached.
 *
 * `source` namespaces the cache (e.g. 'mock', 'oanda:practice') so data from
 * different providers/environments never mixes.
 */
export async function getCachedCandles(
  source: string,
  provider: MarketDataProvider,
  symbol: string,
  timeframe: Timeframe,
  from: number,
  to: number,
  options: CacheOptions = {}
): Promise<Candle[]> {
  const now = options.now ?? Math.floor(Date.now() / 1000)
  const { candleRepo, syncedRangeRepo } = options.repos ?? defaultRepos

  const boundary = closedBoundary(timeframe, now)
  const synced = syncedRangeRepo.read(source, symbol, timeframe)
  const plans = planCacheFetches({ from, to }, synced, boundary)

  const syncedToRecord: Interval[] = []
  let firstError: unknown = null

  for (const plan of plans) {
    try {
      const fetched = await provider.getCandles(symbol, timeframe, plan.range.from, plan.range.to)
      candleRepo.upsertMany(source, symbol, timeframe, fetched)
      // Record the closed window as synced even if it returned no candles —
      // weekends/holidays legitimately have none (absent != missing).
      if (plan.syncPortion) syncedToRecord.push(plan.syncPortion)
    } catch (err) {
      // Offline / provider failure: keep whatever is cached; remember the error.
      if (!firstError) firstError = err
    }
  }

  if (syncedToRecord.length > 0) {
    syncedRangeRepo.add(source, symbol, timeframe, syncedToRecord)
  }

  const rows = candleRepo.read(source, symbol, timeframe, from, to)

  // Only surface the error if we have nothing cached to show.
  if (rows.length === 0 && firstError) throw firstError
  return rows
}
