import { getDb } from './db'
import type { Candle, Timeframe } from '@shared/types'

interface CandleRow {
  ts: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export const candleRepo = {
  /** Read cached candles for a symbol/timeframe within [from, to] inclusive. */
  read(symbol: string, timeframe: Timeframe, from: number, to: number): Candle[] {
    const rows = getDb()
      .prepare(
        `SELECT ts, open, high, low, close, volume FROM candles
         WHERE symbol = ? AND timeframe = ? AND ts >= ? AND ts <= ?
         ORDER BY ts ASC`
      )
      .all(symbol, timeframe, from, to) as CandleRow[]
    return rows.map((r) => ({
      time: r.ts,
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.close,
      volume: r.volume
    }))
  },

  /** Insert-or-replace a batch of candles in a single transaction. */
  upsertMany(symbol: string, timeframe: Timeframe, candles: Candle[]): void {
    if (candles.length === 0) return
    const stmt = getDb().prepare(
      `INSERT INTO candles (symbol, timeframe, ts, open, high, low, close, volume)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(symbol, timeframe, ts) DO UPDATE SET
         open = excluded.open, high = excluded.high, low = excluded.low,
         close = excluded.close, volume = excluded.volume`
    )
    const insertAll = getDb().transaction((batch: Candle[]) => {
      for (const c of batch) {
        stmt.run(symbol, timeframe, c.time, c.open, c.high, c.low, c.close, c.volume)
      }
    })
    insertAll(candles)
  }
}
