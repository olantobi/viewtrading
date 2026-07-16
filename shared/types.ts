// Types shared across the Electron main process and the renderer.
// This module is the single source of truth — it must never import Node or
// browser-only APIs so both processes can consume it safely.

/** Canonical timeframe enum. Values match OANDA granularities directly. */
export type Timeframe = 'M1' | 'M5' | 'M15' | 'M30' | 'H1' | 'H4' | 'D'

export const TIMEFRAMES: readonly Timeframe[] = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D']

/** Duration of one timeframe bar, in seconds. */
export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  M1: 60,
  M5: 5 * 60,
  M15: 15 * 60,
  M30: 30 * 60,
  H1: 60 * 60,
  H4: 4 * 60 * 60,
  D: 24 * 60 * 60
}

/**
 * A single candle. `time` is UTC epoch **seconds** — the native unit for
 * TradingView Lightweight Charts. Conversion happens at the provider boundary
 * and never downstream.
 */
export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export type DrawingType = 'hline' | 'trendline'

/** A point in chart coordinate space (time + price), never pixels. */
export interface ChartPoint {
  time: number
  price: number
}

/**
 * A persisted drawing. Coordinates live in (time, price) space so they stay
 * glued to the chart through pan and zoom.
 */
export interface Drawing {
  id: string
  symbol: string
  timeframe: Timeframe
  type: DrawingType
  /** hline: single point (price used). trendline: two points. */
  points: ChartPoint[]
  createdAt: number
  updatedAt: number
}

export type OandaEnvironment = 'practice' | 'live'
