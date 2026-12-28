// The full German–English dictionary (Ding, TU Chemnitz, GPL; ~180 000 entries) in public/dict/,
// with real example sentences from Tatoeba (CC BY 2.0 FR) for ~32 000 of them (public/dict/ex/).
// It is split by first letter and loaded one letter at a time; the service worker keeps loaded
// letters for offline use. Used by the translator, the word check when adding words, the
// Dictionary page and note look-ups.
import { useSyncExternalStore } from 'react'
import type { Article, Vocab, WordType } from './types'

export interface DictRow {
  german: string
  article: Article | null
  plural: string | null
  english: string
  /** search key of the German word (lower case, without articles and brackets) */
  key: string
  /** search keys of the English meanings */
  meanings: string[]
}

// Same key and file rules as scripts/convert-dictionary.mjs.
export const dictKey = (s: string) =>
  s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/^(der|die|das|sich|to|the|a|an) /, '').replace(/[^a-zäöüß0-9 -]/g, '').trim()
export const shardOf = (k: string) => {
  const c = (k[0] ?? '').replace('ä', 'a').replace('ö', 'o').replace('ü', 'u').replace('ß', 's')
  return /[a-z]/.test(c) ? c : '0'
}

// ------------------------------------------------------------ example sentences (public/dict/ex)
export interface Example {
  de: string
  en: string
}
const exPending = new Map<string, Promise<Map<string, Example>>>()
const exLoaded = new Map<string, Map<string, Example>>()
const exKey = (german: string, article: string | null) => `${german}|${article ?? ''}`

export function loadExamples(shard: string): Promise<Map<string, Example>> {
  let p = exPending.get(shard)
  if (!p) {
    p = fetch(`/dict/ex/${shard}.txt`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((text) => {
        const m = new Map<string, Example>()
        for (const line of text.split('\n')) {
          const [german, art, de, en] = line.split('\t')
          if (de) m.set(exKey(german, art || null), { de, en })
        }
        exLoaded.set(shard, m)
        version++
        listeners.forEach((l) => l())
        return m
      })
      .catch(() => {
        exPending.delete(shard)
        return new Map<string, Example>()
      })
    exPending.set(shard, p)
  }
  return p
}

/** The example sentence of a dictionary row, if its letter is loaded (null: none or not loaded yet). */
export function exampleSync(r: Pick<DictRow, 'german' | 'article'>): Example | null {
  return exLoaded.get(shardOf(dictKey(r.german)))?.get(exKey(r.german, r.article)) ?? null
}

/** The example sentence of a dictionary row (loads its letter). */
export async function exampleFor(r: Pick<DictRow, 'german' | 'article'>): Promise<Example | null> {
  return (await loadExamples(shardOf(dictKey(r.german)))).get(exKey(r.german, r.article)) ?? null
}

// ------------------------------------------------------------ word rows
const pending = new Map<string, Promise<DictRow[]>>()
const loaded = new Map<string, DictRow[]>()
// German rows by lower-case word (brackets removed), per loaded letter, for the word check
const byWord = new Map<string, DictRow[]>()
let version = 0
const listeners = new Set<() => void>()

function parse(text: string): DictRow[] {
  return text.split('\n').filter(Boolean).map((line) => {
    const [german, art, plural, english] = line.split('\t')
    return { german, article: (art || null) as Article | null, plural: plural || null, english, key: dictKey(german), meanings: english.split('; ').map(dictKey) }
  })
}

export function loadShard(dir: 'de' | 'en', shard: string): Promise<DictRow[]> {
  const id = `${dir}/${shard}`
  let p = pending.get(id)
  if (!p) {
    p = fetch(`/dict/${id}.txt`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((text) => {
        const rows = parse(text)
        loaded.set(id, rows)
        if (dir === 'de')
          for (const r of rows) {
            const w = plainWord(r.german).toLowerCase()
            const list = byWord.get(w)
            // entries filed under two letters are loaded twice
            if (!list) byWord.set(w, [r])
            else if (!list.some((x) => x.german === r.german && x.article === r.article)) list.push(r)
          }
        version++
        listeners.forEach((l) => l())
        return rows
      })
      .catch(() => {
        pending.delete(id) // offline and not saved yet: try again next time
        return []
      })
    pending.set(id, p)
  }
  return p
}

/** "Rechnung (Verrechnung von Transaktionen)" → "Rechnung" */
export const plainWord = (german: string) => german.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()

/** Loads the German letters these words start with (for the word check), with their examples. */
export function ensureGerman(words: string[], examples = false) {
  for (const s of new Set(words.map((w) => dictKey(w)).filter(Boolean).map(shardOf))) {
    void loadShard('de', s)
    if (examples) void loadExamples(s)
  }
}

/** Re-renders when another letter of the dictionary has loaded; returns a counter for memo deps. */
export function useDictionary(words: string[] = [], examples = false): number {
  const key = words.map((w) => shardOf(dictKey(w))).sort().join('')
  const v = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => version,
  )
  // loading is idempotent, so it can safely start during render
  if (key) ensureGerman(words, examples)
  return v
}

const guessType = (r: DictRow): WordType => (r.article ? 'noun' : /^to /.test(r.english) ? 'verb' : 'other')

/** Full-dictionary entries for exactly this German word, as Vocab (empty while its letter is not loaded). */
export function fullEntries(german: string): Vocab[] {
  return (byWord.get(german.trim().replace(/\s+/g, ' ').toLowerCase()) ?? []).map((r) => {
    const v = toVocab(r)
    const ex = exampleSync(r)
    return ex ? { ...v, example_de: ex.de, example_en: ex.en } : v
  })
}

/** Whether the letter of this word is loaded, so "not found" really means not in the dictionary. */
export function isLoaded(german: string) {
  return loaded.has(`de/${shardOf(dictKey(german))}`)
}

export function toVocab(r: DictRow): Vocab {
  const german = plainWord(r.german)
  return {
    id: `d:${r.article ?? ''}:${r.german}`,
    german,
    english: r.english,
    word_type: guessType(r),
    article: r.article,
    plural: r.plural,
    example_de: null,
    example_en: null,
    category: 'everyday',
    level: 'B1',
    pronunciation: null,
    audio_url: null,
    contributed_by: null,
    source: 'seed',
    contribution_date: null,
    ai_assisted: false,
    created_at: '',
  }
}

export interface DictMatch {
  row: DictRow
  score: number
}

/** Searches the full dictionary: exact matches first, then words starting with (German) or containing (English) the query. */
export async function searchDictionary(q: string, dir: 'de-en' | 'en-de', max = 30): Promise<DictMatch[]> {
  const k = dictKey(q)
  if (k.length < 2) return []
  const rows = await loadShard(dir === 'de-en' ? 'de' : 'en', shardOf(k))
  const out: DictMatch[] = []
  for (const r of rows) {
    let score = -1
    if (dir === 'de-en') {
      if (r.key === k) score = 0
      else if (k.length >= 3 && r.key.startsWith(k)) score = 4 + r.key.length - k.length
      else if (k.length >= 4 && r.key.includes(' ') && r.key.split(' ').includes(k)) score = 3 + r.key.length / 100
    } else if (r.meanings.includes(k)) score = 0.5
    else if (k.length >= 3 && r.meanings.some((m) => m.split(' ').includes(k))) score = 2 + r.german.length / 100
    if (score >= 0) out.push({ row: r, score })
  }
  return out.sort((a, b) => a.score - b.score || a.row.german.length - b.row.german.length).slice(0, max)
}
