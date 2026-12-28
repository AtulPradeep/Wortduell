import { tr } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { BookOpen, Check, ChevronRight, Download, Heart, MoreHorizontal, Pencil, Plus, Search, Trash2, Upload, Volume2, X } from 'lucide-react'
import { api } from '../lib/api'
import { loadWords } from '../lib/words'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth, usePlayer, useTone } from '../stores/auth'
import { toast } from '../stores/ui'
import { articleColor, nounColor, formatDate, normalize, withArticle } from '../lib/text'
import { download, parseCsv, toCsv } from '../lib/csv'
import { speak } from '../lib/tts'
import { checkWord, corrected, draftOf, issueText } from '../lib/wordCheck'
import { useDictionary } from '../lib/dictionary'
import { SuggestFixForm } from '../components/words/SuggestFixForm'
import { CATEGORIES, LEVELS, WORD_TYPES, type Level, type Vocab, type WordState, type WordType, type Article } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Chip } from '../components/ui/Segmented'
import { ProgressBar } from '../components/ui/Progress'
import { Avatar } from '../components/ui/Avatar'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'
import { Sheet } from '../components/ui/Sheet'
import { Input, Label, Select, Textarea } from '../components/ui/Field'

type StateMap = Map<string, WordState & { vocab_id: string }>
type Who = 'all' | 'me' | 'friends' | 'others'

