import { getDb } from './db'

/** Key/value settings store. Values are opaque strings (JSON-encode as needed). */
export const settingsRepo = {
  get(key: string): string | null {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    return row?.value ?? null
  },

  set(key: string, value: string): void {
    getDb()
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value)
  },

  delete(key: string): void {
    getDb().prepare('DELETE FROM settings WHERE key = ?').run(key)
  }
}
