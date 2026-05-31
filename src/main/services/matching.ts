import type { BookRecord } from './books'

export interface DuplicateCheck {
  exactMatch: BookRecord | null
  possibleDuplicates: BookRecord[]
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/:\s*.*$/, '')
    .replace(/\b(a|an|the)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeAuthor(author: string): string {
  const parts = author.toLowerCase().trim().split(/[\s,]+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  return parts[parts.length - 1]
}

export function checkDuplicates(
  candidate: { isbn13?: string; title: string; authors: string[]; workId?: string },
  library: BookRecord[]
): DuplicateCheck {
  const exactMatch =
    candidate.isbn13 != null
      ? (library.find((b) => b.isbn13 === candidate.isbn13) ?? null)
      : null

  if (exactMatch) {
    return { exactMatch, possibleDuplicates: [] }
  }

  const candTitle = normalizeTitle(candidate.title)
  const candAuthor = candidate.authors[0] ? normalizeAuthor(candidate.authors[0]) : ''

  const possibleDuplicates = library.filter((book) => {
    if (candidate.workId && book.workId && candidate.workId === book.workId) {
      return true
    }

    const bookAuthor = book.authors[0] ? normalizeAuthor(book.authors[0]) : ''
    if (candAuthor && bookAuthor && candAuthor !== bookAuthor) return false

    const bookTitle = normalizeTitle(book.title)
    if (!candTitle || !bookTitle) return false

    if (candTitle === bookTitle) return true

    const shorter = candTitle.length < bookTitle.length ? candTitle : bookTitle
    const longer = candTitle.length >= bookTitle.length ? candTitle : bookTitle
    if (shorter.length >= 8 && longer.includes(shorter)) return true

    return similarity(candTitle, bookTitle) >= 0.88
  })

  return { exactMatch: null, possibleDuplicates }
}

function similarity(a: string, b: string): number {
  if (a === b) return 1
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  const dist = levenshtein(a, b)
  return 1 - dist / maxLen
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[m][n]
}
