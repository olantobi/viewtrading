import type { Candle, Drawing, Timeframe, OandaEnvironment } from './types'

/**
 * The IPC contract between renderer and main. Defined once here and imported
 * from both sides so the two processes can never drift.
 */
export interface IpcApi {
  getCandles(req: {
    symbol: string
    timeframe: Timeframe
    from: number
    to: number
  }): Promise<Candle[]>
  /** The current (possibly still-forming) candle for live updates, or null. */
  getLiveCandle(symbol: string, timeframe: Timeframe): Promise<Candle | null>
  listDrawings(symbol: string, timeframe: Timeframe): Promise<Drawing[]>
  saveDrawing(d: Drawing): Promise<Drawing>
  deleteDrawing(id: string): Promise<void>
  getSetting(key: string): Promise<string | null>
  setSetting(key: string, value: string): Promise<void>
  // Provider / OANDA management
  getProviderStatus(): Promise<ProviderStatus>
  setOandaToken(token: string): Promise<void>
  hasOandaToken(): Promise<boolean>
  setOandaEnvironment(env: OandaEnvironment): Promise<void>
}

/** Channel names, kept in one place to avoid string drift. */
export const IPC_CHANNELS = {
  getCandles: 'candles:get',
  getLiveCandle: 'candles:live',
  listDrawings: 'drawings:list',
  saveDrawing: 'drawings:save',
  deleteDrawing: 'drawings:delete',
  getSetting: 'settings:get',
  setSetting: 'settings:set',
  getProviderStatus: 'provider:status',
  setOandaToken: 'provider:setToken',
  hasOandaToken: 'provider:hasToken',
  setOandaEnvironment: 'provider:setEnv'
} as const

/** Which data source is currently active and whether it is usable. */
export interface ProviderStatus {
  active: 'mock' | 'oanda'
  environment: OandaEnvironment
  hasToken: boolean
  online: boolean
}

/** Setting keys persisted in the settings table. */
export const SETTING_KEYS = {
  lastSymbol: 'last_symbol',
  lastTimeframe: 'last_timeframe',
  oandaEnvironment: 'oanda_environment',
  oandaToken: 'oanda_token',
  activeProvider: 'active_provider',
  windowBounds: 'window_bounds'
} as const

/** Typed error surfaced from the provider layer instead of a raw throw. */
export type ProviderErrorKind =
  | 'AuthError'
  | 'RateLimitError'
  | 'NetworkError'
  | 'InvalidResponseError'

export interface ProviderErrorShape {
  kind: ProviderErrorKind
  message: string
}
