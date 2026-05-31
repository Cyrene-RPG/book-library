import type { LibraryApi } from '../../preload/index'

declare global {
  interface Window {
    library: LibraryApi
  }
}

export {}
