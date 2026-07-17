import type { IChartApi, ISeriesApi } from 'lightweight-charts'
import type { Drawing, Timeframe, ChartPoint } from '@shared/types'
import type { DrawingSource, RenderState, Tool } from './types'
import { DrawingPrimitive } from './DrawingPrimitive'
import { pointToPixel, pixelToPoint, distanceToSegment, type Pixel } from './coords'
import { uuid } from '@/utils/uuid'

const HIT_TOLERANCE = 6 // px
const HANDLE_TOLERANCE = 7 // px
const PERSIST_DEBOUNCE = 250 // ms

type DragKind = 'move' | 'p0' | 'p1'
interface HitResult {
  id: string
  kind: DragKind
}
interface DragState {
  id: string
  kind: DragKind
  startMouse: Pixel
  origPoints: ChartPoint[]
}

export interface DrawingManagerCallbacks {
  getTool: () => Tool
  onToolConsumed: () => void
  onSelectionChange: (id: string | null) => void
  onCountChange: (n: number) => void
}

/**
 * Owns the drawing tool state, hit-testing, and persistence. Drawings live in
 * (time, price) space; pixels are computed only at render/hit-test time so they
 * survive pan and zoom. Renders through a single v5 series primitive.
 */
export class DrawingManager implements DrawingSource {
  readonly chart: IChartApi
  readonly series: ISeriesApi<'Candlestick'>
  private readonly container: HTMLElement
  private readonly callbacks: DrawingManagerCallbacks
  private readonly primitive: DrawingPrimitive

  private drawings: Drawing[] = []
  private selectedId: string | null = null
  private preview: Drawing | null = null
  private draftStart: ChartPoint | null = null
  private drag: DragState | null = null

