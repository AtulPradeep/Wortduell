import { locale, tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
  const navigate = useNavigate()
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
      <PageHeader back="/learn" title={tr('Dictionary')} subtitle={tr('{0} common words · learning only', COMMON_WORDS.length.toLocaleString(locale))} />

      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setLimit(PAGE)
          }}
          placeholder={tr('Search German or English…')}
          className="pl-12"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={tr('Search words')}
        />
      </label>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        <Chip active={onlyFlagged} onClick={() => setOnlyFlagged((v) => !v)}>{tr('🚩 Flagged')}</Chip>
        {(['all', 'A1', 'A2', 'B1', 'B2', 'C1'] as const).map((l) => (
          <Chip key={l} active={level === l} onClick={() => setLevel(l)}>
            {l === 'all' ? tr('All levels') : l}
          </Chip>
        ))}
      </div>
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>{tr('All topics')}</Chip>
        {COMMON_CATEGORIES.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
            <span className="capitalize">{tr(c)}</span>
          </Chip>
        ))}
      </div>

      {!q.trim() && results.length > 0 && (
        <Button block className="mt-3" onClick={() => navigate(`/learn/flashcards?source=common&mode=de_en&level=${level}${cat === 'all' ? '' : `&cat=${encodeURIComponent(cat)}`}${onlyFlagged ? '&flagged=1' : ''}`)}>
          {tr('Practise as flashcards')}
        </Button>
      )}

      <p className="mb-2 mt-3 px-1 text-xs font-bold text-ink-faint">{tr('{0} words', results.length.toLocaleString(locale))}</p>

      {results.length === 0 ? (
        <EmptyState icon="🔍" title={tr('No matches')} body={tr('Try another spelling — ä/ae, ö/oe, ü/ue and ß/ss all work.')} />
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
                {flags.has(w.id) && <Flag className="size-4 shrink-0 fill-flame text-flame" aria-label={tr('Flagged')} />}
                <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[11px] font-extrabold text-ink-soft">{w.level}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {results.length > limit && (
        <Button block variant="secondary" className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>{tr('Show more ({0} left)', (results.length - limit).toLocaleString(locale))}</Button>
      )}

      <p className="mt-6 px-1 text-xs font-semibold text-ink-faint">{tr('Part of this list comes from')}{' '}<a className="underline" href="https://en.wiktionary.org" target="_blank" rel="noreferrer">{tr('Wiktionary')}</a>{' '}{tr('(via kaikki.org, CC BY-SA 4.0),')}{' '}<a className="underline" href="https://tatoeba.org" target="_blank" rel="noreferrer">{tr('Tatoeba')}</a>{' '}{tr('(CC BY 2.0 FR) and')}{' '}<a className="underline" href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noreferrer">{tr('FrequencyWords')}</a>{' '}{tr('(CC BY-SA 4.0), selected and shortened. Levels are estimates.')}</p>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.category ? tr(open.category).replace(/^./, (c) => c.toUpperCase()) : ''}>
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
                aria-label={flags.has(open.id) ? tr('Unflag word') : tr('Flag word')}
                aria-pressed={flags.has(open.id)}
                className={clsx('grid size-14 shrink-0 place-items-center rounded-2xl bg-sunken', flags.has(open.id) ? 'text-flame' : 'text-ink-soft')}
              >
                <Flag className="size-7" fill={flags.has(open.id) ? 'currentColor' : 'none'} />
              </button>
              <button
                onClick={() => speak(open.article ? `${open.article} ${open.german}` : open.german)}
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"
                aria-label={tr('Pronounce')}
              >
                <Volume2 className="size-7" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
              <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{tr(open.word_type)}</span>
              <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{open.level}</span>
              {open.plural && <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{tr('Pl. die {0}', open.plural)}</span>}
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
            <p className="mt-4 text-xs font-semibold text-ink-faint">{tr('Built-in word · learning only. Add it in the Words tab if you want it in your duels.')}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
