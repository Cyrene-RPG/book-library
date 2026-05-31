import type { BookRecord, AddBookInput } from '../services/book-types'
import { fetchMetadataByIsbn } from '../services/metadata'
import { checkDuplicates } from '../services/matching'
import { withTimeout } from '../utils/timeout'
import { getSupabase } from './client'
import { getActiveLibraryId } from './auth-service'

const QUERY_TIMEOUT_MS = 15_000

type BookRow = {
  id: number
  library_id: string
  isbn13: string | null
  title: string
  subtitle: string | null
  authors: string[] | unknown
  publisher: string | null
  published_year: number | null
  page_count: number | null
  cover_url: string | null
  work_id: string | null
  format: string
  status: string
  location: string | null
  rating: number | null
  notes: string | null
  copy_count: number
  created_at: string
  updated_at: string
}

function rowToBook(row: BookRow): BookRecord {
  const authors = Array.isArray(row.authors)
    ? row.authors.map(String)
    : typeof row.authors === 'string'
      ? JSON.parse(row.authors)
      : []

  return {
    id: row.id,
    isbn13: row.isbn13,
    title: row.title,
    subtitle: row.subtitle,
    authors,
    publisher: row.publisher,
    publishedYear: row.published_year,
    pageCount: row.page_count,
    coverUrl: row.cover_url,
    workId: row.work_id,
    format: row.format,
    status: row.status,
    location: row.location,
    rating: row.rating,
    notes: row.notes,
    copyCount: row.copy_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

async function requireClient() {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured')
  const libraryId = await getActiveLibraryId()
  if (!libraryId) throw new Error('Not signed in or no library selected')
  return { supabase, libraryId }
}

export async function listBooks(query?: string): Promise<BookRecord[]> {
  const { supabase, libraryId } = await requireClient()

  let q = supabase
    .from('books')
    .select('*')
    .eq('library_id', libraryId)
    .order('title', { ascending: true })

  if (query?.trim()) {
    const term = `%${query.trim()}%`
    q = q.or(
      `title.ilike.${term},authors.cs.${JSON.stringify(query.trim())},isbn13.ilike.${term},location.ilike.${term}`
    )
  }

  const { data, error } = await withTimeout(q, QUERY_TIMEOUT_MS, 'Load books')
  if (error) throw new Error(error.message)

  let rows = (data ?? []) as BookRow[]
  if (query?.trim()) {
    const lower = query.trim().toLowerCase()
    rows = rows.filter(
      (b) =>
        b.title.toLowerCase().includes(lower) ||
        JSON.stringify(b.authors).toLowerCase().includes(lower) ||
        (b.isbn13 ?? '').includes(lower) ||
        (b.location ?? '').toLowerCase().includes(lower)
    )
  }

  return rows.map(rowToBook)
}

export async function getBook(id: number): Promise<BookRecord | null> {
  const { supabase, libraryId } = await requireClient()
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .eq('library_id', libraryId)
    .eq('id', id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data ? rowToBook(data as BookRow) : null
}

export async function getOwnedIndex(): Promise<{
  version: string
  books: Array<{
    isbn13: string | null
    title: string
    authors: string[]
    workId: string | null
    status: string
    location: string | null
    coverUrl: string | null
    publishedYear: number | null
    format: string
  }>
}> {
  const books = await listBooks()
  const latest = books.reduce((max, b) => (b.updatedAt > max ? b.updatedAt : max), '')
  return {
    version: latest || new Date().toISOString(),
    books: books.map((b) => ({
      isbn13: b.isbn13,
      title: b.title,
      authors: b.authors,
      workId: b.workId,
      status: b.status,
      location: b.location,
      coverUrl: b.coverUrl,
      publishedYear: b.publishedYear,
      format: b.format
    }))
  }
}

export async function lookupIsbn(isbn: string) {
  const metadata = await fetchMetadataByIsbn(isbn)
  const library = await listBooks()

  if (!metadata) {
    return {
      metadata: null,
      duplicates: checkDuplicates(
        { isbn13: isbn.replace(/[-\s]/g, ''), title: '', authors: [] },
        library
      )
    }
  }

  return {
    metadata,
    duplicates: checkDuplicates(
      {
        isbn13: metadata.isbn13,
        title: metadata.title,
        authors: metadata.authors,
        workId: metadata.workId
      },
      library
    )
  }
}

export async function addBookAsync(input: AddBookInput) {
  const library = await listBooks()

  if (input.isbn) {
    const metadata = await fetchMetadataByIsbn(input.isbn)
    if (!metadata) {
      return { error: 'Could not find book for this ISBN. Try adding manually.' }
    }

    const dupes = checkDuplicates(
      {
        isbn13: metadata.isbn13,
        title: metadata.title,
        authors: metadata.authors,
        workId: metadata.workId
      },
      library
    )

    if (dupes.exactMatch && !input.force) {
      const { supabase, libraryId } = await requireClient()
      await supabase
        .from('books')
        .update({
          copy_count: dupes.exactMatch.copyCount + 1,
          updated_at: new Date().toISOString()
        })
        .eq('library_id', libraryId)
        .eq('id', dupes.exactMatch.id)
      return { book: (await getBook(dupes.exactMatch.id))! }
    }

    if (dupes.possibleDuplicates.length > 0 && !input.force) {
      return { error: 'POSSIBLE_DUPLICATE', possibleDuplicates: dupes.possibleDuplicates }
    }

    return insertBook({
      isbn13: metadata.isbn13,
      title: metadata.title,
      subtitle: metadata.subtitle,
      authors: metadata.authors,
      publisher: metadata.publisher,
      publishedYear: metadata.publishedYear,
      pageCount: metadata.pageCount,
      coverUrl: metadata.coverUrl,
      workId: metadata.workId,
      status: input.status ?? 'owned',
      location: input.location
    })
  }

  if (!input.title?.trim()) {
    return { error: 'Title is required' }
  }

  const dupes = checkDuplicates(
    { title: input.title, authors: input.authors ?? [] },
    library
  )
  if (dupes.possibleDuplicates.length > 0 && !input.force) {
    return { error: 'POSSIBLE_DUPLICATE', possibleDuplicates: dupes.possibleDuplicates }
  }

  return insertBook({
    isbn13: null,
    title: input.title.trim(),
    authors: input.authors ?? ['Unknown author'],
    status: input.status ?? 'owned',
    location: input.location
  })
}

async function insertBook(data: {
  isbn13: string | null
  title: string
  subtitle?: string
  authors: string[]
  publisher?: string
  publishedYear?: number
  pageCount?: number
  coverUrl?: string
  workId?: string
  status: string
  location?: string
}) {
  const { supabase, libraryId } = await requireClient()

  const { data: row, error } = await supabase
    .from('books')
    .insert({
      library_id: libraryId,
      isbn13: data.isbn13,
      title: data.title,
      subtitle: data.subtitle ?? null,
      authors: data.authors,
      publisher: data.publisher ?? null,
      published_year: data.publishedYear ?? null,
      page_count: data.pageCount ?? null,
      cover_url: data.coverUrl ?? null,
      work_id: data.workId ?? null,
      status: data.status,
      location: data.location ?? null
    })
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { book: rowToBook(row as BookRow) }
}

export async function deleteBook(id: number): Promise<void> {
  const { supabase, libraryId } = await requireClient()
  const { error } = await supabase.from('books').delete().eq('library_id', libraryId).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function updateBook(
  id: number,
  patch: Partial<{
    status: string
    location: string
    rating: number
    notes: string
    format: string
    copyCount: number
  }>
): Promise<BookRecord | null> {
  const { supabase, libraryId } = await requireClient()

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (patch.status != null) payload.status = patch.status
  if (patch.location != null) payload.location = patch.location
  if (patch.rating != null) payload.rating = patch.rating
  if (patch.notes != null) payload.notes = patch.notes
  if (patch.format != null) payload.format = patch.format
  if (patch.copyCount != null) payload.copy_count = patch.copyCount

  if (Object.keys(payload).length === 1) return getBook(id)

  const { data, error } = await supabase
    .from('books')
    .update(payload)
    .eq('library_id', libraryId)
    .eq('id', id)
    .select('*')
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data ? rowToBook(data as BookRow) : null
}

export async function exportLibrary(): Promise<string> {
  return JSON.stringify(await listBooks(), null, 2)
}
