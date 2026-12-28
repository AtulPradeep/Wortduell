// Learning statistics for the Progress page: answers per day, words learned and accuracy per
// grammar topic. Kept on the device and synced to the account (lib/cloudSync, key "stats").
// Counts are stored per device, so two devices on the same day add up instead of overwriting.
import { markDirty } from './cloudSync'

export interface DayCounts { a: number; c: number } // answers, correct
export interface TopicStat { n: number; c: number; r: string } // answered, correct, recent results ('1'/'0', newest last)
export interface LearnStats {
  /** word id → day it was first known */
  learned: Record<string, string>
  /** device → day → counts */
  days: Record<string, Record<string, DayCounts>>
  /** device → "A2|Dativ" → stat */
  topics: Record<string, Record<string, TopicStat>>
}

export const STATS_KEY = 'wd-learn-stats-v1'
export const STATS_EVENT = 'wd-stats'
const DEVICE_KEY = 'wd-device-id'
const KEEP_DAYS = 200
const RECENT = 20

export function berlinDay(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(d)
}

function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return 'this'
  }
}

const empty = (): LearnStats => ({ learned: {}, days: {}, topics: {} })

export function readStats(): LearnStats {
  try {
    const s = JSON.parse(localStorage.getItem(STATS_KEY) ?? 'null') as Partial<LearnStats> | null
    return { learned: s?.learned ?? {}, days: s?.days ?? {}, topics: s?.topics ?? {} }
  } catch {
    return empty()
  }
}

function save(s: LearnStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s))
  } catch {
    /* storage unavailable: not remembered */
  }
  markDirty('stats')
  window.dispatchEvent(new Event(STATS_EVENT))
}

function trimDays(d: Record<string, DayCounts>) {
  const keys = Object.keys(d).sort()
  if (keys.length <= KEEP_DAYS) return d
  return Object.fromEntries(keys.slice(-KEEP_DAYS).map((k) => [k, d[k]]))
}

/** Any answer in a quiz, duel, game or grammar round. */
export function recordAnswer(correct: boolean) {
  const s = readStats()
  const dev = deviceId()
  const day = berlinDay()
  const mine = { ...(s.days[dev] ?? {}) }
  const c = mine[day] ?? { a: 0, c: 0 }
  mine[day] = { a: c.a + 1, c: c.c + (correct ? 1 : 0) }
  s.days[dev] = trimDays(mine)
  save(s)
}

/** A grammar answer: counts as an answer and towards the topic's accuracy. */
export function recordGrammar(level: string, topic: string, correct: boolean) {
  recordAnswer(correct)
  const s = readStats()
  const dev = deviceId()
  const key = `${level}|${topic}`
  const mine = { ...(s.topics[dev] ?? {}) }
  const t = mine[key] ?? { n: 0, c: 0, r: '' }
  mine[key] = { n: t.n + 1, c: t.c + (correct ? 1 : 0), r: (t.r + (correct ? '1' : '0')).slice(-RECENT) }
  s.topics[dev] = mine
  save(s)
}

/** A word answered as known for the first time (flashcards). */
export function recordLearned(id: string) {
  const s = readStats()
  if (s.learned[id]) return
  s.learned[id] = berlinDay()
  save(s)
}

/** Union of two copies (this device and the account). */
export function mergeStats(a: LearnStats, b: LearnStats): LearnStats {
  const learned = { ...a.learned }
  for (const [id, d] of Object.entries(b.learned ?? {})) if (!learned[id] || d < learned[id]) learned[id] = d
  const days: LearnStats['days'] = {}
  for (const dev of new Set([...Object.keys(a.days ?? {}), ...Object.keys(b.days ?? {})])) {
    const x = a.days?.[dev] ?? {}
    const y = b.days?.[dev] ?? {}
    const out: Record<string, DayCounts> = {}
    for (const day of new Set([...Object.keys(x), ...Object.keys(y)])) {
      // one device's own counts only grow, so the larger copy is the newer one
      out[day] = (x[day]?.a ?? -1) >= (y[day]?.a ?? -1) ? x[day] : y[day]
    }
    days[dev] = trimDays(out)
  }
  const topics: LearnStats['topics'] = {}
  for (const dev of new Set([...Object.keys(a.topics ?? {}), ...Object.keys(b.topics ?? {})])) {
    const x = a.topics?.[dev] ?? {}
    const y = b.topics?.[dev] ?? {}
    const out: Record<string, TopicStat> = {}
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out[k] = (x[k]?.n ?? -1) >= (y[k]?.n ?? -1) ? x[k] : y[k]
    topics[dev] = out
  }
  return { learned, days, topics }
}

// ------------------------------------------------------------ summaries
function addDays(day: string, n: number) {
  const t = new Date(day + 'T12:00:00Z')
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}
/** Monday of the week the day is in. */
export function weekStart(day: string) {
  const dow = (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7
  return addDays(day, -dow)
}

/** Answers per day, all devices together. */
export function dailyTotals(s: LearnStats): Record<string, DayCounts> {
  const out: Record<string, DayCounts> = {}
  for (const dev of Object.values(s.days)) {
    for (const [day, c] of Object.entries(dev)) {
      const o = out[day] ?? { a: 0, c: 0 }
      out[day] = { a: o.a + c.a, c: o.c + c.c }
    }
  }
  return out
}

export interface WeekRow { start: string; learned: number; answers: number; correct: number; activeDays: number }

/** The last `n` weeks, oldest first, the current week last. */
export function weeks(s: LearnStats, n = 8): WeekRow[] {
  const thisWeek = weekStart(berlinDay())
  const rows: WeekRow[] = Array.from({ length: n }, (_, i) => ({ start: addDays(thisWeek, -7 * (n - 1 - i)), learned: 0, answers: 0, correct: 0, activeDays: 0 }))
  const idx = new Map(rows.map((r, i) => [r.start, i]))
  for (const d of Object.values(s.learned)) {
    const i = idx.get(weekStart(d))
    if (i !== undefined) rows[i].learned++
  }
  for (const [day, c] of Object.entries(dailyTotals(s))) {
    const i = idx.get(weekStart(day))
    if (i === undefined) continue
    rows[i].answers += c.a
    rows[i].correct += c.c
    if (c.a > 0) rows[i].activeDays++
  }
  return rows
}

export interface TopicRow { level: string; topic: string; n: number; c: number; recent: number; recentN: number }

/** Grammar topics with their accuracy, weakest (by recent answers) first. */
export function topicRows(s: LearnStats): TopicRow[] {
  const all = new Map<string, TopicRow>()
  for (const dev of Object.values(s.topics)) {
    for (const [k, t] of Object.entries(dev)) {
      const [level, topic] = k.split('|')
      const o = all.get(k) ?? { level, topic, n: 0, c: 0, recent: 0, recentN: 0 }
      o.n += t.n
      o.c += t.c
      o.recent += [...t.r].filter((x) => x === '1').length
      o.recentN += t.r.length
      all.set(k, o)
    }
  }
  return [...all.values()].sort((a, b) => a.recent / Math.max(1, a.recentN) - b.recent / Math.max(1, b.recentN) || b.n - a.n)
}
