import { getDb } from './db'
import { mergeIntervals, type Interval } from '@shared/intervals'
import type { Timeframe } from '@shared/types'

interface RangeRow {
  from_ts: number
  to_ts: number
}

/**
 * Tracks which [from, to] time windows have been synced from a given data
 * source for a symbol/timeframe. Rows are always stored merged, so reads return
 * a minimal set. Keying by `source` keeps mock and OANDA (practice/live) caches
 * from contaminating each other.
 */
export const syncedRangeRepo = {
  read(source: string, symbol: string, timeframe: Timeframe): Interval[] {
    const rows = getDb()
      .prepare(
        'SELECT from_ts, to_ts FROM synced_ranges WHERE source = ? AND symbol = ? AND timeframe = ?'
      )
      .all(source, symbol, timeframe) as RangeRow[]
    return mergeIntervals(rows.map((r) => ({ from: r.from_ts, to: r.to_ts })))
  },

  /** Union the given ranges into the stored coverage and re-persist merged. */
  add(source: string, symbol: string, timeframe: Timeframe, ranges: Interval[]): void {
    if (ranges.length === 0) return
    const existing = this.read(source, symbol, timeframe)
    const merged = mergeIntervals([...existing, ...ranges])
    const db = getDb()
    const write = db.transaction(() => {
      db.prepare(
        'DELETE FROM synced_ranges WHERE source = ? AND symbol = ? AND timeframe = ?'
      ).run(source, symbol, timeframe)
      const stmt = db.prepare(
        'INSERT INTO synced_ranges (source, symbol, timeframe, from_ts, to_ts) VALUES (?, ?, ?, ?, ?)'
      )
      for (const r of merged) stmt.run(source, symbol, timeframe, r.from, r.to)
    })
    write()
  }
}
