import type { LibraryApi } from './index'

declare global {
  interface Window {
    library: LibraryApi
  }
}

export {}
