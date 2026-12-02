// Built-in German word bank for learning only. Never stored in the database,
// never used in the daily duel, never awards XP or affects scores.
import type { Vocab } from '../../lib/types'
import type { CommonWord } from './types'
import { WORDS as NOUNS_1 } from './bank-nouns-1'
import { WORDS as NOUNS_2 } from './bank-nouns-2'
import { WORDS as NOUNS_3 } from './bank-nouns-3'
import { WORDS as VERBS } from './bank-verbs'
import { WORDS as OTHER } from './bank-other'
import { WORDS as EXTRA_1 } from './bank-extra-1'
import { WORDS as EXTRA_2 } from './bank-extra-2'
import { WORDS as EXTRA_3 } from './bank-extra-3'
import { WORDS as EXTRA_4 } from './bank-extra-4'
import { WORDS as EXTRA_5 } from './bank-extra-5'
import { WORDS as EXTRA_6 } from './bank-extra-6'
import { WORDS as EXTRA_7 } from './bank-extra-7'
import { WORDS as EXTRA_8 } from './bank-extra-8'
import { WORDS as EXTRA_9 } from './bank-extra-9'
import { WORDS as EXTRA_10 } from './bank-extra-10'
import { WORDS as EXTRA_11 } from './bank-extra-11'
import { WORDS as EXTRA_12 } from './bank-extra-12'

export { COMMON_CATEGORIES, type CommonCategory, type CommonWord } from './types'

function toVocab(w: CommonWord): Vocab {
  return {
    id: `c:${w.art ?? w.type}:${w.de}`,
    german: w.de,
    english: w.en,
    word_type: w.type,
    article: w.art ?? null,
    plural: w.pl ?? null,
    example_de: w.exDe,
    example_en: w.exEn,
    category: w.cat,
    level: w.level,
    pronunciation: null,
    audio_url: null,
    contributed_by: null,
    source: 'seed',
    contribution_date: null,
    ai_assisted: false,
    created_at: '',
  }
}

const seen = new Set<string>()
/** All built-in words (deduplicated), in Vocab shape so learning UIs can reuse components. */
export const COMMON_WORDS: Vocab[] = [...NOUNS_1, ...NOUNS_2, ...NOUNS_3, ...VERBS, ...OTHER, ...EXTRA_1, ...EXTRA_2, ...EXTRA_3, ...EXTRA_4, ...EXTRA_5, ...EXTRA_6, ...EXTRA_7, ...EXTRA_8, ...EXTRA_9, ...EXTRA_10, ...EXTRA_11, ...EXTRA_12]
  .filter((w) => {
    const k = `${w.art ?? w.type}|${w.de.toLowerCase()}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  .map(toVocab)

/** Same word for both players on a given (Berlin) date, cycling through the bank. */
export function commonWordOfTheDay(date = berlinToday()): Vocab {
  const pool = COMMON_WORDS.filter((w) => w.word_type !== 'phrase' && w.word_type !== 'other' && w.level !== 'C1')
  const days = Math.floor(Date.parse(date + 'T00:00:00Z') / 86_400_000)
  // stride through the list with a large prime so consecutive days differ in topic
  return pool[(days * 7919) % pool.length]
}

export function berlinToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date())
}
