import { tr } from '../../lib/i18n'
import { useState } from 'react'
import clsx from 'clsx'
import { BookOpen } from 'lucide-react'
import { api } from '../../lib/api'
import { errorMessage } from '../../lib/supabase'
import { haptic } from '../../lib/haptics'
import { articleColor } from '../../lib/text'
import { toast } from '../../stores/ui'
import type { Article, Vocab } from '../../lib/types'
import { draftOf, type FixDraft } from '../../lib/wordCheck'
import { Button } from '../ui/Button'
import { Input, Label, Textarea } from '../ui/Field'

/** Suggest a correction for someone else's word. The person who added it gets a notification and decides. */
export function SuggestFixForm({ word, prefill, hint, onCancel, onSent }: {
  word: Vocab
  prefill?: FixDraft
  hint?: string // e.g. what the dictionary check found
  onCancel: () => void
  onSent: () => void
}) {
  const [f, setF] = useState<FixDraft>(prefill ?? draftOf(word))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const isNoun = word.word_type === 'noun'
  const set = <K extends keyof FixDraft>(k: K, v: FixDraft[K]) => {
    setF((x) => ({ ...x, [k]: v }))
    setErr(null)
  }
  const unchanged =
    f.german.trim() === word.german && f.english.trim() === word.english &&
    (!isNoun || (f.article === word.article && f.plural.trim() === (word.plural ?? '')))

  const send = async () => {
    if (!f.german.trim() || !f.english.trim()) return setErr(tr('German and English are required.'))
    setBusy(true)
    try {
      await api.suggestWordFix(word.id, {
        german: f.german.trim(), english: f.english.trim(),
        article: isNoun ? f.article : null, plural: isNoun ? f.plural.trim() || null : null, note: note.trim() || null,
      })
      haptic('success')
      toast({ title: tr('Fix sent'), body: tr('{0} will be asked to accept it.', word.contributor_name ?? tr('The person who added it')), tone: 'success' })
      onSent()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 pb-2">
      <p className="text-sm font-semibold text-ink-soft">{tr('Correct what is wrong. The person who added “{0}” decides whether to accept it.', word.german)}</p>
      {hint && (
        <p className="flex items-start gap-2 rounded-2xl bg-gold-soft px-3 py-2 text-sm font-bold"><BookOpen className="mt-0.5 size-4 shrink-0" />{hint}</p>
      )}
      <label className="block"><Label>{tr('German')}</Label><Input lang="de" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={f.german} maxLength={80} onChange={(e) => set('german', e.target.value)} /></label>
      {isNoun && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {(['der', 'die', 'das'] as Article[]).map((a) => (
              <button type="button" key={a} aria-pressed={f.article === a} onClick={() => set('article', a)} className={clsx('h-12 rounded-2xl border-2 text-lg font-extrabold', f.article === a ? 'border-brand bg-brand-soft' : 'border-line', articleColor[a])}>{a}</button>
            ))}
          </div>
          <label className="block"><Label>{tr('Plural')}</Label><Input lang="de" autoCapitalize="off" value={f.plural} maxLength={80} onChange={(e) => set('plural', e.target.value)} /></label>
        </>
      )}
      <label className="block"><Label>{tr('English')}</Label><Input value={f.english} maxLength={160} onChange={(e) => set('english', e.target.value)} /></label>
      <label className="block"><Label hint={tr('optional')}>{tr('Why? (e.g. a source)')}</Label><Textarea value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={tr('Fußball is masculine: der Ball.')} /></label>
      {err && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{err}</p>}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>{tr('Cancel')}</Button>
        <Button loading={busy} disabled={unchanged} onClick={() => void send()}>{tr('Send fix')}</Button>
      </div>
    </div>
  )
}
