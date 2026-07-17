import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type { IpcApi } from '@shared/ipc'
import type { Candle, Drawing, Timeframe, OandaEnvironment } from '@shared/types'

// The renderer talks to main exclusively through this typed bridge. No Node,
// database, network, or filesystem access is ever exposed directly.
const api: IpcApi = {
  getCandles: (req) => ipcRenderer.invoke(IPC_CHANNELS.getCandles, req) as Promise<Candle[]>,
  getLiveCandle: (symbol: string, timeframe: Timeframe) =>
    ipcRenderer.invoke(IPC_CHANNELS.getLiveCandle, symbol, timeframe) as Promise<Candle | null>,
  listDrawings: (symbol: string, timeframe: Timeframe) =>
    ipcRenderer.invoke(IPC_CHANNELS.listDrawings, symbol, timeframe) as Promise<Drawing[]>,
  saveDrawing: (d: Drawing) =>
    ipcRenderer.invoke(IPC_CHANNELS.saveDrawing, d) as Promise<Drawing>,
  deleteDrawing: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.deleteDrawing, id) as Promise<void>,
  getSetting: (key: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.getSetting, key) as Promise<string | null>,
  setSetting: (key: string, value: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.setSetting, key, value) as Promise<void>,
  getProviderStatus: () => ipcRenderer.invoke(IPC_CHANNELS.getProviderStatus),
  setOandaToken: (token: string) => ipcRenderer.invoke(IPC_CHANNELS.setOandaToken, token),
  hasOandaToken: () => ipcRenderer.invoke(IPC_CHANNELS.hasOandaToken) as Promise<boolean>,
  setOandaEnvironment: (env: OandaEnvironment) =>
    ipcRenderer.invoke(IPC_CHANNELS.setOandaEnvironment, env)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('api', api)
} else {
  // Fallback only reached if contextIsolation were disabled (it is not).
  // @ts-expect-error window typing provided in renderer
  window.api = api
}
