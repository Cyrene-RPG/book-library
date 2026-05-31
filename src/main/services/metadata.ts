export interface BookMetadata {
  isbn13: string
  title: string
  subtitle?: string
  authors: string[]
  publisher?: string
  publishedYear?: number
  pageCount?: number
  coverUrl?: string
  workId?: string
}

function normalizeIsbn(raw: string): string {
  return raw.replace(/[-\s]/g, '')
}

export async function fetchMetadataByIsbn(rawIsbn: string): Promise<BookMetadata | null> {
  const isbn = normalizeIsbn(rawIsbn)
  if (!/^\d{10}(\d{3})?$/.test(isbn)) return null

  const isbn13 = isbn.length === 10 ? isbn10ToIsbn13(isbn) : isbn

  const openLibrary = await fetchOpenLibrary(isbn13)
  if (openLibrary) return openLibrary

  return fetchGoogleBooks(isbn13)
}

async function fetchOpenLibrary(isbn13: string): Promise<BookMetadata | null> {
  try {
    const res = await fetch(
      `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn13}&format=json&jscmd=data`
    )
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, unknown>
    const key = `ISBN:${isbn13}`
    const book = data[key] as Record<string, unknown> | undefined
    if (!book) return null

    const authors = Array.isArray(book.authors)
      ? (book.authors as { name: string }[]).map((a) => a.name)
      : []

    const publishers = book.publishers as { name: string }[] | undefined
    const cover = book.cover as { medium?: string; large?: string } | undefined

    let workId: string | undefined
    const works = book.works as { key?: string }[] | undefined
    if (works?.[0]?.key) workId = works[0].key.replace('/works/', '')

    const publishDate = book.publish_date as string | undefined
    const year = publishDate ? parseInt(publishDate.slice(0, 4), 10) : undefined

    return {
      isbn13,
      title: String(book.title ?? 'Unknown title'),
      subtitle: book.subtitle as string | undefined,
      authors: authors.length ? authors : ['Unknown author'],
      publisher: publishers?.[0]?.name,
      publishedYear: Number.isFinite(year) ? year : undefined,
      pageCount: book.number_of_pages as number | undefined,
      coverUrl: cover?.large ?? cover?.medium,
      workId
    }
  } catch {
    return null
  }
}

async function fetchGoogleBooks(isbn13: string): Promise<BookMetadata | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn13}`
    )
    if (!res.ok) return null
    const data = (await res.json()) as { items?: Record<string, unknown>[] }
    const item = data.items?.[0]
    if (!item) return null

    const info = item.volumeInfo as Record<string, unknown>
    const imageLinks = info.imageLinks as Record<string, string> | undefined

    return {
      isbn13,
      title: String(info.title ?? 'Unknown title'),
      subtitle: info.subtitle as string | undefined,
      authors: (info.authors as string[]) ?? ['Unknown author'],
      publisher: info.publisher as string | undefined,
      publishedYear: info.publishedDate
        ? parseInt(String(info.publishedDate).slice(0, 4), 10)
        : undefined,
      pageCount: info.pageCount as number | undefined,
      coverUrl: imageLinks?.thumbnail?.replace('http:', 'https:')
    }
  } catch {
    return null
  }
}

function isbn10ToIsbn13(isbn10: string): string {
  const core = '978' + isbn10.slice(0, 9)
  let sum = 0
  for (let i = 0; i < 12; i++) {
    sum += parseInt(core[i], 10) * (i % 2 === 0 ? 1 : 3)
  }
  const check = (10 - (sum % 10)) % 10
  return core + String(check)
}
