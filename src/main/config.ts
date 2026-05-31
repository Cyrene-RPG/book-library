import { config } from 'dotenv'
import { existsSync } from 'fs'
import { join } from 'path'

/** Load env before Electron paths exist (cwd = project folder when using npm run dev). */
function loadEnvFiles(): void {
  const candidates = [
    join(process.cwd(), '.env.local'),
    join(process.cwd(), '.env')
  ]

  for (const path of candidates) {
    if (existsSync(path)) {
      config({ path, override: true })
    }
  }
}

loadEnvFiles()

/** Call from main after app.whenReady() to pick up .env next to the app. */
export function loadEnvFromAppRoot(appRoot: string): void {
  for (const name of ['.env.local', '.env']) {
    const path = join(appRoot, name)
    if (existsSync(path)) {
      config({ path, override: true })
    }
  }
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_ANON_KEY?.trim()
  return Boolean(
    url &&
      key &&
      url.startsWith('https://') &&
      !url.includes('your-project') &&
      !key.includes('your-anon-key')
  )
}

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  if (!isSupabaseConfigured()) return null
  return {
    url: process.env.SUPABASE_URL!.trim(),
    anonKey: process.env.SUPABASE_ANON_KEY!.trim()
  }
}
