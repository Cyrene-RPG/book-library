import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { loadEnvFromAppRoot } from './config'
import { initDatabase } from './database'
import { registerBookHandlers } from './ipc/books'
import { startSyncServer, stopSyncServer } from './sync-server'

const isDev = !app.isPackaged

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#363638',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.booklibrary.app')
  }

  loadEnvFromAppRoot(process.cwd())
  loadEnvFromAppRoot(join(__dirname, '..', '..'))

  initDatabase()
  registerBookHandlers()
  startSyncServer()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopSyncServer()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
