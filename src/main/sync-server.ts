import express from 'express'
import type { Server } from 'http'
import { getDb } from './database'
import { getOwnedIndex, addBookAsync, listBooks } from './services/books'
import { checkDuplicates } from './services/matching'
import { fetchMetadataByIsbn } from './services/metadata'

const DEFAULT_PORT = 3847
let server: Server | null = null

function getPairingToken(): string {
  const row = getDb()
    .prepare(`SELECT value FROM sync_settings WHERE key = 'pairing_token'`)
    .get() as { value: string } | undefined
  return row?.value ?? ''
}

function authMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = req.headers['x-library-token'] ?? req.query.token
  if (token !== getPairingToken()) {
    res.status(401).json({ error: 'Invalid pairing token' })
    return
  }
  next()
}

export function startSyncServer(): void {
  const app = express()
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.use('/api', authMiddleware)

  app.get('/api/sync/owned-index', async (_req, res) => {
    res.json(await getOwnedIndex())
  })

  app.get('/api/books', async (_req, res) => {
    res.json(await listBooks())
  })

  app.post('/api/books/check', async (req, res) => {
    const { isbn } = req.body as { isbn?: string }
    if (!isbn) {
      res.status(400).json({ error: 'isbn required' })
      return
    }

    const metadata = await fetchMetadataByIsbn(isbn)
    const library = await listBooks()

    if (!metadata) {
      res.json({ metadata: null, exactMatch: null, possibleDuplicates: [] })
      return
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

    res.json({
      metadata,
      exactMatch: dupes.exactMatch,
      possibleDuplicates: dupes.possibleDuplicates
    })
  })

  app.post('/api/books', async (req, res) => {
    const { isbn, status, location, force } = req.body as {
      isbn?: string
      status?: string
      location?: string
      force?: boolean
    }

    if (!isbn) {
      res.status(400).json({ error: 'isbn required' })
      return
    }

    const result = await addBookAsync({ isbn, status, location, force })
    if (result.error === 'POSSIBLE_DUPLICATE') {
      res.status(409).json({
        error: 'POSSIBLE_DUPLICATE',
        possibleDuplicates: result.possibleDuplicates
      })
      return
    }
    if (result.error) {
      res.status(400).json({ error: result.error })
      return
    }
    res.status(201).json({ book: result.book })
  })

  const port = DEFAULT_PORT
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO sync_settings (key, value) VALUES ('sync_port', ?)`
    )
    .run(String(port))

  server = app.listen(port, '0.0.0.0', () => {
    console.log(`[sync] Companion API listening on http://0.0.0.0:${port}`)
  })
}

export function stopSyncServer(): void {
  server?.close()
  server = null
}
