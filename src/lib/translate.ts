// Word translation. First the built-in dictionary: the ~10 000-word learning bank, the words players
// added and the full Ding dictionary (~180 000 entries, public/dict/, loaded one letter at a time
// and kept for offline use). For sentences or unknown words the user can ask for an online
// translation (MyMemory); the text is only sent when they tap that button.
import type { Article, Vocab } from './types'
import { exampleFor, searchDictionary } from './dictionary'

export type Dir = 'de-en' | 'en-de'

export interface DictHit {
  german: string
  article: Article | null
  english: string
  plural: string | null
  example_de: string | null
  example_en: string | null
  level: string
  source: 'bank' | 'players' | 'dict'
  exact: boolean
}

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[.,!?;:"„“()]/g, '')
    .replace(/^(der|die|das|ein|eine|to|the|a|an) /, '')
    .trim()

/** English meanings of an entry, one by one ("to go; to walk" → ["go", "walk"]). */
const meanings = (en: string) => en.split(/[;,/]| or /).map((m) => strip(m.replace(/\(.*?\)/g, ''))).filter(Boolean)

let bank: Vocab[] | null = null
async function loadBank() {
  if (!bank) bank = (await import('../content/common')).COMMON_WORDS
  return bank
}

async function lookupFull(q: string, dir: Dir): Promise<(DictHit & { score: number })[]> {
  const matches = await searchDictionary(q, dir)
  const examples = await Promise.all(matches.slice(0, 12).map(({ row }) => exampleFor(row)))
  return matches.map(({ row: r, score }, i) => ({
    german: r.german, article: r.article, english: r.english, plural: r.plural, example_de: examples[i]?.de ?? null, example_en: examples[i]?.en ?? null,
    level: '', source: 'dict' as const, exact: score < 1, score,
  }))
}

/** Looks a word up in the learning bank, the players' words and the full dictionary. Exact matches first. */
export async function lookup(query: string, dir: Dir, playerWords: Vocab[] = []): Promise<DictHit[]> {
  const full = lookupFull(query, dir)
  const q = strip(query)
  if (q.length < 2) return []
  const words = await loadBank()
  const hits: (DictHit & { score: number })[] = []
  const seen = new Set<string>()
  const add = (w: Vocab, source: DictHit['source'], score: number) => {
    const key = `${w.article ?? ''}|${w.german.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    hits.push({
      german: w.german, article: w.article, english: w.english, plural: w.plural, example_de: w.example_de, example_en: w.example_en,
      level: w.level, source, exact: score === 0, score,
    })
  }
  // players' words first, so their own spelling and meaning win over the bank
  for (const [list, source] of [[playerWords, 'players'], [words, 'bank']] as const) {
    for (const w of list) {
      if (dir === 'de-en') {
        const g = strip(w.german)
        if (g === q) add(w, source, 0)
        else if (q.length >= 3 && g.startsWith(q)) add(w, source, 2 + g.length - q.length)
      } else {
        const ms = meanings(w.english)
        if (ms.includes(q)) add(w, source, 0)
        else if (q.length >= 3 && ms.some((m) => m.split(' ').includes(q))) add(w, source, 1)
        else if (q.length >= 4 && ms.some((m) => m.startsWith(q))) add(w, source, 3)
      }
    }
  }
  for (const h of await full) {
    const key = `${h.article ?? ''}|${h.german.toLowerCase()}`
    if (!seen.has(key)) {
      seen.add(key)
      hits.push(h)
    }
  }
  const rank = { players: 0, bank: 1, dict: 2 }
  return hits.sort((a, b) => a.score - b.score || rank[a.source] - rank[b.source] || a.german.length - b.german.length).slice(0, 12)
}

/** Guesses the language of the text: German if it looks German, otherwise English. */
export function guessDir(text: string): Dir {
  const t = ` ${text.toLowerCase()} `
  if (/[äöüß]/.test(t)) return 'de-en'
  const de = (t.match(/ (der|die|das|und|ist|nicht|ich|du|wir|sie|ein|eine|mit|auf|für|zu|von|haben|sein|bitte|danke|ja|nein) /g) ?? []).length
  const en = (t.match(/ (the|and|is|not|i|you|we|they|a|an|with|on|for|to|of|have|be|please|thanks|yes|no) /g) ?? []).length
  if (de > en) return 'de-en'
  if (en > de) return 'en-de'
  return /^[A-ZÄÖÜ]/.test(text.trim()) && !/^(I|The|A|An)\b/.test(text.trim()) ? 'de-en' : 'en-de'
}

const ONLINE_MAX = 450

/** Online translation through MyMemory (free, no key). Only called when the user asks for it. */
export async function translateOnline(text: string, dir: Dir): Promise<string> {
  const q = text.trim().slice(0, ONLINE_MAX)
  const pair = dir === 'de-en' ? 'de|en' : 'en|de'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(pair)}`, {
      signal: ctrl.signal,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    })
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { responseStatus?: number | string; responseData?: { translatedText?: string } }
    const out = data.responseData?.translatedText?.trim()
    if (Number(data.responseStatus) !== 200 || !out) throw new Error('no result')
    // MyMemory answers in capitals when its daily limit is reached
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) throw new Error('limit')
    return out
  } finally {
    clearTimeout(timer)
  }
}

// ------------------------------------------------------------ meanings of answer options
let playerWordsP: Promise<Vocab[]> | null = null
function playerWords() {
  playerWordsP ??= import('./api').then(({ api }) => api.vocabulary()).catch(() => {
    playerWordsP = null
    return [] as Vocab[]
  })
  return playerWordsP
}
const withArt = (w: { article: Article | null; german: string }) => (w.article ? `${w.article} ${w.german}` : w.german)
const short = (en: string) => en.split(';').slice(0, 2).join(';').trim()

/**
 * The translation of a multiple-choice option, shown after a wrong answer so every
 * option teaches something: English options get their German word, German options their meaning.
 */
export async function optionMeaning(option: string, optionLang: 'de' | 'en'): Promise<string | null> {
  const words = await playerWords()
  const o = option.trim()
  if (optionLang === 'en') {
    const own = words.find((w) => w.english.trim() === o)
    if (own) return withArt(own)
    const hit = (await lookup(o, 'en-de', words)).find((h) => h.exact)
    return hit ? withArt(hit) : null
  }
  const own = words.find((w) => withArt(w) === o) ?? words.find((w) => w.german === o)
  if (own) return short(own.english)
  const hits = await lookup(o, 'de-en', words)
  const art = o.match(/^(der|die|das) /)?.[1]
  const hit = hits.find((h) => h.exact && (!art || h.article === art)) ?? hits.find((h) => h.exact)
  return hit ? short(hit.english) : null
}
