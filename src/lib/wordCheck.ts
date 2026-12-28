// Checks a German word against the built-in dictionary: wrong article, misspelling, missing capital letter.
// Only flags what the dictionary knows; words it doesn't know are never reported as wrong.
// Uses the learning bank (with examples) and, for letters already loaded, the full dictionary
// (~180 000 entries, see lib/dictionary.ts): call useDictionary(words) in the component first.
import { COMMON_WORDS } from '../content/common'
import { fullEntries } from './dictionary'
import { tr } from './i18n'
import { normalize } from './text'
import type { Article, Vocab, WordType } from './types'

export type WordIssue =
  | { kind: 'article'; expected: Article; entry: Vocab } // "die Fußball" → der
  | { kind: 'spelling'; entry: Vocab } // "Füßball" → Fußball
  | { kind: 'capital'; entry: Vocab } // "fußball" → Fußball (nouns are capitalised)
  | { kind: 'plural'; entry: Vocab } // plural differs from the dictionary

const low = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

interface Index {
  byLow: Map<string, Vocab[]>
  byNorm: Map<string, Vocab[]>
  byDeletion: Map<string, { key: string; word: Vocab }[]> // single words by every form with one letter removed, for typo search
}

/** The word with up to `n` letters removed, in every combination (including the word itself). */
function deletions(word: string, n: number): Set<string> {
  let level = new Set([word])
  const all = new Set(level)
  for (let k = 0; k < n; k++) {
    const next = new Set<string>()
    for (const w of level) for (let i = 0; i < w.length; i++) next.add(w.slice(0, i) + w.slice(i + 1))
    next.forEach((w) => all.add(w))
    level = next
  }
  return all
}
const maxTypos = (len: number) => (len >= 8 ? 2 : 1)
let idx: Index | null = null
function index(): Index {
  if (!idx) {
    idx = { byLow: new Map(), byNorm: new Map(), byDeletion: new Map() }
    for (const w of COMMON_WORDS) {
      const l = low(w.german)
      idx.byLow.set(l, [...(idx.byLow.get(l) ?? []), w])
      const n = normalize(w.german)
      idx.byNorm.set(n, [...(idx.byNorm.get(n) ?? []), w])
      if (w.word_type !== 'phrase' && !/\s/.test(l) && l.length >= 3) {
        for (const d of deletions(l, 1)) {
          const list = idx.byDeletion.get(d)
          if (list) list.push({ key: l, word: w })
          else idx.byDeletion.set(d, [{ key: l, word: w }])
        }
      }
    }
  }
  return idx
}
const closestCache = new Map<string, Vocab | null>()

/** Edit distance, giving up early once it exceeds max. */
const hist = new Int16Array(64)
/** Cheap lower bound of the edit distance from letter counts. */
function letterGap(a: string, b: string): number {
  hist.fill(0)
  for (let i = 0; i < a.length; i++) hist[a.charCodeAt(i) & 63]++
  for (let i = 0; i < b.length; i++) hist[b.charCodeAt(i) & 63]--
  let more = 0
  let less = 0
  for (let i = 0; i < 64; i++) {
    if (hist[i] > 0) more += hist[i]
    else less -= hist[i]
  }
  return Math.max(more, less)
}

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max || letterGap(a, b) > max) return max + 1
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      // two neighbouring letters swapped count as one mistake
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1)
      best = Math.min(best, cur[j])
    }
    if (best > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[b.length]
}

/** Dictionary entries for exactly this word (case-insensitive): learning bank first, then the full dictionary. */
export function dictionaryEntries(german: string): Vocab[] {
  const bank = index().byLow.get(low(german)) ?? []
  const full = fullEntries(german).filter((f) => !bank.some((b) => b.german === f.german && (b.article ?? '') === (f.article ?? '')))
  return [...bank, ...full]
}