export default function Vocabulary() {
  const me = useAuth((s) => s.me)!
  const player = usePlayer()
  const tone = useTone()
  const { data, error, loading, reload } = useAsync(async () => {
    const [words, states, dash, fixes] = await Promise.all([loadWords(), api.myWordStates(), api.dashboard(), api.wordFixes().catch(() => [])])
    return { words, states: new Map(states.map((s) => [s.vocab_id, s])) as StateMap, dash, fixes: fixes.length }
  })
  useRealtime(['vocabulary', 'daily_contributions'], () => void reload({ silent: true }))

  const [q, setQ] = useState('')
  const [who, setWho] = useState<Who>('all')
  const [level, setLevel] = useState<Level | null>(null)
  const [category, setCategory] = useState<string>('')
  const [type, setType] = useState<WordType | ''>('')
  const [favOnly, setFavOnly] = useState(false)
  const [diffOnly, setDiffOnly] = useState(false)
  const [sort, setSort] = useState<'new' | 'az'>('new')
  const [limit, setLimit] = useState(300)
  const [selected, setSelected] = useState<Vocab | null>(null)
  // /vocabulary?word=<id> opens that word (e.g. from the admin's reported words)
  const [params, setParams] = useSearchParams()
  const openId = params.get('word')
  useEffect(() => {
    if (!openId || !data) return
    const w = data.words.find((x) => x.id === openId)
    if (w) setSelected(w)
    setParams({}, { replace: true })
  }, [openId, data, setParams])
  const [menuOpen, setMenuOpen] = useState(false)

  const friendIds = useMemo(() => new Set((data?.dash.friends ?? []).map((f) => f.id)), [data])
  const filtered = useMemo(() => {
    if (!data) return []
    const nq = normalize(q)
    const list = data.words.filter((w) => {
      if (nq && !normalize(w.german).includes(nq) && !normalize(w.english).includes(nq)) return false
      if (who === 'me' && w.contributed_by !== me.id) return false
      if (who === 'friends' && !(w.contributed_by && friendIds.has(w.contributed_by))) return false
      if (who === 'others' && (!w.contributed_by || w.contributed_by === me.id || friendIds.has(w.contributed_by))) return false
      if (level && w.level !== level) return false
      if (category && w.category !== category) return false
      if (type && w.word_type !== type) return false
      const st = data.states.get(w.id)
      if (favOnly && !st?.is_favourite) return false
      if (diffOnly && !(st && (st.is_difficult || st.lapses >= 2 || st.quiz_wrong >= 2))) return false
      return true
    })
    if (sort === 'az') list.sort((a, b) => a.german.localeCompare(b.german, 'de'))
    return list
  }, [data, q, who, level, category, type, favOnly, diffOnly, sort, me.id, friendIds])

  const groups = useMemo(() => {
    const shown = filtered.slice(0, limit)
    if (sort === 'az') return [{ label: 'A–Z', words: shown }]
    const today = data?.dash.today ?? new Date().toISOString().slice(0, 10)
    const y = new Date(today + 'T12:00:00')
    y.setDate(y.getDate() - 1)
    const yesterday = y.toISOString().slice(0, 10)
    const out: { label: string; words: Vocab[] }[] = []
    for (const w of shown) {
      const d = w.contribution_date ?? w.created_at.slice(0, 10)
      const label = w.source === 'seed' ? tr('Starter words') : d === today ? tr('Today') : d === yesterday ? tr('Yesterday') : formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })
      const last = out[out.length - 1]
      if (last && last.label === label) last.words.push(w)
      else out.push({ label, words: [w] })
    }
    return out
  }, [filtered, limit, sort, data])

  // words I added that the dictionary thinks are wrong
  // words the learning bank flags are checked again once their letter of the full dictionary has loaded
  const flaggedMine = useMemo(() => (data?.words ?? []).filter((w) => w.contributed_by === me.id && checkWord(w).length > 0).map((w) => w.german), [data, me.id])
  const dict = useDictionary(flaggedMine)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const myIssues = useMemo(() => (data?.words ?? []).filter((w) => w.contributed_by === me.id && checkWord(w).length > 0).length, [data, me.id, dict])

  const categories = useMemo(() => Array.from(new Set(data?.words.map((w) => w.category) ?? [])).sort(), [data])

  if (loading && !data) return <PageSkeleton />
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />
  if (!data) return null

  const goal = data.dash.settings.daily_word_goal
  const myToday = data.dash.me.words_today
  const friends = data.dash.friends
  const friendsDone = friends.filter((f) => f.words_today >= goal).length
  const done = myToday >= goal
  const activeFilters = [who !== 'all', level, category, type, favOnly, diffOnly].filter(Boolean).length

  return (
    <div>
      <PageHeader
        title={tr('Words')}
        subtitle={tr('{0} words in your shared collection', data.words.length)}
        right={
          <IconButton label={tr('Import / export')} onClick={() => setMenuOpen(true)}>
            <MoreHorizontal className="size-6" />
          </IconButton>
        }
      />

      <Card className="mesh">
        <div className="grid grid-cols-2 gap-4">
          <ContribMeter name={tr('You')} emoji={me.avatar_emoji} tone={tone(me.id)} value={myToday} goal={goal} />
          {friends.length > 0 ? (
            <ContribMeter name={tr('Friends')} emoji="👥" tone="p2" value={friendsDone} goal={friends.length} />
          ) : (
            <Link to="/friends" className="flex flex-col justify-center rounded-2xl bg-elev/60 p-3 text-sm font-bold text-ink-soft">{tr('👥 No friends yet')}<span className="text-brand">{tr('Add friends →')}</span>
            </Link>
          )}
        </div>
        {done ? (
          <div className="mt-4 flex h-14 items-center justify-center gap-2 rounded-2xl bg-good-soft font-extrabold text-good">
            <Check className="size-5" strokeWidth={3} />{' '}{tr('Done for today — {0}/{1}', goal, goal)}</div>
        ) : (
          <Link to="/vocabulary/add" className="mt-4 block">
            <Button block size="lg" icon={<Plus className="size-5" strokeWidth={3} />}>{tr('Add word · {0} left today', goal - myToday)}</Button>
          </Link>
        )}
      </Card>

      {(data.fixes > 0 || myIssues > 0) && (
        <Link to="/vocabulary/fixes" className="mt-3 flex items-center gap-3 rounded-2xl bg-gold-soft px-4 py-3">
          <BookOpen className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 text-sm font-extrabold">
            {data.fixes > 0 && <span className="block">{tr('{0} suggested fix{1} for your words', data.fixes, data.fixes === 1 ? '' : 'es')}</span>}
            {myIssues > 0 && <span className="block">{tr('{0} of your words may have a mistake', myIssues)}</span>}
          </span>
          <ChevronRight className="size-5 shrink-0" />
        </Link>
      )}

      {/* Search */}
      <div className="sticky top-[calc(var(--header)+4.25rem)] lg:top-[calc(env(safe-area-inset-top)+4.25rem)] z-20 -mx-4 mt-4 bg-bg/85 px-4 pb-2 pt-1 backdrop-blur-xl">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search German or English…')} className="pl-12 pr-11" type="search" aria-label={tr('Search words')} />
          {q && (
            <button onClick={() => setQ('')} className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-sunken" aria-label={tr('Clear search')}>
              <X className="size-4" />
            </button>
          )}
        </label>
        <div className="scrollbar-none -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
          {(['all', 'me', 'friends', 'others'] as Who[]).map((w) => (
            <Chip key={w} active={who === w} onClick={() => setWho(w)}>
              {w === 'all' ? tr('All') : w === 'me' ? tr('Mine') : w === 'friends' ? tr('Friends') : tr('Others')}
            </Chip>
          ))}
          <Chip active={favOnly} onClick={() => setFavOnly((v) => !v)}>{tr('♥ Favourites')}</Chip>
          <Chip active={diffOnly} onClick={() => setDiffOnly((v) => !v)}>{tr('⚠️ Difficult')}</Chip>
          <Chip active={sort === 'az'} onClick={() => setSort((s) => (s === 'az' ? 'new' : 'az'))}>{sort === 'az' ? 'A–Z' : tr('Newest')}</Chip>
        </div>
        <div className="scrollbar-none -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
          {LEVELS.map((l) => (
            <Chip key={l} active={level === l} onClick={() => setLevel(level === l ? null : l)}>{l}</Chip>
          ))}
          <select value={type} onChange={(e) => setType(e.target.value as WordType | '')} className="h-9 shrink-0 rounded-full bg-elev px-3 text-sm font-bold text-ink-soft ring-1 ring-line" aria-label={tr('Word type')}>
            <option value="">{tr('All types')}</option>
            {WORD_TYPES.map((t) => <option key={t} value={t}>{tr(t)}</option>)}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 shrink-0 rounded-full bg-elev px-3 text-sm font-bold text-ink-soft ring-1 ring-line" aria-label={tr('Category')}>
            <option value="">{tr('All topics')}</option>
            {categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </select>
          {activeFilters > 0 && (
            <Chip onClick={() => { setWho('all'); setLevel(null); setCategory(''); setType(''); setFavOnly(false); setDiffOnly(false) }}>{tr('Reset')}</Chip>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={data.words.length ? '🔍' : '📭'}
          title={data.words.length ? tr('No matches') : tr('No words yet')}
          body={data.words.length ? tr('Try a different search or clear the filters.') : tr('Add your first five German words of the day.')}
        />
      ) : (
        <div className="mt-2 space-y-5">
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-wider text-ink-faint">{g.label} · {g.words.length}</h3>
              <Card className="divide-y divide-line overflow-hidden !p-0">
                {g.words.map((w) => (
                  <WordRow key={w.id} w={w} state={data.states.get(w.id)} tone={tone} player={player} onClick={() => setSelected(w)} />
                ))}
              </Card>
            </section>
          ))}
          {filtered.length > limit && (
            <Button variant="secondary" block onClick={() => setLimit((l) => l + 300)}>{tr('Show more ({0})', filtered.length - limit)}</Button>
          )}
        </div>
      )}

      <WordSheet
        word={selected}
        state={selected ? data.states.get(selected.id) : undefined}
        onClose={() => setSelected(null)}
        onChanged={() => void reload({ silent: true })}
        onUpdated={(w) => setSelected(w)}
      />
      <ImportExportSheet open={menuOpen} onClose={() => setMenuOpen(false)} words={data.words} onImported={() => void reload({ silent: true })} />
    </div>
  )
}

