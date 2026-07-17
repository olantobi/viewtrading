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
  /** Read cached candles for a source/symbol/timeframe within [from, to] inclusive. */
  read(source: string, symbol: string, timeframe: Timeframe, from: number, to: number): Candle[] {
    const rows = getDb()
      .prepare(
        `SELECT ts, open, high, low, close, volume FROM candles
         WHERE source = ? AND symbol = ? AND timeframe = ? AND ts >= ? AND ts <= ?
         ORDER BY ts ASC`
      )
      .all(source, symbol, timeframe, from, to) as CandleRow[]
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
  upsertMany(source: string, symbol: string, timeframe: Timeframe, candles: Candle[]): void {
    if (candles.length === 0) return
    const stmt = getDb().prepare(
      `INSERT INTO candles (source, symbol, timeframe, ts, open, high, low, close, volume)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(source, symbol, timeframe, ts) DO UPDATE SET
         open = excluded.open, high = excluded.high, low = excluded.low,
         close = excluded.close, volume = excluded.volume`
    )
    const insertAll = getDb().transaction((batch: Candle[]) => {
      for (const c of batch) {
        stmt.run(source, symbol, timeframe, c.time, c.open, c.high, c.low, c.close, c.volume)
      }
    })
    insertAll(candles)
  }
}