/** Closest dictionary word for a word the dictionary doesn't know (umlaut spellings, typos), or null. */
export function closestWord(german: string, type?: WordType): Vocab | null {
  const l = low(german)
  if (l.length < 4 || /\s/.test(l)) return null
  const cacheKey = `${l}|${type ?? ''}`
  const cached = closestCache.get(cacheKey)
  if (cached !== undefined) return cached
  const { byNorm, byDeletion } = index()
  const same = byNorm.get(normalize(german))
  let best: Vocab | null = same?.length ? same.find((w) => w.word_type === type) ?? same[0] : null
  if (!best) {
    // candidates share a form with at most one letter removed from each (covers one typo, a swap and most
    // pairs of typos); long words then accept up to two typos
    const max = maxTypos(l.length)
    let bestD = max + 1
    const seenKeys = new Set<Vocab>()
    for (const d of deletions(l, 1)) {
      for (const { key, word } of byDeletion.get(d) ?? []) {
        if (seenKeys.has(word)) continue
        seenKeys.add(word)
        const dist = distance(l, key, max)
        if (dist < bestD || (dist === bestD && best && type && word.word_type === type && best.word_type !== type)) {
          best = word
          bestD = dist
        }
      }
    }
    if (bestD > max) best = null
  }
  if (closestCache.size > 5000) closestCache.clear()
  closestCache.set(cacheKey, best)
  return best
}

/** Problems with a word as entered, judged by the built-in dictionary. Most important first. */
export function checkWord(w: { german: string; word_type: WordType; article: Article | null; plural?: string | null }): WordIssue[] {
  const german = w.german.trim()
  if (!german) return []
  const entries = dictionaryEntries(german)
  if (!entries.length) {
    // a typo is only suggested from the learning bank; the full dictionary knows the word or not
    const near = closestWord(german, w.word_type)
    return near ? [{ kind: 'spelling', entry: near }] : []
  }
  const issues: WordIssue[] = []
  const nouns = entries.filter((e) => e.word_type === 'noun' && e.article)
  const others = entries.filter((e) => e.word_type !== 'noun')
  const typedAsNoun = w.word_type === 'noun' || (german[0] !== german[0].toLowerCase() && !others.length)
  if (nouns.length && typedAsNoun) {
    // some nouns have more than one correct article (der/die See): any of them is fine
    if (w.article && !nouns.some((n) => n.article === w.article)) issues.push({ kind: 'article', expected: nouns[0].article!, entry: nouns[0] })
    if (german !== nouns[0].german && german[0] === german[0].toLowerCase()) issues.push({ kind: 'capital', entry: nouns[0] })
    const match = nouns.find((n) => n.article === w.article) ?? nouns[0]
    if (w.plural?.trim() && match.plural && normalize(w.plural) !== normalize(match.plural) && !nouns.some((n) => n.plural && normalize(n.plural) === normalize(w.plural!)))
      issues.push({ kind: 'plural', entry: match })
  } else if (nouns.length && !others.length && german[0] === german[0].toLowerCase()) {
    issues.push({ kind: 'capital', entry: nouns[0] })
  }
  return issues
}

/** One-line explanation of an issue, for hints. */
export function issueText(i: WordIssue): string {
  const e = i.entry
  if (i.kind === 'article') return tr('The dictionary says “{0} {1}”.', i.expected, e.german)
  if (i.kind === 'capital') return tr('Nouns start with a capital letter: “{0}”.', e.german)
  if (i.kind === 'plural') return tr('The dictionary plural is “die {0}”.', e.plural)
  return tr('Did you mean “{0}”?', e.article && e.word_type === 'noun' ? `${e.article} ${e.german}` : e.german)
}

/** Label of the button that applies the fix. */
export function issueFix(i: WordIssue): string {
  if (i.kind === 'article') return tr('Use {0}', i.expected)
  if (i.kind === 'plural') return tr('Use {0}', i.entry.plural)
  return tr('Use {0}', i.entry.german)
}


/** The word with every issue fixed (for "Fix" and "Suggest a fix"). */
export function corrected<T extends { german: string; word_type: WordType; article: Article | null; plural: string | null }>(w: T, issues: WordIssue[]): T {
  let out = { ...w }
  for (const i of issues) {
    if (i.kind === 'article') out = { ...out, article: i.expected }
    else if (i.kind === 'plural') out = { ...out, plural: i.entry.plural }
    else {
      out = { ...out, german: i.entry.german }
      if (i.entry.word_type === 'noun' && out.word_type === 'noun') {
        if (!out.article || !checkWord({ ...out, plural: null }).every((x) => x.kind !== 'article')) out = { ...out, article: i.entry.article }
      }
    }
  }
  return out
}

/** The fields a fix can change, taken from a word. */
export const draftOf = (w: { german: string; article: Article | null; plural: string | null; english: string }) => ({
  german: w.german, article: w.article, plural: w.plural ?? '', english: w.english,
})
export type FixDraft = ReturnType<typeof draftOf>
