import { tr } from '../lib/i18n'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { Check, Send, Zap } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { toast } from '../stores/ui'
import type { CustomQType, CustomQuestion } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Input, Label, Select, Textarea } from '../components/ui/Field'
import { Segmented } from '../components/ui/Segmented'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

const TYPES: { value: CustomQType; label: string }[] = [
  { value: 'choice', label: tr('Multiple choice') },
  { value: 'fill_typed', label: tr('Fill in the blank') },
  { value: 'true_false', label: tr('True or false') },
  { value: 'open', label: tr('Open question') },
  { value: 'sentence_order', label: tr('Put the words in order') },
]
const PLACEHOLDER: Record<CustomQType, string> = {
  choice: tr('What is the capital of Austria?'),
  fill_typed: tr('Ich ___ nach Hause.'),
  true_false: tr('“Das Mädchen” is neuter.'),
  open: tr('How do you say “cucumber” in German?'),
  sentence_order: tr('I am very happy today.'),
}

interface Draft {
  qtype: CustomQType
  prompt: string
  answer: string
  hint: string
  options: string[]
  /** index of the correct option (multiple choice) */
  correct: number
}
const empty = (): Draft => ({ qtype: 'choice', prompt: '', answer: '', hint: '', options: ['', '', '', ''], correct: 0 })
const clean = (s: string) => s.trim().replace(/\s+/g, ' ')

/** First problem with a question, or null when it is ready to send. */
function problem(d: Draft): string | null {
  if (!clean(d.prompt)) return tr('write a question')
  if (d.qtype === 'choice') {
    const filled = d.options.map(clean).filter(Boolean)
    if (filled.length < 2) return tr('add at least 2 options')
    if (new Set(filled).size !== filled.length) return tr('options must be different')
    if (!clean(d.options[d.correct])) return tr('mark the correct option')
    return null
  }
  if (d.qtype === 'fill_typed' && !/_{2,}/.test(d.prompt)) return tr('mark the gap with ___')
  if (!clean(d.answer)) return tr('add the correct answer')
  if (d.qtype === 'sentence_order') {
    const n = clean(d.answer).split(' ').length
    if (n < 3 || n > 12) return tr('the sentence needs 3 to 12 words')
  }
  return null
}

function toQuestion(d: Draft): CustomQuestion {
  const base = { qtype: d.qtype, prompt: d.prompt.trim(), hint: d.hint.trim() || undefined }
  if (d.qtype === 'choice') return { ...base, options: d.options.map(clean).filter(Boolean), answer: clean(d.options[d.correct]) }
  return { ...base, answer: clean(d.answer) }
}

