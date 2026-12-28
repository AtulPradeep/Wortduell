// Builds grammar exercises from real sentences: the Tatoeba corpus (https://tatoeba.org,
// CC BY 2.0 FR) with English translations. Each topic has a detector that blanks the right
// word and offers the other forms of that same word (other persons, cases, endings…), so
// only one option fits. Topics that real sentences rarely cover are topped up with templates.
// Within a topic, sentences are sorted by difficulty and spread over the topic's levels.
//
// Usage: download from https://downloads.tatoeba.org/exports/per_language/
//   deu/deu_sentences.tsv.bz2, eng/eng_sentences.tsv.bz2, deu/deu-eng_links.tsv.bz2
// unpack them into one folder, then:
//   node scripts/build-grammar-corpus.mjs <tatoeba-folder>
// Writes public/grammar/{A1,A2,B1,B2,C1}.json
import fs from 'node:fs'
import path from 'node:path'

const [src] = process.argv.slice(2)
if (!src) throw new Error('usage: node scripts/build-grammar-corpus.mjs <tatoeba-folder>')
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const PER_LEVEL = 1300 // per topic and level (the app needs at least 1000)

// ------------------------------------------------------------------ helpers
function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const pickH = (a, key) => a[hash(key) % a.length]
const mix = (a, key) => [...a].map((x, i) => [hash(key + '|' + i), x]).sort((p, q) => p[0] - q[0]).map(([, x]) => x)
const uniq = (a) => [...new Set(a)]
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const lc = (s) => s.toLowerCase()
/** answer + up to n-1 distractors, stable order */
const opts = (answer, pool, key, n = 4) => [answer, ...mix(uniq(pool).filter((x) => x && x !== answer), key).slice(0, n - 1)]

