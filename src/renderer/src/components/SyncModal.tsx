import { useEffect, useState } from 'react'

interface Props {
  onClose: () => void
}

export function SyncModal({ onClose }: Props) {
  const [info, setInfo] = useState<{
    url: string
    token: string
    port: number
    qrDataUrl: string
    bookCount: number
  } | null>(null)

  useEffect(() => {
    window.library.getSyncInfo().then(setInfo)
  }, [])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Phone sync</h2>
          <p>Connect your Android companion on home Wi‑Fi (coming soon).</p>
        </div>

        {info ? (
          <div className="sync-panel">
            <div className="sync-stat">
              <span>Books in library</span>
              <strong>{info.bookCount}</strong>
            </div>
            <div className="sync-stat">
              <span>Local server</span>
              <code>{info.url}</code>
            </div>
            <img src={info.qrDataUrl} alt="Pairing QR code" width={280} height={280} />
            <p className="token-display">Pairing token: {info.token}</p>
          </div>
        ) : (
          <div className="loading-state" style={{ padding: 40 }}>
            <div className="spinner" />
          </div>
        )}

        <div className="modal-actions">
          <button className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
