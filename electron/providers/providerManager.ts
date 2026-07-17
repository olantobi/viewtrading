import type { Candle, Timeframe, OandaEnvironment } from '@shared/types'
import type { ProviderStatus } from '@shared/ipc'
import { SETTING_KEYS } from '@shared/ipc'
import type { MarketDataProvider } from './MarketDataProvider'
import { MockProvider } from './MockProvider'
import { OandaProvider } from './OandaProvider'
import { tokenStore } from '../security/tokenStore'
import { settingsRepo } from '../db/settingsRepo'
import { getCachedCandles } from '../cache/candleCache'

const mock = new MockProvider()

function getEnvironment(): OandaEnvironment {
  return settingsRepo.get(SETTING_KEYS.oandaEnvironment) === 'live' ? 'live' : 'practice'
}

const oanda = new OandaProvider({
  getToken: () => tokenStore.get(),
  getEnvironment
})

/**
 * Uses OANDA when a token is configured, otherwise the offline mock. This keeps
 * the app fully runnable with no credentials (Development Principles).
 */
export function getActiveProvider(): MarketDataProvider {
  return tokenStore.has() ? oanda : mock
}

/**
 * Cache namespace for the active provider. Mock, OANDA practice, and OANDA live
 * each get their own cache so their data never mixes.
 */
export function getActiveSource(): string {
  return tokenStore.has() ? `oanda:${getEnvironment()}` : 'mock'
}

export async function fetchCandles(
  symbol: string,
  timeframe: Timeframe,
  from: number,
  to: number
): Promise<Candle[]> {
  return getCachedCandles(getActiveSource(), getActiveProvider(), symbol, timeframe, from, to)
}

/** The current (possibly forming) candle for live updates; null if unsupported. */
export async function fetchLiveCandle(
  symbol: string,
  timeframe: Timeframe
): Promise<Candle | null> {
  const provider = getActiveProvider()
  return provider.getLatestCandle ? provider.getLatestCandle(symbol, timeframe) : null
}

export function getProviderStatus(): ProviderStatus {
  const hasToken = tokenStore.has()
  return {
    active: hasToken ? 'oanda' : 'mock',
    environment: getEnvironment(),
    hasToken,
    online: true
  }
}

export function setOandaToken(token: string): void {
  tokenStore.set(token)
}

export function hasOandaToken(): boolean {
  return tokenStore.has()
}

export function setOandaEnvironment(env: OandaEnvironment): void {
  settingsRepo.set(SETTING_KEYS.oandaEnvironment, env)
}
