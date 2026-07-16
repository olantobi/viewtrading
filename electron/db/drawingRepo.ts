import { getDb } from './db'
import type { Drawing, Timeframe, ChartPoint, DrawingType } from '@shared/types'

interface DrawingRow {
  id: string
  symbol: string
  timeframe: string
  type: string
  data: string
  created_at: number
  updated_at: number
}

function rowToDrawing(row: DrawingRow): Drawing {
  return {
    id: row.id,
    symbol: row.symbol,
    timeframe: row.timeframe as Timeframe,
    type: row.type as DrawingType,
    points: JSON.parse(row.data) as ChartPoint[],
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export const drawingRepo = {
  list(symbol: string, timeframe: Timeframe): Drawing[] {
    const rows = getDb()
      .prepare(
        'SELECT * FROM drawings WHERE symbol = ? AND timeframe = ? ORDER BY created_at ASC'
      )
      .all(symbol, timeframe) as DrawingRow[]
    return rows.map(rowToDrawing)
  },

  /** Insert or update a drawing (upsert on id). */
  save(d: Drawing): Drawing {
    getDb()
      .prepare(
        `INSERT INTO drawings (id, symbol, timeframe, type, data, created_at, updated_at)
         VALUES (@id, @symbol, @timeframe, @type, @data, @createdAt, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           data = excluded.data,
           type = excluded.type,
           updated_at = excluded.updated_at`
      )
      .run({
        id: d.id,
        symbol: d.symbol,
        timeframe: d.timeframe,
        type: d.type,
        data: JSON.stringify(d.points),
        createdAt: d.createdAt,
        updatedAt: d.updatedAt
      })
    return d
  },

  delete(id: string): void {
    getDb().prepare('DELETE FROM drawings WHERE id = ?').run(id)
  }
}
