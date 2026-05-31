import { getDb } from '../database'
import { fetchMetadataByIsbn } from './metadata'
import { checkDuplicates, type DuplicateCheck } from './matching'
import type { BookRecord, AddBookInput } from './book-types'

function rowToBook(row: Record<string, unknown>): BookRecord {
  return {
    id: row.id as number,
    isbn13: (row.isbn13 as string) ?? null,
    title: row.title as string,
    subtitle: (row.subtitle as string) ?? null,
    authors: JSON.parse((row.authors as string) || '[]'),
    publisher: (row.publisher as string) ?? null,
    publishedYear: (row.published_year as number) ?? null,
    pageCount: (row.page_count as number) ?? null,
    coverUrl: (row.cover_url as string) ?? null,
    workId: (row.work_id as string) ?? null,
    format: row.format as string,
    status: row.status as string,
    location: (row.location as string) ?? null,
    rating: (row.rating as number) ?? null,
    notes: (row.notes as string) ?? null,
    copyCount: row.copy_count as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listBooksLocal(query?: string): BookRecord[] {
  const db = getDb()
  let sql = 'SELECT * FROM books ORDER BY title COLLATE NOCASE'
  const params: string[] = []

  if (query?.trim()) {
    const q = `%${query.trim()}%`
    sql = `SELECT * FROM books
      WHERE title LIKE ? OR authors LIKE ? OR isbn13 LIKE ? OR location LIKE ?
      ORDER BY title COLLATE NOCASE`
    params.push(q, q, q, q)
  }

  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[]
  return rows.map(rowToBook)
}

export function getBookLocal(id: number): BookRecord | null {
  const db = getDb()
  const row = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  return row ? rowToBook(row) : null
}

function insertBookLocal(
  data: {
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
  }
): { book: BookRecord } {
  const db = getDb()
  const result = db
    .prepare(
      `INSERT INTO books (isbn13, title, subtitle, authors, publisher, published_year, page_count, cover_url, work_id, status, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.isbn13,
      data.title,
      data.subtitle ?? null,
      JSON.stringify(data.authors),
      data.publisher ?? null,
      data.publishedYear ?? null,
      data.pageCount ?? null,
      data.coverUrl ?? null,
      data.workId ?? null,
      data.status,
      data.location ?? null
    )

  return { book: getBookLocal(result.lastInsertRowid as number)! }
}

export async function lookupIsbnLocal(isbn: string): Promise<{
  metadata: Awaited<ReturnType<typeof fetchMetadataByIsbn>>
  duplicates: DuplicateCheck
}> {
  const metadata = await fetchMetadataByIsbn(isbn)
  const library = listBooksLocal()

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

export async function addBookLocalAsync(input: AddBookInput): Promise<{
  book?: BookRecord
  error?: string
  possibleDuplicates?: BookRecord[]
}> {
  const library = listBooksLocal()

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
      getDb()
        .prepare(
          `UPDATE books SET copy_count = copy_count + 1, updated_at = datetime('now') WHERE id = ?`
        )
        .run(dupes.exactMatch.id)
      return { book: getBookLocal(dupes.exactMatch.id)! }
    }

    if (dupes.possibleDuplicates.length > 0 && !input.force) {
      return { error: 'POSSIBLE_DUPLICATE', possibleDuplicates: dupes.possibleDuplicates }
    }

    return insertBookLocal({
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

  return insertBookLocal({
    isbn13: null,
    title: input.title.trim(),
    authors: input.authors ?? ['Unknown author'],
    status: input.status ?? 'owned',
    location: input.location
  })
}

export function deleteBookLocal(id: number): void {
  getDb().prepare('DELETE FROM books WHERE id = ?').run(id)
}

export function updateBookLocal(
  id: number,
  patch: Partial<{
    status: string
    location: string
    rating: number
    notes: string
    format: string
  }>
): BookRecord | null {
  const fields: string[] = []
  const values: unknown[] = []

  if (patch.status != null) {
    fields.push('status = ?')
    values.push(patch.status)
  }
  if (patch.location != null) {
    fields.push('location = ?')
    values.push(patch.location)
  }
  if (patch.rating != null) {
    fields.push('rating = ?')
    values.push(patch.rating)
  }
  if (patch.notes != null) {
    fields.push('notes = ?')
    values.push(patch.notes)
  }
  if (patch.format != null) {
    fields.push('format = ?')
    values.push(patch.format)
  }

  if (fields.length === 0) return getBookLocal(id)

  fields.push("updated_at = datetime('now')")
  values.push(id)

  getDb()
    .prepare(`UPDATE books SET ${fields.join(', ')} WHERE id = ?`)
    .run(...values)

  return getBookLocal(id)
}

export function getOwnedIndexLocal() {
  const books = listBooksLocal()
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
