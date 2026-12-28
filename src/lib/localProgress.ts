// Spaced repetition for the built-in common words, kept on the device and synced to the account (lib/cloudSync). Local only in the sense that:
// these words are for learning only and never touch the database or scores.
import type { Vocab } from './types'
import { markDirty, markRemoved, unmarkRemoved } from './cloudSync'

interface Entry { due: string; interval: number; ease: number; reps: number; seen: number; known: number }
const KEY = 'wd-common-progress-v1'

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
}
function addDays(d: string, n: number) {
  const t = new Date(d + 'T12:00:00Z')
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}

function load(): Record<string, Entry> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Entry>
  } catch {
    return {}
  }
}
function save(all: Record<string, Entry>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* storage unavailable (private mode) — progress just isn't remembered */
  }
  markDirty('common_progress')
}

const FLAG_KEY = 'wd-common-flags-v1'

/** Built-in words this player flagged, on this device. */
export function flaggedIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FLAG_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/** Flags or unflags a word. Returns whether it is flagged now. */
export function toggleFlag(id: string): boolean {
  const ids = flaggedIds()
  if (!ids.delete(id)) ids.add(id)
  try {
    localStorage.setItem(FLAG_KEY, JSON.stringify([...ids]))
  } catch {
    /* storage unavailable: the flag just isn't remembered */
  }
  if (ids.has(id)) unmarkRemoved('common_flags', [id])
  else markRemoved('common_flags', [id])
  markDirty('common_flags')
  return ids.has(id)
}

/** Flagged words come back after two days at most, so they are practised more often. */
const FLAGGED_MAX_INTERVAL = 2

/** grade: 0 again, 1 hard, 2 good, 3 easy (same scale as the server SRS) */
export function gradeLocal(id: string, grade: 0 | 1 | 2 | 3) {
  const all = load()
  const e = all[id] ?? { due: today(), interval: 0, ease: 2.5, reps: 0, seen: 0, known: 0 }
  e.seen++
  if (grade === 0) {
    e.reps = 0
    e.interval = 0
    e.ease = Math.max(1.3, e.ease - 0.2)
  } else {
    e.known++
    e.reps++
    e.ease = Math.max(1.3, e.ease + (grade === 1 ? -0.15 : grade === 3 ? 0.15 : 0))
    e.interval = e.reps === 1 ? (grade === 3 ? 3 : 1) : e.reps === 2 ? (grade === 1 ? 3 : 6) : Math.round(e.interval * e.ease)
  }
  if (flaggedIds().has(id)) e.interval = Math.min(e.interval, FLAGGED_MAX_INTERVAL)
  e.due = addDays(today(), e.interval)
  all[id] = e
  save(all)
}

/** Due words first (flagged ones before the others), then never-seen words in bank order. */
export function pickLocalDeck(words: Vocab[], size: number): Vocab[] {
  const all = load()
  const t = today()
  const flagged = flaggedIds()
  const due = words
    .filter((w) => all[w.id] && (all[w.id].due <= t || (flagged.has(w.id) && all[w.id].due <= addDays(t, 1))))
    .sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)) || all[a.id].due.localeCompare(all[b.id].due))
  const fresh = words.filter((w) => !all[w.id]).sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)))
  return [...due, ...fresh].slice(0, size)
}

/** Only flagged words: never-seen and longest-waiting first, always available to practise. */
export function pickFlaggedDeck(words: Vocab[], size: number): Vocab[] {
  const all = load()
  const flagged = flaggedIds()
  return words
    .filter((w) => flagged.has(w.id))
    .sort((a, b) => (all[a.id]?.due ?? '').localeCompare(all[b.id]?.due ?? ''))
    .slice(0, size)
}

export function localStats(words: Vocab[]) {
  const all = load()
  const t = today()
  let seen = 0, mastered = 0, due = 0
  for (const w of words) {
    const e = all[w.id]
    if (!e) continue
    seen++
    if (e.interval >= 21) mastered++
    if (e.due <= t) due++
  }
  return { total: words.length, seen, mastered, due }
}
