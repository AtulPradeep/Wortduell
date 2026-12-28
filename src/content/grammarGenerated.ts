// Grammar exercises built from the nouns in the built-in word bank, so the
// grammar page has thousands of article / case / plural / adjective-ending
// questions on top of the hand-written ones.
import type { Level, Vocab } from '../lib/types'
import { COMMON_WORDS } from './common'
import type { GrammarExercise, GrammarTopic } from './grammar'
import { shuffle } from '../lib/text'

type Art = 'der' | 'die' | 'das'
const GENDER: Record<Art, string> = { der: 'masculine', die: 'feminine', das: 'neuter' }
const CONCRETE = new Set(['home', 'clothing', 'food', 'shopping', 'city', 'travel', 'animals', 'tech', 'school', 'leisure'])

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]

interface Noun {
  de: string
  en: string
  art: Art
  pl: string | null
  level: Level
  concrete: boolean
  cat: string
}

function nouns(): Noun[] {
  return COMMON_WORDS.filter(
    (w: Vocab) => w.word_type === 'noun' && (w.article === 'der' || w.article === 'die' || w.article === 'das') && /^[A-ZÄÖÜ][a-zäöüß]{2,}$/.test(w.german),
  ).map((w) => ({
    de: w.german,
    en: w.english.split(/[;,(]/)[0].trim(),
    art: w.article as Art,
    pl: w.plural && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(w.plural) ? w.plural : null,
    level: w.level,
    concrete: CONCRETE.has(w.category ?? ''),
    cat: w.category ?? '',
  }))
}

const ex = (id: string, level: Level, topic: GrammarTopic, prompt: string, options: string[], answer: string, explanation: string, english?: string): GrammarExercise => ({
  id,
  level,
  topic,
  prompt,
  options: Array.from(new Set(options)),
  answer,
  explanation,
  english,
})

// English article for a noun gloss ("an apple", "a table"); glosses already starting with "the"/"to" stay as they are.
const a = (en: string) => (/^(the|a|an|to) /i.test(en) ? en : `${/^[aeiou]/i.test(en) ? 'an' : 'a'} ${en}`)
const the = (en: string) => (/^(the|a|an|to) /i.test(en) ? en : `the ${en}`)

// ------------------------------------------------------------------ articles
function article(n: Noun): GrammarExercise {
  return ex(`gen:art:${n.de}`, n.level, 'Articles', `___ ${n.de} (${n.en})`, ['Der', 'Die', 'Das'], cap(n.art), `${n.de} is ${GENDER[n.art]}: ${n.art} ${n.de}.`)
}

// ------------------------------------------------------------------ accusative
const AKK_DEF: Record<Art, string> = { der: 'den', die: 'die', das: 'das' }
const AKK_INDEF: Record<Art, string> = { der: 'einen', die: 'eine', das: 'ein' }
function accusative(n: Noun, level: Level): GrammarExercise {
  if (Math.random() < 0.5) {
    const verbs: Record<string, string> = { 'Ich brauche': 'I need', 'Wir suchen': 'We are looking for', 'Siehst du': 'Can you see', 'Ich finde': 'I find' }
    const verb = pick(Object.keys(verbs))
    const q = verb === 'Siehst du' ? '?' : '.'
    return ex(`gen:akk:${n.de}`, level, 'Akkusativ', `${verb} ___ ${n.de}${q}`, ['den', 'die', 'das', 'dem'], AKK_DEF[n.art],
      `Direct object → accusative. ${n.de} is ${GENDER[n.art]}: ${n.art} → ${AKK_DEF[n.art]}.`, `${verbs[verb]} ${the(n.en)}${q}`)
  }
  const verbs: Record<string, string> = { 'Ich habe': 'I have', 'Wir kaufen': 'We are buying', 'Hast du': 'Do you have', 'Ich möchte': 'I would like' }
  const verb = pick(Object.keys(verbs))
  const q = verb === 'Hast du' ? '?' : '.'
  return ex(`gen:akk:${n.de}`, level, 'Akkusativ', `${verb} ___ ${n.de}${q}`, ['einen', 'eine', 'ein', 'einem'], AKK_INDEF[n.art],
    `Direct object → accusative. ${n.de} is ${GENDER[n.art]}, so ein-word → ${AKK_INDEF[n.art]}.`, `${verbs[verb]} ${a(n.en)}${q}`)
}

// ------------------------------------------------------------------ dative
const DAT_DEF: Record<Art, string> = { der: 'dem', die: 'der', das: 'dem' }
const DAT_INDEF: Record<Art, string> = { der: 'einem', die: 'einer', das: 'einem' }
const DAT_FRAMES = [
  { prep: 'mit', pre: 'Was machst du mit', end: '?', en: 'What are you doing with' },
  { prep: 'aus', pre: 'Das kommt aus', end: '.', en: 'That comes out of' },
  { prep: 'bei', pre: 'Ich brauche Hilfe bei', end: '.', en: 'I need help with' },
  { prep: 'nach', pre: 'Wir fragen nach', end: '.', en: 'We are asking about' },
  { prep: 'zu', pre: 'Das passt gut zu', end: '.', en: 'That goes well with' },
  { prep: 'von', pre: 'Ich erzähle dir von', end: '.', en: 'I am telling you about' },
]
function dative(n: Noun, level: Level): GrammarExercise {
  const f = pick(DAT_FRAMES)
  const indef = Math.random() < 0.4
  const answer = indef ? DAT_INDEF[n.art] : DAT_DEF[n.art]
  const options = indef ? ['einem', 'einer', 'einen', 'eine'] : ['dem', 'der', 'den', 'das']
  return ex(`gen:dat:${n.de}`, level, 'Dativ', `${f.pre} ___ ${n.de}${f.end}`, options, answer,
    `${f.prep} always takes the dative. ${n.de} is ${GENDER[n.art]}: ${indef ? `ein → ${answer}` : `${n.art} → ${answer}`}.`, `${f.en} ${indef ? a(n.en) : the(n.en)}${f.end}`)
}

// ------------------------------------------------------------------ two-way prepositions
function twoWay(n: Noun, level: Level): GrammarExercise {
  // no "in": in dem / in das are normally contracted to im / ins
  const preps: Record<string, string> = { vor: 'in front of', neben: 'next to', hinter: 'behind' }
  const prep = pick(Object.keys(preps))
  if (Math.random() < 0.5) {
    return ex(`gen:wp:${n.de}`, level, 'Wechselpräpositionen', `Wir warten ${prep} ___ ${n.de}.`, ['dem', 'der', 'den', 'das'], DAT_DEF[n.art],
      `Location (wo?) → dative: ${prep} ${DAT_DEF[n.art]} ${n.de}.`, `We are waiting ${preps[prep]} ${the(n.en)}.`)
  }
  return ex(`gen:wp:${n.de}`, level, 'Wechselpräpositionen', `Ich stelle die Tasche ${prep} ___ ${n.de}.`, ['den', 'die', 'das', 'dem'], AKK_DEF[n.art],
    `Movement (wohin?) → accusative: ${prep} ${AKK_DEF[n.art]} ${n.de}.`, `I put the bag ${preps[prep]} ${the(n.en)}.`)
}

// ------------------------------------------------------------------ plurals
function umlaut(s: string) {
  if (/au/.test(s)) return s.replace(/au(?!.*au)/, 'äu')
  // only a single vowel (not ou, eu, ei…) gets an umlaut
  return s.replace(/(^|[^aeiouAEIOU])([aouAOU])(?=[^aeiouäöü]*$)/, (_, pre: string, v: string) => pre + (({ a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' } as Record<string, string>)[v] ?? v))
}
function plural(n: Noun, level: Level): GrammarExercise | null {
  if (!n.pl) return null
  const s = n.de
  const u = umlaut(s)
  const endsE = /(e|chen|lein|er|el|en)$/.test(s)
  const cands = [
    s,
    s + 's',
    endsE ? null : s + 'e',
    endsE ? null : s + 'en',
    /(e|el|er)$/.test(s) ? s + 'n' : null,
    endsE ? null : s + 'er',
    u !== s && !endsE ? u + 'e' : null,
    u !== s && !endsE ? u + 'er' : null,
    u !== s ? u : null,
  ].filter((c): c is string => !!c && c !== n.pl)
  const distract = shuffle(Array.from(new Set(cands))).slice(0, 3)
  if (distract.length < 2) return null
  const one = { der: 'Ein', die: 'Eine', das: 'Ein' }[n.art]
  return ex(`gen:pl:${n.de}`, level, 'Plural', `${one} ${n.de}, zwei ___.`, [n.pl, ...distract], n.pl, `${n.art} ${n.de} → die ${n.pl}.`, `one ${n.en.replace(/^(the|a|an|to) /i, '')}, two … (plural)`)
}

// ------------------------------------------------------------------ adjective endings
function adjective(n: Noun, level: Level): GrammarExercise {
  const adjs: Record<string, string> = { neu: 'new', klein: 'small', 'groß': 'big', 'schön': 'beautiful', alt: 'old' }
  const adj = pick(Object.keys(adjs))
  const ad = adjs[adj]
  const an = /^[aeiou]/.test(ad) ? 'an' : 'a'
  const noun = n.en.replace(/^(the|a|an|to) /i, '')
  const opts = [adj + 'e', adj + 'er', adj + 'es', adj + 'en']
  const frames: { prompt: string; end: string; why: string; en: string }[] = [
    { prompt: `Das ist ${n.art === 'die' ? 'eine' : 'ein'} ___ ${n.de}.`, end: { der: 'er', die: 'e', das: 'es' }[n.art], why: `Nominative ${GENDER[n.art]} after ${n.art === 'die' ? 'eine' : 'ein'}`, en: `That is ${an} ${ad} ${noun}.` },
    { prompt: `Ich kaufe ${AKK_INDEF[n.art]} ___ ${n.de}.`, end: { der: 'en', die: 'e', das: 'es' }[n.art], why: `Accusative ${GENDER[n.art]} after ${AKK_INDEF[n.art]}`, en: `I am buying ${an} ${ad} ${noun}.` },
    { prompt: `Wir sprechen über ${AKK_DEF[n.art]} ___ ${n.de}.`, end: { der: 'en', die: 'e', das: 'e' }[n.art], why: `Accusative ${GENDER[n.art]} after ${AKK_DEF[n.art]}`, en: `We are talking about the ${ad} ${noun}.` },
    { prompt: `Was machst du mit ${DAT_INDEF[n.art]} ___ ${n.de}?`, end: 'en', why: `Dative after ${DAT_INDEF[n.art]}`, en: `What are you doing with ${an} ${ad} ${noun}?` },
    { prompt: `${cap(n.art)} ___ ${n.de} gefällt mir.`, end: 'e', why: `Nominative after the definite article ${n.art}`, en: `I like the ${ad} ${noun}.` },
  ]
  const f = pick(frames)
  return ex(`gen:adj:${n.de}`, level, 'Adjective endings', f.prompt, opts, adj + f.end, `${f.why} → -${f.end}.`, f.en)
}

let cache: GrammarExercise[] | null = null

/** Generated exercises (built once per app load; templates vary between loads). */
export function generatedGrammar(): GrammarExercise[] {
  if (cache) return cache
  const all = nouns()
  const out: GrammarExercise[] = []
  const easy = all.filter((n) => n.concrete && (n.level === 'A1' || n.level === 'A2'))
  const mid = all.filter((n) => n.concrete && (n.level === 'A1' || n.level === 'A2' || n.level === 'B1'))
  for (const n of all) out.push(article(n))
  for (const n of easy) out.push(accusative(n, 'A1'))
  for (const n of mid) out.push(dative(n, 'A2'))
  for (const n of mid.filter((x) => ['city', 'home', 'travel'].includes(x.cat))) out.push(twoWay(n, 'A2'))
  for (const n of all.filter((x) => x.level === 'A1' || x.level === 'A2')) {
    const p = plural(n, 'A2')
    if (p) out.push(p)
  }
  for (const n of all.filter((x) => x.level === 'B1')) {
    const p = plural(n, 'B1')
    if (p) out.push(p)
  }
  for (const n of mid) out.push(adjective(n, 'B1'))
  const seen = new Set<string>()
  cache = out.filter((e) => {
    if (!e.options.includes(e.answer) || e.options.length < 2 || seen.has(e.id)) return false
    seen.add(e.id)
    return true
  })
  return cache
}
