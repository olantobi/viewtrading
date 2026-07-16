import { describe, it, expect } from 'vitest'
import { MockProvider } from './MockProvider'
import { TIMEFRAME_SECONDS } from '@shared/types'

const provider = new MockProvider()

// A fixed weekday window (Wed 2024-01-03 00:00 UTC → +100h) to avoid weekends.
const FROM = Math.floor(Date.UTC(2024, 0, 3, 0, 0, 0) / 1000)
const TO = FROM + 100 * 3600

describe('MockProvider', () => {
  it('is deterministic — same inputs yield identical candles', async () => {
    const a = await provider.getCandles('EUR_USD', 'H1', FROM, TO)
    const b = await provider.getCandles('EUR_USD', 'H1', FROM, TO)
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(0)
  })

  it('produces OHLC where high >= max(open,close) and low <= min(open,close)', async () => {
    const candles = await provider.getCandles('GBP_USD', 'H1', FROM, TO)
    for (const c of candles) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close))
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close))
      expect(c.volume).toBeGreaterThan(0)
    }
  })

  it('aligns timestamps to the timeframe step and is strictly increasing', async () => {
    const step = TIMEFRAME_SECONDS.H1
    const candles = await provider.getCandles('USD_JPY', 'H1', FROM, TO)
    for (let i = 0; i < candles.length; i++) {
      expect(candles[i].time % step).toBe(0)
      if (i > 0) expect(candles[i].time).toBeGreaterThan(candles[i - 1].time)
    }
  })

  it('omits weekend candles', async () => {
    // Span across a weekend: Fri 2024-01-05 → Tue 2024-01-09
    const from = Math.floor(Date.UTC(2024, 0, 5, 0, 0, 0) / 1000)
    const to = Math.floor(Date.UTC(2024, 0, 9, 0, 0, 0) / 1000)
    const candles = await provider.getCandles('EUR_USD', 'D', from, to)
    for (const c of candles) {
      const day = new Date(c.time * 1000).getUTCDay()
      expect(day).not.toBe(6)
      expect(day).not.toBe(0)
    }
  })
})
