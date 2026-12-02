import { tr } from '../../lib/i18n'
import { useState } from 'react'
import { Check } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../../lib/api'
import { errorMessage } from '../../lib/supabase'
import { toast } from '../../stores/ui'
import { Button } from '../ui/Button'
import { Input } from '../ui/Field'

const QUICK = [tr('I knew it! 😤'), tr('Typo! 🙈'), tr('Too fast ⚡'), tr('Never heard of it 🤷'), tr('Good one 👏')]

export interface WrongAnswer {
  position: number
  prompt: string
  given: string
  correct: string
  message: string | null
}

/** End-of-quiz list of your wrong answers, each with an optional message for your friends. */
export function WrongMessages({ kind, refId, items }: { kind: 'duel' | 'challenge'; refId: string; items: WrongAnswer[] }) {
  if (!items.length) return null
  return (
    <section className="w-full text-left">
      <h2 className="px-1 font-display text-lg font-extrabold">{tr('What happened here?')}</h2>
      <p className="mb-3 px-1 text-sm font-semibold text-ink-soft">{tr('Leave a message on the ones you missed. Your friends will see it.')}</p>
      <div className="space-y-3">
        {items.map((it) => (
          <WrongRow key={it.position} kind={kind} refId={refId} item={it} />
        ))}
      </div>
    </section>
  )
}

function WrongRow({ kind, refId, item }: { kind: 'duel' | 'challenge'; refId: string; item: WrongAnswer }) {
  const [saved, setSaved] = useState(item.message ?? '')
  const [text, setText] = useState(item.message && !QUICK.includes(item.message) ? item.message : '')
  const [busy, setBusy] = useState(false)

  const save = async (message: string) => {
    if (busy) return
    setBusy(true)
    try {
      await api.setAnswerMessage(kind, refId, item.position, message)
      setSaved(message)
    } catch (e) {
      toast({ title: tr('Could not save message'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl bg-elev p-4 shadow-card ring-1 ring-line/60">
      <div className="break-words font-bold">{item.prompt}</div>
      <div className="mt-1 break-words text-sm font-bold text-bad">✗ {item.given || tr('No answer')}</div>
      <div className="break-words text-sm font-bold text-good">✓ {item.correct}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK.map((m) => (
          <button
            key={m}
            disabled={busy}
            aria-pressed={saved === m}
            onClick={() => void save(saved === m ? '' : m)}
            className={clsx('h-10 rounded-full px-3 text-sm font-bold', saved === m ? 'bg-brand text-white' : 'bg-sunken text-ink-soft')}
          >
            {m}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) void save(text.trim())
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} placeholder={tr('Or write your own…')} aria-label={tr('Your message')} />
        <Button type="submit" variant="secondary" loading={busy} disabled={!text.trim() || saved === text.trim()} aria-label={tr('Save message')}>
          <Check className="size-5" />
        </Button>
      </form>
      {saved && <p className="mt-2 text-xs font-bold text-good">{tr('Saved: “{0}”', saved)}</p>}
    </div>
  )
}
