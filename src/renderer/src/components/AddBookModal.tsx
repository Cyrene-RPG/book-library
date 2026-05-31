import { useEffect, useRef, useState } from 'react'
import type { BookRecord } from '../../../preload/index'

interface Props {
  onClose: () => void
  onAdded: () => void
}

export function AddBookModal({ onClose, onAdded }: Props) {
  const isbnRef = useRef<HTMLInputElement>(null)
  const [isbn, setIsbn] = useState('')
  const [location, setLocation] = useState('')
  const [status, setStatus] = useState('owned')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [possibleDupes, setPossibleDupes] = useState<BookRecord[]>([])
  const [preview, setPreview] = useState<{
    title: string
    authors: string[]
    coverUrl?: string
  } | null>(null)

  useEffect(() => {
    isbnRef.current?.focus()
  }, [])

  const handleLookup = async (value: string) => {
    const trimmed = value.replace(/[-\s]/g, '')
    if (trimmed.length < 10) return

    setLoading(true)
    setError('')
    setPossibleDupes([])
    setPreview(null)

    try {
      const result = await window.library.lookupIsbn(trimmed)
      if (result.metadata) {
        setPreview({
          title: result.metadata.title,
          authors: result.metadata.authors,
          coverUrl: result.metadata.coverUrl
        })
      }
      if (result.duplicates.exactMatch) {
        setError(
          `You already own this edition (${result.duplicates.exactMatch.title}). Adding will increase copy count.`
        )
      } else if (result.duplicates.possibleDuplicates.length > 0) {
        setPossibleDupes(result.duplicates.possibleDuplicates)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleIsbnChange = (value: string) => {
    setIsbn(value)
    const digits = value.replace(/[-\s]/g, '')
    if (digits.length === 10 || digits.length === 13) {
      handleLookup(digits)
    }
  }

  const handleIsbnKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit(false)
    }
  }

  const submit = async (force: boolean) => {
    const trimmed = isbn.replace(/[-\s]/g, '')
    if (!trimmed) {
      setError('Enter or scan an ISBN')
      return
    }

    setLoading(true)
    setError('')

    const result = await window.library.addBook({
      isbn: trimmed,
      status,
      location: location || undefined,
      force
    })

    setLoading(false)

    if (result.error === 'POSSIBLE_DUPLICATE') {
      setPossibleDupes(result.possibleDuplicates ?? [])
      setError('This may be a book you already own (different edition).')
      return
    }

    if (result.error) {
      setError(result.error)
      return
    }

    onAdded()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add a book</h2>
          <p>Scan the barcode on the back cover or type the ISBN.</p>
        </div>

        <div className="scan-hint">
          <span className="hint-icon">📷</span>
          Click the field below, then scan with your USB barcode scanner — it types like a keyboard.
        </div>

        <div className="field-group">
          <label>ISBN</label>
          <input
            ref={isbnRef}
            value={isbn}
            onChange={(e) => handleIsbnChange(e.target.value)}
            onKeyDown={handleIsbnKeyDown}
            placeholder="9780143127550"
            autoComplete="off"
          />
        </div>

        {preview && (
          <div className="preview-card">
            {preview.coverUrl && <img src={preview.coverUrl} alt="" />}
            <div>
              <div className="preview-title">{preview.title}</div>
              <div className="preview-author">{preview.authors.join(', ')}</div>
            </div>
          </div>
        )}

        <div className="field-group">
          <label>Location (optional)</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Living room · Shelf B"
          />
        </div>

        <div className="field-group">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="owned">Owned</option>
            <option value="unread">Unread</option>
            <option value="reading">Reading</option>
            <option value="finished">Finished</option>
            <option value="wishlist">Wishlist</option>
          </select>
        </div>

        {error && <div className="warning-box">{error}</div>}

        {possibleDupes.length > 0 && (
          <div className="warning-box">
            <strong>You may already own:</strong>
            <ul>
              {possibleDupes.map((b) => (
                <li key={b.id}>
                  {b.title} ({b.authors[0]}) — {b.location ?? 'no location'}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="modal-actions">
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          {possibleDupes.length > 0 && (
            <button className="secondary" disabled={loading} onClick={() => submit(true)}>
              Add anyway
            </button>
          )}
          <button className="primary" disabled={loading} onClick={() => submit(false)}>
            {loading ? 'Saving…' : 'Add book'}
          </button>
        </div>
      </div>
    </div>
  )
}
