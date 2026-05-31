import { useCallback, useEffect, useMemo, useState } from 'react'
import type { BookRecord } from '../../preload/index'
import { AddBookModal } from './components/AddBookModal'
import { AuthModal } from './components/AuthModal'
import { BookDetail } from './components/BookDetail'
import { DataModal } from './components/DataModal'
import { ShareModal } from './components/ShareModal'
import { SyncModal } from './components/SyncModal'
import { STATUS_OPTIONS, statusLabel } from './utils/status'

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

export default function App() {
  const [books, setBooks] = useState<BookRecord[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [showSync, setShowSync] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showData, setShowData] = useState(false)
  const [loading, setLoading] = useState(false)
  const [booting, setBooting] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cloudConfigured, setCloudConfigured] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)

  const checkAuth = useCallback(async () => {
    setBooting(true)
    setLoadError('')
    try {
      const configured = await window.library.isCloudConfigured()
      setCloudConfigured(configured)
      if (!configured) {
        setSignedIn(true)
        setAuthReady(true)
        return
      }
      const session = await window.library.getAuthSession()
      setSignedIn(session.signedIn)
      setAuthReady(true)
    } catch {
      setLoadError('Could not connect to Supabase. Check your .env file and internet.')
      setAuthReady(true)
      setSignedIn(false)
    } finally {
      setBooting(false)
    }
  }, [])

  useEffect(() => {
    checkAuth()
    const t = setTimeout(() => {
      setBooting((b) => {
        if (b) {
          setLoadError('Startup is taking too long. Check Supabase keys in .env or restart the app.')
          setAuthReady(true)
          setSignedIn(false)
          return false
        }
        return b
      })
    }, 15_000)
    return () => clearTimeout(t)
  }, [checkAuth])

  const loadBooks = useCallback(async (q?: string) => {
    if (!authReady || (cloudConfigured && !signedIn)) return
    setLoading(true)
    setLoadError('')
    try {
      const list = await window.library.listBooks(q)
      setBooks(list)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load library')
      setBooks([])
    } finally {
      setLoading(false)
    }
  }, [authReady, cloudConfigured, signedIn])

  useEffect(() => {
    const t = setTimeout(() => loadBooks(query || undefined), 200)
    return () => clearTimeout(t)
  }, [query, loadBooks])

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return books
    return books.filter((b) => b.status === statusFilter)
  }, [books, statusFilter])

  const selected = books.find((b) => b.id === selectedId) ?? null

  const handleExport = async () => {
    const json = await window.library.exportLibrary()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `book-library-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (booting || !authReady) {
    return (
      <div className="loading-state" style={{ height: '100vh' }}>
        <div className="spinner" />
        <span>Starting…</span>
      </div>
    )
  }

  if (cloudConfigured && !signedIn) {
    return (
      <>
        {loadError && (
          <div className="warning-box" style={{ margin: 16 }}>
            {loadError}
          </div>
        )}
        <AuthModal
          onSuccess={async () => {
            setSignedIn(true)
            setLoading(true)
            setLoadError('')
            try {
              const list = await window.library.listBooks()
              setBooks(list)
            } catch (err) {
              setLoadError(err instanceof Error ? err.message : 'Failed to load library')
            } finally {
              setLoading(false)
            }
          }}
        />
      </>
    )
  }

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">📚</div>
          <div className="brand-text">
            <h1>Athenaeum</h1>
            <span>{cloudConfigured ? 'shared library' : 'your library'}</span>
          </div>
        </div>

        <div className="search-wrap">
          <SearchIcon />
          <input
            className="search-bar"
            type="search"
            placeholder="Search title, author, ISBN, location…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="header-actions">
          {cloudConfigured && (
            <button className="ghost" onClick={() => setShowShare(true)}>
              Share library
            </button>
          )}
          <button className="ghost" onClick={() => setShowData(true)} title="Where is my data stored?">
            Data
          </button>
          <button className="ghost" onClick={() => setShowSync(true)}>
            Phone sync
          </button>
          <button className="ghost" onClick={handleExport}>
            Export
          </button>
          <button className="primary" onClick={() => setShowAdd(true)}>
            + Add book
          </button>
        </div>
      </header>

      <div className="toolbar">
        {loadError && (
          <div className="warning-box" style={{ width: '100%', marginBottom: 8 }}>
            {loadError}
            <button className="ghost" style={{ marginLeft: 12 }} onClick={() => loadBooks(query || undefined)}>
              Retry
            </button>
          </div>
        )}
        <div className="filter-chips">
          {STATUS_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              className={`chip ${statusFilter === value ? 'active' : ''}`}
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="stats-line">
          <strong>{filtered.length}</strong>
          {filtered.length === 1 ? ' book' : ' books'}
          {statusFilter !== 'all' && ` · ${statusLabel(statusFilter)}`}
          {cloudConfigured && ' · cloud sync'}
        </p>
      </div>

      <div className="main-layout">
        <section className="library-panel">
          {loading && books.length === 0 && !loadError ? (
            <div className="loading-state">
              <div className="spinner" />
              <span>Loading your library…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-illustration">📖</div>
              <h2>{books.length === 0 ? 'Your shelves are empty' : 'No matches'}</h2>
              <p>
                {books.length === 0
                  ? 'Scan an ISBN with a USB barcode scanner, or add your first book manually.'
                  : 'Try a different search or filter.'}
              </p>
              {books.length === 0 && (
                <button className="primary" onClick={() => setShowAdd(true)}>
                  Add your first book
                </button>
              )}
            </div>
          ) : (
            <div className="book-grid">
              {filtered.map((book) => (
                <article
                  key={book.id}
                  className={`book-card ${selectedId === book.id ? 'selected' : ''}`}
                  onClick={() => setSelectedId(book.id)}
                >
                  <div className="cover-wrap">
                    <span className={`status-pill ${book.status}`}>{statusLabel(book.status)}</span>
                    <div className="cover">
                      {book.coverUrl ? (
                        <img src={book.coverUrl} alt="" loading="lazy" />
                      ) : (
                        <div className="cover-placeholder">
                          <span className="spine-line" />
                          {book.title.slice(0, 40)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="info">
                    <div className="title">{book.title}</div>
                    <div className="author">{book.authors.join(', ')}</div>
                    {book.location && <span className="location-tag">📍 {book.location}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {selected ? (
          <BookDetail
            book={selected}
            onUpdate={() => loadBooks(query || undefined)}
            onDelete={() => {
              setSelectedId(null)
              loadBooks(query || undefined)
            }}
          />
        ) : (
          <aside className="detail-panel empty">
            <span className="empty-icon">📕</span>
            <p>Select a book to see details, location, and notes</p>
          </aside>
        )}
      </div>

      {showAdd && (
        <AddBookModal
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false)
            loadBooks(query || undefined)
          }}
        />
      )}

      {showShare && <ShareModal onClose={() => setShowShare(false)} />}
      {showSync && <SyncModal onClose={() => setShowSync(false)} />}
      {showData && <DataModal onClose={() => setShowData(false)} cloudConfigured={cloudConfigured} />}
    </>
  )
}
