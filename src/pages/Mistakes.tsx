import { locale, tr } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Eye, EyeOff, Trash2, Undo2, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { clearMistakes, removeMistake, restoreMistake, SOURCE_LABEL, useMistakes, type Mistake, type MistakeSource } from '../lib/mistakes'
import { speak } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Chip } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

const PAGE = 30

function when(iso: string) {
  const d = new Date(iso)
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  if (days < 1) return tr('Today')
  if (days < 2) return tr('Yesterday')
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

export default function Mistakes() {
  const all = useMistakes()
  const [source, setSource] = useState<MistakeSource | 'all'>('all')
  const [hide, setHide] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [removed, setRemoved] = useState<Mistake | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (!removed) return
    const t = setTimeout(() => setRemoved(null), 4500)
    return () => clearTimeout(t)
  }, [removed])

  const sources = (Object.keys(SOURCE_LABEL) as MistakeSource[]).map((s) => ({ s, n: all.filter((m) => m.source === s).length })).filter((x) => x.n > 0)
  const list = source === 'all' ? all : all.filter((m) => m.source === source)

  const learned = (m: Mistake) => {
    haptic('success')
    removeMistake(m.id)
    setRemoved(m)
  }

  return (
    <div>
      <PageHeader
        title={tr('My mistakes')}
        subtitle={all.length ? tr('{0} to revise', all.length) : tr('Wrong answers from the whole app land here')}
        back
        right={
          all.length > 0 ? (
            <button onClick={() => setHide((h) => !h)} aria-label={hide ? tr('Show answers') : tr('Hide answers')} className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
              {hide ? <EyeOff className="size-6" /> : <Eye className="size-6" />}
            </button>
          ) : undefined
        }
      />

      {!all.length ? (
        <EmptyState
          icon="📒"
          title={tr('No mistakes saved')}
          body={tr('When you answer wrong in the Academy, grammar, sentences, word practice, the daily duel or a challenge, the question is saved here so you can revise it.')}
        />
      ) : (
        <>
          <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
            <Chip active={source === 'all'} onClick={() => { setSource('all'); setLimit(PAGE) }}>{tr('All')} · {all.length}</Chip>
            {sources.map(({ s, n }) => (
              <Chip key={s} active={source === s} onClick={() => { setSource(s); setLimit(PAGE) }}>
                {SOURCE_LABEL[s].icon} {tr(SOURCE_LABEL[s].label)} · {n}
              </Chip>
            ))}
          </div>

          <button onClick={() => setHide((h) => !h)} className={clsx('mb-3 flex w-full items-center gap-2 rounded-2xl px-4 py-2.5 text-left text-sm font-extrabold', hide ? 'bg-brand-soft text-brand' : 'bg-sunken text-ink-soft')}>
            {hide ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {hide ? tr('Test mode: answers hidden — tap a card to reveal') : tr('Tip: hide the answers to test yourself')}
          </button>

          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {list.slice(0, limit).map((m) => (
                <MistakeCard key={m.id} m={m} hide={hide} onLearned={() => learned(m)} />
              ))}
            </AnimatePresence>
          </div>

          {list.length > limit && (
            <Button block variant="secondary" className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>{tr('Show more ({0} left)', list.length - limit)}</Button>
          )}

          <div className="mt-8 text-center">
            {confirmClear ? (
              <div className="flex gap-2">
                <Button block variant="secondary" onClick={() => setConfirmClear(false)}>{tr('Cancel')}</Button>
                <Button block variant="danger" onClick={() => { clearMistakes(source === 'all' ? undefined : source); setConfirmClear(false) }}>
                  {tr('Remove {0}', list.length)}
                </Button>
              </div>
            ) : (
              <button onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-faint">
                <Trash2 className="size-4" />
                {source === 'all' ? tr('Remove all mistakes') : tr('Remove all in “{0}”', tr(SOURCE_LABEL[source].label))}
              </button>
            )}
            <p className="mt-2 text-xs font-semibold text-ink-faint">{tr('Saved to your account, on all your devices.')}</p>
          </div>
        </>
      )}

      <AnimatePresence>
        {removed && (
          <motion.div
            key={removed.id}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed inset-x-4 bottom-[calc(6rem+max(env(safe-area-inset-bottom),var(--badge,0px)))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-bg shadow-card lg:bottom-6"
          >
            <Check className="size-5 shrink-0 text-good" />
            <span className="flex-1 text-sm font-extrabold">{tr('Removed — nice, you learned it!')}</span>
            <button onClick={() => { restoreMistake(removed); setRemoved(null) }} className="flex items-center gap-1 text-sm font-extrabold text-brand">
              <Undo2 className="size-4" />{tr('Undo')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function MistakeCard({ m, hide, onLearned }: { m: Mistake; hide: boolean; onLearned: () => void }) {
  const [shown, setShown] = useState(false)
  const covered = hide && !shown
  const src = SOURCE_LABEL[m.source]
  const parts = m.question.split('___')
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 80, height: 0, marginTop: 0 }}>
      <Card className="!p-4" onClick={() => covered && setShown(true)}>
        <div className="flex items-center gap-2 text-xs font-extrabold text-ink-faint">
          <span className="shrink-0 whitespace-nowrap">{src.icon} {tr(src.label)}</span>
          {m.context && <span className="min-w-0 truncate">· {m.context}</span>}
          <span className="ml-auto shrink-0">{m.count > 1 ? `${tr('{0}× wrong', m.count)} · ` : ''}{when(m.at)}</span>
        </div>

        <p className="mt-2 font-display text-lg font-extrabold leading-snug">
          {parts.map((p, k) => (
            <span key={k}>
              {p}
              {k < parts.length - 1 && <span className="mx-1 inline-block min-w-10 border-b-4 border-brand px-1 text-center text-transparent">___</span>}
            </span>
          ))}
        </p>
        {m.options && m.options.length > 0 && (
          <ul className="mt-1 space-y-0.5 text-sm font-semibold text-ink-soft">
            {m.options.map((o) => <li key={o}>• {o}</li>)}
          </ul>
        )}

        {covered ? (
          <div className="mt-3 rounded-2xl border-2 border-dashed border-line p-3 text-center text-sm font-extrabold text-ink-faint">{tr('Think of the answer, then tap to check')}</div>
        ) : (
          <>
            <div className="mt-3 rounded-2xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">
              {tr('Your answer:')} <span className="line-through decoration-2">{m.given || '—'}</span>
            </div>
            <button onClick={(e) => { e.stopPropagation(); speak(m.tts ?? m.correct) }} className="mt-2 flex w-full items-start gap-2 rounded-2xl bg-good-soft px-3 py-2 text-left font-extrabold text-good">
              <span className="flex-1">✓ {m.correct}</span>
              <Volume2 className="mt-0.5 size-4 shrink-0" />
            </button>
            {m.why && <p className="mt-2 text-sm font-semibold text-ink-soft">{m.why}</p>}
          </>
        )}

        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="secondary" icon={<Check className="size-4" />} onClick={(e) => { e.stopPropagation(); onLearned() }}>
            {tr('Learned it')}
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}
