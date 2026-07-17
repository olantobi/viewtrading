import { describe, it, expect, vi } from 'vitest'
import { OandaProvider } from './OandaProvider'
import { isProviderError } from './errors'
import { TIMEFRAME_SECONDS } from '@shared/types'

function jsonRes(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body
  } as unknown as Response
}

function candle(time: number, complete: boolean): unknown {
  return {
    time: String(time),
    volume: 100,
    complete,
    mid: { o: '1.1', h: '1.2', l: '1.0', c: '1.15' }
  }
}

const noSleep = (): Promise<void> => Promise.resolve()

describe('OandaProvider', () => {
  it('throws AuthError when no token is configured', async () => {
    const p = new OandaProvider({ getToken: () => null, getEnvironment: () => 'practice' })
    await expect(p.getCandles('EUR_USD', 'H1', 0, 3600)).rejects.toMatchObject({
      kind: 'AuthError'
    })
  })

  it('maps mid candles and skips incomplete ones', async () => {
    const fetchFn = vi.fn(async () =>
      jsonRes(200, { candles: [candle(3600, true), candle(7200, false), candle(10800, true)] })
    )
    const p = new OandaProvider({
      getToken: () => 'tok',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    const out = await p.getCandles('EUR_USD', 'H1', 0, 10800)
    expect(out).toHaveLength(2)
    expect(out[0]).toEqual({ time: 3600, open: 1.1, high: 1.2, low: 1.0, close: 1.15, volume: 100 })
  })

  it('paginates ranges larger than 5000 candles', async () => {
    const fetchFn = vi.fn(async () => jsonRes(200, { candles: [] }))
    const p = new OandaProvider({
      getToken: () => 'tok',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    const step = TIMEFRAME_SECONDS.M1
    // 12000 candles worth of range → at most 5000 per request → 3 chunks.
    await p.getCandles('EUR_USD', 'M1', 0, 12000 * step)
    expect(fetchFn.mock.calls.length).toBe(3)
  })

  it('uses the practice host and Bearer auth', async () => {
    const fetchFn = vi.fn(async () => jsonRes(200, { candles: [] }))
    const p = new OandaProvider({
      getToken: () => 'secret',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    await p.getCandles('EUR_USD', 'H1', 0, 3600)
    const [url, opts] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(String(url)).toContain('https://api-fxpractice.oanda.com')
    expect(String(url)).toContain('granularity=H1')
    expect(String(url)).toContain('price=M')
    expect(opts.headers).toMatchObject({ Authorization: 'Bearer secret' })
  })

  it('maps 401 to AuthError without retrying', async () => {
    const fetchFn = vi.fn(async () => jsonRes(401, {}))
    const p = new OandaProvider({
      getToken: () => 'tok',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    await expect(p.getCandles('EUR_USD', 'H1', 0, 3600)).rejects.toMatchObject({
      kind: 'AuthError'
    })
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('retries transient 500s then succeeds', async () => {
    let n = 0
    const fetchFn = vi.fn(async () => {
      n++
      return n < 3 ? jsonRes(500, {}) : jsonRes(200, { candles: [candle(3600, true)] })
    })
    const p = new OandaProvider({
      getToken: () => 'tok',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    const out = await p.getCandles('EUR_USD', 'H1', 0, 3600)
    expect(out).toHaveLength(1)
    expect(fetchFn).toHaveBeenCalledTimes(3)
  })

  it('surfaces RateLimitError after exhausting retries on 429', async () => {
    const fetchFn = vi.fn(async () => jsonRes(429, {}))
    const p = new OandaProvider({
      getToken: () => 'tok',
      getEnvironment: () => 'practice',
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: noSleep
    })
    const err = await p.getCandles('EUR_USD', 'H1', 0, 3600).catch((e) => e)
    expect(isProviderError(err)).toBe(true)
    expect(err.kind).toBe('RateLimitError')
  })
})
