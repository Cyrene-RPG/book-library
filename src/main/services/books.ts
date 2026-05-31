import { isSupabaseConfigured } from '../config'
import { getAuthSession } from '../supabase/auth-service'
import * as cloud from '../supabase/books-service'
import * as local from './books-local'

export type { BookRecord, AddBookInput } from './book-types'

async function useCloud(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  const session = await getAuthSession()
  return session.signedIn
}

export async function listBooks(query?: string) {
  if (await useCloud()) return cloud.listBooks(query)
  return local.listBooksLocal(query)
}

export async function getBook(id: number) {
  if (await useCloud()) return cloud.getBook(id)
  return local.getBookLocal(id)
}

export async function getOwnedIndex() {
  if (await useCloud()) return cloud.getOwnedIndex()
  return local.getOwnedIndexLocal()
}

export async function lookupIsbn(isbn: string) {
  if (await useCloud()) return cloud.lookupIsbn(isbn)
  return local.lookupIsbnLocal(isbn)
}

export async function addBookAsync(input: import('./book-types').AddBookInput) {
  if (await useCloud()) return cloud.addBookAsync(input)
  return local.addBookLocalAsync(input)
}

export async function deleteBook(id: number): Promise<void> {
  if (await useCloud()) return cloud.deleteBook(id)
  local.deleteBookLocal(id)
}

export async function updateBook(
  id: number,
  patch: Partial<{
    status: string
    location: string
    rating: number
    notes: string
    format: string
  }>
) {
  if (await useCloud()) return cloud.updateBook(id, patch)
  return local.updateBookLocal(id, patch)
}

export async function exportLibrary(): Promise<string> {
  if (await useCloud()) return cloud.exportLibrary()
  return JSON.stringify(local.listBooksLocal(), null, 2)
}
