import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync, existsSync } from 'fs'

let db: Database.Database | null = null

export function getLibraryDataPath(): { folder: string; database: string } {
  const folder = app.getPath('userData')
  return { folder, database: join(folder, 'library.db') }
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized')
  return db
}

export function initDatabase(): void {
  const userData = app.getPath('userData')
  if (!existsSync(userData)) mkdirSync(userData, { recursive: true })

  const dbPath = join(userData, 'library.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      isbn13 TEXT UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      authors TEXT NOT NULL DEFAULT '[]',
      publisher TEXT,
      published_year INTEGER,
      page_count INTEGER,
      cover_url TEXT,
      work_id TEXT,
      format TEXT DEFAULT 'paperback',
      status TEXT DEFAULT 'owned' CHECK(status IN ('owned', 'unread', 'reading', 'finished', 'dnf', 'wishlist')),
      location TEXT,
      rating INTEGER CHECK(rating IS NULL OR (rating >= 1 AND rating <= 5)),
      notes TEXT,
      copy_count INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title);
    CREATE INDEX IF NOT EXISTS idx_books_work_id ON books(work_id);

    CREATE TABLE IF NOT EXISTS edition_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id_a INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      book_id_b INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      UNIQUE(book_id_a, book_id_b)
    );

    CREATE TABLE IF NOT EXISTS sync_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    INSERT OR IGNORE INTO sync_settings (key, value) VALUES ('pairing_token', hex(randomblob(16)));
  `)
}
