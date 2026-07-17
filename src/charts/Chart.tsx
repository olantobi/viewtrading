import { useEffect, useRef } from 'react'
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  PriceLineSource,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type UTCTimestamp
} from 'lightweight-charts'
import type { Candle, Timeframe } from '@shared/types'
import { CHART_COLORS } from './chartTheme'
import { DrawingManager } from './drawings/DrawingManager'
import { useDrawingStore } from '@/stores/drawingStore'
import { useChartStore } from '@/stores/chartStore'

interface ChartProps {
  candles: Candle[]
  symbol: string
  timeframe: Timeframe
}

/** How often to poll the current forming candle for live price updates. */
const LIVE_POLL_MS = 5000
/** Load older history when fewer than this many bars remain to the left. */
const HISTORY_TRIGGER_BARS = 20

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
 * Candlestick chart with an attached drawing layer. Owns the Lightweight Charts
 * instance + DrawingManager, resizes via ResizeObserver, and tears both down on
 * unmount (the library leaks otherwise).
 */
export function Chart({ candles, symbol, timeframe }: ChartProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const managerRef = useRef<DrawingManager | null>(null)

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
      timeScale: { borderColor: CHART_COLORS.border, timeVisible: true, secondsVisible: false }
    })

    const series = chart.addSeries(CandlestickSeries, {
      upColor: CHART_COLORS.bull,
      downColor: CHART_COLORS.bear,
      borderUpColor: CHART_COLORS.bull,
      borderDownColor: CHART_COLORS.bear,
      wickUpColor: CHART_COLORS.bull,
      wickDownColor: CHART_COLORS.bear,
      // Always show the last (current/forming) bar's price on the axis, even
      // when the latest candle is scrolled off-screen.
      lastValueVisible: true,
      priceLineVisible: true,
      priceLineSource: PriceLineSource.LastBar
    })

    chartRef.current = chart
    seriesRef.current = series

    // Lazy-load older history when the user scrolls near the left edge.
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (!range) return
      const barsBefore = series.barsInLogicalRange(range)?.barsBefore
      if (barsBefore != null && barsBefore < HISTORY_TRIGGER_BARS) {
        void useChartStore.getState().loadOlder()
      }
    })

    const store = useDrawingStore.getState()
    const manager = new DrawingManager(chart, series, container, {
      getTool: () => useDrawingStore.getState().tool,
      onToolConsumed: () => useDrawingStore.getState().setTool('cursor'),
      onSelectionChange: (id) => useDrawingStore.getState().setSelectedId(id),
      onCountChange: (n) => useDrawingStore.getState().setCount(n)
    })
    managerRef.current = manager
    store.setManager(manager)

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) chart.resize(rect.width, rect.height)
    })
    ro.observe(container)

    return () => {
      ro.disconnect()
      manager.destroy()
      useDrawingStore.getState().setManager(null)
      managerRef.current = null
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [])

  // Fit the view once per symbol/timeframe. Reset the flags when either changes
  // so live updates (below) never yank the user's pan/zoom.
  const fittedRef = useRef(false)
  const hasDataRef = useRef(false)
  const prevFirstTimeRef = useRef<number | null>(null)
  useEffect(() => {
    fittedRef.current = false
    hasDataRef.current = false
    prevFirstTimeRef.current = null
  }, [symbol, timeframe])

  // Push candle updates without recreating the chart.
  useEffect(() => {
    const series = seriesRef.current
    const chart = chartRef.current
    if (!series || !chart) return
    const timeScale = chart.timeScale()
    const prevRange = timeScale.getVisibleLogicalRange()
    const prevFirst = prevFirstTimeRef.current

    series.setData(toCandlestickData(candles))
    hasDataRef.current = candles.length > 0
    const newFirst = candles[0]?.time ?? null

    if (candles.length > 0 && !fittedRef.current) {
      timeScale.fitContent()
      fittedRef.current = true
    } else if (prevRange && prevFirst != null && newFirst != null && newFirst < prevFirst) {
      // Older bars were prepended — shift the visible range so the same bars
      // stay in view instead of jumping.
      const prepended = candles.findIndex((c) => c.time >= prevFirst)
      if (prepended > 0) {
        timeScale.setVisibleLogicalRange({
          from: prevRange.from + prepended,
          to: prevRange.to + prepended
        })
      }
    }
    prevFirstTimeRef.current = newFirst
  }, [candles])

  // Load drawings for the active symbol/timeframe.
  useEffect(() => {
    void managerRef.current?.loadFor(symbol, timeframe)
  }, [symbol, timeframe])

  // Live updates: poll the current forming candle and update only the last bar.
  useEffect(() => {
    let active = true
    const poll = async (): Promise<void> => {
      try {
        const c = await window.api.getLiveCandle(symbol, timeframe)
        if (!active || !c || !hasDataRef.current) return
        seriesRef.current?.update({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close
        })
      } catch {
        // Live updates are best-effort; ignore transient failures.
      }
    }
    void poll()
    const id = setInterval(poll, LIVE_POLL_MS)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [symbol, timeframe])

  return <div ref={containerRef} className="h-full w-full" />
}
