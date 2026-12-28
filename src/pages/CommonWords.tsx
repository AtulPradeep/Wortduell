import { locale, tr } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Flag, Plus, Search, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { toast } from '../stores/ui'
import { haptic } from '../lib/haptics'
import { COMMON_CATEGORIES, COMMON_WORDS } from '../content/common'
import { guessDir } from '../lib/translate'
import { exampleFor, plainWord, searchDictionary, type DictRow, type Example } from '../lib/dictionary'
import { articleColor, nounColor, normalize } from '../lib/text'
import { speak } from '../lib/tts'
import { flaggedIds, toggleFlag } from '../lib/localProgress'
import type { Level, Vocab } from '../lib/types'
import { fitText } from '../lib/fitText'
import { PageHeader } from '../components/ui/PageHeader'
import { Chip } from '../components/ui/Segmented'
import { Input } from '../components/ui/Field'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

const PAGE = 150

/** Same key the database uses for duplicate checks (vocabulary.german_key). */
const germanKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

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

  // ---- pick built-in words for today's words (the daily limit is enforced by the server)
  const { data: dash, reload: reloadDash } = useAsync(() => api.dashboard())
  const { data: mine, reload: reloadMine } = useAsync(async () => new Set((await api.vocabulary()).map((v) => germanKey(v.german))))
  const [picked, setPicked] = useState<Vocab[]>([])
  const [adding, setAdding] = useState(false)
  const goal = dash?.settings.daily_word_goal ?? 0
  const left = dash ? Math.max(0, goal - dash.me.words_today) : 0
  const owned = (w: Vocab) => !!mine?.has(germanKey(w.german))
  const isPicked = (w: Vocab) => picked.some((p) => p.id === w.id)
  const togglePick = (w: Vocab) => {
    if (isPicked(w)) {
      setPicked((ps) => ps.filter((p) => p.id !== w.id))
      return
    }
    if (owned(w)) {
      toast({ title: tr('“{0}” is already in your words', w.german) })
      return
    }
    if (picked.length >= left) {
      haptic('error')
      toast({ title: left === 0 ? tr('You already added your {0} words today. Come back tomorrow!', goal) : tr('Max {0} words per day — you can pick {1} more today.', goal, left) })
      return
    }
    haptic('tap')
    setPicked((ps) => [...ps, w])
  }

  const addPicked = async (words: Vocab[]) => {
    setAdding(true)
    let added = 0
    let skipped = 0
    let stop: string | null = null
    for (const w of words) {
      const noun = w.word_type === 'noun' && !!w.article
      try {
        await api.addWord({
          german: w.german,
          english: w.english,
          word_type: w.word_type === 'noun' && !w.article ? 'other' : w.word_type,
          article: noun ? w.article : null,
          plural: noun ? w.plural : null,
          example_de: w.example_de,
          example_en: w.example_en,
          category: w.category || 'everyday',
          level: w.level,
        })
        added++
      } catch (e) {
        const msg = errorMessage(e)
        if (/already in your shared vocabulary|duplicate|unique/i.test(msg)) skipped++
        else {
          stop = msg
          break
        }
      }
    }
    setAdding(false)
    setPicked([])
    setOpen(null)
    await Promise.all([reloadDash({ silent: true }), reloadMine({ silent: true })])
    if (added) {
      haptic('success')
      const total = (dash?.me.words_today ?? 0) + added
      toast({
        title: total >= goal ? tr('🎉 {0}/{1} — daily words complete!', goal, goal) : tr('Added {0} word{1} to today\'s words', added, added === 1 ? '' : 's'),
        body: tr('+{0} XP · {1}/{2} today', added * 5 + (total >= goal ? 15 : 0), Math.min(total, goal), goal),
        tone: 'xp',
      })
    }
    if (skipped) toast({ title: tr('{0} already in your words — skipped', skipped) })
    if (stop) {
      haptic('error')
      toast({ title: stop, tone: 'error' })
    }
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
      <PageHeader back="/learn" title={tr('Dictionary')} subtitle={tr('{0} learning words + full dictionary (~180 000)', COMMON_WORDS.length.toLocaleString(locale))} />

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

      {dash && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
          <div className="min-w-0 flex-1 text-sm font-bold">
            <div className="font-extrabold text-brand">{tr('Today\'s words: {0}/{1}', Math.min(dash.me.words_today, goal), goal)}</div>
            <div className="text-ink-soft">{left > 0 ? tr('Tap + to pick up to {0} word{1} for today.', left, left === 1 ? '' : 's') : tr('All done for today. Come back tomorrow for five more.')}</div>
          </div>
        </div>
      )}

      <p className="mb-2 mt-3 px-1 text-xs font-bold text-ink-faint">{tr('{0} words', results.length.toLocaleString(locale))}</p>

      {results.length === 0 ? (
        <EmptyState icon="🔍" title={tr('No matches')} body={tr('Try another spelling — ä/ae, ö/oe, ü/ue and ß/ss all work.')} />
      ) : (
        <ul className="overflow-hidden rounded-[var(--radius-card)] bg-elev shadow-card ring-1 ring-line/60">
          {results.slice(0, limit).map((w) => (
            <li key={w.id} className="flex items-center border-b border-line last:border-0">
              <button onClick={() => setOpen(w)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left active:bg-sunken">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-extrabold">
                    {w.article && <span className={clsx('mr-1.5', articleColor[w.article])}>{w.article}</span>}
                    <span className={nounColor[w.article ?? '']}>{w.german}</span>
                  </div>
                  <div className="truncate text-sm font-semibold text-ink-soft">{w.english}</div>
                </div>
                {flags.has(w.id) && <Flag className="size-4 shrink-0 fill-flame text-flame" aria-label={tr('Flagged')} />}
                <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[11px] font-extrabold text-ink-soft">{w.level}</span>
              </button>
              {dash && (
                owned(w) ? (
                  <span className="grid size-12 shrink-0 place-items-center text-good" title={tr('In your words')} aria-label={tr('In your words')}>
                    <Check className="size-5" />
                  </span>
                ) : (
                  <button
                    onClick={() => togglePick(w)}
                    aria-pressed={isPicked(w)}
                    aria-label={isPicked(w) ? tr('Unselect “{0}”', w.german) : tr('Select “{0}” for today', w.german)}
                    className="grid size-12 shrink-0 place-items-center"
                  >
                    <span className={clsx('grid size-8 place-items-center rounded-full border-2 transition-colors', isPicked(w) ? 'border-brand bg-brand text-white' : left > picked.length ? 'border-line text-ink-soft' : 'border-line text-ink-faint opacity-40')}>
                      {isPicked(w) ? <Check className="size-4" strokeWidth={3} /> : <Plus className="size-4" strokeWidth={3} />}
                    </span>
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {results.length > limit && (
        <Button block variant="secondary" className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>{tr('Show more ({0} left)', (results.length - limit).toLocaleString(locale))}</Button>
      )}

      {q.trim().length >= 2 && <FullDictionary q={q} exclude={results} />}

      <p className="mt-6 px-1 text-xs font-semibold text-ink-faint">{tr('Part of this list comes from')}{' '}<a className="underline" href="https://en.wiktionary.org" target="_blank" rel="noreferrer">{tr('Wiktionary')}</a>{' '}{tr('(via kaikki.org, CC BY-SA 4.0),')}{' '}<a className="underline" href="https://tatoeba.org" target="_blank" rel="noreferrer">{tr('Tatoeba')}</a>{' '}{tr('(CC BY 2.0 FR) and')}{' '}<a className="underline" href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noreferrer">{tr('FrequencyWords')}</a>{' '}{tr('(CC BY-SA 4.0), selected and shortened. Levels are estimates.')}</p>

      <AnimatePresence>
        {picked.length > 0 && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed inset-x-4 bottom-[calc(6rem+max(env(safe-area-inset-bottom),var(--badge,0px)))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-bg shadow-card lg:bottom-6"
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold">{tr('{0}/{1} selected', picked.length, left)}</div>
              <div className="truncate text-xs font-semibold opacity-70">{picked.map((p) => p.german).join(', ')}</div>
            </div>
            <button onClick={() => setPicked([])} className="text-sm font-extrabold opacity-70">{tr('Clear')}</button>
            <Button size="sm" loading={adding} onClick={() => void addPicked(picked)}>{tr('Add {0}', picked.length)}</Button>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.category ? tr(open.category).replace(/^./, (c) => c.toUpperCase()) : ''}>
        {open && (
          <div className="pb-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div lang="de" className="font-display font-extrabold leading-tight">
                  {open.article && <div className={clsx('text-xl', articleColor[open.article])}>{open.article}</div>}
                  <div className={clsx('word-fit', nounColor[open.article ?? ''], fitText(open.german, 'md'))}>{open.german}</div>
                </div>
                <div lang="en" className="word-fit mt-1 text-xl font-extrabold text-brand">{open.english}</div>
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
            {dash && (
              owned(open) ? (
                <p className="mt-4 flex items-center gap-1.5 text-sm font-extrabold text-good"><Check className="size-4" />{tr('Already in your words')}</p>
              ) : (
                <Button block className="mt-4" loading={adding} disabled={left === 0} icon={<Plus className="size-5" />} onClick={() => void addPicked([open])}>
                  {left === 0 ? tr('Daily limit reached ({0}/{1})', goal, goal) : tr('Add to today\'s words ({0} left)', left)}
                </Button>
              )
            )}
            <p className="mt-3 text-xs font-semibold text-ink-faint">{tr('Added words join your shared vocabulary, daily revision and duels. Max {0} per day.', goal || 5)}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}

/** Matches from the full dictionary (~180 000 entries) below the learning words. */
function FullDictionary({ q, exclude }: { q: string; exclude: Vocab[] }) {
  const navigate = useNavigate()
  const [rows, setRows] = useState<{ q: string; rows: (DictRow & { ex: Example | null })[] } | null>(null)
  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      const dirs = guessDir(q) === 'de-en' ? (['de-en', 'en-de'] as const) : (['en-de', 'de-en'] as const)
      void Promise.all(dirs.map((d) => searchDictionary(q, d, 25))).then(([a, b]) => {
        if (!live) return
        const seen = new Set<string>()
        const out: DictRow[] = []
        for (const m of [...a, ...b].sort((x, y) => x.score - y.score)) {
          const k = `${m.row.article ?? ''}|${m.row.german}`
          if (!seen.has(k)) {
            seen.add(k)
            out.push(m.row)
          }
        }
        const top = out.slice(0, 30)
        return Promise.all(top.map((r) => exampleFor(r))).then((exs) => live && setRows({ q, rows: top.map((r, i) => ({ ...r, ex: exs[i] })) }))
      })
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])
  const known = new Set(exclude.map((w) => `${w.article ?? ''}|${w.german.toLowerCase()}`))
  const list = (rows?.q === q ? rows.rows : []).filter((r) => !known.has(`${r.article ?? ''}|${plainWord(r.german).toLowerCase()}`)).slice(0, 30)
  if (!list.length) return null
  return (
    <>
      <p className="mb-2 mt-6 px-1 text-xs font-bold text-ink-faint">{tr('More in the full dictionary')}</p>
      <ul className="overflow-hidden rounded-[var(--radius-card)] bg-elev shadow-card ring-1 ring-line/60">
        {list.map((r) => (
          <li key={`${r.article}|${r.german}`} className="flex items-center border-b border-line last:border-0">
            <button onClick={() => navigate(`/translate?q=${encodeURIComponent(plainWord(r.german))}`)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left active:bg-sunken">
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold">
                  {r.article && <span className={clsx('mr-1.5', articleColor[r.article])}>{r.article}</span>}
                  <span className={nounColor[r.article ?? '']}>{r.german}</span>
                </div>
                <div className="truncate text-sm font-semibold text-ink-soft">{r.english}</div>
                {r.ex && <div className="truncate text-xs font-semibold italic text-ink-faint">{r.ex.de}</div>}
              </div>
            </button>
            <button
              onClick={() => speak(`${r.article ?? ''} ${plainWord(r.german)}`.trim())}
              aria-label={tr('Listen')}
              className="grid size-12 shrink-0 place-items-center text-brand"
            >
              <Volume2 className="size-5" />
            </button>
            <button
              onClick={() => navigate('/vocabulary/add', { state: { prefill: { german: plainWord(r.german), english: r.english.split('; ').slice(0, 3).join('; ').slice(0, 160), article: r.article, word_type: r.article ? 'noun' : /^to /.test(r.english) ? 'verb' : undefined, plural: r.plural ?? '', example_de: r.ex?.de ?? '', example_en: r.ex?.en ?? '' } } })}
              aria-label={tr('Add “{0}” to your words', plainWord(r.german))}
              className="grid size-12 shrink-0 place-items-center"
            >
              <span className="grid size-8 place-items-center rounded-full border-2 border-line text-ink-soft"><Plus className="size-4" strokeWidth={3} /></span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 px-1 text-[11px] font-semibold text-ink-faint">
        {tr('Dictionary:')} <a href="https://dict.tu-chemnitz.de/" target="_blank" rel="noreferrer" className="underline">Ding, TU Chemnitz</a> (GPL) · {tr('Examples:')}{' '}
        <a href="https://tatoeba.org" target="_blank" rel="noreferrer" className="underline">Tatoeba</a> (CC BY 2.0 FR)
      </p>
    </>
  )
}
