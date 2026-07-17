import type { IChartApi, ISeriesApi } from 'lightweight-charts'
import type { Drawing } from '@shared/types'

export type Tool = 'cursor' | 'hline' | 'trendline'

export interface RenderState {
  drawings: Drawing[]
  /** In-progress drawing (e.g. trend-line preview) rendered above the rest. */
  preview: Drawing | null
  selectedId: string | null
}

/** What the render primitive needs from the DrawingManager. */
export interface DrawingSource {
  readonly chart: IChartApi
  readonly series: ISeriesApi<'Candlestick'>
  getRenderState(): RenderState
  setRequestUpdate(fn: () => void): void
}

export const DRAWING_STYLE = {
  line: '#3b82f6',
  lineSelected: '#60a5fa',
  preview: '#93c5fd',
  handleFill: '#ffffff',
  handleStroke: '#2563eb',
  width: 1.5,
  widthSelected: 2.5,
  handleSize: 4 // radius in CSS px
} as const
