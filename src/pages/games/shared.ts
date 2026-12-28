// Shared helpers for the optional word games. Wins earn a little XP (server-side, capped per day).
import { COMMON_WORDS } from '../../content/common'
import { freshFirst } from '../../lib/recent'
import type { Level, Vocab } from '../../lib/types'
import { api } from '../../lib/api'
import { tr } from '../../lib/i18n'
import { toast } from '../../stores/ui'

export type GameId = 'wortsuche' | 'wortjagd' | 'buchstabensalat' | 'artikel_regen' | 'wortpaare' | 'blitz' | 'ueberleben'

/** Asks the server for XP after a win (10, or 15 for a great win; at most 100 a day). */
export function rewardWin(game: GameId, great: boolean) {
  api
    .gameXp(game, great)
    .then((xp) => {
      if (xp > 0) toast({ title: tr('+{0} XP', xp), body: great ? tr('Great win! 🏆') : tr('Game won! 🎉'), tone: 'xp' })
      window.dispatchEvent(new Event('wd-game-xp'))
    })
    .catch(() => {})
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
export type GLevel = (typeof LEVELS)[number]

export const up = (c: string) => (c === 'ß' ? 'ß' : c.toUpperCase())
export const full = (w: Vocab) => (w.article ? `${w.article} ${w.german}` : w.german)
/** First meaning only, so English clues stay short. */
export const meaning = (w: Vocab) => w.english.split(/[;,]/)[0].trim()

export function defaultLevel(l?: Level): GLevel {
  if (!l) return 'A1'
  return l === 'C2' ? 'C1' : (l as GLevel)
}

const PLAYABLE = ['noun', 'verb', 'adjective', 'adverb']

/**
 * Words for a game: the chosen level first, then all easier levels, so there are
 * many words and repeats come late. Unseen words (per game) come first.
 */
export function gameWords(level: GLevel, key: string, filter: (w: Vocab) => boolean): Vocab[] {
  const idx = LEVELS.indexOf(level)
  const ok = (w: Vocab) => PLAYABLE.includes(w.word_type) && filter(w)
  const own = COMMON_WORDS.filter((w) => w.level === level && ok(w))
  const easier = COMMON_WORDS.filter((w) => LEVELS.indexOf(w.level as GLevel) < idx && LEVELS.indexOf(w.level as GLevel) >= 0 && ok(w))
  return [...freshFirst(own, key), ...freshFirst(easier, key)]
}

/** Single word made of letters only, length min..max. */
export const plainWord = (min: number, max: number) => (w: Vocab) => new RegExp(`^[a-zA-ZäöüÄÖÜß]{${min},${max}}$`).test(w.german)

export function best(key: string, lowerIsBetter = false): number {
  const v = Number(localStorage.getItem(`wd-game-best:${key}`) ?? 0)
  return lowerIsBetter && v === 0 ? Infinity : v
}
export function saveBest(key: string, score: number, lowerIsBetter = false) {
  const old = best(key, lowerIsBetter)
  if (lowerIsBetter ? score < old : score > old) {
    try {
      localStorage.setItem(`wd-game-best:${key}`, String(score))
    } catch {
      /* storage unavailable */
    }
  }
}
