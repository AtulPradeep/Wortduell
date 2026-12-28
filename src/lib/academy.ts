// Grammar Academy progress, kept on this device and synced to the account (lib/cloudSync).
// XP still goes through the server (log_activity 'grammar').
import { PLAYER_LEVELS } from './levels'
import { ACADEMY, type AcademyLevel, type AcademyLesson } from '../content/academy'
import { markDirty } from './cloudSync'

/** Level 3, German Explorer */
export const ACADEMY_UNLOCK = PLAYER_LEVELS[2]
export const academyUnlocked = (xp: number) => xp >= ACADEMY_UNLOCK.min

export interface LessonRecord { stars: number; best: number; plays: number; at: string }
interface State {
  lessons: Record<string, LessonRecord>
  mistakes: string[]
  days: string[]
  seenUnlock?: boolean
  bestCombo?: number
}

const KEY = 'wd-academy-v1'

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
}
function dayBefore(d: string) {
  const t = new Date(d + 'T12:00:00Z')
  t.setUTCDate(t.getUTCDate() - 1)
  return t.toISOString().slice(0, 10)
}

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<State>
    return { lessons: s.lessons ?? {}, mistakes: s.mistakes ?? [], days: s.days ?? [], seenUnlock: s.seenUnlock, bestCombo: s.bestCombo }
  } catch {
    return { lessons: {}, mistakes: [], days: [] }
  }
}
function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* storage unavailable: progress just isn't remembered */
  }
  markDirty('academy')
}

export const academyState = load

export function lessonRecord(id: string): LessonRecord | undefined {
  return load().lessons[id]
}

/** Stars for a lesson from the share of first-try answers that were right. */
export function starsFor(correct: number, total: number) {
  const r = total ? correct / total : 0
  return r >= 1 ? 3 : r >= 0.75 ? 2 : 1
}

/** Lessons open one after another inside each level. */
export function lessonOpen(lesson: AcademyLesson, s: State = load()) {
  const track = ACADEMY.filter((l) => l.level === lesson.level)
  const i = track.findIndex((l) => l.id === lesson.id)
  return i <= 0 || !!s.lessons[track[i - 1].id]
}

export function levelProgress(level: AcademyLevel, s: State = load()) {
  const track = ACADEMY.filter((l) => l.level === level)
  const done = track.filter((l) => s.lessons[l.id]).length
  const stars = track.reduce((n, l) => n + (s.lessons[l.id]?.stars ?? 0), 0)
  return { done, total: track.length, stars, maxStars: track.length * 3, next: track.find((l) => !s.lessons[l.id]) ?? null }
}

export function totals(s: State = load()) {
  const stars = Object.values(s.lessons).reduce((n, r) => n + r.stars, 0)
  return { stars, maxStars: ACADEMY.length * 3, done: Object.keys(s.lessons).length, total: ACADEMY.length }
}

/** The lesson to continue with: the first unfinished open one, else the weakest. */
export function nextLesson(s: State = load()): AcademyLesson {
  return (
    ACADEMY.find((l) => !s.lessons[l.id] && lessonOpen(l, s)) ??
    [...ACADEMY].sort((a, b) => (s.lessons[a.id]?.stars ?? 0) - (s.lessons[b.id]?.stars ?? 0))[0]
  )
}

/** Saves a finished lesson. Returns what changed, for the result screen. */
export function finishLesson(id: string, correct: number, total: number) {
  const s = load()
  const prev = s.lessons[id]
  const stars = starsFor(correct, total)
  const pct = Math.round((correct / Math.max(1, total)) * 100)
  s.lessons[id] = { stars: Math.max(stars, prev?.stars ?? 0), best: Math.max(pct, prev?.best ?? 0), plays: (prev?.plays ?? 0) + 1, at: today() }
  const lesson = ACADEMY.find((l) => l.id === id)
  const levelDone = !!lesson && !prev && levelProgress(lesson.level, s).done === levelProgress(lesson.level, s).total
  save(s)
  markActive()
  return { stars, first: !prev, improved: !!prev && stars > prev.stars, levelDone }
}

// ------------------------------------------------------------ mistakes
export function mistakes(): string[] {
  return load().mistakes
}
export function addMistake(exId: string) {
  const s = load()
  if (!s.mistakes.includes(exId)) s.mistakes.push(exId)
  save(s)
}
export function clearMistake(exId: string) {
  const s = load()
  s.mistakes = s.mistakes.filter((m) => m !== exId)
  save(s)
}

// ------------------------------------------------------------ streak & daily goal
export function markActive() {
  const s = load()
  const d = today()
  if (!s.days.includes(d)) s.days = [...s.days, d].slice(-60)
  save(s)
}
export function activeToday() {
  return load().days.includes(today())
}
/** Days in a row with at least one finished session (today or up to yesterday). */
export function streak(s: State = load()) {
  const days = new Set(s.days)
  let d = today()
  if (!days.has(d)) d = dayBefore(d)
  let n = 0
  while (days.has(d)) {
    n++
    d = dayBefore(d)
  }
  return n
}

export function recordCombo(n: number) {
  const s = load()
  if (n > (s.bestCombo ?? 0)) {
    s.bestCombo = n
    save(s)
    return true
  }
  return false
}

export function unlockSeen() {
  return !!load().seenUnlock
}
export function markUnlockSeen() {
  const s = load()
  s.seenUnlock = true
  save(s)
}

/** Daily mix: questions from finished lessons, weakest lessons more often. */
export function dailyMixIds(n = 10): string[] {
  const s = load()
  const done = ACADEMY.filter((l) => s.lessons[l.id])
  const pool = done.flatMap((l) => {
    const weight = 4 - (s.lessons[l.id]?.stars ?? 0)
    return l.exercises.flatMap((e) => Array.from({ length: weight }, () => e.id))
  })
  const picked = new Set<string>()
  s.mistakes.slice(0, 3).forEach((m) => picked.add(m))
  for (let tries = 0; picked.size < n && tries < 500 && pool.length; tries++) picked.add(pool[Math.floor(Math.random() * pool.length)])
  return [...picked]
}
