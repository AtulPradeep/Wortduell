// Builds public/dict/ from the Ding German-English dictionary (GPL 2+, https://dict.tu-chemnitz.de/).
// Usage: download de-en.txt.xz from https://ftp.tu-chemnitz.de/pub/Local/urz/ding/de-en/, unpack it,
// then run: node scripts/convert-dictionary.mjs path/to/de-en.txt public/dict
import fs from 'node:fs'
const [src, out] = process.argv.slice(2)
const lines = fs.readFileSync(src, 'utf8').split('\n')
// drops {grammar}, [subject], <alternatives> and /abbreviations/ ("Bahnhof /Bhf./" → "Bahnhof")
const clean = (s) => s.replace(/\{[^}]*\}/g, '').replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').replace(/\s\/[^/\s][^/]*\//g, '').replace(/\s+/g, ' ').replace(/\s+([;,])/g, '$1').trim()
const key = (s) => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/^(der|die|das|sich|to|the|a|an) /, '').replace(/[^a-zäöüß0-9 -]/g, '').trim()
const shard = (k) => {
  const c = (k[0] ?? '').replace('ä', 'a').replace('ö', 'o').replace('ü', 'u').replace('ß', 's')
  return /[a-z]/.test(c) ? c : '0'
}
const entries = new Map()
let n = 0
for (const line of lines) {
  if (!line || line.startsWith('#') || !line.includes(' :: ')) continue
  const [l, r] = line.split(' :: ')
  const ls = l.split(' | '), rs = r.split(' | ')
  const head = ls[0].split('; ')[0]            // first spelling of the main entry
  const g = head.match(/\{([mfn])\}/)?.[1]
  const art = g ? { m: 'der', f: 'die', n: 'das' }[g] : ''
  const german = clean(head)
  const english = clean(rs[0]).slice(0, 160)
  if (!german || !english || german.length > 60) continue
  let plural = ''
  if (ls[1] && /\{pl\}/.test(ls[1].split('; ')[0]) && art) plural = clean(ls[1].split('; ')[0])
  if (!key(german)) continue
  const id = german + '|' + art
  const e = entries.get(id) ?? { german, art, plural: '', meanings: [] }
  if (!e.plural && plural && plural !== german) e.plural = plural
  for (const m of english.split('; ')) if (m && !e.meanings.includes(m) && e.meanings.length < 8) e.meanings.push(m)
  entries.set(id, e)
  n++
}
const de = {}, en = {}
for (const e of entries.values()) {
  const row = [e.german, e.art, e.plural, e.meanings.join('; ')].join('\t')
  ;(de[shard(key(e.german))] ??= []).push(row)
  // "auf etw. beruhen", "sich an jdn. wenden": also filed under the verb, so searching "beruhen" finds it
  if (/\b(etw|jdn|jdm|jds)\.|^sich /.test(e.german)) {
    const verb = key(e.german).split(' ').pop()
    if (verb && shard(verb) !== shard(key(e.german))) (de[shard(verb)] ??= []).push(row)
  }
  const seen = new Set()
  for (const m of e.meanings.slice(0, 5)) {
    const s = shard(key(m))
    if (key(m) && !seen.has(s)) { seen.add(s); (en[s] ??= []).push(row) }
  }
}
for (const [dir, map] of [['de', de], ['en', en]]) {
  fs.mkdirSync(`${out}/${dir}`, { recursive: true })
  for (const [s, set] of Object.entries(map)) fs.writeFileSync(`${out}/${dir}/${s}.txt`, set.join('\n') + '\n')
}
console.log('lines', n, 'entries', entries.size)
