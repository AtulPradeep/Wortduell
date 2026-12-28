// Template-generated grammar exercises for the topics that only had a handful of
// hand-written questions (conjugation, Perfekt, connectors, Passiv, …), so that
// filtering by level or topic doesn't keep showing the same few sentences.
// Everything is deterministic (ids stay stable, so "seen" tracking works).
import type { Level } from '../lib/types'
import type { GrammarExercise, GrammarTopic } from './grammar'

// ------------------------------------------------------------------ helpers
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([.,?!])/g, '$1').trim()

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
const pickH = <T,>(a: readonly T[], key: string) => a[hash(key) % a.length]
/** Stable pseudo-shuffle. */
const mix = <T,>(a: readonly T[], key: string) => [...a].map((x, i) => [hash(key + i), x] as const).sort((p, q) => p[0] - q[0]).map(([, x]) => x)

/** Answer plus up to `n - 1` distinct distractors (in a stable order). */
function opts(answer: string, pool: readonly string[], key: string, n = 4) {
  const rest = mix(Array.from(new Set(pool.filter((p) => p && p !== answer))), key).slice(0, n - 1)
  return [answer, ...rest]
}

const out: GrammarExercise[] = []
function add(id: string, level: Level, topic: GrammarTopic, prompt: string, options: string[], answer: string, explanation: string, english: string) {
  out.push({ id: `more:${id}`, level, topic, prompt: clean(prompt), options: Array.from(new Set(options)), answer, explanation, english: cap(clean(english)) })
}

// ------------------------------------------------------------------ subjects
interface Subj { de: string; en: string; p: number; pron: string; enPron: string; refl: string }
const SUBJ: Subj[] = [
  { de: 'ich', en: 'I', p: 0, pron: 'ich', enPron: 'I', refl: 'myself' },
  { de: 'du', en: 'you', p: 1, pron: 'du', enPron: 'you', refl: 'yourself' },
  { de: 'Max', en: 'Max', p: 2, pron: 'er', enPron: 'he', refl: 'himself' },
  { de: 'Anna', en: 'Anna', p: 2, pron: 'sie', enPron: 'she', refl: 'herself' },
  { de: 'wir', en: 'we', p: 3, pron: 'wir', enPron: 'we', refl: 'ourselves' },
  { de: 'ihr', en: 'you', p: 4, pron: 'ihr', enPron: 'you', refl: 'yourselves' },
  { de: 'meine Eltern', en: 'my parents', p: 5, pron: 'sie', enPron: 'they', refl: 'themselves' },
]
const PERSON = ['ich', 'du', 'er/sie', 'wir', 'ihr', 'sie (plural)']
const sCap = (s: Subj) => cap(s.de)

/** Present-tense paradigm [ich, du, er, wir, ihr, sie] of a regular stem. */
function reg(stem: string): string[] {
  const e = /(t|d|chn|ffn|gn)$/.test(stem)
  const sib = /(s|ß|z|x)$/.test(stem)
  return [stem + 'e', stem + (e ? 'est' : sib ? 't' : 'st'), stem + (e ? 'et' : 't'), stem + 'en', stem + (e ? 'et' : 't'), stem + 'en']
}
/** Simple past paradigm: strong (war) or weak (hatte). */
function past(x: string): string[] {
  return x.endsWith('e') ? [x, x + 'st', x, x + 'n', x + 't', x + 'n'] : [x, x + 'st', x, x + 'en', x + 't', x + 'en']
}
const SEIN = ['bin', 'bist', 'ist', 'sind', 'seid', 'sind']
const HABEN = ['habe', 'hast', 'hat', 'haben', 'habt', 'haben']
const WERDEN = ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden']
const WAR = past('war')
const HATTE = past('hatte')
const WURDE = past('wurde')
const WAERE = ['wäre', 'wärst', 'wäre', 'wären', 'wärt', 'wären']
const HAETTE = ['hätte', 'hättest', 'hätte', 'hätten', 'hättet', 'hätten']
const WUERDE = ['würde', 'würdest', 'würde', 'würden', 'würdet', 'würden']

/** English verb for a subject: "play" → "plays" for he/she, "BE" → am/is/are. */
function en(s: Subj, verb: string): string {
  if (verb.startsWith('BE')) return (s.p === 0 ? 'am' : s.p === 2 ? 'is' : 'are') + verb.slice(2)
  if (verb.startsWith('WAS')) return (s.p === 0 || s.p === 2 ? 'was' : 'were') + verb.slice(3)
  if (s.p !== 2) return verb
  const [w, ...rest] = verb.split(' ')
  const third =
    ['can', 'must', 'should', 'may', 'will', 'would', 'could'].includes(w) ? w
      : w === 'have' ? 'has'
        : w === 'do' ? 'does'
          : w === 'go' ? 'goes'
            : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies'
              : /(s|sh|ch|x|z|o)$/.test(w) ? w + 'es'
                : w + 's'
  return [third, ...rest].join(' ')
}
const sEn = (s: Subj) => s.en
/** English past tense: no -s; WAS → was/were. */
const enPast = (s: Subj, verb: string) => (verb.startsWith('WAS') ? (s.p === 0 || s.p === 2 ? 'was' : 'were') + verb.slice(3) : verb)

// ================================================================== A1 · Conjugation
const CONJ: [string, string[], string, string, string][] = [
  // infinitive, forms, complement, english verb, english complement
  ['spielen', reg('spiel'), 'jeden Samstag Fußball', 'play', 'football every Saturday'],
  ['wohnen', reg('wohn'), 'in Berlin', 'live', 'in Berlin'],
  ['lernen', reg('lern'), 'jeden Tag Deutsch', 'learn', 'German every day'],
  ['kochen', reg('koch'), 'heute Abend Spaghetti', 'cook', 'spaghetti tonight'],
  ['kaufen', reg('kauf'), 'ein neues Fahrrad', 'buy', 'a new bike'],
  ['machen', reg('mach'), 'jeden Morgen Sport', 'do', 'sport every morning'],
  ['hören', reg('hör'), 'oft Musik', 'listen', 'to music a lot'],
  ['arbeiten', reg('arbeit'), 'im Krankenhaus', 'work', 'at the hospital'],
  ['tanzen', reg('tanz'), 'sehr gut', 'dance', 'very well'],
  ['reisen', reg('reis'), 'oft nach Italien', 'travel', 'to Italy often'],
  ['brauchen', reg('brauch'), 'mehr Zeit', 'need', 'more time'],
  ['trinken', reg('trink'), 'morgens Tee', 'drink', 'tea in the morning'],
  ['schreiben', reg('schreib'), 'eine E-Mail', 'write', 'an email'],
  ['warten', reg('wart'), 'auf den Bus', 'wait', 'for the bus'],
  ['sprechen', ['spreche', 'sprichst', 'spricht', 'sprechen', 'sprecht', 'sprechen'], 'drei Sprachen', 'speak', 'three languages'],
  ['essen', ['esse', 'isst', 'isst', 'essen', 'esst', 'essen'], 'viel Obst', 'eat', 'a lot of fruit'],
  ['lesen', ['lese', 'liest', 'liest', 'lesen', 'lest', 'lesen'], 'jeden Abend ein Buch', 'read', 'a book every evening'],
  ['fahren', ['fahre', 'fährst', 'fährt', 'fahren', 'fahrt', 'fahren'], 'mit dem Bus zur Arbeit', 'go', 'to work by bus'],
  ['schlafen', ['schlafe', 'schläfst', 'schläft', 'schlafen', 'schlaft', 'schlafen'], 'am Wochenende lange', 'sleep', 'late at the weekend'],
  ['sehen', ['sehe', 'siehst', 'sieht', 'sehen', 'seht', 'sehen'], 'den Berg dort', 'see', 'the mountain over there'],
  ['nehmen', ['nehme', 'nimmst', 'nimmt', 'nehmen', 'nehmt', 'nehmen'], 'den Zug nach Hamburg', 'take', 'the train to Hamburg'],
  ['helfen', ['helfe', 'hilfst', 'hilft', 'helfen', 'helft', 'helfen'], 'der Nachbarin', 'help', 'the neighbour'],
  ['laufen', ['laufe', 'läufst', 'läuft', 'laufen', 'lauft', 'laufen'], 'jeden Morgen fünf Kilometer', 'run', 'five kilometres every morning'],
  ['treffen', ['treffe', 'triffst', 'trifft', 'treffen', 'trefft', 'treffen'], 'heute Freunde', 'meet', 'friends today'],
  ['tragen', ['trage', 'trägst', 'trägt', 'tragen', 'tragt', 'tragen'], 'eine Brille', 'wear', 'glasses'],
  ['vergessen', ['vergesse', 'vergisst', 'vergisst', 'vergessen', 'vergesst', 'vergessen'], 'den Regenschirm', 'forget', 'the umbrella'],
  ['sein', SEIN, 'heute sehr müde', 'BE', 'very tired today'],
  ['haben', HABEN, 'einen Hund', 'have', 'a dog'],
  ['werden', WERDEN, 'bald dreißig', 'will', 'soon be thirty'],
  ['wissen', ['weiß', 'weißt', 'weiß', 'wissen', 'wisst', 'wissen'], 'die Antwort', 'know', 'the answer'],
  ['mögen', ['mag', 'magst', 'mag', 'mögen', 'mögt', 'mögen'], 'Schokolade', 'like', 'chocolate'],
]
for (const [inf, forms, compl, ev, ec] of CONJ) {
  for (const s of SUBJ) {
    const ans = forms[s.p]
    const irregular = reg(inf.replace(/e?n$/, ''))[s.p] !== ans
    add(`conj:${inf}:${s.de}`, 'A1', 'Conjugation', `${sCap(s)} ___ ${compl}.`, opts(ans, forms, inf + s.de), ans,
      `${inf}: ${PERSON[s.p]} ${ans}${irregular ? ' (irregular form)' : ''}.`, `${sEn(s)} ${en(s, ev)} ${ec}.`)
  }
}