  private symbol = ''
  private timeframe: Timeframe = 'H1'
  private requestUpdateFn: (() => void) | null = null
  private persistTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    chart: IChartApi,
    series: ISeriesApi<'Candlestick'>,
    container: HTMLElement,
    callbacks: DrawingManagerCallbacks
  ) {
    this.chart = chart
    this.series = series
    this.container = container
    this.callbacks = callbacks
    this.primitive = new DrawingPrimitive(this)
    this.series.attachPrimitive(this.primitive)

    container.addEventListener('mousedown', this.onMouseDown)
    container.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('mouseup', this.onMouseUp)
    window.addEventListener('keydown', this.onKeyDown)
  }

  // --- DrawingSource ---
  getRenderState(): RenderState {
    return { drawings: this.drawings, preview: this.preview, selectedId: this.selectedId }
  }
  setRequestUpdate(fn: () => void): void {
    this.requestUpdateFn = fn
  }
  private requestUpdate(): void {
    this.requestUpdateFn?.()
  }

  // --- Public API ---
  async loadFor(symbol: string, timeframe: Timeframe): Promise<void> {
    this.symbol = symbol
    this.timeframe = timeframe
    this.selectedId = null
    this.draftStart = null
    this.preview = null
    this.drawings = await window.api.listDrawings(symbol, timeframe)
    this.callbacks.onSelectionChange(null)
    this.callbacks.onCountChange(this.drawings.length)
    this.requestUpdate()
  }

  deleteSelected(): void {
    if (!this.selectedId) return
    const id = this.selectedId
    this.drawings = this.drawings.filter((d) => d.id !== id)
    window.api.deleteDrawing(id).catch((e) => console.error('deleteDrawing failed', e))
    this.select(null)
    this.callbacks.onCountChange(this.drawings.length)
    this.requestUpdate()
  }

  cancelDraft(): void {
    this.draftStart = null
    this.preview = null
    this.requestUpdate()
  }

  destroy(): void {
    this.flushPersist()
    this.container.removeEventListener('mousedown', this.onMouseDown)
    this.container.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('mouseup', this.onMouseUp)
    window.removeEventListener('keydown', this.onKeyDown)
    try {
      this.series.detachPrimitive(this.primitive)
    } catch {
      // series may already be disposed on chart teardown
    }
  }

  // --- Pointer handling ---
  private getMouse(e: MouseEvent): Pixel {
    const rect = this.container.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    const mouse = this.getMouse(e)
    const tool = this.callbacks.getTool()

    if (tool === 'hline') {
      const price = this.series.coordinateToPrice(mouse.y)
      if (price === null) return
      const time = this.chart.timeScale().coordinateToTime(mouse.x)
      const point: ChartPoint = { time: (time as number) ?? 0, price }
      this.addAndPersist(this.makeDrawing('hline', [point]))
      this.callbacks.onToolConsumed()
      return
    }

    if (tool === 'trendline') {
      const p = pixelToPoint(this.chart, this.series, mouse.x, mouse.y)
      if (!p) return
      if (!this.draftStart) {
        this.draftStart = p
        this.preview = this.makeDrawing('trendline', [p, { ...p }])
      } else {
        const drawing = this.makeDrawing('trendline', [this.draftStart, p])
        this.draftStart = null
        this.preview = null
        this.addAndPersist(drawing)
        this.callbacks.onToolConsumed()
      }
      this.requestUpdate()
      return
    }

    // cursor: select / begin drag
    const hit = this.hitTest(mouse)
    if (hit) {
      this.select(hit.id)
      const d = this.drawings.find((x) => x.id === hit.id)
      if (d) {
        this.drag = {
          id: hit.id,
          kind: hit.kind,
          startMouse: mouse,
          origPoints: d.points.map((pt) => ({ ...pt }))
        }
      }
    } else {
      this.select(null)
    }
  }

  private onMouseMove = (e: MouseEvent): void => {
    const mouse = this.getMouse(e)

    if (this.preview) {
      const p = pixelToPoint(this.chart, this.series, mouse.x, mouse.y)
      if (p) {
        this.preview = { ...this.preview, points: [this.preview.points[0], p] }
        this.requestUpdate()
      }
      return
    }

    if (this.drag) {
      this.applyDrag(mouse)
      this.requestUpdate()
      const d = this.drawings.find((x) => x.id === this.drag?.id)
      if (d) this.schedulePersist(d)
    }
  }

  private onMouseUp = (): void => {
    if (this.drag) {
      this.drag = null
      this.flushPersist()
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (document.activeElement?.tagName ?? '').toLowerCase()
    if (tag === 'input' || tag === 'textarea') return
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.selectedId) {
        e.preventDefault()
        this.deleteSelected()
      }
    } else if (e.key === 'Escape' && this.draftStart) {
      this.cancelDraft()
    }
  }

  private applyDrag(mouse: Pixel): void {
    const d = this.drawings.find((x) => x.id === this.drag?.id)
    if (!d || !this.drag) return
    const { kind, startMouse, origPoints } = this.drag
    const dx = mouse.x - startMouse.x
    const dy = mouse.y - startMouse.y

    if (d.type === 'hline') {
      const price = this.series.coordinateToPrice(mouse.y)
      if (price !== null) d.points = [{ ...d.points[0], price }]
      return
    }

    if (kind === 'move') {
      const next: ChartPoint[] = []
      for (const orig of origPoints) {
        const px = pointToPixel(this.chart, this.series, orig)
        if (!px) return
        const moved = pixelToPoint(this.chart, this.series, px.x + dx, px.y + dy)
        if (!moved) return
        next.push(moved)
      }
      d.points = next
    } else {
      const idx = kind === 'p0' ? 0 : 1
      const moved = pixelToPoint(this.chart, this.series, mouse.x, mouse.y)
      if (!moved) return
      const points = d.points.map((pt) => ({ ...pt }))
      points[idx] = moved
      d.points = points
    }
  }

  // --- Hit testing (pixel space, ~6px tolerance) ---
  private hitTest(mouse: Pixel): HitResult | null {
    for (let i = this.drawings.length - 1; i >= 0; i--) {
      const d = this.drawings[i]
      if (d.id === this.selectedId && d.type === 'trendline') {
        const a = pointToPixel(this.chart, this.series, d.points[0])
        const b = pointToPixel(this.chart, this.series, d.points[1])
        if (a && Math.hypot(mouse.x - a.x, mouse.y - a.y) <= HANDLE_TOLERANCE) {
          return { id: d.id, kind: 'p0' }
        }
        if (b && Math.hypot(mouse.x - b.x, mouse.y - b.y) <= HANDLE_TOLERANCE) {
          return { id: d.id, kind: 'p1' }
        }
      }
      if (d.type === 'hline') {
        const y = this.series.priceToCoordinate(d.points[0].price)
        if (y !== null && Math.abs(mouse.y - y) <= HIT_TOLERANCE) return { id: d.id, kind: 'move' }
      } else {
        const a = pointToPixel(this.chart, this.series, d.points[0])
        const b = pointToPixel(this.chart, this.series, d.points[1])
        if (a && b && distanceToSegment(mouse.x, mouse.y, a.x, a.y, b.x, b.y) <= HIT_TOLERANCE) {
          return { id: d.id, kind: 'move' }
        }
      }
    }
    return null
  }

  // --- Helpers ---
  private makeDrawing(type: Drawing['type'], points: ChartPoint[]): Drawing {
    const now = Date.now()
    return {
      id: uuid(),
      symbol: this.symbol,
      timeframe: this.timeframe,
      type,
      points,
      createdAt: now,
      updatedAt: now
    }
  }

  private addAndPersist(d: Drawing): void {
    this.drawings.push(d)
    this.select(d.id)
    this.callbacks.onCountChange(this.drawings.length)
    window.api.saveDrawing(d).catch((e) => console.error('saveDrawing failed', e))
    this.requestUpdate()
  }

  private select(id: string | null): void {
    if (this.selectedId === id) return
    this.selectedId = id
    this.callbacks.onSelectionChange(id)
    this.requestUpdate()
  }

  private schedulePersist(d: Drawing): void {
    d.updatedAt = Date.now()
    if (this.persistTimer) clearTimeout(this.persistTimer)
    const snapshot: Drawing = { ...d, points: d.points.map((p) => ({ ...p })) }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null
      window.api.saveDrawing(snapshot).catch((e) => console.error('saveDrawing failed', e))
    }, PERSIST_DEBOUNCE)
  }

  private flushPersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer)
      this.persistTimer = null
    }
    const d = this.drawings.find((x) => x.id === this.selectedId)
    if (d) {
      window.api
        .saveDrawing({ ...d, points: d.points.map((p) => ({ ...p })) })
        .catch((e) => console.error('saveDrawing failed', e))
    }
  }
}
