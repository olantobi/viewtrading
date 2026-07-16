import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type { Timeframe, Drawing } from '@shared/types'
import { settingsRepo } from '../db/settingsRepo'
import { drawingRepo } from '../db/drawingRepo'

/**
 * Registers the IPC handlers available at this milestone. Candle and provider
 * handlers are wired in later milestones (M4/M5) alongside the provider layer.
 */
export function registerSettingsAndDrawingIpc(): void {
  ipcMain.handle(IPC_CHANNELS.getSetting, (_e, key: string) => settingsRepo.get(key))
  ipcMain.handle(IPC_CHANNELS.setSetting, (_e, key: string, value: string) =>
    settingsRepo.set(key, value)
  )

  ipcMain.handle(IPC_CHANNELS.listDrawings, (_e, symbol: string, timeframe: Timeframe) =>
    drawingRepo.list(symbol, timeframe)
  )
  ipcMain.handle(IPC_CHANNELS.saveDrawing, (_e, d: Drawing) => drawingRepo.save(d))
  ipcMain.handle(IPC_CHANNELS.deleteDrawing, (_e, id: string) => drawingRepo.delete(id))
}
