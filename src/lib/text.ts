import { locale, tr } from './i18n'

/** Normalises German answers for lenient comparison (case, punctuation, umlaut spelling). */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[.,!?;:"'„“”()-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Word-level similarity 0..1 (for speaking practice feedback). */
export function similarity(a: string, b: string): number {
  const wa = normalize(a).split(' ').filter(Boolean)
  const wb = normalize(b).split(' ').filter(Boolean)
  if (!wa.length || !wb.length) return 0
  const setB = new Map<string, number>()
  wb.forEach((w) => setB.set(w, (setB.get(w) ?? 0) + 1))
  let hit = 0
  for (const w of wa) {
    const n = setB.get(w) ?? 0
    if (n > 0) {
      hit++
      setB.set(w, n - 1)
    }
  }
  return hit / Math.max(wa.length, wb.length)
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function withArticle(w: { article: string | null; german: string }) {
  return w.article ? `${w.article} ${w.german}` : w.german
}

/** Colours for der / die / das (blue, pink, green). Settings → Article colours can turn them off (see index.css). */
export const articleColor: Record<string, string> = {
  der: 'g-der',
  die: 'g-die',
  das: 'g-das',
}
/** The noun itself takes its article's colour only when "Article + noun" is chosen. */
export const nounColor: Record<string, string> = {
  der: 'gn-der',
  die: 'gn-die',
  das: 'gn-das',
}

export function formatDuration(ms: number | null | undefined) {
  if (ms == null) return '—'
  const s = Math.round(ms / 100) / 10
  if (s < 60) return `${s.toFixed(1)}s`
  const m = Math.floor(s / 60)
  return `${m}m ${Math.round(s % 60)}s`
}

export function formatDate(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(locale, opts)
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return tr('just now')
  if (diff < 3600) return tr('{0}m ago', Math.floor(diff / 60))
  if (diff < 86400) return tr('{0}h ago', Math.floor(diff / 3600))
  return tr('{0}d ago', Math.floor(diff / 86400))
}
