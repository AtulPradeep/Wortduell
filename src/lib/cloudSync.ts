// Keeps the progress that lives in localStorage (Grammar Academy, built-in word
// practice, flagged words, "My mistakes") in step across a player's devices.
// Each side is merged, never simply overwritten, so finishing a lesson on the
// laptop and another one on the phone keeps both.
import { supabase } from './supabase'
import { mergeStats, STATS_KEY, type LearnStats } from './learnStats'

type SyncKey = 'academy' | 'common_progress' | 'common_flags' | 'mistakes' | 'stats'

const LOCAL: Record<SyncKey, string> = {
  academy: 'wd-academy-v1',
  common_progress: 'wd-common-progress-v1',
  common_flags: 'wd-common-flags-v1',
  mistakes: 'wd-mistakes-v1',
  stats: STATS_KEY,
}
/** Removed mistakes / unflagged words, so a merge doesn't bring them back. */
const TOMBSTONES = 'wd-sync-removed-v1'
/** Whose progress is on this device. */
const OWNER = 'wd-sync-owner'
export const SYNCED_EVENT = 'wd-synced'

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}

// ------------------------------------------------------------ tombstones
type Removed = Partial<Record<'mistakes' | 'common_flags', Record<string, string>>>
const removed = (): Removed => read<Removed>(TOMBSTONES, {})
/** Remembers that an item was deleted on purpose (so another device's copy doesn't resurrect it). */
export function markRemoved(kind: 'mistakes' | 'common_flags', ids: string[]) {
  const r = removed()
  const now = new Date().toISOString()
  const m = { ...(r[kind] ?? {}) }
  for (const id of ids) m[id] = now
  // keep the newest 1000
  r[kind] = Object.fromEntries(Object.entries(m).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 1000))
  write(TOMBSTONES, r)
}
function forget(kind: 'mistakes' | 'common_flags', ids: string[]) {
  const r = removed()
  if (!r[kind]) return
  for (const id of ids) delete r[kind]![id]
  write(TOMBSTONES, r)
}
const mergeRemoved = (a: Record<string, string> = {}, b: Record<string, string> = {}) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) if (!out[k] || v > out[k]) out[k] = v
  return out
}

// ------------------------------------------------------------ merge rules
interface Lesson { stars: number; best: number; plays: number; at: string }
interface Academy { lessons?: Record<string, Lesson>; mistakes?: string[]; days?: string[]; seenUnlock?: boolean; bestCombo?: number }
function mergeAcademy(a: Academy, b: Academy): Academy {
  const lessons: Record<string, Lesson> = { ...(a.lessons ?? {}) }
  for (const [id, r] of Object.entries(b.lessons ?? {})) {
    const l = lessons[id]
    lessons[id] = l
      ? { stars: Math.max(l.stars, r.stars), best: Math.max(l.best, r.best), plays: Math.max(l.plays, r.plays), at: l.at > r.at ? l.at : r.at }
      : r
  }
  return {
    lessons,
    // academy mistakes are cleared when answered right; keep the union, a later right answer clears it again
    mistakes: Array.from(new Set([...(a.mistakes ?? []), ...(b.mistakes ?? [])])).slice(-200),
    days: Array.from(new Set([...(a.days ?? []), ...(b.days ?? [])])).sort().slice(-60),
    seenUnlock: !!(a.seenUnlock || b.seenUnlock),
    bestCombo: Math.max(a.bestCombo ?? 0, b.bestCombo ?? 0),
  }
}

interface Entry { due: string; interval: number; ease: number; reps: number; seen: number; known: number }
function mergeProgress(a: Record<string, Entry>, b: Record<string, Entry>) {
  const out = { ...a }
  for (const [id, e] of Object.entries(b)) {
    const l = out[id]
    // the copy that was practised more is the more recent one
    if (!l || e.seen > l.seen || (e.seen === l.seen && e.due > l.due)) out[id] = e
  }
  return out
}

interface Mistake { id: string; at: string; count: number }
function mergeMistakes(a: Mistake[], b: Mistake[], gone: Record<string, string>) {
  const byId = new Map<string, Mistake>()
  for (const m of [...a, ...b]) {
    const o = byId.get(m.id)
    if (!o) byId.set(m.id, m)
    else byId.set(m.id, { ...(o.at >= m.at ? o : m), count: Math.max(o.count, m.count) })
  }
  return [...byId.values()].filter((m) => !gone[m.id] || m.at > gone[m.id]).sort((x, y) => y.at.localeCompare(x.at)).slice(0, 500)
}

/** Flags: the union, minus ones removed after they were set (flags carry no time, so removal wins). */
function mergeFlags(a: string[], b: string[], gone: Record<string, string>) {
  return Array.from(new Set([...a, ...b])).filter((id) => !gone[id])
}

// what is stored on the server for each key
type Remote = { data: unknown; removed?: Record<string, string> }

function localValue(key: SyncKey): unknown {
  return read<unknown>(LOCAL[key], key === 'common_flags' || key === 'mistakes' ? [] : {})
}

