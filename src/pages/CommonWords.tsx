import { useMemo, useState } from 'react'
import { Flag, Search, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { COMMON_CATEGORIES, COMMON_WORDS } from '../content/common'
import { articleColor, normalize } from '../lib/text'
import { speak } from '../lib/tts'
import { flaggedIds, toggleFlag } from '../lib/localProgress'
import type { Level, Vocab } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Chip } from '../components/ui/Segmented'
import { Input } from '../components/ui/Field'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

const PAGE = 150

/** Built-in dictionary of common words (learning only — not in the duel or scores). */
export default function CommonWords() {
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<Level | 'all'>('all')
  const [cat, setCat] = useState<string>('all')
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<Vocab | null>(null)
  const [flags, setFlags] = useState(flaggedIds)
  const [onlyFlagged, setOnlyFlagged] = useState(false)
  const flip = (id: string) => {
    toggleFlag(id)
    setFlags(flaggedIds())
  }

  const results = useMemo(() => {
    const nq = normalize(q)
    return COMMON_WORDS.filter(
      (w) =>
        (!onlyFlagged || flags.has(w.id)) &&
        (level === 'all' || w.level === level) &&
        (cat === 'all' || w.category === cat) &&
        (!nq || normalize(w.german).includes(nq) || normalize(w.english).includes(nq)),
    ).sort((a, b) => {
      if (!nq) return 0
      // exact / prefix matches first
      const score = (w: Vocab) => (normalize(w.german) === nq ? 0 : normalize(w.german).startsWith(nq) ? 1 : 2)
      return score(a) - score(b)
    })
  }, [q, level, cat, onlyFlagged, flags])

  return (
    <div>
      <PageHeader back="/learn" title="Dictionary" subtitle={`${COMMON_WORDS.length.toLocaleString()} common words · learning only`} />

      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setLimit(PAGE)
          }}
          placeholder="Search German or English…"
          className="pl-12"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Search words"
        />
      </label>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        <Chip active={onlyFlagged} onClick={() => setOnlyFlagged((v) => !v)}>🚩 Flagged</Chip>
        {(['all', 'A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
          <Chip key={l} active={level === l} onClick={() => setLevel(l)}>
            {l === 'all' ? 'All levels' : l}
          </Chip>
        ))}
      </div>
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>
          All topics
        </Chip>
        {COMMON_CATEGORIES.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
            <span className="capitalize">{c}</span>
          </Chip>
        ))}
      </div>

      <p className="mb-2 mt-3 px-1 text-xs font-bold text-ink-faint">{results.length.toLocaleString()} words</p>

      {results.length === 0 ? (
        <EmptyState icon="🔍" title="No matches" body="Try another spelling — ä/ae, ö/oe, ü/ue and ß/ss all work." />
      ) : (
        <ul className="overflow-hidden rounded-[var(--radius-card)] bg-elev shadow-card ring-1 ring-line/60">
          {results.slice(0, limit).map((w) => (
            <li key={w.id} className="border-b border-line last:border-0">
              <button onClick={() => setOpen(w)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-sunken">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-extrabold">
                    {w.article && <span className={clsx('mr-1.5', articleColor[w.article])}>{w.article}</span>}
                    {w.german}
                  </div>
                  <div className="truncate text-sm font-semibold text-ink-soft">{w.english}</div>
                </div>
                {flags.has(w.id) && <Flag className="size-4 shrink-0 fill-flame text-flame" aria-label="Flagged" />}
                <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[11px] font-extrabold text-ink-soft">{w.level}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {results.length > limit && (
        <Button block variant="secondary" className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>
          Show more ({(results.length - limit).toLocaleString()} left)
        </Button>
      )}

      <p className="mt-6 px-1 text-xs font-semibold text-ink-faint">
        Part of this list comes from{' '}
        <a className="underline" href="https://en.wiktionary.org" target="_blank" rel="noreferrer">Wiktionary</a> (via kaikki.org, CC BY-SA 4.0),{' '}
        <a className="underline" href="https://tatoeba.org" target="_blank" rel="noreferrer">Tatoeba</a> (CC BY 2.0 FR) and{' '}
        <a className="underline" href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noreferrer">FrequencyWords</a> (CC BY-SA 4.0), selected and shortened. Levels are estimates.
      </p>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.category ? open.category[0].toUpperCase() + open.category.slice(1) : ''}>
        {open && (
          <div className="pb-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div lang="de" className="font-display font-extrabold leading-tight">
                  {open.article && <div className={clsx('text-xl', articleColor[open.article])}>{open.article}</div>}
                  <div className={clsx('hyphens-auto break-words', open.german.length > 14 ? 'text-xl' : open.german.length > 9 ? 'text-2xl' : 'text-3xl')}>{open.german}</div>
                </div>
                <div className="mt-1 text-xl font-extrabold text-brand">{open.english}</div>
              </div>
              <button
                onClick={() => flip(open.id)}
                aria-label={flags.has(open.id) ? 'Unflag word' : 'Flag word'}
                aria-pressed={flags.has(open.id)}
                className={clsx('grid size-14 shrink-0 place-items-center rounded-2xl bg-sunken', flags.has(open.id) ? 'text-flame' : 'text-ink-soft')}
              >
                <Flag className="size-7" fill={flags.has(open.id) ? 'currentColor' : 'none'} />
              </button>
              <button
                onClick={() => speak(open.article ? `${open.article} ${open.german}` : open.german)}
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"
                aria-label="Pronounce"
              >
                <Volume2 className="size-7" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
              <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{open.word_type}</span>
              <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{open.level}</span>
              {open.plural && <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">Pl. die {open.plural}</span>}
            </div>
            {open.example_de && (
              <button onClick={() => speak(open.example_de!)} className="mt-4 block w-full rounded-2xl bg-sunken p-3 text-left">
                <div className="flex items-start gap-2 font-bold">
                  <Volume2 className="mt-0.5 size-4 shrink-0 text-brand" />
                  {open.example_de}
                </div>
                {open.example_en && <div className="mt-1 pl-6 text-sm font-semibold text-ink-soft">{open.example_en}</div>}
              </button>
            )}
            <p className="mt-4 text-xs font-semibold text-ink-faint">Built-in word · learning only. Add it in the Words tab if you want it in your duels.</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
