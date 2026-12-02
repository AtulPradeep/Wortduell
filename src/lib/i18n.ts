// Two languages, English texts are the keys. The language is fixed while the app runs; switching reloads it,
// so texts in module-level constants work as well.
import { DE, DE_PATTERNS } from '../i18n/de'

export type Lang = 'de' | 'en'
type Arg = string | number | boolean | null | undefined
const KEY = 'wd-lang'

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'de' || saved === 'en') return saved
  } catch {
    /* storage unavailable */
  }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'
}

export const lang: Lang = initial()
export const locale = lang === 'de' ? 'de-DE' : 'en-GB'

export function setLang(next: Lang) {
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* storage unavailable: stays on the browser language */
  }
  location.reload()
}

const str = (a: Arg) => (a === null || a === undefined || typeof a === 'boolean' ? '' : String(a))

/** Translates a text. {0}, {1}… are replaced by the arguments. */
export function tr(key: string, ...args: Arg[]): string {
  const de = lang === 'de' ? DE[key] : undefined
  if (typeof de === 'function') return de(...args.map(str))
  return (de ?? key).replace(/\{(\d)\}/g, (_, i) => str(args[Number(i)]))
}

/** Translates a text that comes from the database (notifications, errors, achievements…). */
export function trServer(text: string): string {
  if (lang !== 'de' || !text) return text
  const known = DE[text]
  if (typeof known === 'string') return known
  for (const [re, de] of DE_PATTERNS) {
    if (re.test(text)) return text.replace(re, de)
  }
  return text
}
