import { safeStorage } from 'electron'
import { settingsRepo } from '../db/settingsRepo'
import { SETTING_KEYS } from '@shared/ipc'

interface StoredToken {
  encrypted: boolean
  value: string // base64
}

/**
 * Stores the OANDA API token encrypted via Electron safeStorage, persisted in
 * the settings table. The plaintext token never leaves the main process and is
 * never written to source or a .env file. If OS encryption is unavailable we
 * fall back to base64 (obfuscation only) and flag it as unencrypted.
 */
export const tokenStore = {
  set(token: string): void {
    const trimmed = token.trim()
    if (!trimmed) {
      settingsRepo.delete(SETTING_KEYS.oandaToken)
      return
    }
    const encrypted = safeStorage.isEncryptionAvailable()
    const value = encrypted
      ? safeStorage.encryptString(trimmed).toString('base64')
      : Buffer.from(trimmed, 'utf8').toString('base64')
    const record: StoredToken = { encrypted, value }
    settingsRepo.set(SETTING_KEYS.oandaToken, JSON.stringify(record))
  },

  get(): string | null {
    const raw = settingsRepo.get(SETTING_KEYS.oandaToken)
    if (!raw) return null
    try {
      const record = JSON.parse(raw) as StoredToken
      const buf = Buffer.from(record.value, 'base64')
      return record.encrypted ? safeStorage.decryptString(buf) : buf.toString('utf8')
    } catch {
      return null
    }
  },

  has(): boolean {
    return settingsRepo.get(SETTING_KEYS.oandaToken) != null
  },

  clear(): void {
    settingsRepo.delete(SETTING_KEYS.oandaToken)
  }
}
