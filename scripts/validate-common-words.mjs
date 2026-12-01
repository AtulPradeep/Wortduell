#!/usr/bin/env node
// Validates src/content/common/*.ts word banks: shape, duplicates, nouns/articles, examples.
// Usage: node scripts/validate-common-words.mjs [file ...]   (defaults to all banks)
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const dir = new URL('../src/content/common/', import.meta.url).pathname
const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(dir).filter((f) => /^bank-.*\.ts$/.test(f)).map((f) => join(dir, f))
const TYPES = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'preposition', 'pronoun', 'conjunction', 'other']
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const CATS = readFileSync(join(dir, 'types.ts'), 'utf8').match(/COMMON_CATEGORIES = \[([\s\S]*?)\]/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1))

let problems = 0
const seen = new Map()
const warn = (f, i, msg) => { problems++; console.log(`${f.split('/').pop()} #${i}: ${msg}`) }
let total = 0
for (const f of files) {
  const src = readFileSync(f, 'utf8')
  const body = src.slice(src.indexOf('['), src.lastIndexOf(']') + 1)
  let arr
  try { arr = new Function(`return ${body}`)() } catch (e) { console.log(`${f}: cannot parse array: ${e.message}`); problems++; continue }
  arr.forEach((w, i) => {
    total++
    const id = `${w.de} (${w.en})`
    for (const k of ['de', 'en', 'type', 'exDe', 'exEn', 'level', 'cat']) if (!w[k] || typeof w[k] !== 'string') warn(f, i, `${id}: missing ${k}`)
    if (!TYPES.includes(w.type)) warn(f, i, `${id}: bad type ${w.type}`)
    if (!LEVELS.includes(w.level)) warn(f, i, `${id}: bad level ${w.level}`)
    if (!CATS.includes(w.cat)) warn(f, i, `${id}: bad cat ${w.cat}`)
    if (w.type === 'noun' && !['der', 'die', 'das'].includes(w.art)) warn(f, i, `${id}: noun without valid art`)
    if (w.type !== 'noun' && w.art) warn(f, i, `${id}: art on non-noun`)
    if (w.type === 'noun' && w.de[0] !== w.de[0].toUpperCase()) warn(f, i, `${id}: noun not capitalised`)
    if (/^(der|die|das) /i.test(w.de)) warn(f, i, `${id}: article inside de`)
    if (w.exDe && !/[.!?]$/.test(w.exDe.trim())) warn(f, i, `${id}: example lacks final punctuation`)
    if (w.exDe && w.exDe.split(/\s+/).length > 14) warn(f, i, `${id}: example too long`)
    const key = w.de.toLowerCase() + '|' + (w.art ?? w.type)
    if (seen.has(key)) warn(f, i, `${id}: duplicate of ${seen.get(key)}`)
    else seen.set(key, f.split('/').pop())
  })
}
console.log(`${total} words, ${problems} problems`)
process.exit(problems ? 1 : 0)
