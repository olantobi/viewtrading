import type { Candle, Timeframe, OandaEnvironment } from '@shared/types'
import { TIMEFRAME_SECONDS } from '@shared/types'
import type { MarketDataProvider } from './MarketDataProvider'
import { ProviderError, isProviderError } from './errors'

const HOSTS: Record<OandaEnvironment, string> = {
  practice: 'https://api-fxpractice.oanda.com',
  live: 'https://api-fxtrade.oanda.com'
}

const MAX_CANDLES_PER_REQUEST = 5000
const MAX_RETRIES = 4

interface OandaDeps {
  getToken: () => string | null
  getEnvironment: () => OandaEnvironment
  /** Injectable for tests; defaults to global fetch. */
  fetchFn?: typeof fetch
  /** Injectable delay for tests. */
  sleepFn?: (ms: number) => Promise<void>
}

interface OandaCandle {
  time: string // UNIX seconds (Accept-Datetime-Format: UNIX)
  volume: number
  complete: boolean
  mid?: { o: string; h: string; l: string; c: string }
}

interface OandaCandlesResponse {
  candles: OandaCandle[]
}

const defaultSleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/**
 * Fetches real candles from OANDA. Paginates the 5000-candle cap, skips
 * incomplete (still-forming) candles, retries transient failures with
 * exponential backoff, and surfaces typed ProviderErrors instead of raw throws.
 */
export class OandaProvider implements MarketDataProvider {
  readonly name = 'oanda' as const
  private readonly getToken: () => string | null
  private readonly getEnvironment: () => OandaEnvironment
  private readonly fetchFn: typeof fetch
  private readonly sleepFn: (ms: number) => Promise<void>

  constructor(deps: OandaDeps) {
    this.getToken = deps.getToken
    this.getEnvironment = deps.getEnvironment
    this.fetchFn = deps.fetchFn ?? fetch
    this.sleepFn = deps.sleepFn ?? defaultSleep
  }

  async getCandles(
    symbol: string,
    timeframe: Timeframe,
    from: number,
    to: number
  ): Promise<Candle[]> {
    const token = this.getToken()
    if (!token) {
      throw new ProviderError('AuthError', 'No OANDA API token configured')
    }

    const host = HOSTS[this.getEnvironment()]
    const step = TIMEFRAME_SECONDS[timeframe]
    const chunkSeconds = MAX_CANDLES_PER_REQUEST * step
    const out: Candle[] = []

    for (let cursor = from; cursor <= to; cursor += chunkSeconds) {
      const chunkTo = Math.min(cursor + chunkSeconds, to)
      const url =
        `${host}/v3/instruments/${symbol}/candles` +
        `?granularity=${timeframe}&price=M&from=${cursor}&to=${chunkTo}`
      const body = await this.request(url, token)
      for (const c of body.candles) {
        if (!c.complete || !c.mid) continue // never serve a still-forming candle
        out.push({
          time: Math.floor(Number(c.time)),
          open: Number(c.mid.o),
          high: Number(c.mid.h),
          low: Number(c.mid.l),
          close: Number(c.mid.c),
          volume: c.volume
        })
      }
    }
    return out
  }

  /**
   * The most recent candle including the still-forming one (for live display).
   * Best-effort: returns null on any failure instead of throwing, and the
   * result is never cached (it isn't final yet).
   */
  async getLatestCandle(symbol: string, timeframe: Timeframe): Promise<Candle | null> {
    const token = this.getToken()
    if (!token) return null
    const host = HOSTS[this.getEnvironment()]
    const url = `${host}/v3/instruments/${symbol}/candles?granularity=${timeframe}&price=M&count=1`
    try {
      const body = await this.request(url, token)
      const c = body.candles[body.candles.length - 1]
      if (!c || !c.mid) return null
      return {
        time: Math.floor(Number(c.time)),
        open: Number(c.mid.o),
        high: Number(c.mid.h),
        low: Number(c.mid.l),
        close: Number(c.mid.c),
        volume: c.volume
      }
    } catch {
      return null
    }
  }

  private async request(url: string, token: string): Promise<OandaCandlesResponse> {
    let attempt = 0
    for (;;) {
      try {
        const res = await this.fetchFn(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Accept-Datetime-Format': 'UNIX',
            'Content-Type': 'application/json'
          }
        })

        if (res.status === 401 || res.status === 403) {
          throw new ProviderError('AuthError', 'OANDA rejected the API token (401/403)')
        }
        if (res.status === 429 || res.status >= 500) {
          // Transient: retry with backoff, then surface a typed error.
          if (attempt < MAX_RETRIES) {
            await this.backoff(attempt++)
            continue
          }
          const kind = res.status === 429 ? 'RateLimitError' : 'NetworkError'
          throw new ProviderError(kind, `OANDA request failed with status ${res.status}`)
        }
        if (!res.ok) {
          throw new ProviderError(
            'InvalidResponseError',
            `Unexpected OANDA status ${res.status}`
          )
        }
        return (await res.json()) as OandaCandlesResponse
      } catch (err) {
        if (isProviderError(err)) throw err
        // Network-level failure (DNS, offline, aborted): retry then give up.
        if (attempt < MAX_RETRIES) {
          await this.backoff(attempt++)
          continue
        }
        const message = err instanceof Error ? err.message : String(err)
        throw new ProviderError('NetworkError', `Network error contacting OANDA: ${message}`)
      }
    }
  }

  private backoff(attempt: number): Promise<void> {
    const base = 300 * 2 ** attempt
    const jitter = Math.random() * 200
    return this.sleepFn(base + jitter)
  }
}
