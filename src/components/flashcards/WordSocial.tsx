import { tr } from '../../lib/i18n'
import { useEffect, useState } from 'react'
import { Flag, Lightbulb, Pencil, ThumbsUp } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../../lib/api'
import { errorMessage } from '../../lib/supabase'
import { haptic } from '../../lib/haptics'
import { toast } from '../../stores/ui'
import type { ReportTarget, Vocab, WordSocial as Social } from '../../lib/types'
import { Button } from '../ui/Button'
import { Textarea } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { ReportSheet } from '../safety/ReportSheet'
import { SuggestFixForm } from '../words/SuggestFixForm'
import { checkWord, corrected, draftOf, issueText } from '../../lib/wordCheck'
import { useDictionary } from '../../lib/dictionary'

const REACTIONS = [
  { emoji: '😂', label: tr('Funny') },
  { emoji: '🔥', label: tr('Great word') },
  { emoji: '🤯', label: tr('Mind blown') },
  { emoji: '🙋', label: tr('I knew this!') },
]

/** Reactions, memory hints and reporting for one card. Hidden when the server has no social features. */
export function WordSocial({ word, isMine }: { word: Vocab; isMine: boolean }) {
  const [s, setS] = useState<Social | null>(null)
  const [open, setOpen] = useState(false)
  const [report, setReport] = useState<ReportTarget | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [fixing, setFixing] = useState(false)

  useEffect(() => {
    let gone = false
    api.wordSocial(word.id).then((d) => {
      if (gone) return
      setS(d)
      setText(d.hints.find((h) => h.mine)?.body ?? '')
    }, () => {})
    return () => {
      gone = true
    }
  }, [word.id])

  const run = async (fn: () => Promise<Social>) => {
    if (busy) return false
    setBusy(true)
    try {
      setS(await fn())
      return true
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!s) return <div className="h-12" />
  const best = s.hints[0]
  return (
    <>
      <div className="flex justify-center gap-2">
        {REACTIONS.map((r) => {
          const on = s.mine.includes(r.emoji)
          return (
            <button
              key={r.emoji}
              aria-label={r.label}
              title={r.label}
              aria-pressed={on}
              onClick={() => {
                haptic('tap')
                void run(() => api.toggleReaction(word.id, r.emoji))
              }}
              className={clsx('flex h-12 min-w-12 items-center justify-center gap-1 rounded-2xl px-2 text-xl', on ? 'bg-brand-soft ring-2 ring-brand' : 'bg-elev ring-1 ring-line')}
            >
              {r.emoji}
              {!!s.reactions[r.emoji] && <span className="text-sm font-extrabold tabular">{s.reactions[r.emoji]}</span>}
            </button>
          )
        })}
        <button aria-label={tr('Memory hints')} onClick={() => setOpen(true)} className="flex h-12 min-w-12 items-center justify-center gap-1 rounded-2xl bg-elev px-2 text-gold ring-1 ring-line">
          <Lightbulb className="size-5" />
          {s.hints.length > 0 && <span className="text-sm font-extrabold tabular text-ink">{s.hints.length}</span>}
        </button>
      </div>
      {best && <p className="mt-2 line-clamp-2 px-2 text-center text-sm font-semibold text-ink-soft">💡 {best.body}</p>}

      <ReportSheet target={report} onClose={() => setReport(null)} />
      <Sheet open={open} onClose={() => { setOpen(false); setFixing(false) }} title={fixing ? tr('Suggest a fix') : tr('Memory hints')}>
        {fixing ? (
          <FixForm word={word} onDone={() => setFixing(false)} />
        ) : (
        <div className="space-y-3 pb-4">
          {s.hints.length === 0 && <p className="font-semibold text-ink-soft">{tr('No hints yet. How do you remember this word?')}</p>}
          {s.hints.map((h) => (
            <div key={h.id} className="flex items-center gap-3 rounded-2xl bg-sunken p-3">
              <div className="min-w-0 flex-1">
                <div className="break-words font-bold">{h.body}</div>
                <div className="text-xs font-semibold text-ink-faint">{tr('by {0}', h.mine ? 'you' : h.author)}</div>
              </div>
              <button
                disabled={h.mine || busy}
                aria-label={tr('Vote for this hint')}
                aria-pressed={h.voted}
                onClick={() => void run(() => api.toggleHintVote(h.id))}
                className={clsx('flex h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2 font-extrabold', h.voted ? 'bg-brand text-white' : 'bg-elev text-ink-soft')}
              >
                <ThumbsUp className="size-4" /> {h.votes}
              </button>
              {!h.mine && (
                <button aria-label={tr('Report')} onClick={() => { setOpen(false); setReport({ kind: 'hint', ref: h.id }) }} className="grid size-9 shrink-0 place-items-center text-ink-faint">
                  <Flag className="size-4" />
                </button>
              )}
            </div>
          ))}
          <Textarea value={text} maxLength={140} onChange={(e) => setText(e.target.value)} placeholder={tr('Your trick to remember it…')} aria-label={tr('Your hint')} />
          <Button
            block
            loading={busy}
            disabled={text.trim().length === 1 || text.trim() === (s.hints.find((h) => h.mine)?.body ?? '')}
            onClick={async () => {
              if (await run(() => api.saveHint(word.id, text))) toast({ title: text.trim() ? tr('Hint saved') : tr('Hint removed'), tone: 'success' })
            }}
          >
            {text.trim() || !s.hints.some((h) => h.mine) ? tr('Save my hint') : tr('Remove my hint')}
          </Button>
          {!isMine && (
            <Button block variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setFixing(true)}>{tr('Suggest a fix (spelling, article…)')}</Button>
          )}
          {!isMine && (
            <Button block variant="ghost" disabled={s.reported || busy} icon={<Flag className="size-4" />} onClick={() => void run(() => api.reportWord(word.id))}>
              {s.reported ? tr('Reported. Thanks!') : tr('Report word (misspelled or unfair)')}
            </Button>
          )}
        </div>
        )}
      </Sheet>
    </>
  )
}

function FixForm({ word, onDone }: { word: Vocab; onDone: () => void }) {
  useDictionary([word.german])
  const issues = checkWord(word)
  return (
    <SuggestFixForm
      word={word}
      prefill={issues.length ? draftOf(corrected(word, issues)) : undefined}
      hint={issues.map(issueText).join(' ') || undefined}
      onCancel={onDone}
      onSent={onDone}
    />
  )
}
