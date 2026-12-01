// XP → player level (display only; XP itself is computed server-side).
export const PLAYER_LEVELS = [
  { name: 'Beginner', min: 0, icon: '🌱' },
  { name: 'Apprentice', min: 250, icon: '📘' },
  { name: 'German Explorer', min: 800, icon: '🧭' },
  { name: 'Language Warrior', min: 2000, icon: '⚔️' },
  { name: 'Grammar Master', min: 4500, icon: '🧠' },
  { name: 'German Champion', min: 9000, icon: '👑' },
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
