/**
 * Font size for a word or phrase shown big on a card, so long German compounds
 * ("Rechnungshofpräsidentin") fit the card instead of overflowing it.
 * Looks at the longest single word (it cannot wrap) and at the total length.
 */
export type FitScale = 'hero' | 'lg' | 'md' | 'sm'

const STEPS: Record<FitScale, [number, string][]> = {
  //            longest word ≤ n chars → class
  hero: [[9, 'text-5xl'], [12, 'text-4xl'], [15, 'text-3xl'], [20, 'text-2xl'], [Infinity, 'text-xl']],
  lg: [[11, 'text-4xl'], [14, 'text-3xl'], [18, 'text-2xl'], [Infinity, 'text-xl']],
  md: [[14, 'text-3xl'], [18, 'text-2xl'], [24, 'text-xl'], [Infinity, 'text-lg']],
  sm: [[9, 'text-sm'], [13, 'text-xs'], [Infinity, 'text-[11px]']],
}

/** Extra step down once the whole text gets long (many lines). */
const TOTAL: Record<FitScale, number> = { hero: 28, lg: 34, md: 60, sm: 26 }

export function fitText(text: string | null | undefined, scale: FitScale = 'hero'): string {
  const s = (text ?? '').trim()
  const longest = Math.max(0, ...s.split(/[\s/]+/).map((w) => w.length))
  const steps = STEPS[scale]
  let i = steps.findIndex(([n]) => longest <= n)
  if (s.length > TOTAL[scale]) i += 1
  return steps[Math.min(i, steps.length - 1)][1]
}
