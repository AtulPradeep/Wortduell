// Remembers, per device, which practice items were shown recently, so grammar and
// speaking practice serve unseen items first instead of repeating the same ones.
import { shuffle } from './text'

const PREFIX = 'wd-recent-v1:'
const MAX = 3000

function load(key: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

/** Records that an item was shown now. */
export function markSeen(key: string, id: string) {
  const all = load(key)
  all[id] = Date.now()
  let entries = Object.entries(all)
  if (entries.length > MAX) entries = entries.sort((a, b) => b[1] - a[1]).slice(0, MAX)
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    /* storage unavailable: items just aren't remembered */
  }
}

/** Unseen items in random order, then seen ones, longest ago first. */
export function freshFirst<T extends { id: string }>(items: T[], key: string): T[] {
  const seen = load(key)
  const unseen = shuffle(items.filter((x) => !seen[x.id]))
  const old = items.filter((x) => seen[x.id]).sort((a, b) => seen[a.id] - seen[b.id])
  return [...unseen, ...old]
}
