import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { getSupabaseConfig, isSupabaseConfigured } from '../config'

let client: SupabaseClient | null = null

function sessionStoragePath(): string {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return join(dir, 'supabase-auth.json')
}

function readStore(): Record<string, string> {
  const path = sessionStoragePath()
  if (!existsSync(path)) return {}
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>
  } catch {
    return {}
  }
}

function writeStore(data: Record<string, string>): void {
  writeFileSync(sessionStoragePath(), JSON.stringify(data), 'utf8')
}

const electronAuthStorage = {
  getItem(key: string): string | null {
    return readStore()[key] ?? null
  },
  setItem(key: string, value: string): void {
    const data = readStore()
    data[key] = value
    writeStore(data)
  },
  removeItem(key: string): void {
    const data = readStore()
    delete data[key]
    writeStore(data)
  }
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (client) return client

  const cfg = getSupabaseConfig()
  if (!cfg) return null

  client = createClient(cfg.url, cfg.anonKey, {
    auth: {
      storage: electronAuthStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false
    }
  })
  return client
}

export function resetSupabaseClient(): void {
  client = null
}
