import { tr, trServer } from './i18n'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** True when the app was built without Supabase credentials (shows the setup screen). */
export const supabaseConfigured = Boolean(url && anonKey && !url.includes('your-project-ref'))

export const supabase: SupabaseClient = supabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : (null as unknown as SupabaseClient)

/** Turns Supabase / Postgres errors into a short human message. */
export function errorMessage(err: unknown): string {
  if (!err) return tr('Something went wrong.')
  if (typeof err === 'string') return trServer(err)
  const e = err as { message?: string; details?: string; code?: string }
  if (e.code === '42501') return tr('You are not allowed to do that.')
  if (e.message?.includes('Failed to fetch')) return tr('You seem to be offline. Check your connection.')
  return e.message ? trServer(e.message) : tr('Something went wrong.')
}
