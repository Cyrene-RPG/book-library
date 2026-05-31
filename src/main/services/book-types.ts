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
