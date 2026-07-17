import type {
  ISeriesPrimitive,
  IPrimitivePaneView,
  IPrimitivePaneRenderer,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  Time
} from 'lightweight-charts'
import type { Drawing } from '@shared/types'
import type { DrawingSource } from './types'
import { DRAWING_STYLE } from './types'
import { pointToPixel } from './coords'

// The canvas target type (CanvasRenderingTarget2D) is not re-exported by
// lightweight-charts, so derive it from the renderer's own draw signature.
type RenderTarget = Parameters<IPrimitivePaneRenderer['draw']>[0]

/**
 * A single Lightweight Charts v5 series primitive that renders ALL drawings for
 * the active series (plus the in-progress preview and selection handles). Using
 * one primitive inside the chart's own draw cycle means coordinate conversion,
 * pan/zoom sync, and z-ordering come for free — no drifting overlay canvas.
 */
class DrawingPaneRenderer implements IPrimitivePaneRenderer {
  constructor(private readonly source: DrawingSource) {}

  draw(target: RenderTarget): void {
    const { chart, series } = this.source
    const state = this.source.getRenderState()

    target.useBitmapCoordinateSpace((scope) => {
      const ctx = scope.context
      const hr = scope.horizontalPixelRatio
      const vr = scope.verticalPixelRatio
      const cssWidth = scope.bitmapSize.width / hr

      const line = (ax: number, ay: number, bx: number, by: number): void => {
        ctx.beginPath()
        ctx.moveTo(ax * hr, ay * vr)
        ctx.lineTo(bx * hr, by * vr)
        ctx.stroke()
      }

      const handle = (x: number, y: number): void => {
        const r = DRAWING_STYLE.handleSize * hr
        ctx.beginPath()
        ctx.rect(x * hr - r, y * vr - r, r * 2, r * 2)
        ctx.fillStyle = DRAWING_STYLE.handleFill
        ctx.fill()
        ctx.lineWidth = 1 * hr
        ctx.strokeStyle = DRAWING_STYLE.handleStroke
        ctx.stroke()
      }

      const renderOne = (d: Drawing, isPreview: boolean): void => {
        const selected = d.id === state.selectedId
        ctx.strokeStyle = isPreview
          ? DRAWING_STYLE.preview
          : selected
            ? DRAWING_STYLE.lineSelected
            : DRAWING_STYLE.line
        ctx.lineWidth = (selected ? DRAWING_STYLE.widthSelected : DRAWING_STYLE.width) * vr
        ctx.setLineDash(isPreview ? [6 * hr, 4 * hr] : [])

        if (d.type === 'hline') {
          const y = series.priceToCoordinate(d.points[0].price)
          if (y === null) return
          line(0, y, cssWidth, y)
          if (selected) handle(cssWidth / 2, y)
        } else {
          const a = pointToPixel(chart, series, d.points[0])
          const b = pointToPixel(chart, series, d.points[1])
          if (!a || !b) return
          line(a.x, a.y, b.x, b.y)
          if (selected) {
            handle(a.x, a.y)
            handle(b.x, b.y)
          }
        }
        ctx.setLineDash([])
      }

      for (const d of state.drawings) renderOne(d, false)
      if (state.preview) renderOne(state.preview, true)
    })
  }
}

class DrawingPaneView implements IPrimitivePaneView {
  private readonly _renderer: DrawingPaneRenderer
  constructor(source: DrawingSource) {
    this._renderer = new DrawingPaneRenderer(source)
  }
  zOrder(): PrimitivePaneViewZOrder {
    return 'top'
  }
  renderer(): IPrimitivePaneRenderer {
    return this._renderer
  }
}

export class DrawingPrimitive implements ISeriesPrimitive<Time> {
  private readonly _paneView: DrawingPaneView
  constructor(private readonly source: DrawingSource) {
    this._paneView = new DrawingPaneView(source)
  }
  paneViews(): readonly IPrimitivePaneView[] {
    return [this._paneView]
  }
  updateAllViews(): void {
    // Views read live state from the source on each draw; nothing to cache.
  }
  attached(param: SeriesAttachedParameter<Time>): void {
    this.source.setRequestUpdate(param.requestUpdate)
  }
  detached(): void {
    this.source.setRequestUpdate(() => {})
  }
}
