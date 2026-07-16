import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type { Timeframe, Drawing } from '@shared/types'
import { settingsRepo } from '../db/settingsRepo'
import { drawingRepo } from '../db/drawingRepo'
import { fetchCandles } from '../providers/providerManager'

interface GetCandlesRequest {
  symbol: string
  timeframe: Timeframe
  from: number
  to: number
}

/** Registers every IPC handler. */
export function registerIpc(): void {
  ipcMain.handle(IPC_CHANNELS.getSetting, (_e, key: string) => settingsRepo.get(key))
  ipcMain.handle(IPC_CHANNELS.setSetting, (_e, key: string, value: string) =>
    settingsRepo.set(key, value)
  )

  ipcMain.handle(IPC_CHANNELS.listDrawings, (_e, symbol: string, timeframe: Timeframe) =>
    drawingRepo.list(symbol, timeframe)
  )
  ipcMain.handle(IPC_CHANNELS.saveDrawing, (_e, d: Drawing) => drawingRepo.save(d))
  ipcMain.handle(IPC_CHANNELS.deleteDrawing, (_e, id: string) => drawingRepo.delete(id))

  ipcMain.handle(IPC_CHANNELS.getCandles, (_e, req: GetCandlesRequest) =>
    fetchCandles(req.symbol, req.timeframe, req.from, req.to)
  )
}