// ================================================================== A1/A2 · Modal verbs, A2 · Word order
const MODALS: [string, string[], string, Level][] = [
  ['können', ['kann', 'kannst', 'kann', 'können', 'könnt', 'können'], 'can', 'A1'],
  ['müssen', ['muss', 'musst', 'muss', 'müssen', 'müsst', 'müssen'], 'have to', 'A1'],
  ['wollen', ['will', 'willst', 'will', 'wollen', 'wollt', 'wollen'], 'want to', 'A1'],
  ['möchten', ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'], 'would like to', 'A1'],
  ['dürfen', ['darf', 'darfst', 'darf', 'dürfen', 'dürft', 'dürfen'], 'may', 'A2'],
  ['sollen', ['soll', 'sollst', 'soll', 'sollen', 'sollt', 'sollen'], 'should', 'A2'],
]
const ACTS: [string, string, string][] = [
  // complement, infinitive, english
  ['heute länger', 'arbeiten', 'work longer today'],
  ['sehr gut', 'schwimmen', 'swim very well'],
  ['morgen nach Berlin', 'fahren', 'go to Berlin tomorrow'],
  ['mehr Wasser', 'trinken', 'drink more water'],
  ['hier', 'parken', 'park here'],
  ['einen Kaffee', 'bestellen', 'order a coffee'],
  ['früh ins Bett', 'gehen', 'go to bed early'],
  ['Gitarre', 'spielen', 'play the guitar'],
  ['die Wohnung', 'putzen', 'clean the flat'],
  ['am Wochenende', 'kommen', 'come at the weekend'],
]
for (const [inf, forms, ev, level] of MODALS) {
  for (const s of SUBJ) {
    for (const k of [0, 1]) {
      const [c, v, ae] = pickH(ACTS, `${inf}${s.de}${k}`)
      const ans = forms[s.p]
      add(`modal:${inf}:${s.de}:${v}`, level, 'Modal verbs', `${sCap(s)} ___ ${c} ${v}. (${inf})`, opts(ans, [...forms, reg(inf.replace(/en$/, ''))[s.p]], inf + s.de), ans,
        `${inf}: ${PERSON[s.p]} ${ans}. ${s.p === 0 || s.p === 2 ? 'Modal verbs have no ending for ich and er/sie/es. ' : ''}The infinitive goes to the end.`, `${sEn(s)} ${en(s, ev)} ${ae}.`)
    }
  }
}
// word order with a modal verb in a main clause (A2) and in a dass-clause (B1)
const TIMES: [string, string][] = [['Morgen', 'tomorrow'], ['Heute', 'today'], ['Am Samstag', 'on Saturday'], ['Später', 'later']]
for (const [inf, forms, ev] of MODALS) {
  for (const [c, v, ae] of ACTS) {
    const s = pickH(SUBJ, inf + v)
    const [t, te] = pickH(TIMES, v + inf)
    const m = forms[s.p]
    if (!/heute|morgen|Wochenende/.test(c)) {
      const right = `${t} ${m} ${s.de} ${c} ${v}.`
      add(`wo:mod:${inf}:${v}`, 'A2', 'Word order', 'Correct order: ___', [right, `${t} ${s.de} ${m} ${c} ${v}.`, `${t} ${m} ${s.de} ${v} ${c}.`, `${t} ${s.de} ${c} ${v} ${m}.`], right,
        'Main clause: the conjugated verb is in position 2 (after the time phrase), the subject follows it, the infinitive goes to the end.', `${te}, ${sEn(s)} ${en(s, ev)} ${ae}.`)
    }
    const right2 = `Ich glaube, dass ${s.de} ${c} ${v} ${m}.`
    add(`wo:dass:${inf}:${v}`, 'B1', 'Word order', 'Correct order: ___', [right2, `Ich glaube, dass ${s.de} ${m} ${c} ${v}.`, `Ich glaube, dass ${m} ${s.de} ${c} ${v}.`, `Ich glaube, dass ${s.de} ${c} ${m} ${v}.`], right2,
      'In a dass-clause the conjugated verb goes to the very end, after the infinitive.', `I think that ${sEn(s)} ${en(s, ev)} ${ae}.`)
  }
}

// ================================================================== A1/A2 · Separable verbs
const SEP: [string, string, string[], string, string, string][] = [
  // prefix, infinitive, base forms, complement, english verb (with particle), english complement
  ['auf', 'aufstehen', reg('steh'), 'jeden Tag um sieben Uhr', 'get up', 'at seven every day'],
  ['an', 'anrufen', reg('ruf'), 'heute Abend die Oma', 'call', 'grandma tonight'],
  ['ein', 'einkaufen', reg('kauf'), 'am Samstag im Supermarkt', 'do', 'the shopping at the supermarket on Saturday'],
  ['fern', 'fernsehen', ['sehe', 'siehst', 'sieht', 'sehen', 'seht', 'sehen'], 'jeden Abend', 'watch', 'TV every evening'],
  ['ab', 'abholen', reg('hol'), 'die Kinder von der Schule', 'pick', 'the children up from school'],
  ['mit', 'mitkommen', reg('komm'), 'heute Abend', 'come', 'along tonight'],
  ['an', 'ankommen', reg('komm'), 'um 18 Uhr in Köln', 'arrive', 'in Cologne at 6 pm'],
  ['an', 'anfangen', ['fange', 'fängst', 'fängt', 'fangen', 'fangt', 'fangen'], 'morgen einen neuen Job', 'start', 'a new job tomorrow'],
  ['auf', 'aufräumen', reg('räum'), 'am Sonntag die Wohnung', 'tidy', 'the flat on Sunday'],
  ['ein', 'einladen', ['lade', 'lädst', 'lädt', 'laden', 'ladet', 'laden'], 'alle Freunde zur Party', 'invite', 'all the friends to the party'],
  ['zu', 'zumachen', reg('mach'), 'das Fenster', 'close', 'the window'],
  ['ab', 'abfahren', ['fahre', 'fährst', 'fährt', 'fahren', 'fahrt', 'fahren'], 'um acht Uhr', 'leave', 'at eight'],
  ['aus', 'aussteigen', reg('steig'), 'an der nächsten Haltestelle', 'get', 'off at the next stop'],
  ['zurück', 'zurückkommen', reg('komm'), 'am Montag', 'come', 'back on Monday'],
  ['vor', 'vorbereiten', reg('bereit'), 'das Essen', 'prepare', 'the meal'],
]
const PREFIXES = ['auf', 'an', 'ein', 'ab', 'mit', 'aus', 'zu', 'vor']
for (const [pre, inf, forms, c, ev, ec] of SEP) {
  for (const s of SUBJ) {
    const v = forms[s.p]
    const ans = `${v} … ${pre}`
    const wrongPre = pickH(PREFIXES.filter((p) => p !== pre), inf + s.de)
    const otherForm = forms[(s.p + 2) % 6] === v ? forms[(s.p + 1) % 6] : forms[(s.p + 2) % 6]
    add(`sep:${inf}:${s.de}`, s.p === 0 || s.p === 3 ? 'A1' : 'A2', 'Separable verbs', `${sCap(s)} ___ ${c} ___.`, [ans, `${pre}${v} … —`, `${v} … ${wrongPre}`, `${otherForm} … ${pre}`], ans,
      `${inf} is separable: the verb (${v}) is in position 2, the prefix "${pre}" goes to the end.`, `${sEn(s)} ${en(s, ev)} ${ec}.`)
  }
}

// ================================================================== A2 · Perfekt, B1 · Plusquamperfekt, B2 · Konjunktiv II (past)
const PERF: [string, string, 'h' | 's', string[], string, string, string, string][] = [
  // infinitive, participle, aux, wrong participles, complement, english past, english past participle, english complement
  ['spielen', 'gespielt', 'h', ['gespielen', 'spielt'], 'Tennis', 'played', 'played', 'tennis'],
  ['kaufen', 'gekauft', 'h', ['gekaufen', 'kaufte'], 'ein Geschenk', 'bought', 'bought', 'a present'],
  ['lernen', 'gelernt', 'h', ['gelernen', 'lernte'], 'für die Prüfung', 'studied', 'studied', 'for the exam'],
  ['kochen', 'gekocht', 'h', ['gekochen', 'kochte'], 'eine Suppe', 'cooked', 'cooked', 'a soup'],
  ['arbeiten', 'gearbeitet', 'h', ['gearbeiten', 'gearbeitt'], 'sehr viel', 'worked', 'worked', 'a lot'],
  ['essen', 'gegessen', 'h', ['geesst', 'gegesst'], 'eine Pizza', 'ate', 'eaten', 'a pizza'],
  ['trinken', 'getrunken', 'h', ['getrinkt', 'getrankt'], 'zu viel Kaffee', 'drank', 'drunk', 'too much coffee'],
  ['lesen', 'gelesen', 'h', ['gelest', 'gelasen'], 'einen Roman', 'read', 'read', 'a novel'],
  ['sehen', 'gesehen', 'h', ['gesieht', 'gesaht'], 'einen tollen Film', 'saw', 'seen', 'a great film'],
  ['schreiben', 'geschrieben', 'h', ['geschreibt', 'geschriebt'], 'einen Brief', 'wrote', 'written', 'a letter'],
  ['sprechen', 'gesprochen', 'h', ['gesprecht', 'gesprachen'], 'mit dem Chef', 'spoke', 'spoken', 'to the boss'],
  ['finden', 'gefunden', 'h', ['gefindet', 'gefanden'], 'den Schlüssel', 'found', 'found', 'the key'],
  ['nehmen', 'genommen', 'h', ['genehmt', 'genahmen'], 'ein Taxi', 'took', 'taken', 'a taxi'],
  ['treffen', 'getroffen', 'h', ['getrefft', 'getraffen'], 'alte Freunde', 'met', 'met', 'old friends'],
  ['besuchen', 'besucht', 'h', ['gebesucht', 'besuchen'], 'die Großeltern', 'visited', 'visited', 'the grandparents'],
  ['verstehen', 'verstanden', 'h', ['verstehtet', 'geverstanden'], 'alles', 'understood', 'understood', 'everything'],
  ['bekommen', 'bekommen', 'h', ['gebekommen', 'bekommt'], 'ein Paket', 'got', 'got', 'a parcel'],
  ['einkaufen', 'eingekauft', 'h', ['geeinkauft', 'einkaufte'], 'im Supermarkt', 'went shopping', 'gone shopping', 'at the supermarket'],
  ['gehen', 'gegangen', 's', ['gegeht', 'gegingen'], 'ins Kino', 'went', 'gone', 'to the cinema'],
  ['fahren', 'gefahren', 's', ['gefahrt', 'gefuhren'], 'nach München', 'went', 'gone', 'to Munich'],
  ['kommen', 'gekommen', 's', ['gekommt', 'gekamen'], 'spät nach Hause', 'came', 'come', 'home late'],
  ['fliegen', 'geflogen', 's', ['gefliegt', 'gefliegen'], 'nach Spanien', 'flew', 'flown', 'to Spain'],
  ['bleiben', 'geblieben', 's', ['gebleibt', 'gebleiben'], 'zu Hause', 'stayed', 'stayed', 'at home'],
  ['laufen', 'gelaufen', 's', ['gelauft', 'geläuft'], 'zehn Kilometer', 'ran', 'run', 'ten kilometres'],
  ['schwimmen', 'geschwommen', 's', ['geschwimmt', 'geschwammen'], 'im See', 'swam', 'swum', 'in the lake'],
  ['aufstehen', 'aufgestanden', 's', ['aufgestehen', 'geaufstanden'], 'sehr früh', 'got up', 'got up', 'very early'],
  ['umziehen', 'umgezogen', 's', ['umgezieht', 'geumzogen'], 'in eine neue Wohnung', 'moved', 'moved', 'to a new flat'],
]
const PTIMES: [string, string][] = [['Gestern', 'yesterday'], ['Letzte Woche', 'last week'], ['Am Wochenende', 'at the weekend']]
for (const [inf, part, aux, wrong, c, ep, , ec] of PERF) {
  const AUX = aux === 'h' ? HABEN : SEIN
  const why = aux === 'h' ? `${inf} forms the Perfekt with haben.` : `${inf} (movement or change of state) forms the Perfekt with sein.`
  for (const s of SUBJ) {
    const [t, te] = pickH(PTIMES, inf + s.de)
    const a = AUX[s.p]
    add(`perf:aux:${inf}:${s.de}`, 'A2', 'Perfekt', `${t} ___ ${s.de} ${c} ${part}.`, [a, (aux === 'h' ? SEIN : HABEN)[s.p], AUX[(s.p + 2) % 6] === a ? AUX[(s.p + 1) % 6] : AUX[(s.p + 2) % 6], (aux === 'h' ? SEIN : HABEN)[(s.p + 1) % 6]], a,
      `${why} ${PERSON[s.p]} → ${a}.`, `${sEn(s)} ${ep} ${ec} ${te}.`)
    const [t2, te2] = pickH(PTIMES, s.de + inf)
    add(`perf:part:${inf}:${s.de}`, 'A2', 'Perfekt', `${sCap(s)} ${a} ${t2.toLowerCase().replace('am wochenende', 'am Wochenende').replace('letzte woche', 'letzte Woche')} ${c} ___.`, [part, ...wrong, inf], part,
      `Past participle of ${inf}: ${part}.`, `${sEn(s)} ${ep} ${ec} ${te2}.`)
  }
}
const GING = past('ging')
for (const [inf, part, aux, , c, , epp, ec] of PERF) {
  for (const s of SUBJ) {
    if (hash('pq' + inf + s.de) % 3) continue
    const PAST = aux === 'h' ? HATTE : WAR
    const a = PAST[s.p]
    const main = `${GING[s.p]} ${s.pron} ins Bett`
    add(`pqp:${inf}:${s.de}`, 'B1', 'Futur & Plusquamperfekt', `Nachdem ${s.de} ${c} ${part} ___, ${main}.`, [a, (aux === 'h' ? WAR : HATTE)[s.p], (aux === 'h' ? HABEN : SEIN)[s.p], (aux === 'h' ? SEIN : HABEN)[s.p]], a,
      `Plusquamperfekt = Präteritum of ${aux === 'h' ? 'haben' : 'sein'} + participle. It shows what happened before another past event (nachdem).`, `After ${sEn(s)} had ${epp} ${ec}, ${s.enPron} went to bed.`)
  }
}
for (const [inf, part, aux, , c, , epp, ec] of PERF) {
  for (const s of SUBJ) {
    if (hash('k2p' + inf + s.de) % 3) continue
    const K = aux === 'h' ? HAETTE : WAERE
    const a = K[s.p]
    add(`k2past:${inf}:${s.de}`, 'B2', 'Konjunktiv II', `Wenn ${s.de} ${c} ${part} ___, ${WAERE[s.p]} ${s.pron} glücklicher gewesen.`, [a, (aux === 'h' ? WAERE : HAETTE)[s.p], (aux === 'h' ? HATTE : WAR)[s.p], (aux === 'h' ? HABEN : SEIN)[s.p]], a,
      `Unreal past condition: Konjunktiv II of ${aux === 'h' ? 'haben (hätte)' : 'sein (wäre)'} + participle.`, `If ${sEn(s)} had ${epp} ${ec}, ${s.enPron} would have been happier.`)
  }
}

// ================================================================== A2/B1 · Präteritum
const PRAET: [string, string[], string, string, string, boolean, Level][] = [
  // infinitive, forms, complement, english, english complement, strong?, level
  ['sein', WAR, 'krank', 'WAS', 'ill', false, 'A2'],
  ['haben', HATTE, 'keine Zeit', 'had', 'no time', false, 'A2'],
  ['können', past('konnte'), 'nicht kommen', 'could', 'not come', false, 'A2'],
  ['müssen', past('musste'), 'lange arbeiten', 'had to', 'work late', false, 'A2'],
  ['wollen', past('wollte'), 'ans Meer fahren', 'wanted to', 'go to the seaside', false, 'A2'],
  ['dürfen', past('durfte'), 'lange aufbleiben', 'WAS allowed to', 'stay up late', false, 'A2'],
  ['sollen', past('sollte'), 'mehr schlafen', 'WAS supposed to', 'sleep more', false, 'A2'],
  ['wissen', past('wusste'), 'die Antwort nicht', 'did not know', 'the answer', false, 'B1'],
  ['denken', past('dachte'), 'an den Urlaub', 'thought', 'about the holiday', false, 'B1'],
  ['bringen', past('brachte'), 'Kuchen mit', 'brought', 'cake along', false, 'B1'],
  ['gehen', past('ging'), 'früh nach Hause', 'went', 'home early', true, 'B1'],
  ['kommen', past('kam'), 'zu spät', 'came', 'too late', true, 'B1'],
  ['sehen', past('sah'), 'einen Fuchs im Garten', 'saw', 'a fox in the garden', true, 'B1'],
  ['fahren', past('fuhr'), 'mit dem Zug nach Wien', 'went', 'to Vienna by train', true, 'B1'],
  ['nehmen', past('nahm'), 'den letzten Bus', 'took', 'the last bus', true, 'B1'],
  ['geben', past('gab'), 'eine große Party', 'gave', 'a big party', true, 'B1'],
  ['sprechen', past('sprach'), 'mit dem Arzt', 'spoke', 'to the doctor', true, 'B1'],
  ['schreiben', past('schrieb'), 'viele Briefe', 'wrote', 'a lot of letters', true, 'B1'],
  ['bleiben', past('blieb'), 'eine Woche in Rom', 'stayed', 'in Rome for a week', true, 'B1'],
  ['fliegen', past('flog'), 'nach New York', 'flew', 'to New York', true, 'B1'],
  ['rufen', past('rief'), 'die Polizei', 'called', 'the police', true, 'B1'],
]
const PRTIMES: [string, string][] = [['Gestern', 'yesterday'], ['Letztes Jahr', 'last year'], ['Damals', 'back then']]
for (const [inf, forms, c, ev, ec, strong, level] of PRAET) {
  for (const s of SUBJ) {
    const [t, te] = pickH(PRTIMES, inf + s.de)
    const ans = forms[s.p]
    const fake = strong ? inf.replace(/en$/, 'te') + ['', 'st', '', 'n', 't', 'n'][s.p] : ''
    add(`prt:${inf}:${s.de}`, level, 'Präteritum', `${t} ___ ${s.de} ${c}.`, opts(ans, [fake, ...forms], inf + s.de), ans,
      `Präteritum of ${inf}: ${PERSON[s.p]} ${ans}.${strong ? ' Strong verb: the stem vowel changes, no -te.' : ''}`, `${te}, ${sEn(s)} ${enPast(s, ev)} ${ec}.`)
  }
}

// ================================================================== A1/A2 · Personal pronouns
const PRON: [string, string, string, string][] = [
  // cue, akk, dat, english object
  ['ich', 'mich', 'mir', 'me'], ['du', 'dich', 'dir', 'you'], ['er', 'ihn', 'ihm', 'him'], ['sie', 'sie', 'ihr', 'her'],
  ['wir', 'uns', 'uns', 'us'], ['ihr', 'euch', 'euch', 'you'], ['sie, Plural', 'sie', 'ihnen', 'them'],
]
const PRON_FRAMES: [string, 'akk' | 'dat', string, string][] = [
  ['Meine Oma besucht ___ am Sonntag.', 'akk', '', 'My grandma is visiting {o} on Sunday.'],
  ['Kennst du ___ schon?', 'akk', 'du', 'Do you already know {o}?'],
  ['Ich rufe ___ morgen an.', 'akk', 'ich', 'I will call {o} tomorrow.'],
  ['Wir fragen ___ später.', 'akk', 'wir', 'We will ask {o} later.'],
  ['Der Lehrer versteht ___ gut.', 'akk', '', 'The teacher understands {o} well.'],
  ['Kannst du ___ bitte helfen?', 'dat', 'du', 'Can you help {o}, please?'],
  ['Das Handy gehört ___.', 'dat', '', 'The phone belongs to {o}.'],
  ['Ich danke ___ für die Hilfe.', 'dat', 'ich', 'I thank {o} for the help.'],
  ['Wir antworten ___ morgen.', 'dat', 'wir', 'We will answer {o} tomorrow.'],
  ['Der Kuchen schmeckt ___ sehr.', 'dat', '', '{O} really like(s) the cake.'],
]
const SUBJ_PRON: Record<string, string> = { I: 'I', me: 'I', you: 'you', him: 'he', her: 'she', us: 'we', them: 'they' }
PRON_FRAMES.forEach(([frame, kase, skip, eng], fi) => {
  for (const [cue, akk, dat, eo] of PRON) {
    if (cue === skip) continue
    const ans = kase === 'akk' ? akk : dat
    const english = eng.replace('{o}', eo).replace('{O}', SUBJ_PRON[eo]).replace('like(s)', eo === 'him' || eo === 'her' ? 'likes' : 'like')
    add(`pron:${fi}:${cue}`, kase === 'akk' ? 'A1' : 'A2', 'Personal pronouns', `${frame} (${cue})`, opts(ans, [akk, dat, cue.replace(', Plural', ''), ...PRON.map((p) => (kase === 'akk' ? p[1] : p[2]))], cue + fi), ans,
      `${kase === 'akk' ? 'Accusative object' : 'This verb takes a dative object'}: ${cue.replace(', Plural', '')} → ${ans}.`, english)
  }
})

// ================================================================== A1/A2 · Possessives
type G = 'der' | 'die' | 'das'
const POSS_NOUNS: [string, G, string][] = [
  ['Bruder', 'der', 'brother'], ['Schwester', 'die', 'sister'], ['Kind', 'das', 'child'], ['Vater', 'der', 'father'], ['Mutter', 'die', 'mother'],
  ['Auto', 'das', 'car'], ['Hund', 'der', 'dog'], ['Katze', 'die', 'cat'], ['Haus', 'das', 'house'], ['Tasche', 'die', 'bag'],
  ['Handy', 'das', 'phone'], ['Schlüssel', 'der', 'key'], ['Wohnung', 'die', 'flat'], ['Zimmer', 'das', 'room'], ['Lehrer', 'der', 'teacher'], ['Jacke', 'die', 'jacket'],
]
const OWNERS: [string, string, string][] = [
  ['ich', 'mein', 'my'], ['du', 'dein', 'your'], ['Max', 'sein', 'his'], ['Anna', 'ihr', 'her'], ['wir', 'unser', 'our'], ['ihr', 'euer', 'your'], ['meine Eltern', 'ihr', 'their'],
]
const POSS_END: Record<'nom' | 'akk' | 'dat', Record<G, string>> = {
  nom: { der: '', die: 'e', das: '' },
  akk: { der: 'en', die: 'e', das: '' },
  dat: { der: 'em', die: 'er', das: 'em' },
}
const possForm = (stem: string, end: string) => (stem === 'euer' && end ? 'eur' : stem) + end
for (const [n, g, ne] of POSS_NOUNS) {
  for (const kase of ['nom', 'akk', 'dat'] as const) {
    for (const k of [0, 1, 2]) {
      const [cue, stem, pe] = OWNERS[(hash(n + kase) + k * 3) % OWNERS.length]
      const ans = possForm(stem, POSS_END[kase][g])
      const prompt = kase === 'nom' ? `Das ist ___ ${n}. (${cue})` : kase === 'akk' ? `Ich suche ___ ${n}. (${cue})` : `Was ist mit ___ ${n} los? (${cue})`
      const english = kase === 'nom' ? `That is ${pe} ${ne}.` : kase === 'akk' ? `I am looking for ${pe} ${ne}.` : `What is wrong with ${pe} ${ne}?`
      const caseName = { nom: 'Nominative', akk: 'Accusative', dat: 'Dative (mit)' }[kase]
      add(`poss:${kase}:${n}:${cue}`, kase === 'nom' ? 'A1' : 'A2', 'Possessives', prompt, opts(ans, ['', 'e', 'en', 'em', 'er'].map((e) => possForm(stem, e)), n + kase + cue), ans,
        `${cue} → ${stem}. ${caseName}, ${g === 'der' ? 'masculine' : g === 'die' ? 'feminine' : 'neuter'} (${g} ${n}) → ${ans}.`, english)
    }
  }
}

// ================================================================== A1 · Negation
const KEIN: [string, G | 'pl', string][] = [
  ['Auto', 'das', "a car"], ['Hund', 'der', 'a dog'], ['Zeit', 'die', 'time'], ['Fahrrad', 'das', 'a bike'], ['Garten', 'der', 'a garden'],
  ['Katze', 'die', 'a cat'], ['Hunger', 'der', 'hungry'], ['Lust', 'die', 'feel like it'], ['Geld', 'das', 'any money'], ['Geschwister', 'pl', 'any siblings'],
  ['Fernseher', 'der', 'a TV'], ['Wohnung', 'die', 'a flat'], ['Problem', 'das', 'a problem'], ['Kinder', 'pl', 'any children'],
]
for (const [n, g, ne] of KEIN) {
  const ans = g === 'der' ? 'keinen' : g === 'das' ? 'kein' : 'keine'
  const english = n === 'Hunger' ? "I am not hungry." : n === 'Lust' ? "I don't feel like it." : `I don't have ${ne}.`
  add(`neg:kein:${n}`, 'A1', 'Negation', `Ich habe ___ ${n}.`, ['nicht', 'kein', 'keine', 'keinen'], ans,
    `Nouns with ein/no article are negated with kein. Accusative ${g === 'pl' ? 'plural' : g === 'der' ? 'masculine' : g === 'die' ? 'feminine' : 'neuter'} → ${ans}.`, english)
}
const NICHT: [string, string][] = [
  ['Das Essen ist ___ scharf.', 'The food is not spicy.'], ['Ich komme heute ___.', 'I am not coming today.'], ['Er arbeitet ___ gern.', 'He does not like working.'],
  ['Wir finden den Schlüssel ___.', 'We cannot find the key.'], ['Das Hotel ist ___ teuer.', 'The hotel is not expensive.'], ['Sie schläft ___ gut.', 'She does not sleep well.'],
  ['Ich verstehe das ___.', "I don't understand that."], ['Der Film ist ___ langweilig.', 'The film is not boring.'], ['Kommst du ___ mit?', 'Are you not coming along?'],
  ['Das ist ___ mein Handy.', 'That is not my phone.'], ['Wir fahren ___ nach Hamburg.', 'We are not going to Hamburg.'], ['Ich mag den Kaffee ___.', "I don't like the coffee."],
  ['Der Bus kommt heute ___.', 'The bus is not coming today.'], ['Meine Schwester wohnt ___ in Berlin.', 'My sister does not live in Berlin.'],
]
NICHT.forEach(([p, e], i) => add(`neg:nicht:${i}`, 'A1', 'Negation', p, ['nicht', 'kein', 'keine', 'keinen'], 'nicht',
  'Verbs, adjectives, adverbs, places and nouns with der/die/das or a possessive are negated with nicht.', e))

// ================================================================== A1/A2 · Question words
const QW: [string, string, string, Level][] = [
  ['___ wohnst du? – In Hamburg.', 'Wo', 'Where do you live? – In Hamburg.', 'A1'],
  ['___ kommst du? – Aus Spanien.', 'Woher', 'Where are you from? – From Spain.', 'A1'],
  ['___ fährst du im Urlaub? – Nach Italien.', 'Wohin', 'Where are you going on holiday? – To Italy.', 'A1'],
  ['___ beginnt der Film? – Um acht Uhr.', 'Wann', 'When does the film start? – At eight.', 'A1'],
  ['___ heißt du? – Lena.', 'Wie', 'What is your name? – Lena.', 'A1'],
  ['___ ist das? – Mein Bruder.', 'Wer', 'Who is that? – My brother.', 'A1'],
  ['___ machst du am Wochenende? – Ich besuche meine Eltern.', 'Was', 'What are you doing at the weekend? – I am visiting my parents.', 'A1'],
  ['___ lernst du Deutsch? – Weil ich in Berlin arbeite.', 'Warum', 'Why are you learning German? – Because I work in Berlin.', 'A1'],
  ['___ kostet das? – Zehn Euro.', 'Wie viel', 'How much is that? – Ten euros.', 'A1'],
  ['___ alt bist du? – Fünfundzwanzig.', 'Wie', 'How old are you? – Twenty-five.', 'A1'],
  ['___ Geschwister hast du? – Zwei.', 'Wie viele', 'How many siblings do you have? – Two.', 'A1'],
  ['___ Buch liest du? – Das von Kafka.', 'Welches', 'Which book are you reading? – The one by Kafka.', 'A2'],
  ['___ Farbe magst du? – Blau.', 'Welche', 'Which colour do you like? – Blue.', 'A2'],
  ['___ gehört die Tasche? – Meiner Schwester.', 'Wem', 'Who does the bag belong to? – My sister.', 'A2'],
  ['___ hast du gestern gesehen? – Meinen Lehrer.', 'Wen', 'Who did you see yesterday? – My teacher.', 'A2'],
  ['___ geht es dir? – Gut, danke.', 'Wie', 'How are you? – Fine, thanks.', 'A1'],
  ['___ lange dauert der Kurs? – Drei Monate.', 'Wie', 'How long does the course last? – Three months.', 'A1'],
  ['___ oft gehst du schwimmen? – Zweimal pro Woche.', 'Wie', 'How often do you go swimming? – Twice a week.', 'A1'],
  ['___ Uhr ist es? – Halb drei.', 'Wie viel', 'What time is it? – Half past two.', 'A1'],
  ['___ ist der Bahnhof? – Dort drüben.', 'Wo', 'Where is the station? – Over there.', 'A1'],
  ['___ gehst du jetzt? – Nach Hause.', 'Wohin', 'Where are you going now? – Home.', 'A1'],
  ['___ hast du Geburtstag? – Im Mai.', 'Wann', 'When is your birthday? – In May.', 'A1'],
  ['___ Schuhe gefallen dir? – Die roten.', 'Welche', 'Which shoes do you like? – The red ones.', 'A2'],
  ['___ arbeitest du? – Bei einer Bank.', 'Wo', 'Where do you work? – At a bank.', 'A1'],
  ['___ kommt heute zum Essen? – Tante Maria.', 'Wer', 'Who is coming to dinner today? – Aunt Maria.', 'A1'],
  ['___ isst du zum Frühstück? – Müsli.', 'Was', 'What do you eat for breakfast? – Muesli.', 'A1'],
  ['___ bist du so müde? – Ich habe schlecht geschlafen.', 'Warum', 'Why are you so tired? – I slept badly.', 'A1'],
  ['___ hilfst du? – Meinem Nachbarn.', 'Wem', 'Who are you helping? – My neighbour.', 'A2'],
  ['___ fragst du? – Die Lehrerin.', 'Wen', 'Who are you asking? – The teacher.', 'A2'],
  ['___ fährst du zur Arbeit? – Mit dem Fahrrad.', 'Wie', 'How do you get to work? – By bike.', 'A1'],
  ['___ kommt der Zug an? – In zehn Minuten.', 'Wann', 'When does the train arrive? – In ten minutes.', 'A1'],
  ['___ hast du da? – Ein Geschenk für Oma.', 'Was', 'What have you got there? – A present for grandma.', 'A1'],
]
const QW_WHY: Record<string, string> = {
  Wo: 'Wo = where (location).', Woher: 'Woher = where from (origin).', Wohin: 'Wohin = where to (direction).', Wann: 'Wann = when.',
  Wie: 'Wie = how (also in "wie alt / wie lange / wie oft / wie heißt").', Wer: 'Wer = who (subject).', Wen: 'Wen = whom (accusative).', Wem: 'Wem = to whom (dative).',
  Was: 'Was = what.', Warum: 'Warum = why (answer with weil).', 'Wie viel': 'Wie viel = how much (uncountable, price, time).', 'Wie viele': 'Wie viele = how many (countable).',
  Welche: 'Welche = which (feminine or plural).', Welches: 'Welches = which (neuter).',
}
QW.forEach(([p, a, e, level], i) => add(`qw:${i}`, level, 'Question words', p, opts(a, Object.keys(QW_WHY), p), a, QW_WHY[a], e))

// ================================================================== A1/A2 · Time prepositions
const TP: [string, string, string][] = [
  ...['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].map((d, i) => ['am', d, `on ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}`] as [string, string, string]),
  ['am', 'Wochenende', 'at the weekend'], ['am', 'Abend', 'in the evening'], ['am', 'Morgen', 'in the morning'], ['am', 'Nachmittag', 'in the afternoon'],
  ['um', '8 Uhr', 'at 8 o\'clock'], ['um', 'halb neun', 'at half past eight'], ['um', 'Mitternacht', 'at midnight'], ['um', 'Viertel nach drei', 'at quarter past three'], ['um', '12 Uhr', 'at 12 o\'clock'],
  ...['Januar', 'März', 'Mai', 'Juli', 'September', 'November'].map((m) => ['im', m, `in ${m === 'März' ? 'March' : m === 'Mai' ? 'May' : m === 'Juli' ? 'July' : m}`] as [string, string, string]),
  ['im', 'Sommer', 'in summer'], ['im', 'Winter', 'in winter'], ['im', 'Frühling', 'in spring'], ['im', 'Herbst', 'in autumn'],
]
const TP_WHY: Record<string, string> = { am: 'am (= an dem) for days, dates and parts of the day.', um: 'um for clock times.', im: 'im (= in dem) for months and seasons.' }
const TP_FRAMES: [string, string][] = [['Wir treffen uns ___ {x}.', 'We are meeting {e}.'], ['Der Kurs beginnt ___ {x}.', 'The course starts {e}.']]
TP.forEach(([p, x, e]) => {
  const [f, fe] = pickH(TP_FRAMES, x)
  add(`tp:${x}`, 'A1', 'Time prepositions', f.replace('{x}', x), ['am', 'um', 'im', 'in'], p, TP_WHY[p], fe.replace('{e}', e))
})
const SEITVOR: [string, string, string, string][] = [
  ['Ich lerne ___ {n} Deutsch.', 'seit', 'I have been learning German for {e}.', 'seit + dative: something that started in the past and is still going on.'],
  ['Wir wohnen ___ {n} in Köln.', 'seit', 'We have been living in Cologne for {e}.', 'seit + dative: something that started in the past and is still going on.'],
  ['Ich war ___ {n} in Rom.', 'vor', 'I was in Rome {e} ago.', 'vor + dative: a point in the past ("ago").'],
  ['Sie hat ___ {n} geheiratet.', 'vor', 'She got married {e} ago.', 'vor + dative: a point in the past ("ago").'],
  ['Der Kurs beginnt ___ {n}.', 'in', 'The course starts in {e}.', 'in + dative: a point in the future.'],
]
const SPANS: [string, string][] = [['zwei Jahren', 'two years'], ['drei Monaten', 'three months'], ['einer Woche', 'a week'], ['fünf Tagen', 'five days']]
SEITVOR.forEach(([f, ans, fe, why], i) => SPANS.forEach(([n, e]) =>
  add(`tp:sv:${i}:${n}`, 'A2', 'Time prepositions', f.replace('{n}', n), ['seit', 'vor', 'in', 'für'], ans, why, fe.replace('{e}', e))))

// ================================================================== A2–B2 · Connectors
type Clause = [string, string, string, string] // subject, finite verb, rest, english
const CAUSE: [Clause, Clause][] = [
  [['ich', 'bin', 'krank', 'I am ill'], ['ich', 'bleibe', 'heute zu Hause', 'I am staying at home today']],
  [['es', 'regnet', '', 'it is raining'], ['wir', 'nehmen', 'den Bus', 'we are taking the bus']],
  [['der Zug', 'hat', 'Verspätung', 'the train is late'], ['ich', 'komme', 'zu spät', 'I am late']],
  [['sie', 'hat', 'morgen eine Prüfung', 'she has an exam tomorrow'], ['sie', 'lernt', 'den ganzen Abend', 'she is studying all evening']],
  [['das Restaurant', 'ist', 'voll', 'the restaurant is full'], ['wir', 'essen', 'zu Hause', 'we are eating at home']],
  [['mein Handy', 'ist', 'kaputt', 'my phone is broken'], ['ich', 'kaufe', 'ein neues', 'I am buying a new one']],
  [['er', 'hat', 'Hunger', 'he is hungry'], ['er', 'macht', 'ein Brot', 'he is making a sandwich']],
  [['die Wohnung', 'ist', 'zu teuer', 'the flat is too expensive'], ['wir', 'suchen', 'eine andere', 'we are looking for another one']],
  [['es', 'ist', 'sehr heiß', 'it is very hot'], ['die Kinder', 'gehen', 'schwimmen', 'the children are going swimming']],
  [['ich', 'habe', 'kein Geld', 'I have no money'], ['ich', 'bleibe', 'am Wochenende zu Hause', 'I am staying at home at the weekend']],
  [['der Film', 'ist', 'langweilig', 'the film is boring'], ['wir', 'gehen', 'nach Hause', 'we are going home']],
  [['mein Auto', 'ist', 'in der Werkstatt', 'my car is at the garage'], ['ich', 'fahre', 'mit dem Rad', 'I am cycling']],
  [['sie', 'spricht', 'gut Spanisch', 'she speaks Spanish well'], ['sie', 'arbeitet', 'in Madrid', 'she works in Madrid']],
  [['wir', 'haben', 'Besuch', 'we have visitors'], ['ich', 'koche', 'heute viel', 'I am cooking a lot today']],
]
const CONTRAST: [Clause, Clause][] = [
  [['es', 'regnet', '', 'it is raining'], ['wir', 'gehen', 'spazieren', 'we are going for a walk']],
  [['ich', 'bin', 'müde', 'I am tired'], ['ich', 'arbeite', 'weiter', 'I keep working']],
  [['das Hotel', 'ist', 'teuer', 'the hotel is expensive'], ['wir', 'buchen', 'es', 'we are booking it']],
  [['er', 'hat', 'Fieber', 'he has a temperature'], ['er', 'geht', 'zur Arbeit', 'he is going to work']],
  [['sie', 'wohnt', 'weit weg', 'she lives far away'], ['sie', 'kommt', 'jeden Tag pünktlich', 'she arrives on time every day']],
  [['der Test', 'ist', 'schwer', 'the test is difficult'], ['alle', 'bestehen', 'ihn', 'everybody passes it']],
  [['ich', 'habe', 'wenig Zeit', 'I have little time'], ['ich', 'helfe', 'dir', 'I am helping you']],
  [['das Wetter', 'ist', 'schlecht', 'the weather is bad'], ['der Strand', 'ist', 'voll', 'the beach is full']],
  [['wir', 'haben', 'keinen Hunger', 'we are not hungry'], ['wir', 'essen', 'ein Stück Kuchen', 'we are eating a piece of cake']],
  [['mein Bruder', 'ist', 'erst zehn', 'my brother is only ten'], ['er', 'spricht', 'drei Sprachen', 'he speaks three languages']],
]
const v2 = ([s, v, r]: Clause) => `${s} ${v} ${r}`
const fin = ([s, v, r]: Clause) => `${s} ${r} ${v}`
const inv = ([s, v, r]: Clause) => `${v} ${s} ${r}`
const zwar = ([s, v, r]: Clause) => `${s} ${v} ___ ${r}`
CAUSE.forEach(([c, e], i) => {
  // "es regnet": verb-final and normal order look the same, so denn would be correct too
  const same = clean(fin(c)) === clean(v2(c))
  add(`con:weil:${i}`, 'A2', 'Connectors', `${cap(v2(e))}, ___ ${fin(c)}.`, ['weil', same ? 'obwohl' : 'denn', 'deshalb', 'trotzdem'], 'weil', 'weil gives a reason and sends the verb to the end of the clause.', `${e[3]} because ${c[3]}.`)
  if (!same) add(`con:denn:${i}`, 'A2', 'Connectors', `${cap(v2(e))}, ___ ${v2(c)}.`, ['denn', 'weil', 'deshalb', 'obwohl'], 'denn', 'denn also gives a reason, but the word order stays normal (verb in position 2).', `${e[3]}, because ${c[3]}.`)
  add(`con:deshalb:${i}`, 'A2', 'Connectors', `${cap(v2(c))}, ___ ${inv(e)}.`, ['deshalb', 'weil', 'denn', 'obwohl'], 'deshalb', 'deshalb (= that\'s why) gives a consequence; it takes position 1, so the verb comes right after it.', `${c[3]}, so ${e[3]}.`)
  add(`con:weilfront:${i}`, 'B1', 'Connectors', `___ ${fin(c)}, ${inv(e)}.`, ['Weil', 'Denn', 'Deshalb', 'Trotzdem'], 'Weil', 'A weil-clause can come first; then the main clause starts with its verb (…, bleibe ich…).', `Because ${c[3]}, ${e[3]}.`)
})
CONTRAST.forEach(([c, e], i) => {
  add(`con:aber:${i}`, 'A2', 'Connectors', `${cap(v2(c))}, ___ ${v2(e)}.`, ['aber', 'obwohl', 'trotzdem', 'weil'], 'aber', 'aber joins two main clauses with a contrast; the word order does not change.', `${c[3]}, but ${e[3]}.`)
  add(`con:obwohl:${i}`, 'B1', 'Connectors', `${cap(v2(e))}, ___ ${fin(c)}.`, ['obwohl', 'trotzdem', 'weil', clean(fin(c)) === clean(v2(c)) ? 'deshalb' : 'aber'], 'obwohl', 'obwohl (= although) is a subordinating conjunction: the verb goes to the end.', `${e[3]}, although ${c[3]}.`)
  add(`con:trotzdem:${i}`, 'B1', 'Connectors', `${cap(v2(c))}, ___ ${inv(e)}.`, ['trotzdem', 'obwohl', 'deshalb', 'aber'], 'trotzdem', 'trotzdem (= nevertheless) takes position 1, so the verb follows straight after it.', `${c[3]}, but ${e[3]} anyway.`)
  add(`con:zwar:${i}`, 'B2', 'Connectors', `${cap(zwar(c))}, ___ ${v2(e)}.`, ['zwar … aber', 'weder … noch', 'sowohl … als auch', 'entweder … oder'], 'zwar … aber', 'zwar … aber (= admittedly … but) concedes a point and then contrasts it.', `${c[3]}, it's true, but ${e[3]}.`)
})

// ================================================================== A2 · Comparatives
const COMP: [string, string, string, string, string][] = [
  // positive, comparative, wrong comparative, sentence, english
  ['schnell', 'schneller', 'schnellerer', 'Ein Zug ist ___ als ein Fahrrad.', 'A train is faster than a bike.'],
  ['groß', 'größer', 'großer', 'Berlin ist ___ als Bonn.', 'Berlin is bigger than Bonn.'],
  ['alt', 'älter', 'alter', 'Mein Bruder ist ___ als ich.', 'My brother is older than me.'],
  ['jung', 'jünger', 'junger', 'Meine Schwester ist drei Jahre ___ als ich.', 'My sister is three years younger than me.'],
  ['gut', 'besser', 'guter', 'Dein Deutsch ist ___ als meins.', 'Your German is better than mine.'],
  ['teuer', 'teurer', 'teuerer', 'Das Hotel ist ___ als die Pension.', 'The hotel is more expensive than the guesthouse.'],
  ['warm', 'wärmer', 'warmer', 'Im Juli ist es ___ als im April.', 'In July it is warmer than in April.'],
  ['kalt', 'kälter', 'kalter', 'Im Januar ist es ___ als im Oktober.', 'In January it is colder than in October.'],
  ['lang', 'länger', 'langer', 'Der Rhein ist ___ als die Mosel.', 'The Rhine is longer than the Moselle.'],
  ['kurz', 'kürzer', 'kurzer', 'Mein Rock ist ___ als dein Rock.', 'My skirt is shorter than your skirt.'],
  ['hoch', 'höher', 'hocher', 'Die Zugspitze ist ___ als der Brocken.', 'The Zugspitze is higher than the Brocken.'],
  ['viel', 'mehr', 'vieler', 'Ich trinke ___ Tee als Kaffee.', 'I drink more tea than coffee.'],
  ['gern', 'lieber', 'gerner', 'Ich fahre ___ mit dem Rad als mit dem Bus.', 'I prefer cycling to taking the bus.'],
  ['nah', 'näher', 'naher', 'Der Supermarkt ist ___ als die Post.', 'The supermarket is closer than the post office.'],
  ['klein', 'kleiner', 'kleinerer', 'Eine Maus ist ___ als eine Katze.', 'A mouse is smaller than a cat.'],
  ['billig', 'billiger', 'billigerer', 'Der Bus ist ___ als das Taxi.', 'The bus is cheaper than the taxi.'],
  ['stark', 'stärker', 'starker', 'Der Kaffee ist heute ___ als gestern.', 'The coffee is stronger today than yesterday.'],
  ['dunkel', 'dunkler', 'dunkeler', 'Im Winter ist es morgens ___ als im Sommer.', 'In winter it is darker in the morning than in summer.'],
  ['schwer', 'schwerer', 'schwererer', 'Die Prüfung war ___ als der Test.', 'The exam was harder than the test.'],
  ['laut', 'lauter', 'lauterer', 'Die Musik ist heute ___ als gestern.', 'The music is louder today than yesterday.'],
  ['oft', 'öfter', 'ofter', 'Ich gehe ___ ins Kino als ins Theater.', 'I go to the cinema more often than to the theatre.'],
  ['gesund', 'gesünder', 'gesunder', 'Obst ist ___ als Schokolade.', 'Fruit is healthier than chocolate.'],
]
for (const [pos, comp, wrong, s, e] of COMP) {
  add(`comp:${pos}`, 'A2', 'Comparatives', `${s} (${pos})`, [comp, pos, wrong, pos === 'viel' ? 'am meisten' : `mehr ${pos}`], comp,
    `Comparative: ${pos} → ${comp}${comp.startsWith(pos) ? '' : ' (irregular / with umlaut)'}. Compare with "als".`, e)
}

// ================================================================== A2/B1 · Reflexive verbs
const REFL_AKK = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich']
const REFL_DAT = ['mir', 'dir', 'sich', 'uns', 'euch', 'sich']
const REFLV: [string, string[], 'a' | 'd', string, string, string, string][] = [
  // infinitive, forms, case, complement, separable prefix, english verb, english rest ({r} = reflexive)
  ['sich freuen', reg('freu'), 'a', 'auf das Wochenende', '', 'look', 'forward to the weekend'],
  ['sich setzen', reg('setz'), 'a', 'auf das Sofa', '', 'sit', 'down on the sofa'],
  ['sich interessieren', reg('interessier'), 'a', 'für Kunst', '', 'BE', 'interested in art'],
  ['sich erinnern', ['erinnere', 'erinnerst', 'erinnert', 'erinnern', 'erinnert', 'erinnern'], 'a', 'gut an den Urlaub', '', 'remember', 'the holiday well'],
  ['sich ärgern', ['ärgere', 'ärgerst', 'ärgert', 'ärgern', 'ärgert', 'ärgern'], 'a', 'über den Lärm', '', 'BE', 'annoyed about the noise'],
  ['sich waschen', ['wasche', 'wäschst', 'wäscht', 'waschen', 'wascht', 'waschen'], 'a', 'jeden Morgen', '', 'wash', 'every morning'],
  ['sich anziehen', ['ziehe', 'ziehst', 'zieht', 'ziehen', 'zieht', 'ziehen'], 'a', 'schnell', 'an', 'get', 'dressed quickly'],
  ['sich ausruhen', ['ruhe', 'ruhst', 'ruht', 'ruhen', 'ruht', 'ruhen'], 'a', 'am Wochenende', 'aus', 'rest', 'at the weekend'],
  ['sich fühlen', reg('fühl'), 'a', 'heute nicht gut', '', 'feel', 'unwell today'],
  ['sich entschuldigen', reg('entschuldig'), 'a', 'für den Fehler', '', 'apologise', 'for the mistake'],
  ['sich kümmern', ['kümmere', 'kümmerst', 'kümmert', 'kümmern', 'kümmert', 'kümmern'], 'a', 'um die Katze', '', 'look', 'after the cat'],
  ['sich beeilen', reg('beeil'), 'a', 'heute', '', 'hurry', 'today'],
  ['sich wünschen', reg('wünsch'), 'd', 'ein Fahrrad', '', 'wish', 'for a bike'],
  ['sich kaufen', reg('kauf'), 'd', 'einen neuen Laptop', '', 'buy', '{r} a new laptop'],
  ['sich vorstellen', reg('stell'), 'd', 'das Leben in Japan', 'vor', 'imagine', 'life in Japan'],
  ['sich merken', reg('merk'), 'd', 'die Telefonnummer', '', 'remember', 'the phone number'],
  ['sich ansehen', ['sehe', 'siehst', 'sieht', 'sehen', 'seht', 'sehen'], 'd', 'den Film', 'an', 'watch', 'the film'],
]
for (const [inf, forms, kase, c, pre, ev, er] of REFLV) {
  for (const s of SUBJ) {
    const R = kase === 'a' ? REFL_AKK : REFL_DAT
    const ans = R[s.p]
    add(`refl:${inf}:${s.de}`, kase === 'a' ? 'A2' : 'B1', 'Reflexive verbs', `${sCap(s)} ${forms[s.p]} ___ ${c} ${pre}.`, [ans, ...mix([...new Set([REFL_AKK[s.p], REFL_DAT[s.p], 'sich', ...(s.p === 2 || s.p === 5 ? ['ihn', 'ihm', 'ihr', 'ihnen'] : [...REFL_AKK, ...REFL_DAT])])].filter((x) => x !== ans), inf + s.de).sort((x, y) => Number(y === REFL_AKK[s.p] || y === REFL_DAT[s.p]) - Number(x === REFL_AKK[s.p] || x === REFL_DAT[s.p])).slice(0, 3)], ans,
      `${inf}${kase === 'd' ? ' (with an object → dative reflexive pronoun)' : ''}: ${PERSON[s.p]} → ${ans}.`, `${sEn(s)} ${en(s, ev)} ${er.replace('{r}', s.refl)}.`)
  }
}

// ================================================================== B1 · Konjunktiv II, Futur I
const K2HABEN: [string, string][] = [['Zeit', 'time'], ['mehr Geld', 'more money'], ['ein Auto', 'a car'], ['einen Garten', 'a garden'], ['Urlaub', 'a holiday']]
const K2SEIN: [string, string][] = [['reich', 'rich'], ['nicht so müde', 'not so tired'], ['in Berlin', 'in Berlin'], ['jünger', 'younger']]
const K2CONS: [string, string, string][] = [['mehr', 'reisen', 'travel more'], ['ein Haus', 'kaufen', 'buy a house'], ['jeden Tag', 'kochen', 'cook every day'], ['öfter ins Kino', 'gehen', 'go to the cinema more often'], ['Japanisch', 'lernen', 'learn Japanese']]
for (const s of SUBJ) {
  for (const [c, ce] of K2HABEN) {
    const [x, v, xe] = pickH(K2CONS, s.de + c)
    add(`k2:hab:${s.de}:${c}`, 'B1', 'Konjunktiv II', `Wenn ${s.de} ${c} ___, ${WUERDE[s.p]} ${s.pron} ${x} ${v}.`, [HAETTE[s.p], HABEN[s.p], HATTE[s.p], WAERE[s.p]], HAETTE[s.p],
      `Unreal condition (wenn…): Konjunktiv II of haben → ${HAETTE[s.p]}.`, `If ${sEn(s)} had ${ce}, ${s.enPron} would ${xe}.`)
    add(`k2:wuer:${s.de}:${c}`, 'B1', 'Konjunktiv II', `Wenn ${s.de} ${c} ${HAETTE[s.p]}, ___ ${s.pron} ${x} ${v}.`, [WUERDE[s.p], WERDEN[s.p], WURDE[s.p], HAETTE[s.p]], WUERDE[s.p],
      `Consequence of an unreal condition: würde + infinitive (${PERSON[s.p]} ${WUERDE[s.p]}).`, `If ${sEn(s)} had ${ce}, ${s.enPron} would ${xe}.`)
  }
  for (const [c, ce] of K2SEIN) {
    const [x, v, xe] = pickH(K2CONS, c + s.de)
    add(`k2:sein:${s.de}:${c}`, 'B1', 'Konjunktiv II', `Wenn ${s.de} ${c} ___, ${WUERDE[s.p]} ${s.pron} ${x} ${v}.`, [WAERE[s.p], SEIN[s.p], WAR[s.p], HAETTE[s.p]], WAERE[s.p],
      `Unreal condition (wenn…): Konjunktiv II of sein → ${WAERE[s.p]}.`, `If ${sEn(s)} ${s.p === 0 || s.p === 2 ? 'were' : 'were'} ${ce}, ${s.enPron} would ${xe}.`)
  }
}
const FTIMES: [string, string][] = [['Morgen', 'tomorrow'], ['Nächstes Jahr', 'next year'], ['Bald', 'soon']]
for (const s of SUBJ) {
  for (const k of [0, 1, 2]) {
    const [c, v, ae] = ACTS[(hash(s.de) + k * 3) % ACTS.length]
    const [t, te] = pickH(FTIMES, s.de + v)
    const ans = WERDEN[s.p]
    add(`fut:${s.de}:${v}`, 'B1', 'Futur & Plusquamperfekt', `${t} ___ ${s.de} ${c.replace(/^(heute|morgen) /, '')} ${v}.`, [ans, WUERDE[s.p], WURDE[s.p], WERDEN[(s.p + 2) % 6] === ans ? WERDEN[(s.p + 1) % 6] : WERDEN[(s.p + 2) % 6]], ans,
      `Futur I = werden (in position 2) + infinitive at the end: ${PERSON[s.p]} ${ans}.`, `${sEn(s)} will ${ae.replace(/ (today|tomorrow)$/, '')} ${te}.`)
  }
}

// ================================================================== B1–C1 · Passiv
const PASS: [string, boolean, string, string, string][] = [
  // subject, plural?, participle, english subject, english participle
  ['Das Auto', false, 'repariert', 'the car', 'repaired'], ['Die Fenster', true, 'geputzt', 'the windows', 'cleaned'],
  ['Der Brief', false, 'geschrieben', 'the letter', 'written'], ['Die Pakete', true, 'geliefert', 'the parcels', 'delivered'],
  ['Das Essen', false, 'gekocht', 'the food', 'cooked'], ['Die Rechnung', false, 'bezahlt', 'the bill', 'paid'],
  ['Die Häuser', true, 'gebaut', 'the houses', 'built'], ['Der Rasen', false, 'gemäht', 'the lawn', 'mowed'],
  ['Die Gäste', true, 'eingeladen', 'the guests', 'invited'], ['Das Zimmer', false, 'aufgeräumt', 'the room', 'tidied'],
  ['Die Tür', false, 'abgeschlossen', 'the door', 'locked'], ['Die Kinder', true, 'abgeholt', 'the children', 'picked up'],
  ['Der Termin', false, 'verschoben', 'the appointment', 'postponed'], ['Die E-Mails', true, 'beantwortet', 'the emails', 'answered'],
  ['Das Konzert', false, 'abgesagt', 'the concert', 'cancelled'], ['Die Straße', false, 'gesperrt', 'the road', 'closed'],
  ['Die Bücher', true, 'zurückgegeben', 'the books', 'returned'], ['Der Patient', false, 'operiert', 'the patient', 'operated on'],
]
for (const [n, pl, part, ne, pe] of PASS) {
  const k = n.split(' ')[1]
  add(`pass:pres:${k}`, 'B1', 'Passiv', `${n} ___ heute ${part}.`, pl ? ['werden', 'wird', 'sind', 'haben'] : ['wird', 'werden', 'ist', 'hat'], pl ? 'werden' : 'wird',
    `Passive (present) = werden + participle. ${pl ? 'Plural subject → werden.' : 'Singular subject → wird.'}`, `${ne} ${pl ? 'are' : 'is'} being ${pe} today.`)
  add(`pass:prt:${k}`, 'B1', 'Passiv', `${n} ___ gestern ${part}.`, pl ? ['wurden', 'wurde', 'werden', 'waren'] : ['wurde', 'wurden', 'wird', 'war'], pl ? 'wurden' : 'wurde',
    `Passive (Präteritum) = wurde(n) + participle. ${pl ? 'Plural → wurden.' : 'Singular → wurde.'}`, `${ne} ${pl ? 'were' : 'was'} ${pe} yesterday.`)
  add(`pass:perf:${k}`, 'B2', 'Passiv', `${n} ${pl ? 'sind' : 'ist'} schon ${part} ___.`, ['worden', 'geworden', 'werden', 'wurde'], 'worden',
    'Passive (Perfekt) = sein + participle + worden (not "geworden").', `${ne} ${pl ? 'have' : 'has'} already been ${pe}.`)
  add(`pass:modal:${k}`, 'C1', 'Passiv', `${n} ${pl ? 'müssen' : 'muss'} bis morgen ${part} ___.`, ['werden', 'worden', 'wird', 'sein'], 'werden',
    'Passive with a modal verb = modal + participle + werden (infinitive).', `${ne} must be ${pe} by tomorrow.`)
}

// ================================================================== B1/B2 · Relative pronouns
type RG = 0 | 1 | 2 | 3 // der, die, das, plural
const REL = { nom: ['der', 'die', 'das', 'die'], akk: ['den', 'die', 'das', 'die'], dat: ['dem', 'der', 'dem', 'denen'], gen: ['dessen', 'deren', 'dessen', 'deren'] }
const ALL_REL = ['der', 'die', 'das', 'den', 'dem', 'denen', 'dessen', 'deren']
const PEOPLE: [string, RG, string][] = [['Der Mann', 0, 'the man'], ['Die Frau', 1, 'the woman'], ['Das Kind', 2, 'the child'], ['Der Lehrer', 0, 'the teacher'], ['Die Ärztin', 1, 'the doctor'], ['Das Mädchen', 2, 'the girl'], ['Die Leute', 3, 'the people'], ['Die Kollegen', 3, 'the colleagues']]
const THINGS: [string, RG, string][] = [['Das Buch', 2, 'the book'], ['Der Laptop', 0, 'the laptop'], ['Die Tasche', 1, 'the bag'], ['Der Schlüssel', 0, 'the key'], ['Das Handy', 2, 'the phone'], ['Die Brille', 1, 'the glasses'], ['Die Schuhe', 3, 'the shoes'], ['Die Fotos', 3, 'the photos']]
const sp = (g: RG, sg: string, pl: string) => (g === 3 ? pl : sg)
for (const [n, g, ne] of PEOPLE) {
  const P = g === 3
  const rows: [string, keyof typeof REL, string, string, Level][] = [
    ['nom', 'nom', `${n}, ___ neben uns ${sp(g, 'wohnt', 'wohnen')}, ${sp(g, 'ist', 'sind')} sehr nett.`, `${ne} who live${P ? '' : 's'} next to us ${P ? 'are' : 'is'} very nice.`, 'B1'],
    ['akk', 'akk', `${n}, ___ ich gestern getroffen habe, ${sp(g, 'ist', 'sind')} sehr nett.`, `${ne} I met yesterday ${P ? 'are' : 'is'} very nice.`, 'B1'],
    ['dat', 'dat', `${n}, ___ ich geholfen habe, ${sp(g, 'hat', 'haben')} sich bedankt.`, `${ne} I helped said thank you.`, 'B1'],
    ['mit', 'dat', `${n}, mit ___ ich gesprochen habe, ${sp(g, 'kommt', 'kommen')} aus Wien.`, `${ne} I spoke to ${P ? 'come' : 'comes'} from Vienna.`, 'B1'],
    ['gen', 'gen', `${n}, ___ Auto kaputt ist, ${sp(g, 'fährt', 'fahren')} mit dem Bus.`, `${ne} whose car is broken ${P ? 'take' : 'takes'} the bus.`, 'B2'],
  ]
  for (const [id, kase, p, e, level] of rows) {
    const ans = REL[kase][g]
    add(`rel:${id}:${n}`, level, 'Relative pronouns', p, opts(ans, ALL_REL, n + id), ans,
      `${n.split(' ')[0]} ${n.split(' ')[1]} is ${['masculine', 'feminine', 'neuter', 'plural'][g]}; ${{ nom: 'subject of the relative clause → nominative', akk: 'object (treffen + accusative)', dat: id === 'mit' ? 'mit + dative' : 'helfen + dative', gen: 'possession → genitive (dessen/deren)' }[kase]} → ${ans}.`, e)
  }
}
for (const [n, g, ne] of THINGS) {
  const P = g === 3
  const rows: [string, keyof typeof REL, string, string, Level][] = [
    ['nom', 'nom', `${n}, ___ auf dem Tisch ${sp(g, 'liegt', 'liegen')}, ${sp(g, 'gehört', 'gehören')} mir.`, `${ne} on the table belong${P || ne === 'the glasses' ? '' : 's'} to me.`, 'B1'],
    ['akk', 'akk', `${n}, ___ ich gekauft habe, ${sp(g, 'war', 'waren')} teuer.`, `${ne} I bought ${P || ne === 'the glasses' ? 'were' : 'was'} expensive.`, 'B1'],
    ['von', 'dat', `${n}, von ___ ich dir erzählt habe, ${sp(g, 'ist', 'sind')} weg.`, `${ne} I told you about ${P || ne === 'the glasses' ? 'are' : 'is'} gone.`, 'B1'],
    ['gen', 'gen', `${n}, ___ Farbe mir gefällt, ${sp(g, 'ist', 'sind')} neu.`, `${ne} whose colour I like ${P || ne === 'the glasses' ? 'are' : 'is'} new.`, 'B2'],
  ]
  for (const [id, kase, p, e, level] of rows) {
    const ans = REL[kase][g]
    add(`rel:${id}:${n}`, level, 'Relative pronouns', p, opts(ans, ALL_REL, n + id), ans,
      `${n.split(' ')[1]} is ${['masculine', 'feminine', 'neuter', 'plural'][g]}; ${{ nom: 'subject → nominative', akk: 'object (kaufen + accusative)', dat: 'von + dative', gen: 'possession → genitive (dessen/deren)' }[kase]} → ${ans}.`, e)
  }
}

// ================================================================== B1–C1 · Genitiv
const GEN_CAUSE: [G, string, string][] = [
  ['der', 'Regens', 'the rain'], ['das', 'Wetters', 'the weather'], ['der', 'Unfalls', 'the accident'], ['der', 'Streiks', 'the strike'], ['der', 'Staus', 'the traffic jam'],
  ['die', 'Hitze', 'the heat'], ['die', 'Krankheit', 'the illness'], ['das', 'Gewitters', 'the thunderstorm'], ['der', 'Sturms', 'the storm'], ['die', 'Baustelle', 'the roadworks'], ['der', 'Nebels', 'the fog'],
]
const GEN_EVENT: [G | 'pl', string, string][] = [
  ['die', 'Pause', 'the break'], ['die', 'Reise', 'the journey'], ['der', 'Urlaubs', 'the holiday'], ['das', 'Spiels', 'the match'], ['das', 'Konzerts', 'the concert'],
  ['der', 'Films', 'the film'], ['die', 'Prüfung', 'the exam'], ['pl', 'Ferien', 'the holidays'], ['die', 'Besprechung', 'the meeting'],
]
const GEN_OWN: [G, string, string][] = [
  ['der', 'Lehrers', "the teacher's"], ['die', 'Nachbarin', "the neighbour's"], ['der', 'Chefs', "the boss's"], ['die', 'Ärztin', "the doctor's"], ['das', 'Kindes', "the child's"], ['die', 'Familie', "the family's"], ['der', 'Mannes', "the man's"], ['die', 'Frau', "the woman's"],
]
const genArt = (g: G | 'pl') => (g === 'der' || g === 'das' ? 'des' : 'der')
const GENOPTS = ['des', 'der', 'dem', 'den']
const genWhy = (g: G | 'pl', pre: string) => `${pre} + genitive. ${g === 'pl' ? 'Plural' : g === 'die' ? 'Feminine' : g === 'der' ? 'Masculine' : 'Neuter'} → ${genArt(g)}${g === 'der' || g === 'das' ? ' (and the noun gets -s/-es)' : ''}.`
for (const [g, n, e] of GEN_CAUSE) {
  add(`gen:wegen:${n}`, 'B1', 'Genitiv', `Wegen ___ ${n} kommen wir später.`, GENOPTS, genArt(g), genWhy(g, 'wegen'), `Because of ${e}, we are coming later.`)
  add(`gen:trotz:${n}`, 'B2', 'Genitiv', `Trotz ___ ${n} fahren wir los.`, GENOPTS, genArt(g), genWhy(g, 'trotz'), `Despite ${e}, we are setting off.`)
  add(`gen:aufgrund:${n}`, 'C1', 'Genitiv', `Aufgrund ___ ${n} wurde der Flug gestrichen.`, GENOPTS, genArt(g), genWhy(g, 'aufgrund'), `Due to ${e}, the flight was cancelled.`)
}
for (const [g, n, e] of GEN_EVENT) {
  add(`gen:waehrend:${n}`, 'B1', 'Genitiv', `Während ___ ${n} bleibt das Handy aus.`, GENOPTS, genArt(g), genWhy(g, 'während'), `During ${e}, the phone stays off.`)
  add(`gen:innerhalb:${n}`, 'C1', 'Genitiv', `Innerhalb ___ ${n} wurde alles geklärt.`, GENOPTS, genArt(g), genWhy(g, 'innerhalb'), `Everything was sorted out during ${e}.`)
}
GEN_OWN.forEach(([g, n, e], i) => {
  const [thing, te] = pickH([['das Auto', 'car'], ['die Tasche', 'bag'], ['der Hund', 'dog'], ['das Haus', 'house']] as const, n)
  add(`gen:own:${n}`, 'B1', 'Genitiv', `Das ist ${thing} ___ ${n}.`, GENOPTS, genArt(g), `Possession → genitive. ${g === 'die' ? 'Feminine' : g === 'der' ? 'Masculine' : 'Neuter'} → ${genArt(g)}${g !== 'die' ? ' + noun with -s/-es' : ''}.`, `That is ${e} ${te}.`)
  void i
})

// ================================================================== B1/B2 · Verbs with prepositions
const VP: [string, string, string, string][] = [
  ['Ich warte ___ den Bus.', 'auf', 'warten auf + accusative', 'I am waiting for the bus.'],
  ['Wir freuen uns ___ die Ferien.', 'auf', 'sich freuen auf + accusative (something still to come)', 'We are looking forward to the holidays.'],
  ['Sie freut sich ___ das Geschenk.', 'über', 'sich freuen über + accusative (something that has happened)', 'She is happy about the present.'],
  ['Ich denke oft ___ meine Kindheit.', 'an', 'denken an + accusative', 'I often think about my childhood.'],
  ['Er interessiert sich ___ Politik.', 'für', 'sich interessieren für + accusative', 'He is interested in politics.'],
  ['Die Kinder haben Angst ___ dem Hund.', 'vor', 'Angst haben vor + dative', 'The children are afraid of the dog.'],
  ['Wir sprechen ___ das Problem.', 'über', 'sprechen über + accusative', 'We are talking about the problem.'],
  ['Ich träume ___ einem Haus am Meer.', 'von', 'träumen von + dative', 'I dream of a house by the sea.'],
  ['Sie kümmert sich ___ ihre Mutter.', 'um', 'sich kümmern um + accusative', 'She looks after her mother.'],
  ['Er nimmt ___ dem Kurs teil.', 'an', 'teilnehmen an + dative', 'He is taking part in the course.'],
  ['Ich bewerbe mich ___ die Stelle.', 'um', 'sich bewerben um + accusative', 'I am applying for the job.'],
  ['Das hängt ___ dem Wetter ab.', 'von', 'abhängen von + dative', 'That depends on the weather.'],
  ['Ich gewöhne mich langsam ___ das Klima.', 'an', 'sich gewöhnen an + accusative', 'I am slowly getting used to the climate.'],
  ['Er beschwert sich ___ den Lärm.', 'über', 'sich beschweren über + accusative', 'He is complaining about the noise.'],
  ['Sie bittet ihren Chef ___ Hilfe.', 'um', 'bitten um + accusative', 'She asks her boss for help.'],
  ['Du kannst dich ___ mich verlassen.', 'auf', 'sich verlassen auf + accusative', 'You can rely on me.'],
  ['Bitte achte ___ die Kinder.', 'auf', 'achten auf + accusative', 'Please keep an eye on the children.'],
  ['Erinnerst du dich ___ unseren Urlaub?', 'an', 'sich erinnern an + accusative', 'Do you remember our holiday?'],
  ['Ich beschäftige mich gerade ___ Statistik.', 'mit', 'sich beschäftigen mit + dative', 'I am working on statistics at the moment.'],
  ['Er hört ___ dem Rauchen auf.', 'mit', 'aufhören mit + dative', 'He is giving up smoking.'],
  ['Der Tourist fragt ___ dem Weg.', 'nach', 'fragen nach + dative', 'The tourist asks for directions.'],
  ['Ärgerst du dich ___ den Fehler?', 'über', 'sich ärgern über + accusative', 'Are you annoyed about the mistake?'],
  ['Wir verabschieden uns ___ unseren Gästen.', 'von', 'sich verabschieden von + dative', 'We say goodbye to our guests.'],
  ['Ich bedanke mich ___ die Einladung.', 'für', 'sich bedanken für + accusative', 'Thank you for the invitation.'],
  ['Sie leidet ___ Kopfschmerzen.', 'unter', 'leiden unter + dative', 'She suffers from headaches.'],
  ['Wir diskutieren ___ den Plan.', 'über', 'diskutieren über + accusative', 'We are discussing the plan.'],
  ['Ich entscheide mich ___ das rote Kleid.', 'für', 'sich entscheiden für + accusative', 'I am choosing the red dress.'],
  ['Er konzentriert sich ___ seine Arbeit.', 'auf', 'sich konzentrieren auf + accusative', 'He is concentrating on his work.'],
  ['Das Team besteht ___ fünf Personen.', 'aus', 'bestehen aus + dative', 'The team consists of five people.'],
  ['Ich zweifle ___ seiner Geschichte.', 'an', 'zweifeln an + dative', 'I doubt his story.'],
  ['Wir rechnen ___ vielen Gästen.', 'mit', 'rechnen mit + dative', 'We are expecting a lot of guests.'],
  ['Sie hat sich ___ ihren Kollegen verliebt.', 'in', 'sich verlieben in + accusative', 'She has fallen in love with her colleague.'],
  ['Wir kümmern uns ___ alles.', 'um', 'sich kümmern um + accusative', 'We will take care of everything.'],
  ['Ich habe lange ___ deine Frage nachgedacht.', 'über', 'nachdenken über + accusative', 'I thought about your question for a long time.'],
]
const PREPS = ['auf', 'an', 'über', 'für', 'um', 'von', 'mit', 'vor', 'nach', 'zu', 'aus', 'unter', 'in']
const PERSON_OBJ = new Set([8, 15, 16, 22, 30, 31])
const woDa = (p: string) => (/^[aeiouü]/.test(p) ? `wor${p}` : `wo${p}`)
VP.forEach(([p, ans, why, e], i) => {
  add(`vp:${i}`, i < 20 ? 'B1' : 'B2', 'Verbs with prepositions', p, opts(ans, PREPS, p), ans, `${why}.`, e)
  // C1: the matching wo-question word (only where the object is a thing, not a person)
  if (!PERSON_OBJ.has(i)) {
    const q = woDa(ans)
    const others = mix(PREPS.filter((x) => x !== ans), p)
    const wrong = [woDa(others[0]), woDa(others[1]), `da${/^[aeiouü]/.test(ans) ? 'r' : ''}${ans}`]
    add(`vp:wo:${i}`, 'C1', 'Verbs with prepositions', `Question about the thing: "___ …?" (${p.replace('___', ans)})`, [cap(q), ...wrong.map(cap)], cap(q),
      `Asking about a thing with a prepositional verb: wo(r) + preposition → ${cap(q)}.`, e)
  }
})

// ================================================================== B1 · zu + Infinitiv
const ZU: [string, string, string, string][] = [
  // complement, infinitive, separable prefix, english
  ['früh', 'aufstehen', 'auf', 'get up early'], ['mehr Sport', 'machen', '', 'do more sport'], ['ins Kino', 'gehen', '', 'go to the cinema'],
  ['die Oma', 'anrufen', 'an', 'call grandma'], ['Deutsch', 'lernen', '', 'learn German'], ['die Wohnung', 'aufräumen', 'auf', 'tidy the flat'],
  ['pünktlich', 'ankommen', 'an', 'arrive on time'], ['ein Auto', 'kaufen', '', 'buy a car'], ['die Rechnung', 'bezahlen', '', 'pay the bill'],
  ['für die Party', 'einkaufen', 'ein', 'shop for the party'], ['das Fenster', 'zumachen', 'zu', 'close the window'], ['ein Buch', 'lesen', '', 'read a book'],
  ['den Müll', 'rausbringen', 'raus', 'take the rubbish out'], ['am Wochenende', 'wegfahren', 'weg', 'go away at the weekend'],
]
const ZU_FRAMES: [string, string, boolean][] = [
  ['Ich habe keine Lust, ___.', "I can't be bothered to {e}.", true],
  ['Vergiss nicht, ___!', "Don't forget to {e}!", true],
  ['Es ist wichtig, ___.', 'It is important to {e}.', true],
  ['Ich versuche, ___.', 'I am trying to {e}.', true],
  ['Hast du Zeit, ___?', 'Do you have time to {e}?', true],
  ['Ich muss heute ___.', 'I have to {e} today.', false],
  ['Wir wollen ___.', 'We want to {e}.', false],
]
for (const [c, inf, pre, e] of ZU) {
  for (const k of [0, 1]) {
    const [f, fe, needZu] = ZU_FRAMES[(hash(inf) + k * 4) % ZU_FRAMES.length]
    const zuForm = pre ? `${c} ${pre}zu${inf.slice(pre.length)}` : `${c} zu ${inf}`
    const plain = `${c} ${inf}`
    const wrongZu = pre ? `${c} zu ${inf}` : `zu ${c} ${inf}`
    const ans = needZu ? zuForm : plain
    add(`zu:${inf}:${k}`, 'B1', 'zu + Infinitiv', `${f} (${c} ${inf})`, [ans, needZu ? plain : zuForm, wrongZu, `${c} ${inf} zu`], ans,
      needZu ? `After expressions like "keine Lust haben", "vergessen", "wichtig sein", "versuchen" you need zu + infinitive${pre ? ` – with separable verbs zu goes between prefix and verb (${pre}zu${inf.slice(pre.length)})` : ''}.` : 'After a modal verb the infinitive has no zu.',
      fe.replace('{e}', e))
  }
}

// ================================================================== B2/C1 · Konjunktiv I
const SPEAKERS: [string, string, string][] = [['Der Chef', 'er', 'The boss'], ['Meine Kollegin', 'sie', 'My colleague'], ['Der Politiker', 'er', 'The politician'], ['Die Ärztin', 'sie', 'The doctor'], ['Mein Nachbar', 'er', 'My neighbour']]
const K1: [string, string, string, string, string, string][] = [
  // K1, indicative, K2, past, rest, english (he/she …)
  ['sei', 'ist', 'wäre', 'war', 'krank', 'is ill'], ['habe', 'hat', 'hätte', 'hatte', 'keine Zeit', 'has no time'], ['komme', 'kommt', 'käme', 'kam', 'morgen später', 'is coming later tomorrow'],
  ['wisse', 'weiß', 'wüsste', 'wusste', 'nichts davon', 'knows nothing about it'], ['müsse', 'muss', 'müsste', 'musste', 'heute länger arbeiten', 'has to work longer today'],
  ['könne', 'kann', 'könnte', 'konnte', 'leider nicht kommen', 'unfortunately cannot come'], ['werde', 'wird', 'würde', 'wurde', 'das Problem lösen', 'will solve the problem'],
  ['wolle', 'will', 'wollte', 'würde', 'nächstes Jahr umziehen', 'wants to move next year'], ['gehe', 'geht', 'ginge', 'ging', 'heute früher', 'is leaving earlier today'],
  ['dürfe', 'darf', 'dürfte', 'durfte', 'das nicht sagen', 'is not allowed to say that'], ['finde', 'findet', 'fände', 'fand', 'die Idee gut', 'likes the idea'],
  ['arbeite', 'arbeitet', 'arbeitete', 'arbeiten', 'seit Jahren an dem Projekt', 'has been working on the project for years'],
]
for (const [sp, pr, se] of SPEAKERS) {
  for (const [k1, ind, k2, pst, rest, e] of K1) {
    if (hash(sp + k1) % 2) continue
    add(`k1:${sp}:${k1}`, 'B2', 'Konjunktiv I', `${sp} sagt, ${pr} ___ ${rest}.`, [k1, ind, k2, pst], k1,
      `Indirect speech in formal/written German → Konjunktiv I: ${pr} ${k1}.`, `${se} says ${pr === 'er' ? 'he' : 'she'} ${e}.`)
  }
}
const K1C1: [string, string, string[], string, string][] = [
  ['Die Forscher sagen, sie ___ bald Ergebnisse.', 'hätten', ['haben', 'hatten', 'habe'], 'Konjunktiv I "sie haben" looks like the indicative, so Konjunktiv II (hätten) is used.', 'The researchers say they will soon have results.'],
  ['Die Nachbarn sagen, sie ___ den Lärm nicht mehr ertragen.', 'könnten', ['können', 'konnten', 'könne'], 'Konjunktiv I "sie können" = indicative → use Konjunktiv II: könnten.', 'The neighbours say they cannot stand the noise any more.'],
  ['Die Experten meinen, die Preise ___ weiter steigen.', 'würden', ['werden', 'wurden', 'werde'], 'Konjunktiv I "sie werden" = indicative → use Konjunktiv II: würden.', 'The experts think prices will keep rising.'],
  ['Meine Eltern schreiben, sie ___ im Mai.', 'kämen', ['kommen', 'kamen', 'komme'], 'Konjunktiv I "sie kommen" = indicative → Konjunktiv II: kämen.', 'My parents write that they are coming in May.'],
  ['Die Kinder erzählen, sie ___ im Zoo gewesen.', 'seien', ['sind', 'wären', 'waren'], 'sein has a distinct Konjunktiv I in the plural: sie seien.', 'The children say they have been to the zoo.'],
  ['Die Schüler behaupten, sie ___ nichts davon gewusst.', 'hätten', ['haben', 'hatten', 'habe'], 'Konjunktiv I "sie haben" = indicative → Konjunktiv II: hätten (+ participle for the past).', 'The pupils claim they knew nothing about it.'],
  ['Die Kollegen sagen, sie ___ keine Zeit.', 'hätten', ['haben', 'hatten', 'habe'], 'Konjunktiv I "sie haben" = indicative → Konjunktiv II: hätten.', 'The colleagues say they have no time.'],
  ['Der Sprecher betonte, man ___ alles getan.', 'habe', ['hat', 'hatte', 'hätten'], 'Indirect speech with man (3rd person singular) → Konjunktiv I: habe.', 'The spokesperson stressed that everything had been done.'],
  ['Die Firma teilte mit, der Fehler ___ inzwischen behoben.', 'sei', ['ist', 'war', 'seien'], 'Indirect speech → Konjunktiv I of sein: sei.', 'The company announced that the error has since been fixed.'],
]
K1C1.forEach(([p, a, w, why, e], i) => add(`k1c1:${i}`, 'C1', 'Konjunktiv I', p, [a, ...w], a, why, e))

// ================================================================== B2 · n-Deklination
const NDEK: [string, string, string, boolean][] = [
  // nominative, other cases, english, animal?
  ['Student', 'Studenten', 'student', false], ['Kollege', 'Kollegen', 'colleague', false], ['Junge', 'Jungen', 'boy', false], ['Mensch', 'Menschen', 'person', false],
  ['Nachbar', 'Nachbarn', 'neighbour', false], ['Herr', 'Herrn', 'gentleman', false], ['Kunde', 'Kunden', 'customer', false], ['Präsident', 'Präsidenten', 'president', false],
  ['Journalist', 'Journalisten', 'journalist', false], ['Polizist', 'Polizisten', 'police officer', false], ['Held', 'Helden', 'hero', false], ['Tourist', 'Touristen', 'tourist', false],
  ['Praktikant', 'Praktikanten', 'intern', false], ['Experte', 'Experten', 'expert', false], ['Patient', 'Patienten', 'patient', false], ['Kandidat', 'Kandidaten', 'candidate', false],
  ['Löwe', 'Löwen', 'lion', true], ['Affe', 'Affen', 'monkey', true], ['Bär', 'Bären', 'bear', true], ['Elefant', 'Elefanten', 'elephant', true],
]
for (const [n, o, e, animal] of NDEK) {
  const options = [o, n, `${n}s`, `${o}s`]
  const frames: [string, string, string, string][] = animal
    ? [['akk', `Siehst du den ___ dort?`, `Can you see the ${e} over there?`, 'Accusative'], ['dat', `Das Foto mit dem ___ ist toll.`, `The photo with the ${e} is great.`, 'Dative'], ['gen', `Das ist der Käfig des ___.`, `That is the ${e}'s cage.`, 'Genitive']]
    : [['akk', `Kennst du den ___?`, `Do you know the ${e}?`, 'Accusative'], ['dat', `Ich spreche gleich mit dem ___.`, `I am about to talk to the ${e}.`, 'Dative'], ['gen', `Das ist die Tasche des ___.`, `That is the ${e}'s bag.`, 'Genitive']]
  for (const [k, p, pe, cn] of frames) {
    add(`ndek:${k}:${n}`, 'B2', 'n-Deklination', p, options, o, `${n} is an n-noun (weak masculine): every case except the nominative singular ends in -(e)n. ${cn} → ${o}.`, pe)
  }
  add(`ndek:nom:${n}`, 'B2', 'n-Deklination', animal ? `Der ___ schläft gerade.` : `Der ___ wartet draußen.`, options, n, `Nominative singular has no -(e)n: der ${n}.`, animal ? `The ${e} is sleeping right now.` : `The ${e} is waiting outside.`)
}
add('ndek:name:akk', 'B2', 'n-Deklination', 'Ich habe seinen ___ vergessen.', ['Namen', 'Name', 'Namens', 'Namenen'], 'Namen', 'der Name → accusative den Namen.', 'I have forgotten his name.')
add('ndek:name:gen', 'B2', 'n-Deklination', 'Die Bedeutung des ___ ist unklar.', ['Namens', 'Namen', 'Name', 'Names'], 'Namens', 'der Name is special: genitive des Namens (-ns).', 'The meaning of the name is unclear.')

// ================================================================== B2 · Participles as adjectives
const PART: [string, string, string, string, string, 'P1' | 'P2', boolean, string][] = [
  // article, noun, Partizip I, Partizip II, rest, correct, plural?, english
  ['Das', 'Kind', 'schlafend', 'geschlafen', 'ist endlich ruhig', 'P1', false, 'The sleeping child is finally quiet.'],
  ['Das', 'Baby', 'weinend', 'geweint', 'hat Hunger', 'P1', false, 'The crying baby is hungry.'],
  ['Das', 'Wasser', 'kochend', 'gekocht', 'ist sehr heiß', 'P1', false, 'The boiling water is very hot.'],
  ['Die', 'Woche', 'kommend', 'gekommen', 'wird stressig', 'P1', false, 'The coming week will be stressful.'],
  ['Das', 'Beispiel', 'folgend', 'gefolgt', 'ist wichtig', 'P1', false, 'The following example is important.'],
  ['Das', 'Haus', 'brennend', 'gebrannt', 'wird gelöscht', 'P1', false, 'The burning house is being put out.'],
  ['Der', 'Hund', 'bellend', 'gebellt', 'gehört dem Nachbarn', 'P1', false, 'The barking dog belongs to the neighbour.'],
  ['Der', 'Vogel', 'singend', 'gesungen', 'sitzt im Baum', 'P1', false, 'The singing bird is sitting in the tree.'],
  ['Die', 'Preise', 'steigend', 'gestiegen', 'sind ein Problem', 'P1', true, 'The rising prices are a problem.'],
  ['Die', 'Kinder', 'lachend', 'gelacht', 'spielen im Garten', 'P1', true, 'The laughing children are playing in the garden.'],
  ['Die', 'Tür', 'schließend', 'geschlossen', 'bleibt zu', 'P2', false, 'The closed door stays shut.'],
  ['Das', 'Auto', 'reparierend', 'repariert', 'fährt wieder', 'P2', false, 'The repaired car runs again.'],
  ['Der', 'Schlüssel', 'verlierend', 'verloren', 'ist wieder da', 'P2', false, 'The lost key has turned up again.'],
  ['Das', 'Fahrrad', 'stehlend', 'gestohlen', 'wurde gefunden', 'P2', false, 'The stolen bike has been found.'],
  ['Das', 'Brot', 'backend', 'gebacken', 'riecht gut', 'P2', false, 'The baked bread smells good.'],
  ['Der', 'Text', 'übersetzend', 'übersetzt', 'hat keine Fehler', 'P2', false, 'The translated text has no mistakes.'],
  ['Das', 'Essen', 'bestellend', 'bestellt', 'kommt gleich', 'P2', false, 'The food we ordered is coming soon.'],
  ['Die', 'Rechnung', 'bezahlend', 'bezahlt', 'liegt im Ordner', 'P2', false, 'The paid bill is in the folder.'],
  ['Das', 'Paket', 'schickend', 'geschickt', 'ist angekommen', 'P2', false, 'The parcel that was sent has arrived.'],
  ['Die', 'Fenster', 'putzend', 'geputzt', 'glänzen', 'P2', true, 'The cleaned windows are shining.'],
]
for (const [art, n, p1, p2, rest, which, pl, e] of PART) {
  const end = pl ? 'en' : 'e'
  const right = (which === 'P1' ? p1 : p2) + end
  const other = (which === 'P1' ? p2 : p1) + end
  add(`part:${n}`, 'B2', 'Participles', `${art} ___ ${n} ${rest}.`, [right, other, which === 'P1' ? p1 : p2, (which === 'P1' ? p1 : p2) + (pl ? 'e' : 'en')], right,
    which === 'P1' ? `Partizip I (verb + d) = something happening at the same time (active): ${right}. Ending -${end} after ${art.toLowerCase()}.` : `Partizip II = something already done to the noun (passive): ${right}. Ending -${end} after ${art.toLowerCase()}.`, e)
}

// ================================================================== export
let cache: GrammarExercise[] | null = null
export function moreGrammar(): GrammarExercise[] {
  if (cache) return cache
  const seen = new Set<string>()
  cache = out.filter((x) => {
    if (seen.has(x.id) || !x.options.includes(x.answer) || x.options.length < 2) return false
    seen.add(x.id)
    return true
  })
  return cache
}