function merge(key: SyncKey, local: unknown, remote: Remote | undefined): { value: unknown; removed?: Record<string, string> } {
  const r = removed()
  switch (key) {
    case 'academy':
      return { value: remote ? mergeAcademy(local as Academy, remote.data as Academy) : local }
    case 'common_progress':
      return { value: remote ? mergeProgress(local as Record<string, Entry>, remote.data as Record<string, Entry>) : local }
    case 'common_flags': {
      const gone = mergeRemoved(r.common_flags, remote?.removed)
      return { value: mergeFlags(local as string[], (remote?.data as string[]) ?? [], gone), removed: gone }
    }
    case 'mistakes': {
      const gone = mergeRemoved(r.mistakes, remote?.removed)
      return { value: mergeMistakes(local as Mistake[], (remote?.data as Mistake[]) ?? [], gone), removed: gone }
    }
    case 'stats':
      return { value: remote ? mergeStats(local as LearnStats, remote.data as LearnStats) : local }
  }
}

// ------------------------------------------------------------ syncing
const KEYS = Object.keys(LOCAL) as SyncKey[]
let userId: string | null = null
let running: Promise<void> | null = null
const dirty = new Set<SyncKey>()
let timer: ReturnType<typeof setTimeout> | undefined

/** Pulls, merges and pushes. Safe to call often; never throws. */
async function syncKeys(keys: SyncKey[]) {
  if (!userId) return
  const uid = userId
  try {
    const { data, error } = await supabase.from('player_sync').select('key, data').in('key', keys)
    if (error) throw error
    const remote = new Map((data ?? []).map((row) => [row.key as SyncKey, row.data as Remote]))
    let changedLocal = false
    const upserts: { key: SyncKey; data: Remote }[] = []
    for (const key of keys) {
      const local = localValue(key)
      const rem = remote.get(key)
      const { value, removed: gone } = merge(key, local, rem)
      if (JSON.stringify(value) !== JSON.stringify(local)) {
        write(LOCAL[key], value)
        changedLocal = true
      }
      if (gone && (key === 'mistakes' || key === 'common_flags')) {
        const r = removed()
        r[key] = gone
        write(TOMBSTONES, r)
      }
      const payload: Remote = gone ? { data: value, removed: gone } : { data: value }
      if (JSON.stringify(payload) !== JSON.stringify(rem)) upserts.push({ key, data: payload })
    }
    if (userId !== uid) return // signed out meanwhile
    // stats are saved on their own: until migration 24 runs the server refuses that key, and that must not stop the others
    for (const batch of [upserts.filter((u) => u.key !== 'stats'), upserts.filter((u) => u.key === 'stats')]) {
      if (!batch.length) continue
      const { error: e2 } = await supabase.from('player_sync').upsert(batch.map((u) => ({ key: u.key, data: u.data })), { onConflict: 'user_id,key' })
      if (e2 && batch[0].key === 'stats') dirty.add('stats')
      else if (e2) throw e2
    }
    if (changedLocal) window.dispatchEvent(new Event(SYNCED_EVENT))
  } catch {
    // offline or table not there yet: try again later
    keys.forEach((k) => dirty.add(k))
  }
}

function run(keys: SyncKey[]) {
  const go = async () => {
    await running
    await syncKeys(keys)
  }
  running = go().finally(() => {
    running = null
  })
  return running
}

/** Called by the stores after they save: pushes the change a few seconds later. */
export function markDirty(key: SyncKey) {
  dirty.add(key)
  clearTimeout(timer)
  timer = setTimeout(() => {
    const keys = [...dirty]
    dirty.clear()
    void run(keys)
  }, 2500)
}

/** Starts syncing for a signed-in player (on start, when the app comes back to the foreground, when back online). */
export function startSync(uid: string) {
  if (userId === uid) return
  const owner = localStorage.getItem(OWNER)
  if (owner && owner !== uid) {
    // another account used this device before: its progress is already on the server, don't mix it into this one
    for (const key of KEYS) localStorage.removeItem(LOCAL[key])
    localStorage.removeItem(TOMBSTONES)
    window.dispatchEvent(new Event(SYNCED_EVENT))
  }
  try {
    localStorage.setItem(OWNER, uid)
  } catch {
    /* ignore */
  }
  userId = uid
  void run(KEYS)
}

export function stopSync() {
  userId = null
  clearTimeout(timer)
  dirty.clear()
}

if (typeof window !== 'undefined') {
  const again = () => {
    if (userId && document.visibilityState === 'visible') {
      const keys = new Set<SyncKey>([...KEYS, ...dirty])
      dirty.clear()
      void run([...keys])
    }
  }
  document.addEventListener('visibilitychange', again)
  window.addEventListener('online', again)
  // push pending changes before the tab is hidden or closed
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty.size && userId) {
      clearTimeout(timer)
      const keys = [...dirty]
      dirty.clear()
      void run(keys)
    }
  })
}

export { forget as unmarkRemoved }
