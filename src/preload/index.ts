import { contextBridge, ipcRenderer } from 'electron'

const IPC_TIMEOUT_MS = 20_000

function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  return Promise.race([
    ipcRenderer.invoke(channel, ...args) as Promise<T>,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`${channel} timed out`)), IPC_TIMEOUT_MS)
    })
  ])
}

export interface BookRecord {
  id: number
  isbn13: string | null
  title: string
  subtitle: string | null
  authors: string[]
  publisher: string | null
  publishedYear: number | null
  pageCount: number | null
  coverUrl: string | null
  workId: string | null
  format: string
  status: string
  location: string | null
  rating: number | null
  notes: string | null
  copyCount: number
  createdAt: string
  updatedAt: string
}

export interface AddBookInput {
  isbn?: string
  title?: string
  authors?: string[]
  status?: string
  location?: string
  force?: boolean
}

export interface AuthSessionInfo {
  configured: boolean
  signedIn: boolean
  email?: string
  userId?: string
}

const api = {
  listBooks: (query?: string): Promise<BookRecord[]> => invoke('books:list', query),
  getBook: (id: number): Promise<BookRecord | null> => invoke('books:get', id),
  lookupIsbn: (isbn: string) => invoke('books:lookup', isbn),
  addBook: (input: AddBookInput) => invoke('books:add', input),
  deleteBook: (id: number): Promise<boolean> => invoke('books:delete', id),
  updateBook: (id: number, patch: Record<string, unknown>) => invoke('books:update', id, patch),
  exportLibrary: (): Promise<string> => invoke('books:export'),
  getDataPath: (): Promise<{ folder: string; database: string }> => invoke('app:dataPath'),
  openDataFolder: (): Promise<void> => invoke('app:openDataFolder'),
  getSyncInfo: (): Promise<{
    url: string
    token: string
    port: number
    qrDataUrl: string
    bookCount: number
  }> => invoke('sync:info'),
  isCloudConfigured: (): Promise<boolean> => invoke('auth:configured'),
  getAuthSession: (): Promise<AuthSessionInfo> => invoke('auth:session'),
  signIn: (email: string, password: string) => invoke('auth:signIn', email, password),
  signUp: (email: string, password: string) => invoke('auth:signUp', email, password),
  signOut: (): Promise<void> => invoke('auth:signOut'),
  joinLibrary: (code: string) => invoke('auth:joinLibrary', code),
  getLibraryInfo: (): Promise<{
    name: string
    inviteCode: string
    memberCount: number
  } | null> => invoke('auth:libraryInfo')
}

contextBridge.exposeInMainWorld('library', api)

export type LibraryApi = typeof api
