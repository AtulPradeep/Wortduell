// XP → player level (display only; XP itself is computed server-side).
// The server caps earned XP at DAILY_XP_CAP a day, so the top level (50,000 XP)
// takes about a year of daily play — longer with missed-day penalties.
export const DAILY_XP_CAP = 150
export const MISSED_DAY_PENALTY = 200
/** Each Learn → Daily challenge left open at midnight (listening and speaking excepted). */
export const MISSED_TASK_PENALTY = 25

export const PLAYER_LEVELS = [
  { name: 'Beginner', min: 0, icon: '🌱' },
  { name: 'Apprentice', min: 400, icon: '📘' },
  { name: 'German Explorer', min: 1000, icon: '🧭' },
  { name: 'Word Collector', min: 2500, icon: '📚' },
  { name: 'Language Warrior', min: 5000, icon: '⚔️' },
  { name: 'Grammar Master', min: 9000, icon: '🧠' },
  { name: 'Fluent Speaker', min: 15000, icon: '🗣️' },
  { name: 'Culture Expert', min: 22000, icon: '🏰' },
  { name: 'German Legend', min: 30000, icon: '🦅' },
  { name: 'Grand Master', min: 40000, icon: '🎓' },
  { name: 'German Champion', min: 50000, icon: '👑' },
] as const

export function levelFor(xp: number) {
  let idx = 0
  PLAYER_LEVELS.forEach((l, i) => {
    if (xp >= l.min) idx = i
  })
  const current = PLAYER_LEVELS[idx]
  const next = PLAYER_LEVELS[idx + 1] ?? null
  const progress = next ? (xp - current.min) / (next.min - current.min) : 1
  return { index: idx, current, next, progress: Math.max(0, Math.min(1, progress)), toNext: next ? next.min - xp : 0 }
}
