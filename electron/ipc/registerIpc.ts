import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type { Timeframe, Drawing, OandaEnvironment } from '@shared/types'
import { settingsRepo } from '../db/settingsRepo'
import { drawingRepo } from '../db/drawingRepo'
import {
  fetchCandles,
  fetchLiveCandle,
  getProviderStatus,
  setOandaToken,
  hasOandaToken,
  setOandaEnvironment
} from '../providers/providerManager'
import { isProviderError } from '../providers/errors'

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

  ipcMain.handle(IPC_CHANNELS.getCandles, async (_e, req: GetCandlesRequest) => {
    try {
      return await fetchCandles(req.symbol, req.timeframe, req.from, req.to)
    } catch (err) {
      // Preserve the typed kind across the IPC boundary via the error message.
      if (isProviderError(err)) throw new Error(`${err.kind}: ${err.message}`)
      throw err
    }
  })

  ipcMain.handle(IPC_CHANNELS.getLiveCandle, (_e, symbol: string, timeframe: Timeframe) =>
    fetchLiveCandle(symbol, timeframe)
  )

  ipcMain.handle(IPC_CHANNELS.getProviderStatus, () => getProviderStatus())
  ipcMain.handle(IPC_CHANNELS.setOandaToken, (_e, token: string) => setOandaToken(token))
  ipcMain.handle(IPC_CHANNELS.hasOandaToken, () => hasOandaToken())
  ipcMain.handle(IPC_CHANNELS.setOandaEnvironment, (_e, env: OandaEnvironment) =>
    setOandaEnvironment(env)
  )
}
