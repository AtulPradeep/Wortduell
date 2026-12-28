// Festive seasons, switched on and off by date:
//  - Christmas (1–26 December): red and fir green, snowfall when the app opens.
//  - New Year (27 December – 6 January): midnight blue, violet and gold, fireworks when the app opens.
// The opening animation can be turned off in Settings.
import { create } from 'zustand'

export type Season = 'christmas' | 'newyear' | null

export function seasonFor(d = new Date()): Season {
  const m = d.getMonth()
  const day = d.getDate()
  if (m === 11 && day <= 26) return 'christmas'
  if ((m === 11 && day >= 27) || (m === 0 && day <= 6)) return 'newyear'
  return null
}

/** The year being welcomed (2027 on 30 December 2026 and on 3 January 2027). */
export function newYear(d = new Date()) {
  return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()
}

/** Greeting for special days, or null on ordinary days. */
export function festiveGreeting(d = new Date()): string | null {
  const m = d.getMonth()
  const day = d.getDate()
  if (m === 11 && day >= 24 && day <= 26) return 'Frohe Weihnachten'
  if (m === 11 && day >= 27) return 'Guten Rutsch'
  if (m === 0 && day <= 6) return 'Frohes neues Jahr'
  return null
}

export const SEASON_ICON: Record<Exclude<Season, null>, string> = { christmas: '🎄', newyear: '🎆' }

// kept as "wd-snow" so an earlier choice to turn the effect off still counts
const EFFECTS_KEY = 'wd-snow'

function initialEffects() {
  try {
    return localStorage.getItem(EFFECTS_KEY) !== '0'
  } catch {
    return true
  }
}

export const useSeason = create<{ season: Season; festive: boolean; effects: boolean; setEffects: (v: boolean) => void }>((set) => ({
  season: seasonFor(),
  festive: seasonFor() !== null,
  effects: initialEffects(),
  setEffects: (effects) => {
    try {
      localStorage.setItem(EFFECTS_KEY, effects ? '1' : '0')
    } catch {
      /* storage unavailable */
    }
    set({ effects })
  },
}))

/** Adds .xmas or .newyear on <html>; they switch the colour tokens in index.css. */
export function applySeason() {
  const s = seasonFor()
  document.documentElement.classList.toggle('xmas', s === 'christmas')
  document.documentElement.classList.toggle('newyear', s === 'newyear')
}
