import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { initDb, closeDb } from './db/db'
import { registerIpc } from './ipc/registerIpc'
import { loadWindowBounds, trackWindowBounds } from './windowState'

function createWindow(): BrowserWindow {
  const bounds = loadWindowBounds()
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 800,
    minHeight: 600,
    show: false,
    backgroundColor: '#111827',
    autoHideMenuBar: true,
    title: 'Forex Chart',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      // Security settings are non-negotiable (see AGENTS.md).
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false // better-sqlite3 preload bridge needs Node in main only; renderer stays isolated
    }
  })

  win.on('ready-to-show', () => win.show())
  trackWindowBounds(win)

  if (is.dev) {
    // Surface renderer console output in the main process log during development.
    win.webContents.on('console-message', (_e, level, message) => {
      const tag = level >= 3 ? 'ERROR' : level === 2 ? 'WARN' : 'LOG'
      console.log(`[renderer:${tag}] ${message}`)
    })
  }

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.forexchart.app')

  // DB + IPC must be ready before any window can round-trip through the bridge.
  initDb()
  registerIpc()

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  closeDb()
})
