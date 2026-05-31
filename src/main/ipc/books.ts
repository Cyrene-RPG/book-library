import { ipcMain } from 'electron'
import { isSupabaseConfigured } from '../config'
import {
  getAuthSession,
  signIn,
  signUp,
  signOut,
  joinLibraryByCode,
  getLibraryInfo
} from '../supabase/auth-service'
import {
  listBooks,
  getBook,
  lookupIsbn,
  addBookAsync,
  deleteBook,
  updateBook,
  exportLibrary,
  getOwnedIndex
} from '../services/books'
import { getDb } from '../database'
import { getLibraryDataPath } from '../database'
import QRCode from 'qrcode'
import os from 'os'
import { shell } from 'electron'

export function registerBookHandlers(): void {
  ipcMain.handle('auth:session', () => getAuthSession())
  ipcMain.handle('auth:configured', () => isSupabaseConfigured())
  ipcMain.handle('auth:signIn', (_e, email: string, password: string) => signIn(email, password))
  ipcMain.handle('auth:signUp', (_e, email: string, password: string) => signUp(email, password))
  ipcMain.handle('auth:signOut', () => signOut())
  ipcMain.handle('auth:joinLibrary', (_e, code: string) => joinLibraryByCode(code))
  ipcMain.handle('auth:libraryInfo', () => getLibraryInfo())

  ipcMain.handle('books:list', (_e, query?: string) => listBooks(query))
  ipcMain.handle('books:get', (_e, id: number) => getBook(id))
  ipcMain.handle('books:lookup', (_e, isbn: string) => lookupIsbn(isbn))
  ipcMain.handle('books:add', (_e, input) => addBookAsync(input))
  ipcMain.handle('books:delete', (_e, id: number) => deleteBook(id))
  ipcMain.handle('books:update', (_e, id: number, patch) => updateBook(id, patch))
  ipcMain.handle('books:export', () => exportLibrary())
  ipcMain.handle('app:dataPath', () => getLibraryDataPath())
  ipcMain.handle('app:openDataFolder', () => {
    shell.openPath(getLibraryDataPath().folder)
  })
  ipcMain.handle('sync:info', async () => {
    const token =
      (getDb().prepare(`SELECT value FROM sync_settings WHERE key = 'pairing_token'`).get() as {
        value: string
      })?.value ?? ''
    const port =
      (getDb().prepare(`SELECT value FROM sync_settings WHERE key = 'sync_port'`).get() as {
        value: string
      })?.value ?? '3847'

    const ip = getLocalIp()
    const url = `http://${ip}:${port}`

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({ url, token, name: 'Book Library PC' }),
      { margin: 1, width: 280 }
    )

    const books = await listBooks()
    return { url, token, port: Number(port), qrDataUrl, bookCount: books.length }
  })
}

function getLocalIp(): string {
  const nets = os.networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address
      }
    }
  }
  return '127.0.0.1'
}

export { getOwnedIndex }