function ContribMeter({ name, emoji, tone, value, goal }: { name: string; emoji: string; tone: 'p1' | 'p2'; value: number; goal: number }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Avatar emoji={emoji} tone={tone} size="sm" />
        <span className="truncate font-extrabold">{name}</span>
        <span className="ml-auto font-display font-extrabold tabular">{Math.min(value, goal)}/{goal}</span>
      </div>
      <ProgressBar value={value} max={goal} tone={tone} />
    </div>
  )
}

function WordRow({ w, state, tone, player, onClick }: {
  w: Vocab
  state?: WordState
  tone: (id: string | null | undefined) => 'p1' | 'p2'
  player: (id: string | null | undefined) => { id: string; avatar_emoji: string } | null
  onClick: () => void
}) {
  const contributor = player(w.contributed_by)
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-sunken">
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-extrabold">
          {w.article && <span className={clsx('mr-1', articleColor[w.article])}>{w.article}</span>}
          <span className={nounColor[w.article ?? '']}>{w.german}</span>
        </div>
        <div className="truncate text-sm font-semibold text-ink-soft">{w.english}</div>
      </div>
      {state?.is_favourite && <Heart className="size-4 shrink-0 fill-p2 text-p2" />}
      <span className="shrink-0 rounded-lg bg-sunken px-2 py-0.5 text-xs font-extrabold text-ink-soft">{w.level}</span>
      {contributor ? <Avatar emoji={contributor.avatar_emoji} tone={tone(contributor.id)} size="sm" /> : <span className="grid size-8 shrink-0 place-items-center text-lg">📗</span>}
    </button>
  )
}

