import { tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Languages, Pin, PinOff, Plus, Search, Trash2, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { supabase, errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { lookup } from '../lib/translate'
import { speak } from '../lib/tts'
import { toast } from '../stores/ui'
import { formatDate } from '../lib/text'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Field'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'
import type { Note, NoteColor } from '../lib/types'
import { GenderWord } from '../components/ui/GenderWord'

const COLORS: Record<NoteColor, string> = {
  yellow: 'bg-[#fff4c2] text-[#4a3b00] dark:bg-[#4a3f12] dark:text-[#fff2c0]',
  blue: 'bg-[#dcecff] text-[#0f2f57] dark:bg-[#1b3556] dark:text-[#dcecff]',
  green: 'bg-[#dbf5e4] text-[#0f3d22] dark:bg-[#17402a] dark:text-[#d6f5e0]',
  pink: 'bg-[#ffe0ec] text-[#5a1430] dark:bg-[#4d1c31] dark:text-[#ffe0ec]',
  purple: 'bg-[#ece3ff] text-[#2e1866] dark:bg-[#33255a] dark:text-[#ece3ff]',
}
const SWATCH: Record<NoteColor, string> = { yellow: '#f5c518', blue: '#3d8bfd', green: '#2fb867', pink: '#ee5f95', purple: '#8b6cf0' }

interface WordNote {
  vocab_id: string
  note: string
  vocabulary: { german: string; english: string; article: string | null } | null
}

type Draft = { id?: string; word: string; meaning: string; body: string; color: NoteColor }
const EMPTY: Draft = { word: '', meaning: '', body: '', color: 'yellow' }

export default function Notes() {
  const notes = useAsync(() => api.notes(), [])
  // notes written on the word cards in the vocabulary list
  const wordNotes = useAsync(async () => {
    const { data, error } = await supabase.from('user_word_state').select('vocab_id, note, vocabulary(german, english, article)').not('note', 'is', null)
    if (error) throw error
    return (data as unknown as WordNote[]).filter((w) => w.note?.trim() && w.vocabulary)
  }, [])
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const all = notes.data ?? []
    if (!needle) return all
    return all.filter((n) => [n.word, n.meaning, n.body].some((x) => x?.toLowerCase().includes(needle)))
  }, [notes.data, q])
  const words = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const all = wordNotes.data ?? []
    if (!needle) return all
    return all.filter((w) => [w.vocabulary?.german, w.vocabulary?.english, w.note].some((x) => x?.toLowerCase().includes(needle)))
  }, [wordNotes.data, q])

  if (notes.loading && !notes.data) return <PageSkeleton />
  if (notes.error && !notes.data) return <ErrorState message={notes.error} onRetry={() => void notes.reload()} />

  const save = async () => {
    if (!draft || !draft.word.trim()) return
    setSaving(true)
    try {
      const patch = { word: draft.word.trim(), meaning: draft.meaning.trim() || null, body: draft.body.trim() || null, color: draft.color }
      const saved = draft.id ? await api.updateNote(draft.id, patch) : await api.addNote(patch)
      notes.setData((all) => [saved, ...(all ?? []).filter((n) => n.id !== saved.id)].sort(order))
      setDraft(null)
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const togglePin = async (n: Note) => {
    try {
      const saved = await api.updateNote(n.id, { pinned: !n.pinned })
      notes.setData((all) => (all ?? []).map((x) => (x.id === saved.id ? saved : x)).sort(order))
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    }
  }

  const remove = async (n: Note) => {
    if (!window.confirm(tr('Delete the note “{0}”?', n.word))) return
    try {
      await api.deleteNote(n.id)
      notes.setData((all) => (all ?? []).filter((x) => x.id !== n.id))
      setDraft(null)
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    }
  }

  const suggestMeaning = async () => {
    if (!draft?.word.trim()) return
    const [hit] = await lookup(draft.word, 'de-en')
    if (hit) setDraft((d) => d && { ...d, word: d.word.trim() === hit.german && hit.article ? `${hit.article} ${hit.german}` : d.word, meaning: hit.english })
    else toast({ title: tr('Not in the dictionary') })
  }

  const total = (notes.data?.length ?? 0) + (wordNotes.data?.length ?? 0)

  return (
    <div>
      <PageHeader
        title={tr('Notes')}
        subtitle={tr('Important words to remember')}
        back
        right={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setDraft({ ...EMPTY })}>{tr('New')}</Button>}
      />

      {total > 0 && (
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search notes…')} className="pl-10" />
        </div>
      )}

      {!total ? (
        <Card>
          <EmptyState
            icon="📝"
            title={tr('No notes yet')}
            body={tr('Write down words you want to remember: tricky articles, mnemonics, example sentences.')}
            action={<Button icon={<Plus className="size-5" />} onClick={() => setDraft({ ...EMPTY })}>{tr('Add your first note')}</Button>}
          />
        </Card>
      ) : (
        <>
          {list.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {list.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setDraft({ id: n.id, word: n.word, meaning: n.meaning ?? '', body: n.body ?? '', color: n.color })}
                  className={clsx('relative rounded-[var(--radius-card)] p-4 text-left shadow-card transition active:scale-[0.99]', COLORS[n.color])}
                >
                  {n.pinned && <Pin className="absolute right-3 top-3 size-4 rotate-45 opacity-70" />}
                  <div className="pr-6 font-display text-xl font-extrabold leading-tight" lang="de">{n.word}</div>
                  {n.meaning && <div className="mt-0.5 font-bold opacity-80">{n.meaning}</div>}
                  {n.body && <p className="mt-2 whitespace-pre-line text-sm font-semibold opacity-90">{n.body}</p>}
                  <div className="mt-3 text-[11px] font-bold opacity-60">{formatDate(n.updated_at, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                </button>
              ))}
            </div>
          )}
          {q && !list.length && !words.length && <Card><EmptyState icon="🔎" title={tr('No matching notes')} /></Card>}

          {words.length > 0 && (
            <>
              <SectionTitle action={<Link to="/vocabulary" className="text-sm font-extrabold text-brand">{tr('All words')}</Link>}>
                {tr('Notes on your words')}
              </SectionTitle>
              <Card className="divide-y divide-line !p-0">
                {words.map((w) => (
                  <div key={w.vocab_id} className="flex items-start gap-3 px-4 py-3">
                    <button onClick={() => speak(`${w.vocabulary!.article ?? ''} ${w.vocabulary!.german}`.trim())} className="mt-0.5 text-brand" aria-label={tr('Listen')}>
                      <Volume2 className="size-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="font-extrabold"><GenderWord article={w.vocabulary!.article} german={w.vocabulary!.german} /> <span className="font-semibold text-ink-soft">· {w.vocabulary!.english}</span></div>
                      <div className="mt-0.5 whitespace-pre-line text-sm font-semibold text-ink-soft">📝 {w.note}</div>
                    </div>
                  </div>
                ))}
              </Card>
            </>
          )}
        </>
      )}

      <Link to="/translate" className="mt-6 flex items-center justify-center gap-2 text-sm font-extrabold text-brand">
        <Languages className="size-4" /> {tr('Look up a word in the translator')}
      </Link>

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? tr('Edit note') : tr('New note')}>
        {draft && (
          <form
            className="space-y-4 pb-4"
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            <label className="block">
              <Label hint={`${draft.word.length}/120`}>{tr('Word')}</Label>
              <Input autoFocus={!draft.id} value={draft.word} maxLength={120} lang="de" placeholder={tr('e.g. die Rechnung')} onChange={(e) => setDraft({ ...draft, word: e.target.value })} />
            </label>
            <label className="block">
              <Label hint={<button type="button" onClick={() => void suggestMeaning()} className="text-brand">{tr('Look up')}</button>}>{tr('Meaning')}</Label>
              <Input value={draft.meaning} maxLength={300} placeholder={tr('e.g. the bill')} onChange={(e) => setDraft({ ...draft, meaning: e.target.value })} />
            </label>
            <label className="block">
              <Label hint={`${draft.body.length}/2000`}>{tr('Note')}</Label>
              <Textarea value={draft.body} maxLength={2000} rows={4} placeholder={tr('Mnemonics, context, anything…')} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </label>
            <div>
              <Label>{tr('Colour')}</Label>
              <div className="flex gap-3 px-1">
                {(Object.keys(SWATCH) as NoteColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDraft({ ...draft, color: c })}
                    className={clsx('size-9 rounded-full ring-offset-2 ring-offset-elev transition', draft.color === c && 'ring-4 ring-brand')}
                    style={{ background: SWATCH[c] }}
                    aria-label={c}
                    aria-pressed={draft.color === c}
                  />
                ))}
              </div>
            </div>
            <Button type="submit" block size="lg" loading={saving} disabled={!draft.word.trim()}>{tr('Save note')}</Button>
            {draft.id && (() => {
              const n = notes.data?.find((x) => x.id === draft.id)
              return n ? (
                <div className="flex gap-2">
                  <Button type="button" block variant="secondary" icon={n.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />} onClick={() => void togglePin(n).then(() => setDraft(null))}>
                    {n.pinned ? tr('Unpin') : tr('Pin to top')}
                  </Button>
                  <Button type="button" block variant="ghost" className="text-bad" icon={<Trash2 className="size-4" />} onClick={() => void remove(n)}>{tr('Delete')}</Button>
                </div>
              ) : null
            })()}
          </form>
        )}
      </Sheet>
    </div>
  )
}

const order = (a: Note, b: Note) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at)
