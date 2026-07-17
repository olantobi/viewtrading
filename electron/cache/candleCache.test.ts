import { describe, it, expect, beforeEach } from 'vitest'
import { getCachedCandles, type CacheRepos } from './candleCache'
import { MockProvider } from '../providers/MockProvider'
import { ProviderError } from '../providers/errors'
import { mergeIntervals, type Interval } from '@shared/intervals'
import type { Candle, Timeframe } from '@shared/types'
import type { MarketDataProvider } from '../providers/MarketDataProvider'

// In-memory repos mirroring the real SQLite ones closely enough for the cache.
function makeRepos(): CacheRepos {
  const candles = new Map<string, Map<number, Candle>>()
  const ranges = new Map<string, Interval[]>()
  const key = (src: string, s: string, t: Timeframe): string => `${src}|${s}|${t}`
  return {
    candleRepo: {
      read: (src, s, t, from, to) => {
        const m = candles.get(key(src, s, t))
        if (!m) return []
        return [...m.values()]
          .filter((c) => c.time >= from && c.time <= to)
          .sort((a, b) => a.time - b.time)
      },
      upsertMany: (src, s, t, batch) => {
        const m = candles.get(key(src, s, t)) ?? new Map<number, Candle>()
        for (const c of batch) m.set(c.time, c)
        candles.set(key(src, s, t), m)
      }
    },
    syncedRangeRepo: {
      read: (src, s, t) => mergeIntervals(ranges.get(key(src, s, t)) ?? []),
      add: (src, s, t, rs) => {
        ranges.set(key(src, s, t), mergeIntervals([...(ranges.get(key(src, s, t)) ?? []), ...rs]))
      }
    }
  }
}

const SRC = 'mock'

class CountingProvider implements MarketDataProvider {
  readonly name = 'mock' as const
  calls = 0
  fail = false
  constructor(private inner: MarketDataProvider) {}
  async getCandles(s: string, t: Timeframe, from: number, to: number): Promise<Candle[]> {
    this.calls++
    if (this.fail) throw new ProviderError('NetworkError', 'offline')
    return this.inner.getCandles(s, t, from, to)
  }
}

// Wednesday 2024-01-03 12:00 UTC — safely mid-week.
const NOW = Math.floor(Date.UTC(2024, 0, 3, 12, 0, 0) / 1000)
const H1 = 3600
let provider: CountingProvider
let repos: CacheRepos

beforeEach(() => {
  provider = new CountingProvider(new MockProvider())
  repos = makeRepos()
})

describe('getCachedCandles', () => {
  it('serves a historical range once, then zero API calls on reload', async () => {
    const from = NOW - 100 * H1
    const to = NOW - 50 * H1 // entirely before the closed boundary
    const first = await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    expect(first.length).toBeGreaterThan(0)
    const callsAfterFirst = provider.calls
    expect(callsAfterFirst).toBeGreaterThan(0)

    const second = await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    expect(provider.calls).toBe(callsAfterFirst) // no new calls
    expect(second).toEqual(first)
  })

  it('always refetches the live head but not the cached closed portion', async () => {
    const from = NOW - 100 * H1
    const to = NOW
    await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    const afterFirst = provider.calls // gap + head
    await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    // Second load fetches only the head (1 call), not the gap again.
    expect(provider.calls).toBe(afterFirst + 1)
  })

  it('serves cached data when the provider goes offline', async () => {
    const from = NOW - 100 * H1
    const to = NOW - 50 * H1
    await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    provider.fail = true
    const offline = await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, {
      now: NOW,
      repos
    })
    expect(offline.length).toBeGreaterThan(0)
  })

  it('throws when offline with a cold cache', async () => {
    provider.fail = true
    await expect(
      getCachedCandles(SRC, provider, 'EUR_USD', 'H1', NOW - 10 * H1, NOW - 5 * H1, {
        now: NOW,
        repos
      })
    ).rejects.toMatchObject({ kind: 'NetworkError' })
  })

  it('is idempotent across weekends (absent candles are not re-fetched)', async () => {
    // Range spanning the weekend of 2024-01-06/07, historical relative to NOW+.
    const later = Math.floor(Date.UTC(2024, 0, 10, 12, 0, 0) / 1000)
    const from = Math.floor(Date.UTC(2024, 0, 5, 0, 0, 0) / 1000)
    const to = Math.floor(Date.UTC(2024, 0, 9, 0, 0, 0) / 1000)
    await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: later, repos })
    const afterFirst = provider.calls
    await getCachedCandles(SRC, provider, 'EUR_USD', 'H1', from, to, { now: later, repos })
    expect(provider.calls).toBe(afterFirst) // weekend gap did not trigger re-download
  })

  it('keeps different sources isolated (mock vs oanda do not share cache)', async () => {
    const from = NOW - 100 * H1
    const to = NOW - 50 * H1
    await getCachedCandles('mock', provider, 'EUR_USD', 'H1', from, to, { now: NOW, repos })
    const afterMock = provider.calls
    // A different source must re-fetch — it must NOT serve the mock cache.
    await getCachedCandles('oanda:practice', provider, 'EUR_USD', 'H1', from, to, {
      now: NOW,
      repos
    })
    expect(provider.calls).toBeGreaterThan(afterMock)
  })
})
