import type { IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts'
import type { ChartPoint } from '@shared/types'

export interface Pixel {
  x: number
  y: number
}

/** Convert a (time, price) point to pixel coordinates, or null if off-screen. */
export function pointToPixel(
  chart: IChartApi,
  series: ISeriesApi<'Candlestick'>,
  p: ChartPoint
): Pixel | null {
  const x = chart.timeScale().timeToCoordinate(p.time as UTCTimestamp)
  const y = series.priceToCoordinate(p.price)
  if (x === null || y === null) return null
  return { x, y }
}

/** Convert pixel coordinates to a (time, price) point, or null if undefined. */
export function pixelToPoint(
  chart: IChartApi,
  series: ISeriesApi<'Candlestick'>,
  x: number,
  y: number
): ChartPoint | null {
  const time = chart.timeScale().coordinateToTime(x)
  const price = series.coordinateToPrice(y)
  if (time === null || price === null) return null
  return { time: time as number, price }
}

/** Perpendicular distance (px) from point (px,py) to segment (ax,ay)-(bx,by). */
export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - ax, py - ay)
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  const cx = ax + t * dx
  const cy = ay + t * dy
  return Math.hypot(px - cx, py - cy)
}