export default function ChallengeCreate() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const friends = useAsync(() => api.friends(), [])
  const [to, setTo] = useState(params.get('to') ?? '')
  const [kind, setKind] = useState<'custom' | 'live'>('custom')
  const [title, setTitle] = useState('')
  const [drafts, setDrafts] = useState<Draft[]>(() => Array.from({ length: 5 }, empty))
  const [busy, setBusy] = useState(false)

  if (friends.loading && !friends.data) return <PageSkeleton />
  if (friends.error && !friends.data) return <ErrorState message={friends.error} onRetry={() => void friends.reload()} />
  const list = friends.data?.friends ?? []
  const target = list.find((f) => f.id === to)
  const firstBad = drafts.findIndex((d) => problem(d))

  const set = (i: number, patch: Partial<Draft>) => setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  const send = async () => {
    if (!target || busy) return
    if (kind === 'custom' && firstBad >= 0) {
      toast({ title: tr('Question {0}: {1}', firstBad + 1, problem(drafts[firstBad])), tone: 'error' })
      document.getElementById(`q-${firstBad}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    setBusy(true)
    try {
      const id = kind === 'live' ? await api.createLiveChallenge(target.id) : await api.createCustomChallenge(target.id, title, drafts.map(toQuestion))
      toast({ title: tr('Challenge sent to {0}', target.display_name), tone: 'success' })
      navigate(`/challenges/${id}`, { replace: true })
    } catch (e) {
      toast({ title: tr('Could not send challenge'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-safe">
      <PageHeader back="/challenges" title={tr('New challenge')} />
      {list.length === 0 ? (
        <EmptyState icon="👥" title={tr('No friends yet')} body={tr('Add a friend first, then challenge them.')} action={<Button onClick={() => navigate('/friends')}>{tr('Find friends')}</Button>} />
      ) : (
        <>
          <SectionTitle>{tr('Who?')}</SectionTitle>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
            {list.map((f) => (
              <button
                key={f.id}
                onClick={() => setTo(f.id)}
                aria-pressed={to === f.id}
                className={clsx('flex w-24 shrink-0 flex-col items-center gap-1 rounded-2xl p-3 ring-2', to === f.id ? 'bg-brand-soft ring-brand' : 'bg-elev ring-line')}
              >
                <Avatar emoji={f.avatar_emoji} tone="p2" />
                <span className="w-full truncate text-center text-sm font-extrabold">{f.display_name}</span>
              </button>
            ))}
          </div>

          <SectionTitle>{tr('What?')}</SectionTitle>
          <Segmented value={kind} onChange={setKind} options={[{ value: 'custom', label: tr('🎯 My exam') }, { value: 'live', label: tr('⚡ Live duel') }]} />

          {kind === 'live' ? (
            <Card className="mt-4 font-semibold text-ink-soft">{tr('You and your friend get the same 5 questions from everyone\'s words, at the same moment. You see each other\'s progress live. The invite lasts 48 hours, the duel starts when you both have it open, and the winner gets 10 XP (up to 30 a day).')}</Card>
          ) : (
            <>
              <p className="mt-3 px-1 text-sm font-semibold text-ink-soft">{tr('Your friend needs at least 3 of 5 to beat you. No XP, just glory.')}</p>
              <label className="mt-4 block">
                <Label hint={`${title.length}/60`}>{tr('Title (optional)')}</Label>
                <Input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={tr('Think you know German?')} />
              </label>
              {drafts.map((d, i) => (
                <QuestionEditor key={i} index={i} d={d} set={(p) => set(i, p)} />
              ))}
            </>
          )}

          <Button block size="lg" className="mb-4 mt-6" disabled={!target} loading={busy} icon={kind === 'live' ? <Zap className="size-5" /> : <Send className="size-5" />} onClick={() => void send()}>
            {target ? tr('Challenge {0}', target.display_name) : tr('Pick a friend first')}
          </Button>
        </>
      )}
    </div>
  )
}

function QuestionEditor({ index, d, set }: { index: number; d: Draft; set: (p: Partial<Draft>) => void }) {
  const ready = !problem(d)
  return (
    <div id={`q-${index}`} className="scroll-mt-24">
      <Card className="mt-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold">{tr('Question {0}', index + 1)}</h3>
          {ready && (
            <span className="grid size-7 place-items-center rounded-full bg-good text-white" aria-label={tr('Ready')}>
              <Check className="size-4" strokeWidth={3} />
            </span>
          )}
        </div>
        <Select value={d.qtype} aria-label={tr('Type of question {0}', index + 1)} onChange={(e) => set({ qtype: e.target.value as CustomQType, answer: '' })}>
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </Select>
        <label className="block">
          <Label hint={d.qtype === 'fill_typed' ? tr('use ___ for the gap') : undefined}>{d.qtype === 'sentence_order' ? tr('Clue or translation') : tr('Question')}</Label>
          <Textarea value={d.prompt} maxLength={200} onChange={(e) => set({ prompt: e.target.value })} placeholder={PLACEHOLDER[d.qtype]} />
        </label>

        {d.qtype === 'choice' && (
          <div>
            <Label hint={tr('tap ✓ on the right one')}>{tr('Options (2–4)')}</Label>
            <div className="space-y-2">
              {d.options.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={o} maxLength={80} placeholder={tr('Option {0}{1}', i + 1, i > 1 ? ' (optional)' : '')} aria-label={tr('Option {0}', i + 1)} onChange={(e) => set({ options: d.options.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <button
                    type="button"
                    onClick={() => set({ correct: i })}
                    aria-label={tr('Option {0} is correct', i + 1)}
                    aria-pressed={d.correct === i}
                    className={clsx('grid size-12 shrink-0 place-items-center rounded-2xl', d.correct === i ? 'bg-good text-white' : 'bg-sunken text-ink-faint')}
                  >
                    <Check className="size-5" strokeWidth={3} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {d.qtype === 'true_false' && (
          <Segmented value={d.answer || 'none'} onChange={(v) => set({ answer: v })} options={[{ value: 'True', label: tr('True') }, { value: 'False', label: tr('False') }]} />
        )}
        {(d.qtype === 'fill_typed' || d.qtype === 'open' || d.qtype === 'sentence_order') && (
          <label className="block">
            <Label hint={d.qtype === 'sentence_order' ? tr('3 to 12 words') : tr('several? separate with ;')}>{d.qtype === 'sentence_order' ? tr('Correct sentence') : tr('Correct answer')}</Label>
            <Input value={d.answer} maxLength={120} onChange={(e) => set({ answer: e.target.value })} placeholder={d.qtype === 'fill_typed' ? tr('gehe; laufe') : d.qtype === 'open' ? tr('die Gurke') : tr('Ich bin heute sehr glücklich')} />
          </label>
        )}
        <label className="block">
          <Label>{tr('Hint (optional)')}</Label>
          <Input value={d.hint} maxLength={120} onChange={(e) => set({ hint: e.target.value })} />
        </label>
      </Card>
    </div>
  )
}
