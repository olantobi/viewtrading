import type { BrowserWindow } from 'electron'
import { screen } from 'electron'
import { settingsRepo } from './db/settingsRepo'
import { SETTING_KEYS } from '@shared/ipc'

interface Bounds {
  x?: number
  y?: number
  width: number
  height: number
}

const DEFAULTS: Bounds = { width: 1280, height: 800 }

/** Load saved window bounds, discarding positions that are now off-screen. */
export function loadWindowBounds(): Bounds {
  const raw = settingsRepo.get(SETTING_KEYS.windowBounds)
  if (!raw) return DEFAULTS
  try {
    const b = JSON.parse(raw) as Bounds
    if (typeof b.width !== 'number' || typeof b.height !== 'number') return DEFAULTS
    // Ignore a stored position that no longer intersects any display.
    if (typeof b.x === 'number' && typeof b.y === 'number') {
      const visible = screen.getAllDisplays().some((d) => {
        const wa = d.workArea
        return (
          b.x! < wa.x + wa.width &&
          b.x! + b.width > wa.x &&
          b.y! < wa.y + wa.height &&
          b.y! + b.height > wa.y
        )
      })
      if (!visible) return { width: b.width, height: b.height }
    }
    return b
  } catch {
    return DEFAULTS
  }
}

/** Persist the window's current bounds (debounced) on move/resize/close. */
export function trackWindowBounds(win: BrowserWindow): void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const save = (): void => {
    if (win.isDestroyed() || win.isMinimized() || win.isMaximized()) return
    const { x, y, width, height } = win.getBounds()
    settingsRepo.set(SETTING_KEYS.windowBounds, JSON.stringify({ x, y, width, height }))
  }
  const schedule = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(save, 400)
  }
  win.on('resize', schedule)
  win.on('move', schedule)
  win.on('close', save)
}
