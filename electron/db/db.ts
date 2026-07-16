import { app } from 'electron'
import { join } from 'path'
import Database from 'better-sqlite3'

let db: Database.Database | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS candles (
  symbol     TEXT NOT NULL,
  timeframe  TEXT NOT NULL,
  ts         INTEGER NOT NULL,   -- UTC epoch seconds
  open REAL NOT NULL, high REAL NOT NULL,
  low  REAL NOT NULL, close REAL NOT NULL,
  volume INTEGER NOT NULL,
  PRIMARY KEY (symbol, timeframe, ts)
);

CREATE TABLE IF NOT EXISTS synced_ranges (
  symbol    TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  from_ts   INTEGER NOT NULL,
  to_ts     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS drawings (
  id         TEXT PRIMARY KEY,
  symbol     TEXT NOT NULL,
  timeframe  TEXT NOT NULL,
  type       TEXT NOT NULL,      -- 'hline' | 'trendline'
  data       TEXT NOT NULL,      -- JSON: points in (ts, price)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_synced_ranges_key ON synced_ranges (symbol, timeframe);
CREATE INDEX IF NOT EXISTS idx_drawings_key ON drawings (symbol, timeframe);
`

/** Open (idempotently) the SQLite database in the app's userData directory. */
export function initDb(): Database.Database {
  if (db) return db
  const file = join(app.getPath('userData'), 'forex-chart.db')
  db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(SCHEMA)
  return db
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized — call initDb() first')
  return db
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
