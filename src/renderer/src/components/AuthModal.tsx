import { useState } from 'react'

interface Props {
  onSuccess: () => void
}

export function AuthModal({ onSuccess }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'join'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [signupNote, setSignupNote] = useState('')

  const handleSignIn = async () => {
    setLoading(true)
    setError('')
    const result = await window.library.signIn(email, password)
    setLoading(false)
    if (result.error) {
      setError(result.error)
      return
    }
    onSuccess()
  }

  const handleSignUp = async () => {
    setLoading(true)
    setError('')
    setSignupNote('')
    const result = await window.library.signUp(email, password)
    setLoading(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setSignupNote('Account created! Check your email if confirmation is required, then sign in.')
    setMode('signin')
  }

  const handleJoin = async () => {
    setLoading(true)
    setError('')
    const result = await window.library.signIn(email, password)
    if (result.error) {
      setLoading(false)
      setError(result.error)
      return
    }
    const join = await window.library.joinLibrary(inviteCode)
    setLoading(false)
    if (join.error) {
      setError(join.error)
      return
    }
    onSuccess()
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon">📚</div>
          <h1>Athenaeum</h1>
          <p>Sign in to sync your library with family</p>
        </div>

        <div className="auth-tabs">
          <button
            className={mode === 'signin' ? 'active' : ''}
            onClick={() => setMode('signin')}
          >
            Sign in
          </button>
          <button
            className={mode === 'signup' ? 'active' : ''}
            onClick={() => setMode('signup')}
          >
            Create account
          </button>
          <button className={mode === 'join' ? 'active' : ''} onClick={() => setMode('join')}>
            Join library
          </button>
        </div>

        {mode !== 'join' && (
          <>
            <div className="field-group">
              <label>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div className="field-group">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </div>
          </>
        )}

        {mode === 'join' && (
          <>
            <p className="auth-hint">
              Your partner can share their invite code from <strong>Share library</strong>. Sign in
              first, then enter the code to see the same books.
            </p>
            <div className="field-group">
              <label>Your email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label>Your password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label>Invite code</label>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="ABC12345"
              />
            </div>
          </>
        )}

        {error && <div className="warning-box">{error}</div>}
        {signupNote && <div className="info-box">{signupNote}</div>}

        <div className="auth-actions">
          {mode === 'signin' && (
            <button className="primary" disabled={loading} onClick={handleSignIn}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          )}
          {mode === 'signup' && (
            <button className="primary" disabled={loading} onClick={handleSignUp}>
              {loading ? 'Creating…' : 'Create account'}
            </button>
          )}
          {mode === 'join' && (
            <button className="primary" disabled={loading} onClick={handleJoin}>
              {loading ? 'Joining…' : 'Join library'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