// ------------------------------------------------------------------ word data
const bank = []
for (const f of fs.readdirSync(`${ROOT}/src/content/common`).filter((f) => f.startsWith('bank-'))) {
  for (const line of fs.readFileSync(`${ROOT}/src/content/common/${f}`, 'utf8').split('\n')) {
    if (!line.trim().startsWith('{')) continue
    const o = {}
    for (const m of line.matchAll(/(\w+): (null|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) o[m[1]] = m[2] === 'null' ? null : (m[3] ?? m[4]).replace(/\\(.)/g, '$1')
    if (o.de) bank.push(o)
  }
}
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']
const wordLevel = new Map() // lowercased word form → level index
for (const w of bank) {
  const li = Math.min(4, LEVELS.indexOf(w.level === 'C2' ? 'C1' : w.level))
  for (const form of [w.de, w.pl].filter(Boolean)) {
    const k = lc(form.replace(/^sich /, ''))
    if (!wordLevel.has(k) || wordLevel.get(k) > li) wordLevel.set(k, li)
  }
}
// genders and plurals from the full dictionary (Ding) and the bank
const gender = new Map() // Noun → der/die/das
const pluralOf = new Map() // singular → plural
const singularOf = new Map() // plural → singular
const verbs = new Set() // infinitives
for (const f of fs.readdirSync(`${ROOT}/public/dict/de`)) {
  for (const line of fs.readFileSync(`${ROOT}/public/dict/de/${f}`, 'utf8').split('\n')) {
    const [de, art, pl, en] = line.split('\t')
    if (!de || de.includes(' ')) continue
    if (['der', 'die', 'das'].includes(art) && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(de)) {
      if (!gender.has(de)) gender.set(de, art)
      if (pl && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(pl) && pl !== de && !pluralOf.has(de)) {
        pluralOf.set(de, pl)
        if (!singularOf.has(pl)) singularOf.set(pl, de)
      }
    } else if (!art && en?.startsWith('to ') && /^[a-zäöüß]+(en|ern|eln)$/.test(de)) verbs.add(de)
  }
}
for (const w of bank) {
  if (w.type === 'noun' && ['der', 'die', 'das'].includes(w.art) && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(w.de)) {
    gender.set(w.de, w.art)
    if (w.pl && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(w.pl) && w.pl !== w.de) {
      pluralOf.set(w.de, w.pl)
      singularOf.set(w.pl, w.de)
    }
  }
  if (w.type === 'verb') verbs.add(w.de.replace(/^sich /, ''))
}
const bankAdj = new Set(bank.filter((w) => w.type === 'adjective' && /^[a-zäöüß]+$/.test(w.de)).map((w) => w.de))

// ------------------------------------------------------------------ corpus
console.log('reading Tatoeba…')
const read = (f) => fs.readFileSync(`${src}/${f}`, 'utf8').split('\n')
const eng = new Map()
for (const l of read('eng_sentences.tsv')) {
  const [id, , t] = l.split('\t')
  if (t && t.length <= 140) eng.set(id, t)
}
const deu = new Map()
for (const l of read('deu_sentences.tsv')) {
  const [id, , t] = l.split('\t')
  if (t) deu.set(id, t)
}
const BLOCK = /\b(sex|sexy|nackt|töte|töten|getötet|umbringen|umgebracht|ermord|mord|leiche|selbstmord|drogen|kokain|heroin|nazi|hitler|vergewalt|hure|schlampe|scheiß|fick|arsch|penis|vagina|bordell|prostitu|terror|bombe|waffe|pistole|gewehr|erschieß|erschoss|blut|tot\b|tote\b|stirb|gestorben|sterben|teufel|hölle|krieg|bier|wein|betrunken|säufer|alkohol|zigarett|rauch)/i
const corpus = [] // { id, de, en, toks, cores, score }
const seenDe = new Set()
for (const l of read('deu-eng_links.tsv')) {
  const [a, b] = l.split('\t')
  const de = deu.get(a)
  const en = eng.get(b)
  if (!de || !en || seenDe.has(a)) continue
  seenDe.add(a)
  if (de.length > 120 || !/^[A-ZÄÖÜa-zäöüß0-9 ,.!?;:'’\-–]+$/.test(de) || BLOCK.test(de) || BLOCK.test(en)) continue
  if (!/[.!?]$/.test(de)) continue
  const toks = de.split(' ')
  if (toks.length < 3 || toks.length > 16) continue
  const cores = toks.map((t) => t.replace(/^[„"'(]+/, '').replace(/[.,!?;:"“”')]+$/, ''))
  if (cores.some((c) => !c)) continue
  // difficulty: length, hardest known word, unknown words
  let hard = 0
  let unknown = 0
  for (const c of cores) {
    const lv = wordLevel.get(lc(c))
    if (lv === undefined) {
      if (c.length > 4 && !/^[A-Z]/.test(c)) unknown++
    } else hard = Math.max(hard, lv)
  }
  corpus.push({ id: a, de, en, toks, cores, score: toks.length + hard * 2.5 + unknown * 1.5 })
}
console.log('usable sentences with English:', corpus.length)

/** sentence with tokens i..j (inclusive) replaced by ___ (keeps punctuation) */
function blankAt(s, i, j = i) {
  const out = []
  for (let k = 0; k < s.toks.length; k++) {
    if (k < i || k > j) out.push(s.toks[k])
    else if (k === i) {
      const t = s.toks[i]
      const pre = t.match(/^[„"'(]+/)?.[0] ?? ''
      const post = s.toks[j].match(/[.,!?;:"“”')]+$/)?.[0] ?? ''
      out.push(pre + '___' + post)
    }
  }
  return out.join(' ')
}
const isSentenceStart = (i) => i === 0
const matchCase = (form, original) => (/^[A-ZÄÖÜ]/.test(original) ? cap(form) : form)

// ------------------------------------------------------------------ conjugation data
const PRON = { ich: 0, du: 1, er: 2, es: 2, man: 2, wir: 3, ihr: 4 }
const NAMES = new Set(['Tom', 'Maria', 'Mary', 'John', 'Anna', 'Jim', 'Ken', 'Peter', 'Paul', 'Jack', 'Lisa', 'Emily', 'Mike', 'Bob', 'Jane'])
const PERSON = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie']
const IRREG = {
  befehlen: ['befiehlst', 'befiehlt'], brechen: ['brichst', 'bricht'], empfehlen: ['empfiehlst', 'empfiehlt'], essen: ['isst', 'isst'],
  fressen: ['frisst', 'frisst'], geben: ['gibst', 'gibt'], gelten: ['giltst', 'gilt'], helfen: ['hilfst', 'hilft'], lesen: ['liest', 'liest'],
  messen: ['misst', 'misst'], nehmen: ['nimmst', 'nimmt'], sehen: ['siehst', 'sieht'], sprechen: ['sprichst', 'spricht'], stehlen: ['stiehlst', 'stiehlt'],
  sterben: ['stirbst', 'stirbt'], treffen: ['triffst', 'trifft'], treten: ['trittst', 'tritt'], vergessen: ['vergisst', 'vergisst'], werfen: ['wirfst', 'wirft'],
  verderben: ['verdirbst', 'verdirbt'], wachsen: ['wächst', 'wächst'], blasen: ['bläst', 'bläst'], braten: ['brätst', 'brät'], fahren: ['fährst', 'fährt'],
  fallen: ['fällst', 'fällt'], fangen: ['fängst', 'fängt'], graben: ['gräbst', 'gräbt'], halten: ['hältst', 'hält'], laden: ['lädst', 'lädt'],
  lassen: ['lässt', 'lässt'], laufen: ['läufst', 'läuft'], raten: ['rätst', 'rät'], schlafen: ['schläfst', 'schläft'], schlagen: ['schlägst', 'schlägt'],
  tragen: ['trägst', 'trägt'], waschen: ['wäschst', 'wäscht'], stoßen: ['stößt', 'stößt'], backen: ['bäckst', 'bäckt'], erschrecken: ['erschrickst', 'erschrickt'],
  geschehen: ['geschiehst', 'geschieht'], schmelzen: ['schmilzt', 'schmilzt'], quellen: ['quillst', 'quillt'],
}
const FULL = {
  sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'], haben: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'],
  werden: ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'], wissen: ['weiß', 'weißt', 'weiß', 'wissen', 'wisst', 'wissen'],
  tun: ['tue', 'tust', 'tut', 'tun', 'tut', 'tun'],
}
const MODAL = {
  können: ['kann', 'kannst', 'kann', 'können', 'könnt', 'können'], müssen: ['muss', 'musst', 'muss', 'müssen', 'müsst', 'müssen'],
  wollen: ['will', 'willst', 'will', 'wollen', 'wollt', 'wollen'], dürfen: ['darf', 'darfst', 'darf', 'dürfen', 'dürft', 'dürfen'],
  sollen: ['soll', 'sollst', 'soll', 'sollen', 'sollt', 'sollen'], mögen: ['mag', 'magst', 'mag', 'mögen', 'mögt', 'mögen'],
  möchten: ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'],
}
const SEP_PREFIX = ['zurück', 'zusammen', 'weiter', 'vorbei', 'heraus', 'herein', 'hinaus', 'fern', 'fest', 'los', 'weg', 'nach', 'mit', 'auf', 'aus', 'ein', 'an', 'ab', 'zu', 'vor', 'her', 'hin', 'um', 'bei', 'kennen', 'statt', 'teil']
const INSEP = ['be', 'ver', 'er', 'ent', 'emp', 'ge', 'zer', 'miss']
function regular(inf) {
  if (/eln$/.test(inf)) { const s = inf.slice(0, -1); return [inf.slice(0, -3) + 'le', s + 'st', s + 't', inf, s + 't', inf] }
  if (/ern$/.test(inf)) { const s = inf.slice(0, -1); return [s.slice(0, -2) + 'ere', s + 'st', s + 't', inf, s + 't', inf] }
  const stem = inf.replace(/en$/, '')
  const e = /([^aeiouäöü]t|d|chn|ffn|gn|dm|tm)$/.test(stem)
  const sib = /(s|ß|z|x)$/.test(stem)
  return [stem + 'e', stem + (e ? 'est' : sib ? 't' : 'st'), stem + (e ? 'et' : 't'), stem + 'en', stem + (e ? 'et' : 't'), stem + 'en']
}
/** present paradigm of an infinitive (prefix + known irregular base handled) */
function present(inf) {
  if (FULL[inf]) return FULL[inf]
  if (MODAL[inf]) return MODAL[inf]
  for (const base of Object.keys(IRREG)) {
    if (inf.endsWith(base)) {
      const pre = inf.slice(0, -base.length)
      const r = regular(base).map((f) => pre + f)
      r[1] = pre + IRREG[base][0]
      r[2] = pre + IRREG[base][1]
      return r
    }
  }
  return regular(inf)
}
// separable verbs: finite form is the base verb's form
const sepInfo = new Map() // infinitive → [prefix, base]
for (const v of verbs) {
  for (const p of SEP_PREFIX) {
    if (v.startsWith(p) && v.length > p.length + 3 && (verbs.has(v.slice(p.length)) || FULL[v.slice(p.length)])) {
      sepInfo.set(v, [p, v.slice(p.length)])
      break
    }
  }
}
// tokens of the corpus, to check that the forms we offer exist
const attested = new Set()
for (const s of corpus) for (const c of s.cores) attested.add(lc(c))

const formIndex = new Map() // form|person → infinitive
for (const v of verbs) {
  if (sepInfo.has(v) || MODAL[v]) continue
  const p = present(v)
  if (!attested.has(p[1]) && !attested.has(p[2])) continue
  // the irregular-looking forms must exist (guards against wrong regular paradigms of strong verbs)
  if (!IRREG[v] && !FULL[v] && !Object.keys(IRREG).some((b) => v.endsWith(b)) && attested.has(p[2]) === false) continue
  p.forEach((f, i) => {
    const k = f + '|' + i
    if (!formIndex.has(k)) formIndex.set(k, v)
  })
}
for (const v of Object.keys(FULL)) FULL[v].forEach((f, i) => formIndex.set(f + '|' + i, v))

/** subject (pronoun or name) → person index, or null. sie/Sie are ambiguous and skipped. */
function personOf(core) {
  const l = lc(core)
  if (l in PRON && (core === l || core === cap(l))) return PRON[l]
  if (NAMES.has(core)) return 2
  return null
}
/** finds subject + finite verb pairs: [subjIdx, verbIdx, person] */
function subjVerb(s) {
  const out = []
  const c = s.cores
  // S V at the start
  if (c.length > 2) {
    const p = personOf(c[0])
    if (p !== null && /^[a-zäöüß]+$/.test(c[1])) out.push([0, 1, p])
  }
  // V S (question, or after a first element)
  for (let i = 0; i < Math.min(3, c.length - 1); i++) {
    const p = personOf(c[i + 1])
    if (p === null || i + 1 === 0) continue
    if (i === 0 ? /^[A-ZÄÖÜ][a-zäöüß]+$/.test(c[i]) : /^[a-zäöüß]+$/.test(c[i])) out.push([i + 1, i, p])
    break
  }
  return out
}

// ------------------------------------------------------------------ collect items
const items = new Map() // topic → [{ s, prompt, answer, options, why }]
function add(topic, s, prompt, answer, options, why, english = s.en, scoreBonus = 0) {
  if (!options.includes(answer) || uniq(options).length < 3) return
  if (!items.has(topic)) items.set(topic, [])
  items.get(topic).push({ id: `${s.id}`, prompt, answer, options: [answer, ...uniq(options).filter((o) => o !== answer)], why, en: english, score: s.score + scoreBonus })
}
const usedPerTopic = new Map()
function once(topic, s) {
  if (!usedPerTopic.has(topic)) usedPerTopic.set(topic, new Set())
  const u = usedPerTopic.get(topic)
  if (u.has(s.id)) return false
  u.add(s.id)
  return true
}

const DEF = ['der', 'die', 'das', 'den', 'dem', 'des']
const INDEF = ['ein', 'eine', 'einen', 'einem', 'einer', 'eines']
const DAT_PREP = new Set(['mit', 'bei', 'von', 'aus', 'nach', 'seit', 'gegenüber', 'zu'])
const AKK_PREP = new Set(['für', 'durch', 'gegen', 'ohne'])
const WECHSEL = new Set(['in', 'an', 'auf', 'über', 'unter', 'vor', 'hinter', 'neben', 'zwischen'])
const GEN_PREP = new Set(['wegen', 'trotz', 'während', 'statt', 'anstatt', 'innerhalb', 'außerhalb', 'aufgrund'])
const isNoun = (c) => /^[A-ZÄÖÜ][a-zäöüß]+$/.test(c) && (gender.has(c) || singularOf.has(c))
/** genitive singular noun: Lehrers, Hauses, Frau */
const isGenNoun = (c) => /^[A-ZÄÖÜ][a-zäöüß]+$/.test(c) && (gender.has(c) || gender.has(c.replace(/e?s$/, '')))
const SUB = ['weil', 'dass', 'ob', 'wenn', 'obwohl', 'als', 'bevor', 'nachdem', 'damit', 'während', 'bis']
const SUB_WHY = {
  weil: 'weil = because (verb to the end).', dass: 'dass = that (verb to the end).', ob: 'ob = whether/if (verb to the end).',
  wenn: 'wenn = if/whenever (verb to the end).', obwohl: 'obwohl = although (verb to the end).', als: 'als = when (one past event; verb to the end).',
  bevor: 'bevor = before (verb to the end).', nachdem: 'nachdem = after (verb to the end).', damit: 'damit = so that (verb to the end).',
  während: 'während = while (verb to the end).', bis: 'bis = until (verb to the end).',
}
const ADVERB_START = new Set(['Heute', 'Morgen', 'Gestern', 'Jetzt', 'Dann', 'Hier', 'Dort', 'Leider', 'Manchmal', 'Oft', 'Vielleicht', 'Natürlich', 'Normalerweise', 'Bald', 'Später', 'Damals', 'Deshalb', 'Trotzdem', 'Danach', 'Zuerst', 'Abends', 'Morgens', 'Immer', 'Nie', 'Schon', 'Endlich', 'Plötzlich', 'Hoffentlich', 'Wahrscheinlich', 'Zum', 'Im'])
const WORDS_Q = ['Wo', 'Woher', 'Wohin', 'Wann', 'Wie', 'Was', 'Wer', 'Wen', 'Wem', 'Warum', 'Wessen', 'Welche', 'Welcher', 'Welches', 'Welchen']
const POSS = /^(mein|dein|sein|unser|euer|eur)(e|en|em|er|es)?$/
const KEIN = /^kein(e|en|em|er|es)?$/
const REFL_AKK = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich']
const REFL_DAT = ['mir', 'dir', 'sich', 'uns', 'euch', 'sich']
const OBJ = { mich: 'ich', mir: 'ich', dich: 'du', dir: 'du', ihn: 'er', ihm: 'er', uns: 'wir', euch: 'ihr', ihnen: 'sie, Plural' }
const OBJ_SETS = { ich: ['mich', 'mir', 'ich', 'mein'], du: ['dich', 'dir', 'du', 'dein'], er: ['ihn', 'ihm', 'er', 'sein'], wir: ['uns', 'unser', 'wir', 'euch'], ihr: ['euch', 'euer', 'ihr', 'uns'], 'sie, Plural': ['ihnen', 'sie', 'ihr', 'ihm'] }
const STRONG_PRT = 'ging kam sah gab nahm fand lag saß stand trank aß las sprach schrieb blieb fuhr flog lief rief schlief fiel hielt ließ trug schlug wusch wuchs zog bot verlor vergaß verstand bekam begann gewann schwamm sang sprang warf half starb traf trat brach stahl empfahl bat litt schnitt griff biss riss schloss schoss floss genoss roch hing fing wies stieg schwieg schien schrie lieh rieb trieb glich wich hob log bog fror sank stank trank zwang entschied erschien verschwand empfand erhielt erfuhr unterschied vertrat betrat verließ verbot gelang gelang misslang war'.split(' ')
const STRONG_SET = new Set(STRONG_PRT)
const K2 = { hätte: 'haben', wäre: 'sein', würde: 'werden', könnte: 'können', müsste: 'müssen', dürfte: 'dürfen', wüsste: 'wissen', käme: 'kommen', ginge: 'gehen', bräuchte: 'brauchen' }
const k2forms = (x) => (x.endsWith('e') ? [x, x + 'st', x, x + 'n', x + 't', x + 'n'] : [x, x + 'st', x, x + 'en', x + 't', x + 'en'])
const prtForms = (x) => (x.endsWith('e') ? [x, x + 'st', x, x + 'n', x + 't', x + 'n'] : /[td]$|ß$|s$/.test(x) ? [x, x + (x.endsWith('ß') || x.endsWith('s') ? 'est' : 'est'), x, x + 'en', x + 'et', x + 'en'] : [x, x + 'st', x, x + 'en', x + 't', x + 'en'])
const isParticiple = (c) => /^[a-zäöüß]+$/.test(c) && c.length > 4 && !bankAdj.has(c) && !verbs.has(c) && !FULL[c] && !/(ig|lich|isch|bar|sam|los|haft)$/.test(c) &&
  (/^(ge|[a-zäöü]{2,7}ge)[a-zäöüß]{3,}(t|en)$/.test(c) || /iert$/.test(c) || new RegExp(`^(${INSEP.join('|')})[a-zäöüß]{3,}(t|en)$`).test(c))
const lastWordIdx = (s) => s.cores.length - 1
const COMPS = { besser: 'gut', mehr: 'viel', lieber: 'gern', höher: 'hoch', näher: 'nah', größer: 'groß', älter: 'alt', jünger: 'jung', kälter: 'kalt', wärmer: 'warm', länger: 'lang', kürzer: 'kurz', stärker: 'stark', schwächer: 'schwach', ärmer: 'arm', klüger: 'klug', dümmer: 'dumm', härter: 'hart', öfter: 'oft', gesünder: 'gesund', schärfer: 'scharf' }
for (const a of bankAdj) if (a.length > 2 && !Object.values(COMPS).includes(a)) COMPS[a.endsWith('e') ? a + 'r' : a + 'er'] = a
const SUP = { gut: 'am besten', viel: 'am meisten', gern: 'am liebsten', hoch: 'am höchsten', nah: 'am nächsten', groß: 'am größten' }
const supOf = (pos, comp) => SUP[pos] ?? (() => { const st = comp.replace(/er$/, ''); return `am ${st}${/(t|d|s|ß|z|sch)$/.test(st) ? 'esten' : 'sten'}` })()
const DA = ['darauf', 'daran', 'darüber', 'damit', 'davon', 'dafür', 'dazu', 'darum', 'davor', 'danach', 'dabei', 'darunter', 'daraus']
const WO = ['Worauf', 'Woran', 'Worüber', 'Womit', 'Wovon', 'Wofür', 'Wozu', 'Worum', 'Wovor', 'Wonach', 'Wobei', 'Woraus']
const N_NOUNS = { Studenten: 'Student', Kollegen: 'Kollege', Jungen: 'Junge', Menschen: 'Mensch', Nachbarn: 'Nachbar', Herrn: 'Herr', Kunden: 'Kunde', Präsidenten: 'Präsident', Journalisten: 'Journalist', Polizisten: 'Polizist', Helden: 'Held', Touristen: 'Tourist', Patienten: 'Patient', Kandidaten: 'Kandidat', Löwen: 'Löwe', Affen: 'Affe', Bären: 'Bär', Elefanten: 'Elefant', Namen: 'Name', Bauern: 'Bauer', Zeugen: 'Zeuge', Neffen: 'Neffe', Prinzen: 'Prinz', Soldaten: 'Soldat', Piloten: 'Pilot', Architekten: 'Architekt', Fotografen: 'Fotograf', Planeten: 'Planet', Hasen: 'Hase', Gedanken: 'Gedanke', Buchstaben: 'Buchstabe', Riesen: 'Riese', Assistenten: 'Assistent', Experten: 'Experte', Christen: 'Christ', Franzosen: 'Franzose', Russen: 'Russe', Chinesen: 'Chinese', Kameraden: 'Kamerad' }

let n = 0
for (const s of corpus) {
  if (++n % 100000 === 0) console.log('  ', n)
  const c = s.cores
  const L = c.map(lc)

  // ---------- conjugation, modal verbs, separable verbs, Perfekt aux, Präteritum, Konjunktiv II, Futur, reflexive
  for (const [si, vi, p] of subjVerb(s)) {
    const v = L[vi]
    // modal verbs
    const modal = Object.keys(MODAL).find((m) => MODAL[m][p] === v)
    if (modal && once('Modal verbs', s)) {
      add('Modal verbs', s, blankAt(s, vi), matchCase(v, c[vi]), uniq(MODAL[modal]).map((f) => matchCase(f, c[vi])), `${modal}: ${PERSON[p]} ${v}.`)
      continue
    }
    // Perfekt / Plusquamperfekt auxiliary
    const last = lastWordIdx(s)
    if (vi < last && isParticiple(L[last]) && L[last - 1] !== 'zu') {
      const H = FULL.haben, S = FULL.sein
      if (v === H[p] || v === S[p]) {
        const other = v === H[p] ? S[p] : H[p]
        const same = v === H[p] ? H : S
        if (once('Perfekt', s)) add('Perfekt', s, blankAt(s, vi), matchCase(v, c[vi]), [v, other, same[(p + 2) % 6] === v ? same[(p + 1) % 6] : same[(p + 2) % 6], (v === H[p] ? S : H)[(p + 1) % 6]].map((f) => matchCase(f, c[vi])),
          `Perfekt = ${v === H[p] ? 'haben' : 'sein (movement or change of state)'} + participle (${c[last]}): ${PERSON[p]} ${v}.`)
        continue
      }
      const HATTE = prtForms('hatte'), WAR = prtForms('war')
      if ((v === HATTE[p] || v === WAR[p]) && once('Futur & Plusquamperfekt', s)) {
        const isH = v === HATTE[p]
        add('Futur & Plusquamperfekt', s, blankAt(s, vi), matchCase(v, c[vi]), [v, (isH ? WAR : HATTE)[p], (isH ? FULL.haben : FULL.sein)[p], (isH ? FULL.sein : FULL.haben)[p]].map((f) => matchCase(f, c[vi])),
          `Plusquamperfekt = ${isH ? 'hatte' : 'war'} + participle (${c[last]}): something that happened before another past event.`)
        continue
      }
      // passive with werden
      const WERD = FULL.werden, WURDE = prtForms('wurde')
      if ((v === WERD[p] || v === WURDE[p]) && once('Passiv', s)) {
        const pres = v === WERD[p]
        add('Passiv', s, blankAt(s, vi), matchCase(v, c[vi]), [v, (pres ? WURDE : WERD)[p], (pres ? WERD : WURDE)[(p === 2 ? 3 : 2)], FULL.sein[p]].map((f) => matchCase(f, c[vi])),
          `Passive = werden + participle (${c[last]}). ${pres ? 'Present: ' : 'Präteritum: '}${PERSON[p]} ${v}.`)
        continue
      }
    }
    // Futur I: werden + infinitive at the end
    if (v === FULL.werden[p] && vi < last && /^[a-zäöüß]+en$/.test(L[last]) && !isParticiple(L[last]) && verbs.has(L[last]) && once('Futur & Plusquamperfekt', s)) {
      add('Futur & Plusquamperfekt', s, blankAt(s, vi), matchCase(v, c[vi]), uniq(FULL.werden).map((f) => matchCase(f, c[vi])), `Futur I = werden + infinitive (${c[last]}): ${PERSON[p]} ${v}.`)
      continue
    }
    // Konjunktiv II
    const k2 = Object.keys(K2).find((x) => k2forms(x)[p] === v)
    if (k2 && once('Konjunktiv II', s)) {
      add('Konjunktiv II', s, blankAt(s, vi), matchCase(v, c[vi]), uniq(k2forms(k2)).map((f) => matchCase(f, c[vi])), `Konjunktiv II of ${K2[k2]}: ${PERSON[p]} ${v}.`)
      continue
    }
    // Präteritum
    let prt = null
    if (STRONG_SET.has(v) || STRONG_SET.has(v.replace(/(st|en|t)$/, ''))) {
      const base = STRONG_SET.has(v) ? v : v.replace(/(st|en|t)$/, '')
      if (prtForms(base)[p] === v) prt = base
    } else {
      const m = v.match(/^([a-zäöüß]+?)(e?te)(st|n|t)?$/)
      if (m && verbs.has(m[1] + 'en') && regular(m[1] + 'en')[p] !== v) {
        const base = m[1] + m[2]
        if (prtForms(base)[p] === v) prt = base
      }
    }
    if (prt && attested.has(prt) && once('Präteritum', s)) {
      const f = prtForms(prt)
      add('Präteritum', s, blankAt(s, vi), matchCase(v, c[vi]), uniq(f).map((x) => matchCase(x, c[vi])), `Präteritum: ${PERSON[p]} ${v}.`)
      continue
    }
    // reflexive pronoun right after the verb (S V R) or after the subject (V S R)
    const ri = Math.max(si, vi) + 1
    if (ri < c.length) {
      const r = L[ri]
      const R = REFL_AKK[p] === r ? REFL_AKK : REFL_DAT[p] === r ? REFL_DAT : null
      if (R && r !== 'uns' && r !== 'euch' ? true : R && (p === 3 || p === 4)) {
        if (once('Reflexive verbs', s)) {
          add('Reflexive verbs', s, blankAt(s, ri), r, uniq([r, REFL_AKK[p], REFL_DAT[p], 'sich', p === 2 ? 'ihn' : REFL_AKK[(p + 1) % 6], p === 2 ? 'ihm' : REFL_DAT[(p + 1) % 6]]).slice(0, 4),
            `Reflexive pronoun for ${PERSON[p]}: ${r}${R === REFL_DAT && r !== 'sich' ? ' (dative: the verb already has an accusative object)' : ''}.`)
        }
      }
    }
    // separable verb: prefix at the very end
    const lastTok = L[last]
    if (SEP_PREFIX.includes(lastTok) && c[last] === lastTok && last > vi + 1) {
      const inf = lastTok + (formIndex.get(v + '|' + p) ?? '')
      if (formIndex.has(v + '|' + p) && verbs.has(inf) && once('Separable verbs', s)) {
        const prompt = blankAt({ ...s, toks: s.toks.map((t, k) => (k === last ? t.replace(c[last], '___') : t)) }, vi)
        const base = formIndex.get(v + '|' + p)
        const P = present(base)
        const wrongPre = pickH(SEP_PREFIX.slice(7, 16).filter((x) => x !== lastTok), s.id)
        const fv = matchCase(v, c[vi])
        add('Separable verbs', s, prompt, `${fv} … ${lastTok}`, [`${fv} … ${lastTok}`, `${matchCase(lastTok + v, c[vi])} … —`, `${fv} … ${wrongPre}`, `${matchCase(P[(p + 2) % 6] === v ? P[(p + 1) % 6] : P[(p + 2) % 6], c[vi])} … ${lastTok}`],
          `${inf} is separable: ${v} in position 2, "${lastTok}" at the end.`)
        continue
      }
    }
    // plain present-tense conjugation
    const inf = formIndex.get(v + '|' + p)
    if (inf && !MODAL[inf] && once('Conjugation', s)) {
      const P = present(inf)
      if (P.every((f, k) => k === p || attested.has(f) || k === 4)) {
        add('Conjugation', s, blankAt(s, vi), matchCase(v, c[vi]), uniq(P).map((f) => matchCase(f, c[vi])), `${inf}: ${PERSON[p]} ${v}${IRREG[inf] && (p === 1 || p === 2) ? ' (stem vowel change)' : ''}.`)
      }
    }
  }

  for (let i = 0; i < c.length; i++) {
    const w = L[i]
    const next = c[i + 1]
    const prev = L[i - 1]

    // ---------- articles after prepositions / at the start
    // genitive: des/eines + noun with -s, or after a genitive preposition
    if (['des', 'eines'].includes(w) && i > 0 && next && (isGenNoun(next) || (/^[a-zäöüß]+en$/.test(lc(next)) && c[i + 2] && isGenNoun(c[i + 2]))) && once('Genitiv', s)) {
      const noun = isGenNoun(next) ? next : c[i + 2]
      add('Genitiv', s, blankAt(s, i), w, w === 'des' ? ['des', 'der', 'dem', 'den'] : ['eines', 'einer', 'einem', 'einen'], `Genitive: masculine/neuter → ${w} + noun with -s/-es (${noun}).`)
    } else if (['der', 'einer'].includes(w) && prev && GEN_PREP.has(prev) && next && gender.get(next) === 'die' && once('Genitiv', s)) {
      add('Genitiv', s, blankAt(s, i), w, w === 'der' ? ['der', 'des', 'dem', 'die'] : ['einer', 'eines', 'einem', 'eine'], `${prev} + genitive; feminine (die ${next}) → ${w}.`)
    }
    if ((DEF.includes(w) || INDEF.includes(w)) && next && (isNoun(next) || (bankAdj.has(lc(next).replace(/(e|en|er|es|em)$/, '')) && c[i + 2] && isNoun(c[i + 2])))) {
      const defSet = ['dem', 'der', 'den', 'das', 'die', 'des']
      const indSet = ['einem', 'einer', 'einen', 'ein', 'eine', 'eines']
      const set = DEF.includes(w) ? defSet : indSet
      const ans = matchCase(w, c[i])
      if (prev && DAT_PREP.has(prev) && !(prev === 'nach' && w === 'der') && once('Dativ', s)) {
        add('Dativ', s, blankAt(s, i), ans, opts(w, set.slice(0, 4), s.id).map((x) => matchCase(x, c[i])), `${prev} always takes the dative: ${w}.`)
      } else if (prev && AKK_PREP.has(prev) && once('Akkusativ', s)) {
        add('Akkusativ', s, blankAt(s, i), ans, opts(w, set.slice(0, 5), s.id).map((x) => matchCase(x, c[i])), `${prev} always takes the accusative: ${w}.`)
      } else if (prev && WECHSEL.has(prev) && once('Wechselpräpositionen', s)) {
        add('Wechselpräpositionen', s, blankAt(s, i), ans, opts(w, set.slice(0, 5), s.id).map((x) => matchCase(x, c[i])),
          ['dem', 'einem', 'einer'].includes(w) || (w === 'der' && gender.get(next) === 'die') ? `${prev} + dative: location (wo?).` : `${prev} + ${w}: ${['den', 'einen'].includes(w) ? 'accusative, movement (wohin?)' : 'the case follows from the verb: wo? → dative, wohin? → accusative'}.`)
      } else if (prev && GEN_PREP.has(prev) && ['des', 'der', 'eines', 'einer'].includes(w) && once('Genitiv', s)) {
        add('Genitiv', s, blankAt(s, i), ans, (DEF.includes(w) ? ['des', 'der', 'dem', 'den'] : ['eines', 'einer', 'einem', 'einen']).map((x) => matchCase(x, c[i])), `${prev} + genitive: ${w}.`)
      } else if (w === 'des' && i > 0 && isNoun(next) && once('Genitiv', s)) {
        add('Genitiv', s, blankAt(s, i), 'des', ['des', 'der', 'dem', 'den'], `Genitive (whose?): masculine/neuter → des + noun with -s/-es (${next}).`)
      } else if (i === 0 && ['Der', 'Die', 'Das'].includes(c[0]) && gender.get(next) === lc(c[0]) && !singularOf.has(next) && once('Articles', s)) {
        add('Articles', s, blankAt(s, 0), c[0], ['Der', 'Die', 'Das'], `${next} is ${{ der: 'masculine', die: 'feminine', das: 'neuter' }[lc(c[0])]}: ${lc(c[0])} ${next}.`)
      } else if (['einen', 'eine', 'ein'].includes(w) && prev && /^(habe|hast|hat|haben|habt|brauche|brauchst|braucht|brauchen|kaufe|kaufst|kauft|kaufen|suche|suchst|sucht|suchen|sehe|siehst|sieht|sehen|möchte|möchtest|möchten)$/.test(prev) && gender.has(next) && once('Akkusativ', s)) {
        add('Akkusativ', s, blankAt(s, i), w, ['einen', 'eine', 'ein', 'einem'], `Direct object → accusative: ${gender.get(next)} ${next} → ${w}.`)
      }
    }

    // ---------- adjective endings (determiner + adjective + noun)
    if (i > 0 && next && isNoun(next) && /^[a-zäöüß]+(e|en|er|es|em)$/.test(w) && (DEF.includes(prev) || INDEF.includes(prev) || POSS.test(prev) || KEIN.test(prev) || /^(dies|jed|welch)(e|en|er|es|em)$/.test(prev))) {
      const stem = w.replace(/(e|en|er|es|em)$/, '')
      if (bankAdj.has(stem) && once('Adjective endings', s)) {
        add('Adjective endings', s, blankAt(s, i), w, opts(w, ['e', 'en', 'er', 'es', 'em'].map((e) => stem + e), s.id), `After "${prev}" (${next}): -${w.slice(stem.length)}.`)
      }
      // participles used as adjectives
      const pstem = w.replace(/(e|en|er|es|em)$/, '')
      if (/end$/.test(pstem) && verbs.has(pstem.slice(0, -1)) || isParticiple(pstem)) {
        if (once('Participles', s)) add('Participles', s, blankAt(s, i), w, opts(w, ['e', 'en', 'er', 'es', 'em'].map((e) => pstem + e), s.id),
          `${/end$/.test(pstem) ? 'Partizip I (something happening)' : 'Partizip II (something done)'} used as an adjective: ending -${w.slice(pstem.length)} after "${prev}".`)
      }
    }

    // ---------- possessives, kein
    if (POSS.test(w) && next && (isNoun(next) || bankAdj.has(lc(next).replace(/(e|en|er|es|em)$/, ''))) && once('Possessives', s)) {
      const stem = w.match(POSS)[1]
      const st = stem === 'eur' ? 'euer' : stem
      const forms = ['', 'e', 'en', 'em', 'er', 'es'].map((e) => (st === 'euer' && e ? 'eur' + e : st + e))
      add('Possessives', s, blankAt(s, i), matchCase(w, c[i]), opts(w, forms, s.id).map((x) => matchCase(x, c[i])), `${st}- + ending for the case and gender of ${next}: ${w}.`)
    }
    if (KEIN.test(w) && next && (isNoun(next) || bankAdj.has(lc(next).replace(/(e|en|er|es|em)$/, ''))) && once('Negation', s)) {
      add('Negation', s, blankAt(s, i), matchCase(w, c[i]), opts(w, ['kein', 'keine', 'keinen', 'keinem', 'keiner', 'nicht'], s.id).map((x) => matchCase(x, c[i])), `kein negates a noun; ending for the case and gender of ${next}: ${w}.`)
    }
    if (w === 'nicht' && i > 1 && (!next || /^[a-zäöüß]/.test(next) || /[.!?]$/.test(s.toks[i])) && hash(s.id + 'n') % 3 === 0 && once('Negation', s)) {
      add('Negation', s, blankAt(s, i), 'nicht', ['nicht', 'kein', 'keine', 'keinen'], 'Verbs, adjectives and words with der/die/das are negated with nicht.')
    }

    // ---------- personal pronouns (objects)
    if (OBJ[w] && i > 0 && c[i] === w) {
      const subjP = personOf(c[0])
      const reflexive = subjP !== null && (REFL_AKK[subjP] === w || REFL_DAT[subjP] === w)
      if (!reflexive && once('Personal pronouns', s)) {
        const cue = OBJ[w]
        add('Personal pronouns', s, `${blankAt(s, i)} (${cue})`, w, opts(w, OBJ_SETS[cue], s.id), `${cue} as ${['mich', 'dich', 'ihn'].includes(w) ? 'accusative' : ['mir', 'dir', 'ihm', 'ihnen'].includes(w) ? 'dative' : 'object'}: ${w}.`)
      }
    }

    // ---------- relative pronouns
    if (i > 1 && s.toks[i - 1].endsWith(',') && /^[A-ZÄÖÜ]/.test(c[i - 1]) && ['der', 'die', 'das', 'den', 'dem', 'denen', 'dessen', 'deren'].includes(w) && c[i - 1] !== c[0]) {
      // the clause must end with a lowercase verb
      let end = i + 1
      while (end < c.length && !/[,.!?]$/.test(s.toks[end])) end++
      if (end < c.length && end > i + 1 && /^[a-zäöüß]+$/.test(c[end]) && once('Relative pronouns', s)) {
        add('Relative pronouns', s, blankAt(s, i), w, opts(w, ['der', 'die', 'das', 'den', 'dem', 'denen', 'dessen', 'deren'], s.id), `Relative pronoun: gender and number of "${c[i - 1]}", case from its role in the relative clause → ${w}.`)
      }
    }

    // ---------- connectors
    if (i > 0 && s.toks[i - 1].endsWith(',')) {
      if (SUB.includes(w) && once('Connectors', s)) {
        add('Connectors', s, blankAt(s, i), w, [w, ...mix(SUB.filter((x) => x !== w), s.id).slice(0, 2), pickH(['denn', 'deshalb'], s.id)], SUB_WHY[w])
      } else if (['denn', 'aber', 'sondern', 'deshalb', 'trotzdem', 'oder'].includes(w) && once('Connectors', s)) {
        const pools = { denn: ['denn', 'deshalb', 'obwohl', 'dass'], aber: ['aber', 'obwohl', 'weil', 'sondern'], sondern: ['sondern', 'aber', 'obwohl', 'weil'], deshalb: ['deshalb', 'weil', 'obwohl', 'denn'], trotzdem: ['trotzdem', 'obwohl', 'weil', 'denn'], oder: ['oder', 'obwohl', 'weil', 'dass'] }
        const whys = { denn: 'denn = because, with normal word order (verb in position 2).', aber: 'aber = but, normal word order.', sondern: 'sondern = but rather (after a negation).', deshalb: 'deshalb = that\'s why; the verb comes right after it.', trotzdem: 'trotzdem = nevertheless; the verb comes right after it.', oder: 'oder = or, normal word order.' }
        add('Connectors', s, blankAt(s, i), w, pools[w], whys[w])
      }
    }

    // ---------- comparatives
    if (COMPS[w] && L.slice(i + 1, i + 4).includes('als') && once('Comparatives', s)) {
      const pos = COMPS[w]
      add('Comparatives', s, blankAt(s, i), w, [w, pos, `mehr ${pos}`, supOf(pos, w)], `Comparative of ${pos}: ${w} … als.`)
    }

    // ---------- da- / wo-compounds (verbs with prepositions)
    if (DA.includes(w) && i > 1 && !['danach', 'davor', 'dabei'].includes(w) && !(w === 'damit' && s.toks[i - 1].endsWith(',')) && once('Verbs with prepositions', s)) {
      add('Verbs with prepositions', s, blankAt(s, i), w, opts(w, DA, s.id), `The verb goes with "${w.replace(/^dar?/, '')}", so the pronoun form is ${w}.`)
    }
    if (i === 0 && WO.includes(c[0]) && s.de.endsWith('?') && once('Verbs with prepositions', s)) {
      add('Verbs with prepositions', s, blankAt(s, 0), c[0], opts(c[0], WO, s.id), `Asking about a thing with a prepositional verb: wo(r) + ${lc(c[0]).replace(/^wor?/, '')} → ${c[0]}.`)
    }

    // ---------- zu + infinitive
    if (w === 'zu' && i > 1 && i === c.length - 2 && /^[a-zäöüß]+(en|ern|eln)$/.test(L[i + 1]) && verbs.has(L[i + 1]) && once('zu + Infinitiv', s)) {
      const inf = L[i + 1]
      add('zu + Infinitiv', s, blankAt(s, i, i + 1), `zu ${inf}`, [`zu ${inf}`, inf, `${inf} zu`, `zu ${present(inf)[2]}`], `This construction needs zu + infinitive: zu ${inf}.`)
    } else if (i > 1 && i === c.length - 1 && /^[a-zäöüß]+zu[a-zäöüß]+en$/.test(w)) {
      const pre = SEP_PREFIX.find((p) => w.startsWith(p + 'zu') && verbs.has(p + w.slice(p.length + 2)))
      if (pre && once('zu + Infinitiv', s)) {
        const inf = pre + w.slice(pre.length + 2)
        add('zu + Infinitiv', s, blankAt(s, i), w, [w, inf, `zu ${inf}`, `${inf}zu`], `Separable verb: zu goes between prefix and verb: ${w}.`)
      }
    }

    // ---------- n-Deklination
    if (N_NOUNS[c[i]] && prev && /^(dem|einem|des|eines|diesem|meinem|deinem|seinem|unserem|ihrem|einen|meinen|deinen|seinen|keinen|keinem)$/.test(prev) && once('n-Deklination', s)) {
      const nom = N_NOUNS[c[i]]
      add('n-Deklination', s, blankAt(s, i), c[i], [c[i], nom, nom + 's', c[i] + 's'], `${nom} is an n-noun: all cases except the nominative singular end in -(e)n → ${c[i]}.`)
    }

    // ---------- time prepositions
    if (['am', 'um', 'im'].includes(w) && next) {
      const ok = (w === 'am' && /^(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Wochenende|Morgen|Abend|Nachmittag|Vormittag|Mittag|Anfang|Ende)$/.test(next)) ||
        (w === 'um' && (/^\d/.test(next) || /^(eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|halb|Mitternacht|Viertel)$/.test(next) && !L.slice(i).includes('zu'))) ||
        (w === 'im' && /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Sommer|Winter|Frühling|Herbst|Jahr|Moment)$/.test(next))
      if (ok && once('Time prepositions', s)) add('Time prepositions', s, blankAt(s, i), matchCase(w, c[i]), ['am', 'um', 'im', 'in'].map((x) => matchCase(x, c[i])),
        { am: 'am (= an dem) for days and parts of the day.', um: 'um for clock times.', im: 'im (= in dem) for months, seasons and years.' }[w])
    }
    if (['seit', 'vor'].includes(w) && next && /^(einer|einem|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|vielen|einigen|wenigen|mehreren)$/.test(lc(next)) && /^(Jahren|Jahr|Monaten|Monat|Wochen|Woche|Tagen|Tag|Stunden|Stunde|Minuten|Minute)$/.test(c[i + 2] ?? '') && once('Time prepositions', s)) {
      add('Time prepositions', s, blankAt(s, i), matchCase(w, c[i]), ['seit', 'vor', 'in', 'für'].map((x) => matchCase(x, c[i])), w === 'seit' ? 'seit + dative: started in the past and still going on.' : 'vor + dative: a point in the past ("ago").')
    }
  }

  // ---------- passive with a noun subject: wird/werden/wurde/wurden … participle
  {
    const last = c.length - 1
    const ai = L.findIndex((x, k) => k >= 1 && k <= 4 && ['wird', 'werden', 'wurde', 'wurden'].includes(x))
    if (ai > 0 && last > ai + 1 && isParticiple(L[last]) && personOf(c[ai + 1]) === null && personOf(c[0]) === null && !['sie', 'Sie'].includes(c[0]) && once('Passiv', s)) {
      const a = L[ai]
      add('Passiv', s, blankAt(s, ai), a, ['wird', 'werden', 'wurde', 'wurden'], `Passive = werden + participle (${c[last]}). ${a.startsWith('wurde') ? 'Präteritum' : 'Present'}, ${a.endsWith('n') ? 'plural' : 'singular'} subject → ${a}.`)
    }
  }

  // ---------- question words
  if (s.de.endsWith('?') && WORDS_Q.includes(c[0]) && !(c[0] === 'Wie' && /^(viel|viele|lange|oft|alt|spät)$/.test(L[1])) && once('Question words', s)) {
    add('Question words', s, blankAt(s, 0), c[0], opts(c[0], ['Wo', 'Woher', 'Wohin', 'Wann', 'Wie', 'Was', 'Wer', 'Wen', 'Wem', 'Warum'], s.id), `${c[0]} – see the English translation for the meaning.`)
  }

  // ---------- word order: inversion after a first element
  if (ADVERB_START.has(c[0]) && c.length >= 4 && c[0] !== 'Zum' && c[0] !== 'Im') {
    const p = personOf(c[2])
    if (p !== null && /^[a-zäöüß]+$/.test(c[1]) && /^[a-zäöüß]+$/.test(c[2]) && once('Word order', s)) {
      const body = s.toks.slice(3).join(' ')
      const right = s.de
      const wrong1 = `${s.toks[0]} ${c[2]} ${c[1]} ${body}`
      const end = body.replace(/[.!?]$/, '')
      const punct = s.de.slice(-1)
      const wrong2 = `${s.toks[0]} ${c[2]} ${end} ${c[1]}${punct}`
      const wrong3 = `${cap(c[2])} ${lc(c[0])} ${c[1]} ${body}`
      add('Word order', s, 'Correct order: ___', right, [right, wrong1, wrong2, wrong3], 'Main clause: the verb is always in position 2. If the sentence starts with another element, the subject comes after the verb.', s.en, -2)
    }
  }
  // ---------- word order: verb at the end of a subordinate clause
  {
    const ci = c.findIndex((x, k) => k > 1 && SUB.includes(lc(x)) && s.toks[k - 1].endsWith(','))
    const last = c.length - 1
    if (ci > 0 && last - ci >= 3 && /^[a-zäöüß]+$/.test(c[last]) && !s.toks.slice(ci, last).some((t) => /[,;]$/.test(t)) && hash(s.id + 'wo') % 2 === 0 && once('Word order', s)) {
      const head = s.toks.slice(0, ci + 1).join(' ')
      const mid = s.toks.slice(ci + 1, last) // subject … before the verb
      const verb = c[last]
      const punct = s.de.slice(-1)
      const right = s.de
      const wrong1 = `${head} ${mid[0]} ${verb} ${mid.slice(1).join(' ')}${punct}`.replace(/ +/g, ' ').replace(' ' + punct, punct)
      const wrong2 = `${head} ${verb} ${mid.join(' ')}${punct}`.replace(/ +/g, ' ')
      if (wrong1 !== right && wrong2 !== right) add('Word order', s, 'Correct order: ___', right, [right, wrong1, wrong2], `In a ${lc(c[ci])}-clause the conjugated verb goes to the end.`, s.en, 3)
    }
  }
}

// ------------------------------------------------------------------ templates for topics real sentences rarely cover
const tpl = (topic, key, prompt, answer, options, why, en, score) => {
  if (!items.has(topic)) items.set(topic, [])
  items.get(topic).push({ id: `t${hash(key)}`, prompt, answer, options: [answer, ...uniq(options).filter((o) => o !== answer)], why, en, score })
}
// Konjunktiv I: reported speech
const SPEAKERS = [['Der Chef', 'er', 'The boss'], ['Die Ärztin', 'sie', 'The doctor'], ['Mein Nachbar', 'er', 'My neighbour'], ['Die Lehrerin', 'sie', 'The teacher'], ['Der Minister', 'er', 'The minister'],
  ['Meine Mutter', 'sie', 'My mother'], ['Mein Vater', 'er', 'My father'], ['Der Kellner', 'er', 'The waiter'], ['Die Kollegin', 'sie', 'The colleague'], ['Der Experte', 'er', 'The expert'],
  ['Die Journalistin', 'sie', 'The journalist'], ['Der Fahrer', 'er', 'The driver'], ['Die Chefin', 'sie', 'The boss'], ['Mein Bruder', 'er', 'My brother'], ['Meine Schwester', 'sie', 'My sister'],
  ['Der Vermieter', 'er', 'The landlord'], ['Die Nachbarin', 'sie', 'The neighbour'], ['Der Bürgermeister', 'er', 'The mayor'], ['Die Präsidentin', 'sie', 'The president'], ['Der Pilot', 'er', 'The pilot'],
  ['Die Verkäuferin', 'sie', 'The shop assistant'], ['Der Hausmeister', 'er', 'The caretaker'], ['Die Trainerin', 'sie', 'The coach'], ['Der Professor', 'er', 'The professor'], ['Die Sprecherin', 'sie', 'The spokeswoman']]
const SAY = [['sagt', 'says', 'sagen', 'say'], ['meint', 'thinks', 'meinen', 'think'], ['behauptet', 'claims', 'behaupten', 'claim'], ['erklärt', 'explains', 'erklären', 'explain'], ['schreibt', 'writes', 'schreiben', 'write'], ['betont', 'stresses', 'betonen', 'stress']]
const K1V = [
  // K1, indicative, K2/other, past, rest, english (3rd person)
  ['sei', 'ist', 'wäre', 'war', 'krank', 'is ill'], ['sei', 'ist', 'wäre', 'war', 'sehr zufrieden', 'is very satisfied'], ['sei', 'ist', 'wäre', 'war', 'schon zu Hause', 'is already at home'],
  ['habe', 'hat', 'hätte', 'hatte', 'keine Zeit', 'has no time'], ['habe', 'hat', 'hätte', 'hatte', 'das Geld schon überwiesen', 'has already transferred the money'],
  ['komme', 'kommt', 'käme', 'kam', 'morgen später', 'is coming later tomorrow'], ['wisse', 'weiß', 'wüsste', 'wusste', 'nichts davon', 'knows nothing about it'],
  ['müsse', 'muss', 'müsste', 'musste', 'heute länger arbeiten', 'has to work longer today'], ['könne', 'kann', 'könnte', 'konnte', 'leider nicht kommen', 'unfortunately cannot come'],
  ['werde', 'wird', 'würde', 'wurde', 'das Problem lösen', 'will solve the problem'], ['wolle', 'will', 'wollte', 'würde', 'nächstes Jahr umziehen', 'wants to move next year'],
  ['gehe', 'geht', 'ginge', 'ging', 'heute früher', 'is leaving earlier today'], ['dürfe', 'darf', 'dürfte', 'durfte', 'das nicht sagen', 'is not allowed to say that'],
  ['finde', 'findet', 'fände', 'fand', 'die Idee gut', 'likes the idea'], ['arbeite', 'arbeitet', 'arbeitete', 'arbeiten', 'seit Jahren an dem Projekt', 'has been working on the project for years'],
  ['wohne', 'wohnt', 'wohnte', 'wohnen', 'jetzt in Berlin', 'now lives in Berlin'], ['lerne', 'lernt', 'lernte', 'lernen', 'gerade Spanisch', 'is learning Spanish at the moment'],
  ['brauche', 'braucht', 'bräuchte', 'brauchte', 'mehr Zeit', 'needs more time'], ['kenne', 'kennt', 'kennte', 'kannte', 'den Mann nicht', 'does not know the man'],
  ['verstehe', 'versteht', 'verstünde', 'verstand', 'die Frage nicht', 'does not understand the question'], ['plane', 'plant', 'plante', 'planen', 'eine Reise nach Japan', 'is planning a trip to Japan'],
  ['suche', 'sucht', 'suchte', 'suchen', 'eine neue Wohnung', 'is looking for a new flat'], ['spreche', 'spricht', 'spräche', 'sprach', 'fließend Französisch', 'speaks French fluently'],
  ['nehme', 'nimmt', 'nähme', 'nahm', 'morgen den Zug', 'is taking the train tomorrow'], ['sehe', 'sieht', 'sähe', 'sah', 'keinen anderen Weg', 'sees no other way'],
  ['gebe', 'gibt', 'gäbe', 'gab', 'nicht auf', 'is not giving up'], ['fahre', 'fährt', 'führe', 'fuhr', 'im Sommer ans Meer', 'is going to the seaside in summer'],
  ['bleibe', 'bleibt', 'bliebe', 'blieb', 'bis Freitag in Wien', 'is staying in Vienna until Friday'], ['zahle', 'zahlt', 'zahlte', 'zahlen', 'die Rechnung morgen', 'will pay the bill tomorrow'],
  ['sei', 'ist', 'wäre', 'war', 'mit dem Ergebnis nicht einverstanden', 'does not agree with the result'],
]
for (const [sp, pr, spe] of SPEAKERS) for (const [say, sayEn] of SAY) for (const [k1, ind, k2, pst, rest, e] of K1V) {
  const key = sp + say + k1 + rest
  if (hash(key) % 3) continue
  tpl('Konjunktiv I', key, `${sp} ${say}, ${pr} ___ ${rest}.`, k1, [k1, ind, k2, pst], `Indirect speech → Konjunktiv I: ${pr} ${k1}.`, `${spe} ${sayEn} ${pr === 'er' ? 'he' : 'she'} ${e}.`, 10 + (hash(key) % 8))
}
const PL_SPEAKERS = [['Die Experten', 'The experts'], ['Die Kollegen', 'The colleagues'], ['Meine Eltern', 'My parents'], ['Die Nachbarn', 'The neighbours'], ['Die Schüler', 'The pupils'], ['Die Forscher', 'The researchers'], ['Die Ärzte', 'The doctors'], ['Die Politiker', 'The politicians'], ['Die Zeugen', 'The witnesses'], ['Die Mitarbeiter', 'The employees'], ['Die Studenten', 'The students'], ['Die Gäste', 'The guests']]
const K1PL = [
  ['hätten', ['haben', 'hatten', 'habe'], 'keine Zeit', 'have no time', 'Konjunktiv I "sie haben" = indicative → Konjunktiv II: hätten.'],
  ['hätten', ['haben', 'hatten', 'habe'], 'nichts davon gewusst', 'knew nothing about it', 'Konjunktiv I "sie haben" = indicative → Konjunktiv II: hätten.'],
  ['könnten', ['können', 'konnten', 'könne'], 'leider nicht kommen', 'unfortunately cannot come', 'Konjunktiv I "sie können" = indicative → Konjunktiv II: könnten.'],
  ['würden', ['werden', 'wurden', 'werde'], 'das Problem bald lösen', 'will solve the problem soon', 'Konjunktiv I "sie werden" = indicative → Konjunktiv II: würden.'],
  ['kämen', ['kommen', 'kamen', 'komme'], 'im Mai zurück', 'are coming back in May', 'Konjunktiv I "sie kommen" = indicative → Konjunktiv II: kämen.'],
  ['seien', ['sind', 'wären', 'waren'], 'mit allem zufrieden', 'are happy with everything', 'sein has a clear Konjunktiv I in the plural: sie seien.'],
  ['seien', ['sind', 'wären', 'waren'], 'schon informiert worden', 'have already been informed', 'sein has a clear Konjunktiv I in the plural: sie seien.'],
  ['müssten', ['müssen', 'mussten', 'müsse'], 'mehr arbeiten', 'have to work more', 'Konjunktiv I "sie müssen" = indicative → Konjunktiv II: müssten.'],
  ['wüssten', ['wissen', 'wussten', 'wisse'], 'nicht, wer das war', 'do not know who that was', 'Konjunktiv I "sie wissen" = indicative → Konjunktiv II: wüssten.'],
  ['bräuchten', ['brauchen', 'brauchten', 'brauche'], 'dringend Hilfe', 'urgently need help', 'Konjunktiv I "sie brauchen" = indicative → Konjunktiv II: bräuchten.'],
  ['gingen', ['gehen', 'gegangen', 'gehe'], 'morgen zum Arzt', 'are going to the doctor tomorrow', 'Konjunktiv I "sie gehen" = indicative → Konjunktiv II: gingen.'],
  ['dürften', ['dürfen', 'durften', 'dürfe'], 'das Gebäude nicht betreten', 'are not allowed to enter the building', 'Konjunktiv I "sie dürfen" = indicative → Konjunktiv II: dürften.'],
]
for (const [sp, spe] of PL_SPEAKERS) for (const [, , sayPl, sayPlEn] of SAY) for (const [a, w, rest, e, why] of K1PL) {
  const key = sp + sayPl + a + rest
  tpl('Konjunktiv I', key, `${sp} ${sayPl}, sie ___ ${rest}.`, a, [a, ...w], why, `${spe} ${sayPlEn} they ${e}.`, 20 + (hash(key) % 8))
}
// n-Deklination: more nouns and frames
const NDEK = [['Student', 'Studenten', 'student'], ['Kollege', 'Kollegen', 'colleague'], ['Junge', 'Jungen', 'boy'], ['Mensch', 'Menschen', 'person'], ['Nachbar', 'Nachbarn', 'neighbour'], ['Kunde', 'Kunden', 'customer'],
  ['Präsident', 'Präsidenten', 'president'], ['Journalist', 'Journalisten', 'journalist'], ['Polizist', 'Polizisten', 'police officer'], ['Held', 'Helden', 'hero'], ['Tourist', 'Touristen', 'tourist'], ['Praktikant', 'Praktikanten', 'intern'],
  ['Experte', 'Experten', 'expert'], ['Patient', 'Patienten', 'patient'], ['Kandidat', 'Kandidaten', 'candidate'], ['Bauer', 'Bauern', 'farmer'], ['Zeuge', 'Zeugen', 'witness'], ['Neffe', 'Neffen', 'nephew'],
  ['Soldat', 'Soldaten', 'soldier'], ['Pilot', 'Piloten', 'pilot'], ['Architekt', 'Architekten', 'architect'], ['Fotograf', 'Fotografen', 'photographer'], ['Assistent', 'Assistenten', 'assistant'], ['Biologe', 'Biologen', 'biologist'],
  ['Psychologe', 'Psychologen', 'psychologist'], ['Komponist', 'Komponisten', 'composer'], ['Diplomat', 'Diplomaten', 'diplomat'], ['Lieferant', 'Lieferanten', 'supplier'], ['Pianist', 'Pianisten', 'pianist'], ['Absolvent', 'Absolventen', 'graduate'],
  ['Kamerad', 'Kameraden', 'comrade'], ['Prinz', 'Prinzen', 'prince'], ['Graf', 'Grafen', 'count'], ['Franzose', 'Franzosen', 'Frenchman'], ['Russe', 'Russen', 'Russian'], ['Kunde', 'Kunden', 'client'],
  ['Spezialist', 'Spezialisten', 'specialist'], ['Demonstrant', 'Demonstranten', 'protester'], ['Dirigent', 'Dirigenten', 'conductor'], ['Philosoph', 'Philosophen', 'philosopher'], ['Agent', 'Agenten', 'agent'], ['Elefant', 'Elefanten', 'elephant'],
  ['Löwe', 'Löwen', 'lion'], ['Affe', 'Affen', 'monkey'], ['Bär', 'Bären', 'bear'], ['Hase', 'Hasen', 'hare'], ['Rabe', 'Raben', 'raven']]
const NFR = [
  ['Kennst du den ___?', 'Do you know the {e}?', 'Accusative'], ['Ich habe den ___ gestern gesehen.', 'I saw the {e} yesterday.', 'Accusative'], ['Wir warten auf den ___.', 'We are waiting for the {e}.', 'Accusative'],
  ['Hast du den ___ gefragt?', 'Did you ask the {e}?', 'Accusative'], ['Sie ruft den ___ an.', 'She is calling the {e}.', 'Accusative'], ['Das Geschenk ist für den ___.', 'The present is for the {e}.', 'Accusative'],
  ['Ich spreche gleich mit dem ___.', 'I am about to talk to the {e}.', 'Dative'], ['Wir helfen dem ___.', 'We are helping the {e}.', 'Dative'], ['Sie gibt dem ___ das Buch.', 'She gives the {e} the book.', 'Dative'],
  ['Er hat dem ___ geantwortet.', 'He answered the {e}.', 'Dative'], ['Das Foto mit dem ___ ist toll.', 'The photo with the {e} is great.', 'Dative'], ['Ich glaube dem ___ nicht.', "I don't believe the {e}.", 'Dative'],
  ['Das ist die Tasche des ___.', "That is the {e}'s bag.", 'Genitive'], ['Der Name des ___ ist mir entfallen.', "I have forgotten the {e}'s name.", 'Genitive'], ['Die Meinung des ___ ist wichtig.', "The {e}'s opinion is important.", 'Genitive'],
  ['Wir kennen die Familie des ___.', "We know the {e}'s family.", 'Genitive'], ['Ich habe einen ___ getroffen.', 'I met a {e}.', 'Accusative'], ['Sie arbeitet mit einem ___ zusammen.', 'She works together with a {e}.', 'Dative'],
  ['Wir suchen einen ___.', 'We are looking for a {e}.', 'Accusative'], ['Das Interview mit einem ___ war spannend.', 'The interview with a {e} was exciting.', 'Dative'],
]
for (const [nom, obl, e] of NDEK) {
  for (const [f, fe, cn] of NFR) {
    const key = nom + f
    tpl('n-Deklination', key, f, obl, [obl, nom, nom + 's', obl + 's'], `${nom} is an n-noun: all cases except the nominative singular end in -(e)n. ${cn} → ${obl}.`, fe.replace('{e}', e), 8 + (hash(key) % 10))
  }
  tpl('n-Deklination', nom + 'nom', `Der ___ wartet draußen.`, nom, [obl, nom, nom + 's', obl + 's'], `Nominative singular has no -(e)n: der ${nom}.`, `The ${e} is waiting outside.`, 8)
}

// Plural: "Ein Tisch, zwei ___." for common nouns (seen in the corpus) with a known plural
const enOf = new Map()
for (const f of fs.readdirSync(`${ROOT}/public/dict/de`)) {
  for (const line of fs.readFileSync(`${ROOT}/public/dict/de/${f}`, 'utf8').split('\n')) {
    const [de, art, , en] = line.split('\t')
    if (de && art && en && !enOf.has(de)) enOf.set(de, en.split(/[;,(]/)[0].trim())
  }
}
for (const w of bank) if (w.type === 'noun' && w.en) enOf.set(w.de, w.en.split(/[;,(]/)[0].trim())
function umlaut(x) {
  if (/au/.test(x)) return x.replace(/au(?!.*au)/, 'äu')
  return x.replace(/(^|[^aeiouAEIOU])([aouAOU])(?=[^aeiouäöü]*$)/, (_, pre, v) => pre + ({ a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' }[v] ?? v))
}
for (const [sg, pl] of pluralOf) {
  if (!attested.has(lc(sg)) || sg.length < 3 || !gender.has(sg) || !enOf.get(sg) || enOf.get(sg).length > 30) continue
  const u = umlaut(sg)
  const endsE = /(e|chen|lein|er|el|en)$/.test(sg)
  const cands = uniq([sg, sg + 's', endsE ? null : sg + 'e', endsE ? null : sg + 'en', /(e|el|er)$/.test(sg) ? sg + 'n' : null, endsE ? null : sg + 'er',
    u !== sg && !endsE ? u + 'e' : null, u !== sg && !endsE ? u + 'er' : null, u !== sg ? u : null].filter((x) => x && x !== pl))
  const distract = mix(cands, sg).slice(0, 3)
  if (distract.length < 2) continue
  const one = { der: 'Ein', die: 'Eine', das: 'Ein' }[gender.get(sg)]
  const lv = wordLevel.get(lc(sg))
  const en = enOf.get(sg).replace(/^(the|a|an|to) /i, '')
  tpl('Plural', 'pl' + sg, `${one} ${sg}, zwei ___.`, pl, [pl, ...distract], `${gender.get(sg)} ${sg} → die ${pl}.`, `one ${en}, two … (plural)`, (lv ?? 3) * 4 + sg.length / 3)
}

// ------------------------------------------------------------------ levels per topic
const RANGE = {
  Articles: ['A1', 'C1'], Akkusativ: ['A1', 'A2'], Dativ: ['A2', 'B1'], Wechselpräpositionen: ['A2', 'B1'], Conjugation: ['A1', 'A2'], 'Separable verbs': ['A1', 'A2'],
  'Modal verbs': ['A1', 'A2'], Perfekt: ['A2', 'B1'], Präteritum: ['A2', 'B1'], 'Word order': ['A1', 'C1'], 'Adjective endings': ['B1', 'B2'], Comparatives: ['A2', 'B1'],
  'Reflexive verbs': ['A2', 'B1'], 'Konjunktiv II': ['B1', 'C1'], Passiv: ['B1', 'C1'], 'Relative pronouns': ['B1', 'C1'], 'Personal pronouns': ['A1', 'A2'], Possessives: ['A1', 'A2'],
  Negation: ['A1', 'A2'], 'Question words': ['A1', 'A2'], 'Time prepositions': ['A1', 'A2'], Genitiv: ['B1', 'C1'], 'Verbs with prepositions': ['B1', 'C1'], 'zu + Infinitiv': ['B1', 'C1'],
  Connectors: ['A2', 'C1'], 'Futur & Plusquamperfekt': ['B1', 'B2'], 'Konjunktiv I': ['B2', 'C1'], 'n-Deklination': ['B2', 'C1'], Participles: ['B2', 'C1'], Plural: ['A2', 'B1'],
}
const out = Object.fromEntries(LEVELS.map((l) => [l, { topics: [], why: [], items: [] }]))
const report = []
for (const [topic, list] of items) {
  const [lo, hi] = RANGE[topic] ?? ['B1', 'B1']
  const lv = LEVELS.slice(LEVELS.indexOf(lo), LEVELS.indexOf(hi) + 1)
  // dedupe identical prompts, then sort by difficulty and split evenly
  const seenP = new Set()
  const clean = list.filter((x) => (seenP.has(x.prompt + x.answer) ? false : (seenP.add(x.prompt + x.answer), true))).sort((a, b) => a.score - b.score || hash(a.id) - hash(b.id))
  const per = Math.floor(clean.length / lv.length)
  lv.forEach((level, k) => {
    let chunk = clean.slice(k * per, (k + 1) * per)
    if (chunk.length > PER_LEVEL) chunk = mix(chunk, topic + level).slice(0, PER_LEVEL)
    const o = out[level]
    let ti = o.topics.indexOf(topic)
    if (ti < 0) ti = o.topics.push(topic) - 1
    for (const x of chunk) {
      let wi = o.why.indexOf(x.why)
      if (wi < 0) wi = o.why.push(x.why) - 1
      // [topic, id, prompt, options (answer first), english, why]
      o.items.push([ti, x.id, x.prompt, x.options, x.en, wi])
    }
    report.push(`${level} ${topic}: ${chunk.length}${chunk.length < 1000 ? '   <-- under 1000' : ''}`)
  })
}
fs.mkdirSync(`${ROOT}/public/grammar`, { recursive: true })
for (const level of LEVELS) {
  fs.writeFileSync(`${ROOT}/public/grammar/${level}.json`, JSON.stringify(out[level]))
  console.log(level, out[level].items.length, 'items,', (fs.statSync(`${ROOT}/public/grammar/${level}.json`).size / 1e6).toFixed(1), 'MB')
}
console.log(report.sort().join('\n'))
