// Per-device spaced repetition for the built-in common words. Deliberately local:
// these words are for learning only and never touch the database or scores.
import type { Vocab } from './types'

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
}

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
  e.due = addDays(today(), e.interval)
  all[id] = e
  save(all)
}

/** Due words first, then never-seen words (in bank order), then the rest. */
export function pickLocalDeck(words: Vocab[], size: number): Vocab[] {
  const all = load()
  const t = today()
  const due = words.filter((w) => all[w.id] && all[w.id].due <= t).sort((a, b) => all[a.id].due.localeCompare(all[b.id].due))
  const fresh = words.filter((w) => !all[w.id])
  return [...due, ...fresh].slice(0, size)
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