function WordSheet({ word, state, onClose, onChanged, onUpdated }: {
  word: Vocab | null
  state?: WordState
  onClose: () => void
  onChanged: () => void
  onUpdated: (w: Vocab) => void
}) {
  // keep showing the last word while the sheet animates out
  const [last, setLast] = useState<Vocab | null>(word)
  if (word && word !== last) setLast(word)
  const shown = word ?? last
  return (
    <Sheet open={!!word} onClose={onClose} title={shown?.category ?? ''}>
      {shown && <WordSheetBody key={shown.id} word={shown} state={state} onClose={onClose} onChanged={onChanged} onUpdated={onUpdated} />}
    </Sheet>
  )
}

function WordSheetBody({ word, state, onClose, onChanged, onUpdated }: {
  word: Vocab
  state?: WordState
  onClose: () => void
  onChanged: () => void
  onUpdated: (w: Vocab) => void
}) {
  const me = useAuth((s) => s.me)!
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [flags, setFlags] = useState<{ fav?: boolean; diff?: boolean }>({})

  const fav = flags.fav ?? state?.is_favourite ?? false
  const diff = flags.diff ?? state?.is_difficult ?? false
  const mine = word.contributed_by === me.id
  const canEdit = mine || me.is_admin // the admin can correct any word
  useDictionary([word.german])
  const issues = checkWord(word)
  const fixed = corrected(word, issues)

  const applyFix = async () => {
    setBusy(true)
    try {
      const w = await api.updateWord(word.id, { german: fixed.german, article: fixed.article, plural: fixed.plural })
      toast({ title: tr('Fixed: {0}', withArticle(fixed)), tone: 'success' })
      onUpdated({ ...word, ...w })
      onChanged()
    } catch (e) {
      const msg = errorMessage(e)
      toast({ title: /duplicate|unique/i.test(msg) ? tr('That word already exists.') : msg, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (key: 'is_favourite' | 'is_difficult', value: boolean) => {
    setFlags((f) => ({ ...f, [key === 'is_favourite' ? 'fav' : 'diff']: value }))
    try {
      await api.setWordFlags(word.id, me.id, { [key]: value })
      onChanged()
    } catch (e) {
      setFlags((f) => ({ ...f, [key === 'is_favourite' ? 'fav' : 'diff']: !value }))
      toast({ title: errorMessage(e), tone: 'error' })
    }
  }

  const saveNote = async (note: string) => {
    if ((state?.note ?? '') === note) return
    try {
      await api.setWordFlags(word.id, me.id, { note: note.trim() || null })
      toast({ title: tr('Note saved'), tone: 'success' })
      onChanged()
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await api.deleteWord(word.id)
      toast({ title: tr('Deleted “{0}”', word.german) })
      onChanged()
      onClose()
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {suggesting ? (
        <SuggestFixForm word={word} prefill={issues.length ? draftOf(fixed) : undefined} hint={issues.map(issueText).join(' ') || undefined} onCancel={() => setSuggesting(false)} onSent={() => setSuggesting(false)} />
      ) : editing ? (
        <EditWordForm word={word} onCancel={() => setEditing(false)} onSaved={(w) => { onUpdated({ ...word, ...w }); setEditing(false); onChanged() }} />
      ) : (
        <div className="pb-2">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="break-words font-display text-4xl font-extrabold leading-tight">
                {word.article && <span className={clsx('mr-2', articleColor[word.article])}>{word.article}</span>}
                <span className={nounColor[word.article ?? '']}>{word.german}</span>
              </div>
              {word.plural && <div className="mt-1 font-bold text-ink-soft">{tr('Plural: die {0}', word.plural)}</div>}
              {word.pronunciation && <div className="mt-1 font-mono text-sm text-ink-faint">/{word.pronunciation.replace(/^\/|\/$/g, '')}/</div>}
            </div>
            <button onClick={() => speak(withArticle(word))} className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-label={tr('Play pronunciation')}>
              <Volume2 className="size-7" />
            </button>
          </div>
          <p className="mt-3 text-xl font-bold">{word.english}</p>

          {issues.length > 0 && (
            <div className="mt-3 rounded-2xl bg-gold-soft p-3">
              <div className="flex items-start gap-2 text-sm font-bold">
                <BookOpen className="mt-0.5 size-4 shrink-0" />
                <span>{issues.map(issueText).join(' ')}</span>
              </div>
              {canEdit ? (
                <Button size="sm" className="mt-2" loading={busy} onClick={() => void applyFix()}>{tr('Fix: {0}', withArticle(fixed))}</Button>
              ) : (
                <Button size="sm" className="mt-2" onClick={() => setSuggesting(true)}>{tr('Suggest this fix')}</Button>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
            <span className="rounded-lg bg-sunken px-2 py-1">{word.level}</span>
            <span className="rounded-lg bg-sunken px-2 py-1">{tr(word.word_type)}</span>
            <span className="rounded-lg bg-sunken px-2 py-1">{tr(word.category)}</span>
            {word.ai_assisted && <span className="rounded-lg bg-brand-soft px-2 py-1 text-brand">{tr('✨ AI-assisted')}</span>}
          </div>

          {word.example_de && (
            <div className="mt-4 rounded-2xl bg-sunken p-4">
              <div className="flex items-start gap-2">
                <p className="flex-1 font-bold">{word.example_de}</p>
                <button onClick={() => speak(word.example_de!)} className="grid size-9 shrink-0 place-items-center rounded-xl bg-elev text-brand" aria-label={tr('Play example')}>
                  <Volume2 className="size-5" />
                </button>
              </div>
              {word.example_en && <p className="mt-1 text-sm font-semibold text-ink-soft">{word.example_en}</p>}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant={fav ? 'primary' : 'secondary'} onClick={() => void toggle('is_favourite', !fav)} icon={<Heart className={clsx('size-5', fav && 'fill-current')} />}>
              {fav ? tr('Favourited') : tr('Favourite')}
            </Button>
            <Button variant={diff ? 'gold' : 'secondary'} onClick={() => void toggle('is_difficult', !diff)}>
              ⚠️ {diff ? tr('Difficult') : tr('Mark difficult')}
            </Button>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2 text-center">
            {[
              [tr('Reviews'), state?.reviews ?? 0],
              [tr('Correct'), state?.correct ?? 0],
              [tr('Lapses'), state?.lapses ?? 0],
              [tr('Interval'), state ? `${state.interval_days}d` : '—'],
              [tr('Due'), state ? formatDate(state.due_date) : 'new'],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-xl bg-sunken px-1 py-2">
                <div className="font-display text-base font-extrabold tabular">{v}</div>
                <div className="text-[10px] font-extrabold uppercase text-ink-faint">{k}</div>
              </div>
            ))}
          </div>

          <label className="mt-4 block">
            <Label>{tr('My note')}</Label>
            <Textarea key={word.id} defaultValue={state?.note ?? ''} maxLength={1000} placeholder={tr('Mnemonics, context, anything…')} onBlur={(e) => void saveNote(e.target.value)} />
          </label>

          <p className="mt-3 text-sm font-semibold text-ink-faint">
            {word.source === 'seed' ? tr('Starter word') : tr('Added by {0}', word.contributor_name ?? 'someone')} · {formatDate(word.contribution_date ?? word.created_at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}
            {word.source === 'import' && tr(' · imported')}
          </p>

          {!canEdit && (
            <Button block variant="ghost" className="mt-3" icon={<Pencil className="size-4" />} onClick={() => setSuggesting(true)}>{tr('Suggest a fix')}</Button>
          )}
          {!mine && me.is_admin && (
            <Button block variant="secondary" className="mt-4" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>{tr('Edit (admin)')}</Button>
          )}
          {mine && !confirmDelete && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>{tr('Edit')}</Button>
              <Button variant="secondary" className="text-bad" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>{tr('Delete')}</Button>
            </div>
          )}
          {confirmDelete && (
            <div className="mt-4 rounded-2xl bg-bad-soft p-4">
              <p className="font-bold">{tr('Delete “{0}” for both of you?', word.german)}</p>
              <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('This removes learning progress for this word. It does not give back today\'s word slot.')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>{tr('Cancel')}</Button>
                <Button variant="danger" loading={busy} onClick={() => void remove()}>{tr('Delete')}</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function EditWordForm({ word, onCancel, onSaved }: { word: Vocab; onCancel: () => void; onSaved: (w: Vocab) => void }) {
  const [f, setF] = useState({
    german: word.german, english: word.english, word_type: word.word_type, article: word.article, plural: word.plural ?? '',
    example_de: word.example_de ?? '', example_en: word.example_en ?? '', category: word.category, level: word.level, pronunciation: word.pronunciation ?? '',
  })
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  const save = async () => {
    setErr(null)
    if (!f.german.trim() || !f.english.trim()) return setErr(tr('German and English are required.'))
    setBusy(true)
    try {
      const w = await api.updateWord(word.id, {
        german: f.german.trim(), english: f.english.trim(), word_type: f.word_type,
        article: f.word_type === 'noun' ? f.article : null, plural: f.word_type === 'noun' ? f.plural.trim() || null : null,
        example_de: f.example_de.trim() || null, example_en: f.example_en.trim() || null, category: f.category.trim().toLowerCase() || 'everyday',
        level: f.level, pronunciation: f.pronunciation.trim() || null,
      })
      toast({ title: tr('Saved'), tone: 'success' })
      onSaved(w)
    } catch (e) {
      const msg = errorMessage(e)
      setErr(/duplicate|unique/i.test(msg) ? tr('That word already exists.') : msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 pb-2">
      <label className="block"><Label>{tr('German')}</Label><Input lang="de" value={f.german} maxLength={80} onChange={(e) => set('german', e.target.value)} /></label>
      <label className="block"><Label>{tr('English')}</Label><Input value={f.english} maxLength={160} onChange={(e) => set('english', e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><Label>{tr('Type')}</Label>
          <Select value={f.word_type} onChange={(e) => set('word_type', e.target.value as WordType)}>
            {WORD_TYPES.map((t) => <option key={t} value={t}>{tr(t)}</option>)}
          </Select>
        </label>
        <label className="block"><Label>{tr('Level')}</Label>
          <Select value={f.level} onChange={(e) => set('level', e.target.value as Level)}>
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </Select>
        </label>
      </div>
      {f.word_type === 'noun' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {(['der', 'die', 'das'] as Article[]).map((a) => (
              <button key={a} onClick={() => set('article', f.article === a ? null : a)} className={clsx('h-12 rounded-2xl border-2 text-lg font-extrabold', f.article === a ? 'border-brand bg-brand-soft' : 'border-line', articleColor[a])}>{a}</button>
            ))}
          </div>
          <label className="block"><Label>{tr('Plural')}</Label><Input lang="de" value={f.plural} maxLength={80} onChange={(e) => set('plural', e.target.value)} /></label>
        </>
      )}
      <label className="block"><Label>{tr('Example (German)')}</Label><Textarea lang="de" value={f.example_de} maxLength={300} onChange={(e) => set('example_de', e.target.value)} /></label>
      <label className="block"><Label>{tr('Example (English)')}</Label><Textarea value={f.example_en} maxLength={300} onChange={(e) => set('example_en', e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><Label>{tr('Category')}</Label>
          <Select value={f.category} onChange={(e) => set('category', e.target.value)}>
            {Array.from(new Set([f.category, ...CATEGORIES])).map((c) => <option key={c} value={c}>{tr(c)}</option>)}
          </Select>
        </label>
        <label className="block"><Label>{tr('IPA')}</Label><Input value={f.pronunciation} maxLength={80} onChange={(e) => set('pronunciation', e.target.value)} /></label>
      </div>
      {err && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{err}</p>}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>{tr('Cancel')}</Button>
        <Button loading={busy} onClick={() => void save()}>{tr('Save')}</Button>
      </div>
    </div>
  )
}

function ImportExportSheet({ open, onClose, words, onImported }: { open: boolean; onClose: () => void; words: Vocab[]; onImported: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Record<string, string>[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const pick = async (file: File) => {
    setErr(null)
    try {
      const parsed = parseCsv(await file.text()).filter((r) => r.german && r.english)
      if (!parsed.length) return setErr(tr('No rows with "german" and "english" columns found.'))
      if (parsed.length > 500) return setErr(tr('Max 500 rows per import — split the file.'))
      setRows(parsed)
    } catch {
      setErr(tr('Could not read that file.'))
    }
  }

  const doImport = async () => {
    if (!rows) return
    setBusy(true)
    try {
      const res = await api.importWords(rows)
      toast({ title: tr('Imported {0} words', res.inserted), body: res.skipped ? tr('{0} skipped (duplicates, invalid or over the daily limit)', res.skipped) : undefined, tone: 'success' })
      setRows(null)
      onImported()
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={() => { setRows(null); setErr(null); onClose() }} title={tr('Import & export')}>
      <div className="space-y-3 pb-2">
        <Link to="/vocabulary/fixes" className="block"><Button block variant="secondary" icon={<BookOpen className="size-5" />}>{tr('Check words for mistakes')}</Button></Link>
        <Button block variant="secondary" icon={<Download className="size-5" />} disabled={!words.length} onClick={() => { download(`wortduell-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(words)); toast({ title: tr('Exported {0} words', words.length), tone: 'success' }) }}>{tr('Export CSV ({0})', words.length)}</Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = '' }} />
        <Button block variant="secondary" icon={<Upload className="size-5" />} onClick={() => fileRef.current?.click()}>{tr('Import CSV…')}</Button>
        <p className="text-sm font-semibold text-ink-soft">{tr('Columns:')}{' '}<code>{tr('german, english, word_type, article, plural, example_de, example_en, category, level, pronunciation')}</code>{tr('. Imported words count toward your daily 5 and give no XP. Duplicates and words over the limit are skipped.')}</p>
        {rows && (
          <div className="rounded-2xl bg-brand-soft p-4">
            <p className="font-extrabold">{tr('{0} rows ready', rows.length)}</p>
            <p className="text-sm font-semibold text-ink-soft">e.g. {rows.slice(0, 3).map((r) => r.german).join(', ')}</p>
            <Button block className="mt-3" loading={busy} onClick={() => void doImport()}>{tr('Import {0} words', rows.length)}</Button>
          </div>
        )}
        {err && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{err}</p>}
      </div>
    </Sheet>
  )
}
