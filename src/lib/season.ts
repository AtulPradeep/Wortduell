// Festive season: the Christmas look runs from 1 December to 6 January
// (Heilige Drei Könige) and switches itself off afterwards. Snow can be turned off in Settings.
import { create } from 'zustand'

export function isChristmasSeason(d = new Date()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
}

/** Greeting for special days, or null on ordinary days. */
export function festiveGreeting(d = new Date()): string | null {
  const m = d.getMonth()
  const day = d.getDate()
  if (m === 11 && day >= 24 && day <= 26) return 'Frohe Weihnachten'
  if (m === 11 && day === 31) return 'Guten Rutsch'
  if (m === 0 && day <= 6) return 'Frohes neues Jahr'
  return null
}

const SNOW_KEY = 'wd-snow'

function initialSnow() {
  try {
    return localStorage.getItem(SNOW_KEY) !== '0'
  } catch {
    return true
  }
}

export const useSeason = create<{ festive: boolean; snow: boolean; setSnow: (v: boolean) => void }>((set) => ({
  festive: isChristmasSeason(),
  snow: initialSnow(),
  setSnow: (snow) => {
    try {
      localStorage.setItem(SNOW_KEY, snow ? '1' : '0')
    } catch {
      /* storage unavailable */
    }
    set({ snow })
  },
}))

/** Adds the .xmas class that switches the colour tokens in index.css. */
export function applySeason() {
  document.documentElement.classList.toggle('xmas', isChristmasSeason())
}
