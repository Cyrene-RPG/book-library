import { useEffect, useState } from 'react'

interface Props {
  onClose: () => void
  cloudConfigured?: boolean
}

export function DataModal({ onClose, cloudConfigured }: Props) {
  const [paths, setPaths] = useState<{ folder: string; database: string } | null>(null)

  useEffect(() => {
    window.library.getDataPath().then(setPaths)
  }, [])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Where your library lives</h2>
          <p>
            {cloudConfigured
              ? 'Books sync to Supabase in the cloud. Local files below are for app settings only.'
              : 'Everything is stored locally on your PC — no cloud account.'}
          </p>
        </div>

        {paths ? (
          <>
            <div className="info-box">
              <label>Database file</label>
              <div className="path">{paths.database}</div>
              <p className="path-note">
                All book titles, authors, locations, notes, and statuses are saved in this SQLite
                file.
              </p>
            </div>

            <div className="info-box" style={{ marginTop: 12 }}>
              <label>App data folder</label>
              <div className="path">{paths.folder}</div>
              <p className="path-note">
                Cover images are loaded from the web when you add a book; only the URL is stored,
                not the image file. Use <strong>Export</strong> for a JSON backup anytime.
              </p>
            </div>
          </>
        ) : (
          <div className="loading-state" style={{ padding: 40 }}>
            <div className="spinner" />
          </div>
        )}

        <div className="modal-actions">
          <button className="ghost" onClick={onClose}>
            Close
          </button>
          <button
            className="secondary"
            onClick={() => window.library.openDataFolder()}
            disabled={!paths}
          >
            Open folder
          </button>
        </div>
      </div>
    </div>
  )
}
