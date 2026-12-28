// Adds real example sentences to the full dictionary (public/dict/ex/), taken from Tatoeba
// (https://tatoeba.org, CC BY 2.0 FR): for every dictionary word, a short German sentence that
// contains it, with its English translation. Words that never appear in Tatoeba get none.
//
// Usage: download from https://downloads.tatoeba.org/exports/per_language/
//   deu/deu_sentences.tsv.bz2, eng/eng_sentences.tsv.bz2, deu/deu-eng_links.tsv.bz2
// unpack them into one folder, then run:
//   node scripts/build-examples.mjs path/to/folder public/dict
import fs from 'node:fs'

const [src, out] = process.argv.slice(2)
const read = (f) => fs.readFileSync(`${src}/${f}`, 'utf8').split('\n')

// ------------------------------------------------------------ sentence pairs
const en = new Map()
for (const l of read('eng_sentences.tsv')) {
  const [id, , text] = l.split('\t')
  if (text) en.set(id, text)
}
const deText = new Map()
for (const l of read('deu_sentences.tsv')) {
  const [id, , text] = l.split('\t')
  if (text) deText.set(id, text)
}
const pairs = [] // { de, en, tokens }
const seen = new Set()
for (const l of read('deu-eng_links.tsv')) {
  const [d, e] = l.split('\t')
  const de = deText.get(d)
  const tr = en.get(e)
  if (!de || !tr || seen.has(d)) continue
  // short, clean sentences only: 3–12 words, no quotes or dialogue, translation not too long
  const words = de.split(/\s+/)
  if (words.length < 3 || words.length > 12 || de.length > 90 || tr.length > 110 || /["„“»«]|^-|\s-\s/.test(de)) continue
  seen.add(d)
  pairs.push({ de, en: tr, tokens: de.replace(/[.,!?;:()]/g, ' ').split(/\s+/).filter(Boolean) })
}
console.log('sentence pairs', pairs.length)

// token (exact case) → indexes of sentences
const index = new Map()
pairs.forEach((p, i) => {
  for (const t of new Set(p.tokens)) {
    const list = index.get(t)
    if (list) list.push(i)
    else index.set(t, [i])
  }
})
// same rules as convert-dictionary.mjs / src/lib/dictionary.ts
const key = (s) => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/^(der|die|das|sich|to|the|a|an) /, '').replace(/[^a-zäöüß0-9 -]/g, '').trim()
const shardFile = (g) => {
  const c = (key(g)[0] ?? '').replace('ä', 'a').replace('ö', 'o').replace('ü', 'u').replace('ß', 's')
  return (/[a-z]/.test(c) ? c : '0') + '.txt'
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** Forms of the word to look for in sentences. */
function forms(german, art, plural, english) {
  const f = new Set([german])
  if (art) {
    // nouns: plural, dative plural, genitive (das Haus → Häuser, Häusern, Hauses)
    if (plural) {
      f.add(plural)
      if (!/[ns]$/.test(plural)) f.add(plural + 'n')
    }
    if (art !== 'die') {
      f.add(german + 's')
      if (/[sßxz]$|[^e]$/.test(german) && !/e$/.test(german)) f.add(german + 'es')
    }
    return f
  }
  const add = (x) => {
    f.add(x)
    f.add(cap(x))
  }
  // lower-case words can start a sentence
  add(german)
  if (/^to /.test(english) && /^[a-zäöüß]+(en|ern|eln)$/.test(german) && !german.includes(' ')) {
    // regular verbs: present (gehe, gehst, geht), past (machte, machten), participle (gemacht)
    const stem = german.replace(/e?n$/, '')
    const e = /[dt]$/.test(stem) ? 'e' : ''
    for (const x of [stem + 'e', stem + e + 'st', stem + e + 't', stem + e + 'te', stem + e + 'ten', stem + e + 'test']) add(x)
    if (!/^(be|ge|er|ver|zer|ent|emp|miss)/.test(german) && !/ieren$/.test(german)) add('ge' + stem + e + 't')
    else add(stem + e + 't')
  } else if (/^[a-zäöüß]{3,}$/.test(german) && !/^to /.test(english)) {
    // adjectives and adverbs: schön → schöne, schönen, schöner, schönes, schönem
    const base = german.replace(/e$/, '')
    for (const end of ['e', 'en', 'er', 'es', 'em']) add(base + end)
  }
  return f
}

// ------------------------------------------------------------ dictionary words
const used = new Map() // sentence index → how often chosen (spread sentences over words)
let found = 0
let total = 0
fs.mkdirSync(`${out}/ex`, { recursive: true })
const shards = {}
const done = new Set()
for (const file of fs.readdirSync(`${out}/de`).sort()) {
  for (const line of fs.readFileSync(`${out}/de/${file}`, 'utf8').split('\n')) {
    if (!line) continue
    const [german, art, plural, english] = line.split('\t')
    // some entries are filed under two letters (see convert-dictionary.mjs): one example each
    if (done.has(german + '|' + art)) continue
    done.add(german + '|' + art)
    total++
    const word = german.replace(/\s*\([^)]*\)/g, '').trim()
    // "sich an jdn. schmiegen", "auf etw. beruhen": the verb plus the other words, in any order
    const placeholder = /\b(etw|jdn|jdm|jds|jd)\.|\bsich\b/
    if (placeholder.test(word) && /^to /.test(english)) {
      const rest = word.replace(/\b(etw|jdn|jdm|jds|jd)\.(\/(etw|jdn|jdm|jds|jd)\.)?/g, ' ').replace(/\bsich\b/g, ' ').split(/\s+/).filter(Boolean)
      const verb = rest.pop()
      if (verb && /^[a-zäöüß]+$/.test(verb) && rest.every((r) => /^[A-Za-zÄÖÜäöüß]+$/.test(r))) {
        let c = []
        for (const f of forms(verb, '', '', english)) c.push(...(index.get(f) ?? []))
        c = c.filter((i) => rest.every((r) => pairs[i].tokens.includes(r) || pairs[i].tokens.includes(cap(r))))
        if (c.length) {
          pick(german, art, c)
          continue
        }
      }
    }
    if (!word || /[^A-Za-zÄÖÜäöüß -]/.test(word)) continue
    const parts = word.split(' ')
    let cands = []
    if (parts.length === 1) {
      for (const f of forms(word, art, plural, english)) cands.push(...(index.get(f) ?? []))
    } else if (parts.length <= 3) {
      // phrases: sentences that contain the whole phrase
      const rare = [...parts].sort((a, b) => (index.get(a)?.length ?? 0) - (index.get(b)?.length ?? 0))[0]
      cands = (index.get(rare) ?? []).filter((i) => pairs[i].de.includes(word))
    }
    if (cands.length) pick(german, art, cands)
  }
}
for (const [file, rows] of Object.entries(shards)) fs.writeFileSync(`${out}/ex/${file}`, rows.join('\n') + '\n')
console.log(`examples for ${found} of ${total} words`)

function pick(german, art, cands) {
    // shortest sentence, preferring ones not used for other words yet
    let best = -1
    let bestScore = Infinity
    for (const i of new Set(cands)) {
      const score = pairs[i].de.length + (used.get(i) ?? 0) * 25 + (pairs[i].de.endsWith('?') ? 8 : 0)
      if (score < bestScore) {
        bestScore = score
        best = i
      }
    }
    used.set(best, (used.get(best) ?? 0) + 1)
    found++
    const own = shardFile(german)
    ;(shards[own] ??= []).push([german, art, pairs[best].de, pairs[best].en].join('\t'))
}
