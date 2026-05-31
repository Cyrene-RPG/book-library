import { useEffect, useState } from 'react'

interface Props {
  onClose: () => void
}

export function ShareModal({ onClose }: Props) {
  const [info, setInfo] = useState<{
    name: string
    inviteCode: string
    memberCount: number
  } | null>(null)
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    window.library.getLibraryInfo().then(setInfo)
    window.library.getAuthSession().then((s) => setEmail(s.email ?? null))
  }, [])

  const copyCode = () => {
    if (info?.inviteCode) navigator.clipboard.writeText(info.inviteCode)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Share library</h2>
          <p>Invite your husband to the same cloud library.</p>
        </div>

        {email && (
          <p className="auth-hint" style={{ marginBottom: 12 }}>
            Signed in as <strong>{email}</strong>
          </p>
        )}

        {info ? (
          <div className="info-box">
            <label>{info.name}</label>
            <p style={{ marginBottom: 12, color: 'var(--text-secondary)' }}>
              {info.memberCount} {info.memberCount === 1 ? 'member' : 'members'}
            </p>
            <label>Invite code</label>
            <div className="invite-code-row">
              <code className="invite-code">{info.inviteCode}</code>
              <button className="secondary" onClick={copyCode}>
                Copy
              </button>
            </div>
            <p className="path-note">
              He installs the app, creates an account (or signs in), chooses{' '}
              <strong>Join library</strong>, and enters this code. You’ll both see the same books.
            </p>
          </div>
        ) : (
          <div className="loading-state" style={{ padding: 40 }}>
            <div className="spinner" />
          </div>
        )}

        <div className="modal-actions">
          <button
            className="ghost"
            onClick={async () => {
              await window.library.signOut()
              onClose()
              window.location.reload()
            }}
          >
            Sign out
          </button>
          <button className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
