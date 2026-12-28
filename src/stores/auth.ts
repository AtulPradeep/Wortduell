import { create } from 'zustand'
import { stopSync } from '../lib/cloudSync'
import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured, errorMessage } from '../lib/supabase'
import { api } from '../lib/api'
import { LEGAL_VERSION } from '../lib/operator'
import type { Preferences, Profile } from '../lib/types'
import { useUi } from './ui'

interface AuthState {
  ready: boolean
  session: Session | null
  /** your own profile — present even while pending approval */
  me: Profile | null
  /** approved users you can see (for names/avatars of contributors, friends, circle) */
  players: Profile[]
  prefs: Preferences | null
  error: string | null
  init: () => Promise<void>
  loadPlayers: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: { email: string; password: string; username: string; displayName: string }) => Promise<void>
  signOut: () => Promise<void>
  setPrefs: (patch: Partial<Omit<Preferences, 'user_id'>>) => Promise<void>
  setProfile: (patch: Partial<Pick<Profile, 'display_name' | 'avatar_emoji' | 'avatar_color' | 'username'>>) => Promise<void>
}

let initialised = false
let statusChannel: RealtimeChannel | null = null

function watchOwnProfile(userId: string, reload: () => void) {
  if (statusChannel) void supabase.removeChannel(statusChannel)
  statusChannel = supabase
    .channel(`me-${userId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, () => reload())
    .subscribe()
}

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  me: null,
  players: [],
  prefs: null,
  error: null,

  init: async () => {
    if (initialised || !supabaseConfigured) {
      set({ ready: true })
      return
    }
    initialised = true
    const { data } = await supabase.auth.getSession()
    set({ session: data.session })
    if (data.session) await get().loadPlayers()
    set({ ready: true })
    supabase.auth.onAuthStateChange((event, session) => {
      set({ session })
      if (event === 'SIGNED_IN') void get().loadPlayers()
      if (event === 'SIGNED_OUT') {
        if (statusChannel) void supabase.removeChannel(statusChannel)
        statusChannel = null
        set({ me: null, players: [], prefs: null })
      }
    })
  },

  loadPlayers: async () => {
    const uid = get().session?.user.id
    if (!uid) return
    try {
      const profiles = await api.profiles()
      const me = profiles.find((p) => p.id === uid) ?? null
      const players = profiles.filter((p) => p.status === 'approved')
      const prefs = me?.status === 'approved' ? await api.preferences(uid) : null
      set({ me, players, prefs, error: null })
      if (prefs) useUi.getState().setTheme(prefs.theme)
      // pending users get unlocked live when the admin approves them
      watchOwnProfile(uid, () => void get().loadPlayers())
    } catch (e) {
      set({ error: errorMessage(e) })
    }
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
  },

  signUp: async ({ email, password, username, displayName }) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          username: username.trim().toLowerCase(),
          display_name: displayName.trim(),
          legal_version: LEGAL_VERSION,
          legal_accepted_at: new Date().toISOString(),
        },
      },
    })
    if (error) throw error
    // no session means Supabase still has "Confirm email" on; accounts are active right after sign-up
    if (!data.session) throw new Error('E-mail confirmation is still enabled on this server. Ask the admin to turn it off.')
  },

  signOut: async () => {
    stopSync()
    await supabase.auth.signOut()
  },

  setPrefs: async (patch) => {
    const uid = get().me?.id
    if (!uid) return
    const prev = get().prefs
    if (prev) set({ prefs: { ...prev, ...patch } })
    try {
      const prefs = await api.updatePreferences(uid, patch)
      set({ prefs })
    } catch (e) {
      set({ prefs: prev })
      throw e
    }
  },

  setProfile: async (patch) => {
    const me = get().me
    if (!me) return
    const updated = await api.updateProfile(me.id, patch)
    set({ me: updated, players: get().players.map((p) => (p.id === updated.id ? updated : p)) })
  },
}))

/** Colour tone for a user: you are always "p1" (blue), everyone else "p2" (pink). */
export function useTone() {
  const meId = useAuth((s) => s.me?.id)
  return (id: string | null | undefined): 'p1' | 'p2' => (id && id === meId ? 'p1' : 'p2')
}

/** Look up a visible profile by id (approved users only). */
export function usePlayer() {
  const players = useAuth((s) => s.players)
  return (id: string | null | undefined) => players.find((p) => p.id === id) ?? null
}
