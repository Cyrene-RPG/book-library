import { getSupabase } from './client'
import { withTimeout } from '../utils/timeout'

const AUTH_TIMEOUT_MS = 12_000

export interface AuthSessionInfo {
  configured: boolean
  signedIn: boolean
  email?: string
  userId?: string
}

export async function getAuthSession(): Promise<AuthSessionInfo> {
  const supabase = getSupabase()
  if (!supabase) return { configured: false, signedIn: false }

  try {
    const { data, error } = await withTimeout(
      supabase.auth.getSession(),
      AUTH_TIMEOUT_MS,
      'Sign-in check'
    )
    if (error) {
      console.error('[auth] getSession error:', error.message)
      return { configured: true, signedIn: false }
    }
    const session = data.session
    if (!session) return { configured: true, signedIn: false }

    return {
      configured: true,
      signedIn: true,
      email: session.user.email,
      userId: session.user.id
    }
  } catch (err) {
    console.error('[auth] getSession failed:', err)
    return { configured: true, signedIn: false }
  }
}

export async function signIn(email: string, password: string): Promise<{ error?: string }> {
  const supabase = getSupabase()
  if (!supabase) return { error: 'Supabase is not configured' }

  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return error ? { error: error.message } : {}
}

export async function signUp(email: string, password: string): Promise<{ error?: string }> {
  const supabase = getSupabase()
  if (!supabase) return { error: 'Supabase is not configured' }

  const { error } = await supabase.auth.signUp({ email, password })
  return error ? { error: error.message } : {}
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) return
  await supabase.auth.signOut()
}

export async function joinLibraryByCode(code: string): Promise<{ error?: string }> {
  const supabase = getSupabase()
  if (!supabase) return { error: 'Supabase is not configured' }

  const { error } = await supabase.rpc('join_library_by_code', { code: code.trim() })
  return error ? { error: error.message } : {}
}

export async function getLibraryInfo(): Promise<{
  name: string
  inviteCode: string
  memberCount: number
} | null> {
  const supabase = getSupabase()
  if (!supabase) return null

  const libraryId = await getActiveLibraryId()
  if (!libraryId) return null

  const { data: library, error } = await supabase
    .from('libraries')
    .select('name, invite_code')
    .eq('id', libraryId)
    .single()

  if (error || !library) return null

  const { count } = await supabase
    .from('library_members')
    .select('*', { count: 'exact', head: true })
    .eq('library_id', libraryId)

  return {
    name: library.name as string,
    inviteCode: library.invite_code as string,
    memberCount: count ?? 1
  }
}

export async function getActiveLibraryId(): Promise<string | null> {
  const supabase = getSupabase()
  if (!supabase) return null

  try {
    const { data: auth, error: authError } = await withTimeout(
      supabase.auth.getUser(),
      AUTH_TIMEOUT_MS,
      'Account lookup'
    )
    if (authError || !auth.user) return null

    const userId = auth.user.id

    const { data: profile } = await withTimeout(
      supabase.from('profiles').select('active_library_id').eq('user_id', userId).maybeSingle(),
      AUTH_TIMEOUT_MS,
      'Profile lookup'
    )

    if (profile?.active_library_id) return profile.active_library_id as string

    const { data: membership } = await withTimeout(
      supabase.from('library_members').select('library_id').eq('user_id', userId).limit(1).maybeSingle(),
      AUTH_TIMEOUT_MS,
      'Library membership lookup'
    )

    if (membership?.library_id) return membership.library_id as string

    // Account exists but no library (e.g. signed up before SQL trigger) — create one
    const { data: libId, error: rpcError } = await withTimeout(
      supabase.rpc('ensure_user_library'),
      AUTH_TIMEOUT_MS,
      'Create library'
    )
    if (rpcError) {
      console.error('[auth] ensure_user_library failed:', rpcError.message)
      return null
    }
    return libId as string
  } catch (err) {
    console.error('[auth] getActiveLibraryId failed:', err)
    return null
  }
}
