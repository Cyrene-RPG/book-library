import { useState } from 'react'
import type { BookRecord } from '../../../preload/index'
import { statusLabel } from '../utils/status'

interface Props {
  book: BookRecord
  onUpdate: () => void
  onDelete: () => void
}

export function BookDetail({ book, onUpdate, onDelete }: Props) {
  const [status, setStatus] = useState(book.status)
  const [location, setLocation] = useState(book.location ?? '')
  const [notes, setNotes] = useState(book.notes ?? '')

  const save = async (patch: Record<string, unknown>) => {
    await window.library.updateBook(book.id, patch)
    onUpdate()
  }

  const handleDelete = async () => {
    if (!confirm(`Remove "${book.title}" from your library?`)) return
    await window.library.deleteBook(book.id)
    onDelete()
  }

  return (
    <aside className="detail-panel">
      <div className="detail-cover">
        {book.coverUrl ? (
          <img src={book.coverUrl} alt="" />
        ) : (
          <div className="cover-placeholder" style={{ color: 'rgba(255,255,255,0.6)' }}>
            {book.title.slice(0, 50)}
          </div>
        )}
      </div>

      <h2>{book.title}</h2>
      {book.subtitle && <p className="detail-subtitle">{book.subtitle}</p>}
      <p className="detail-meta">{book.authors.join(', ')}</p>

      <div className="detail-badges">
        <span className={`status-pill ${book.status}`} style={{ position: 'static' }}>
          {statusLabel(book.status)}
        </span>
        {book.copyCount > 1 && <span className="meta-badge">{book.copyCount} copies</span>}
        {book.pageCount && <span className="meta-badge">{book.pageCount} pages</span>}
        {book.publishedYear && <span className="meta-badge">{book.publishedYear}</span>}
      </div>

      <div className="field-group">
        <label>Status</label>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            save({ status: e.target.value })
          }}
        >
          <option value="owned">Owned</option>
          <option value="unread">Unread</option>
          <option value="reading">Reading</option>
          <option value="finished">Finished</option>
          <option value="dnf">Did not finish</option>
          <option value="wishlist">Wishlist</option>
        </select>
      </div>

      <div className="field-group">
        <label>Location</label>
        <input
          value={location}
          onBlur={() => save({ location })}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Living room · Shelf B"
        />
      </div>

      <div className="field-group">
        <label>Notes</label>
        <textarea
          rows={4}
          value={notes}
          onBlur={() => save({ notes })}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Reading thoughts, who you lent it to…"
        />
      </div>

      {(book.isbn13 || book.publisher) && (
        <>
          <div className="detail-divider" />
          {book.isbn13 && (
            <div className="field-group">
              <label>ISBN</label>
              <p className="field-static mono">{book.isbn13}</p>
            </div>
          )}
          {book.publisher && (
            <div className="field-group">
              <label>Publisher</label>
              <p className="field-static">{book.publisher}</p>
            </div>
          )}
        </>
      )}

      <button className="danger" style={{ width: '100%', marginTop: 8 }} onClick={handleDelete}>
        Remove from library
      </button>
    </aside>
  )
}
