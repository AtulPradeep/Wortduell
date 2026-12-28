// Sentence-builder items made from the example sentences in the built-in word bank
// (thousands of them), so rounds rarely repeat. Each gets one decoy word: the same
// word in the wrong case or person, so the player has to think about the grammar.
import { COMMON_WORDS } from './common'
import type { SentenceFocus, SentenceItem } from './sentences'

// word → a plausible wrong form, with the grammar point it tests
const DECOYS: Record<string, [string, SentenceFocus]> = {
  der: ['den', 'articles'], den: ['dem', 'Akkusativ'], dem: ['den', 'Dativ'], die: ['der', 'articles'], das: ['dem', 'articles'], des: ['dem', 'articles'],
  ein: ['einen', 'Akkusativ'], einen: ['einem', 'Akkusativ'], einem: ['einen', 'Dativ'], eine: ['einer', 'articles'], einer: ['eine', 'Dativ'],
  kein: ['keinen', 'Akkusativ'], keinen: ['keinem', 'Akkusativ'], keine: ['keiner', 'articles'], keinem: ['keinen', 'Dativ'],
  mein: ['meinen', 'Akkusativ'], meinen: ['meinem', 'Akkusativ'], meinem: ['meinen', 'Dativ'], meine: ['meiner', 'articles'], meiner: ['meine', 'Dativ'],
  dein: ['deinen', 'Akkusativ'], deinen: ['deinem', 'Akkusativ'], deine: ['deiner', 'articles'], deinem: ['deinen', 'Dativ'],
  sein: ['seinen', 'Akkusativ'], seinen: ['seinem', 'Akkusativ'], seine: ['seiner', 'articles'], seinem: ['seinen', 'Dativ'],
  ihr: ['ihren', 'Akkusativ'], ihren: ['ihrem', 'Akkusativ'], ihre: ['ihrer', 'articles'], ihrem: ['ihren', 'Dativ'],
  unser: ['unseren', 'Akkusativ'], unsere: ['unserer', 'articles'], unseren: ['unserem', 'Akkusativ'],
  im: ['in', 'prepositions'], ins: ['im', 'prepositions'], am: ['an', 'prepositions'], zum: ['zur', 'prepositions'], zur: ['zum', 'prepositions'], vom: ['von', 'prepositions'], beim: ['bei', 'prepositions'],
  ist: ['sind', 'verb conjugation'], sind: ['ist', 'verb conjugation'], bin: ['bist', 'verb conjugation'], bist: ['ist', 'verb conjugation'],
  hat: ['habe', 'verb conjugation'], habe: ['hat', 'verb conjugation'], haben: ['hat', 'verb conjugation'], hast: ['habt', 'verb conjugation'],
  war: ['waren', 'verb conjugation'], waren: ['war', 'verb conjugation'], wird: ['werden', 'verb conjugation'], werden: ['wird', 'verb conjugation'],
  kann: ['kannst', 'verb conjugation'], kannst: ['kann', 'verb conjugation'], muss: ['musst', 'verb conjugation'], musst: ['muss', 'verb conjugation'],
  will: ['willst', 'verb conjugation'], möchte: ['möchtest', 'verb conjugation'], darf: ['darfst', 'verb conjugation'], soll: ['sollst', 'verb conjugation'],
  mich: ['mir', 'Akkusativ'], mir: ['mich', 'Dativ'], dich: ['dir', 'Akkusativ'], dir: ['dich', 'Dativ'], ihn: ['ihm', 'Akkusativ'], ihm: ['ihn', 'Dativ'], uns: ['wir', 'Akkusativ'],
  weil: ['denn', 'word order'], dass: ['das', 'word order'], wenn: ['wann', 'word order'], als: ['wie', 'word order'],
  nicht: ['kein', 'word order'],
}

const keepCase = (src: string, s: string) => (src[0] === src[0].toUpperCase() ? s[0].toUpperCase() + s.slice(1) : s)

/** A wrong verb ending for a conjugated verb in second position, e.g. "wohnt" → "wohnst". */
function verbDecoy(t: string): string | null {
  if (!/^[a-zäöüß]{3,}$/.test(t)) return null
  if (t.endsWith('st')) return t.slice(0, -2) + 't'
  if (t.endsWith('t') && !t.endsWith('tt')) return t.slice(0, -1) + 'st'
  if (t.endsWith('e')) return t + 'n'
  if (t.endsWith('en')) return t.slice(0, -1)
  return null
}

function decoyFor(words: string[]): [string, SentenceFocus] | null {
  const bare = words.map((w) => w.replace(/[.,!?;:"„“]/g, ''))
  const lower = new Set(bare.map((w) => w.toLowerCase()))
  for (let i = 0; i < bare.length; i++) {
    const d = DECOYS[bare[i].toLowerCase()]
    if (d && !lower.has(d[0])) return [keepCase(bare[i], d[0]), d[1]]
  }
  const v = bare[1] && verbDecoy(bare[1])
  if (v && !lower.has(v)) return [v, 'verb conjugation']
  return null
}

let cache: SentenceItem[] | null = null

export function generatedSentences(): SentenceItem[] {
  if (cache) return cache
  const out: SentenceItem[] = []
  const seen = new Set<string>()
  for (const w of COMMON_WORDS) {
    const de = w.example_de?.trim().replace(/\s+/g, ' ')
    const en = w.example_en?.trim()
    if (!de || !en || seen.has(de)) continue
    const words = de.split(' ')
    // 4–10 words; skip dialogue lines and lists that allow many word orders
    if (words.length < 4 || words.length > 10 || /[–—:;"„“()]/.test(de) || (de.match(/,/g)?.length ?? 0) > 1) continue
    seen.add(de)
    const d = decoyFor(words)
    out.push({
      id: `gen:s:${de}`,
      level: w.level,
      focus: d?.[1] ?? 'word order',
      english: en,
      german: de,
      extraTokens: d ? [d[0]] : undefined,
    })
  }
  cache = out
  return cache
}
