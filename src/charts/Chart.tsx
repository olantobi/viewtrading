import { useEffect, useRef } from 'react'
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type UTCTimestamp
} from 'lightweight-charts'
import type { Candle } from '@shared/types'
import { CHART_COLORS } from './chartTheme'

interface ChartProps {
  candles: Candle[]
  /** Called once the chart + series exist, so parents can attach primitives. */
  onReady?: (chart: IChartApi, series: ISeriesApi<'Candlestick'>) => void
}

function toCandlestickData(candles: Candle[]): CandlestickData[] {
  return candles.map((c) => ({
    time: c.time as UTCTimestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close
  }))
}

/**
 * Empty-capable candlestick chart. Owns the Lightweight Charts instance,
 * resizes with its container via ResizeObserver, and calls chart.remove() on
 * unmount (the library leaks otherwise).
 */
export function Chart({ candles, onReady }: ChartProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: CHART_COLORS.background },
        textColor: CHART_COLORS.text,
        attributionLogo: false
      },
      grid: {
        vertLines: { color: CHART_COLORS.grid },
        horzLines: { color: CHART_COLORS.grid }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: CHART_COLORS.crosshair, labelBackgroundColor: CHART_COLORS.border },
        horzLine: { color: CHART_COLORS.crosshair, labelBackgroundColor: CHART_COLORS.border }
      },
      rightPriceScale: { borderColor: CHART_COLORS.border },
      timeScale: {
        borderColor: CHART_COLORS.border,
        timeVisible: true,
        secondsVisible: false
      }
    })

    const series = chart.addSeries(CandlestickSeries, {
      upColor: CHART_COLORS.bull,
      downColor: CHART_COLORS.bear,
      borderUpColor: CHART_COLORS.bull,
      borderDownColor: CHART_COLORS.bear,
      wickUpColor: CHART_COLORS.bull,
      wickDownColor: CHART_COLORS.bear
    })

    chartRef.current = chart
    seriesRef.current = series
    onReadyRef.current?.(chart, series)

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) chart.resize(rect.width, rect.height)
    })
    ro.observe(container)

    return () => {
      ro.disconnect()
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [])

  // Push candle updates without recreating the chart.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    series.setData(toCandlestickData(candles))
    if (candles.length > 0) chartRef.current?.timeScale().fitContent()
  }, [candles])

  return <div ref={containerRef} className="h-full w-full" />
}
