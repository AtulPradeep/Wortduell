import { tr } from '../lib/i18n'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Flag, Heart, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { speak } from '../lib/tts'
import { articleColor, nounColor, withArticle } from '../lib/text'
import { recordAnswer, recordLearned } from '../lib/learnStats'
import { haptic } from '../lib/haptics'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { SwipeCard, type Grade } from '../components/flashcards/SwipeCard'
import { ProgressBar } from '../components/ui/Progress'
import { Button, IconButton } from '../components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { Confetti } from '../components/ui/Confetti'
import type { Level, Vocab } from '../lib/types'
import { fitText } from '../lib/fitText'
import { flaggedIds, gradeLocal, pickFlaggedDeck, pickLocalDeck, toggleFlag } from '../lib/localProgress'

type Mode = 'de_en' | 'en_de' | 'article' | 'fill_blank' | 'listen' | 'sentence'
type Scope = 'due' | 'difficult' | 'favourites' | 'new' | 'all'

const MODES: Mode[] = ['de_en', 'en_de', 'article', 'fill_blank', 'listen', 'sentence']
const SCOPES: Scope[] = ['due', 'difficult', 'favourites', 'new', 'all']
const MODE_TITLE: Record<Mode, string> = {
  de_en: tr('German → English'),
  en_de: tr('English → German'),
  article: tr('Der, die, das?'),
  fill_blank: tr('Missing word'),
  listen: tr('Listen & identify'),
  sentence: tr('Sentence completion'),
}
const SCOPE_TITLE: Record<Scope, string> = { due: tr('Due today'), difficult: tr('Difficult words'), favourites: tr('Favourites'), new: tr('New words'), all: tr('All words') }

const SESSION_SIZE = 20

function containsWord(v: Vocab) {
  return !!v.example_de && v.example_de.toLowerCase().includes(v.german.toLowerCase())
}

function eligible(mode: Mode, v: Vocab) {
  switch (mode) {
    case 'article':
      return v.word_type === 'noun' && !!v.article
    case 'fill_blank':
      return containsWord(v)
    case 'sentence': {
      const n = v.example_de?.trim().split(/\s+/).length ?? 0
      return containsWord(v) && n >= 3 && n <= 10
    }
    default:
      return true
  }
}

function blank(v: Vocab) {
  const re = new RegExp(v.german.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  return (v.example_de ?? '').replace(re, '_____')
}

export default function Flashcards() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const me = useAuth((s) => s.me)
  const modeParam = params.get('mode') as Mode
  const scopeParam = params.get('scope') as Scope
  const mode: Mode = MODES.includes(modeParam) ? modeParam : 'de_en'
  const scope: Scope = SCOPES.includes(scopeParam) ? scopeParam : 'due'
  const [round, setRound] = useState(0)
  // source=common: built-in learning words (local progress only, no DB, no XP, never in the duel)
  const common = params.get('source') === 'common'
  const level = params.get('level') as Level | 'all' | null
  const cat = params.get('cat')
  const flaggedOnly = common && params.get('flagged') === '1'

  const deck = useAsync(async () => {
    if (common) {
      const { COMMON_WORDS } = await import('../content/common')
      const pool = COMMON_WORDS.filter((v) => (!level || level === 'all' || v.level === level) && (!cat || v.category === cat) && eligible(mode, v))
      return flaggedOnly ? pickFlaggedDeck(pool, SESSION_SIZE) : pickLocalDeck(pool, SESSION_SIZE)
    }
    const needsFilter = mode === 'article' || mode === 'fill_blank' || mode === 'sentence'
    const words = await api.reviewQueue(needsFilter ? 200 : SESSION_SIZE, scope)
    return words.filter((v) => eligible(mode, v)).slice(0, SESSION_SIZE)
  }, [mode, scope, round, common, level, cat, flaggedOnly])

  const [queue, setQueue] = useState<Vocab[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [requeued, setRequeued] = useState<Set<string>>(new Set())
  const [results, setResults] = useState({ known: 0, practise: 0, reviews: 0 })
  const [flags, setFlags] = useState<Record<string, { fav: boolean; diff: boolean }>>({})
  const [guess, setGuess] = useState<string | null>(null)

  useEffect(() => {
    if (!deck.data) return
    setQueue(deck.data)
    setIndex(0)
    setFlipped(false)
    setRequeued(new Set())
    setResults({ known: 0, practise: 0, reviews: 0 })
    setGuess(null)
    const local = flaggedIds()
    setFlags(Object.fromEntries(deck.data.map((v) => [v.id, { fav: !!v.state?.is_favourite, diff: common ? local.has(v.id) : !!v.state?.is_difficult }])))
  }, [deck.data, common])

  const card = queue[index]
  const finished = !!deck.data && queue.length > 0 && index >= queue.length

  // auto-play in listen mode
  useEffect(() => {
    if (mode === 'listen' && card && !flipped) {
      const t = setTimeout(() => speak(withArticle(card)), 300)
      return () => clearTimeout(t)
    }
  }, [mode, card, flipped])

  const onGrade = useCallback(
    (grade: Grade) => {
      if (!card) return
      recordAnswer(grade > 0)
      if (grade > 0) recordLearned(card.id)
      if (common) gradeLocal(card.id, grade)
      else {
        api.recordReview(card.id, grade).catch((e) => toast({ title: tr('Review not saved'), body: errorMessage(e), tone: 'error' }))
        if (mode === 'listen') api.logActivity('listening', grade > 0).catch(() => {})
      }
      setResults((r) => ({ known: r.known + (grade > 0 ? 1 : 0), practise: r.practise + (grade === 0 ? 1 : 0), reviews: r.reviews + 1 }))
      if (grade === 0 && !requeued.has(card.id)) {
        setQueue((q) => [...q, card])
        setRequeued((s) => new Set(s).add(card.id))
      }
      setFlipped(false)
      setGuess(null)
      setIndex((i) => i + 1)
    },
    [card, mode, requeued, common],
  )

  const toggleCardFlag = async (kind: 'fav' | 'diff') => {
    if (!card || !me) return
    if (common) {
      const on = toggleFlag(card.id)
      haptic('tap')
      setFlags((f) => ({ ...f, [card.id]: { fav: false, diff: on } }))
      return
    }
    const prev = flags[card.id] ?? { fav: false, diff: false }
    const next = { ...prev, [kind]: !prev[kind] }
    setFlags((f) => ({ ...f, [card.id]: next }))
    haptic('tap')
    try {
      await api.setWordFlags(card.id, me.id, kind === 'fav' ? { is_favourite: next.fav } : { is_difficult: next.diff })
    } catch (e) {
      setFlags((f) => ({ ...f, [card.id]: prev }))
      toast({ title: tr('Could not save'), body: errorMessage(e), tone: 'error' })
    }
  }

  const close = () => navigate('/learn')
  const subtitleBase = flaggedOnly ? tr('Flagged words') : common ? tr('Common words{0}{1}', cat ? ` · ${cat}` : '', level && level !== 'all' ? ` · ${level}` : '') : SCOPE_TITLE[scope]

  // ------------------------------------------------------------ states
  if (deck.loading) {
    return (
      <Shell onClose={close} title={MODE_TITLE[mode]} subtitle={subtitleBase}>
        <Skeleton className="mt-4 h-[55dvh] w-full rounded-[2rem]" />
        <Skeleton className="mt-5 h-14 w-full" />
      </Shell>
    )
  }
  if (deck.error) {
    return (
      <Shell onClose={close} title={MODE_TITLE[mode]}>
        <ErrorState message={deck.error} onRetry={() => void deck.reload()} />
      </Shell>
    )
  }
  if (!queue.length) {
    return (
      <Shell onClose={close} title={MODE_TITLE[mode]} subtitle={subtitleBase}>
        <EmptyState
          icon={!common && scope === 'due' ? '🎉' : '📭'}
          title={flaggedOnly ? tr('No flagged words here') : common ? tr('Nothing to practise here') : scope === 'due' ? tr('Nothing due right now') : tr('No words yet')}
          body={
            flaggedOnly
              ? tr('Tap the flag on a common word to keep it here.')
              : common
              ? tr('Try another level or topic.')
              : scope === 'due'
              ? tr('Your revision queue is clear. Learn some new words instead?')
              : mode === 'article'
                ? tr('Article mode needs nouns. Add a few in the vocabulary tab.')
                : tr('Revision only uses words added by players. Add some in the Words tab!')
          }
          action={
            <div className="flex flex-col gap-2">
              {!common && scope !== 'new' && (
                <Button onClick={() => navigate(`/learn/flashcards?mode=${mode}&scope=new`, { replace: true })}>{tr('Learn new words')}</Button>
              )}
              <Button variant="secondary" onClick={close}>{tr('Back to Learn')}</Button>
            </div>
          }
        />
      </Shell>
    )
  }
  if (finished) {
    const great = results.known >= results.practise
    return (
      <Shell onClose={close} title={tr('Session complete')}>
        {great && <Confetti count={60} />}
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-6 text-center">
          <div className="text-7xl">{great ? '🏆' : '💪'}</div>
          <h2 className="mt-3 font-display text-3xl font-extrabold">{great ? tr('Ausgezeichnet!') : tr('Weiter so!')}</h2>
          <p className="mt-1 font-semibold text-ink-soft">{tr('{0} reviews in this session', results.reviews)}</p>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <Stat label={tr('Known')} value={results.known} cls="bg-good-soft text-good" />
            <Stat label={tr('Practise')} value={results.practise} cls="bg-bad-soft text-bad" />
            {common ? (
              <Stat label={tr('Seen')} value={results.reviews} cls="bg-brand-soft text-brand" />
            ) : (
              <Stat label={tr('XP')} value={`+${Math.min(results.reviews, 50)}`} cls="bg-gold-soft text-gold" />
            )}
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-faint">
            {common ? tr('Learning only — common words never count towards scores or the duel.') : tr('Review XP is capped at 50 per day.')}
          </p>
          <div className="mt-8 space-y-3">
            <Button block size="lg" onClick={() => setRound((r) => r + 1)}>{tr('Another round')}</Button>
            <Button block size="lg" variant="secondary" onClick={close}>{tr('Back to Learn')}</Button>
          </div>
        </motion.div>
      </Shell>
    )
  }

  const f = flags[card.id] ?? { fav: false, diff: false }

  return (
    <Shell
      onClose={close}
      title={MODE_TITLE[mode]}
      subtitle={`${Math.min(index + 1, queue.length)} / ${queue.length}`}
      progress={index / queue.length}
      right={
        common ? (
          <IconButton label={f.diff ? tr('Unflag word') : tr('Flag word')} onClick={() => void toggleCardFlag('diff')} className={f.diff ? 'text-flame' : ''}>
            <Flag className="size-6" fill={f.diff ? 'currentColor' : 'none'} />
          </IconButton>
        ) : <div className="flex">
          <IconButton label={f.fav ? tr('Remove favourite') : tr('Add to favourites')} onClick={() => void toggleCardFlag('fav')} className={f.fav ? 'text-p2' : ''}>
            <Heart className="size-6" fill={f.fav ? 'currentColor' : 'none'} />
          </IconButton>
          <IconButton label={f.diff ? tr('Unmark difficult') : tr('Mark as difficult')} onClick={() => void toggleCardFlag('diff')} className={f.diff ? 'text-flame' : ''}>
            <Flag className="size-6" fill={f.diff ? 'currentColor' : 'none'} />
          </IconButton>
        </div>
      }
    >
        <SwipeCard
          key={`${card.id}-${index}`}
          flipped={flipped}
          onFlip={() => setFlipped((v) => !v)}
          onGrade={onGrade}
          front={<Front v={card} mode={mode} guess={guess} onGuess={(a) => { setGuess(a); haptic(a === card.article ? 'success' : 'error'); setFlipped(true) }} />}
          back={<Back v={card} mode={mode} guess={guess} />}
        />
    </Shell>
  )
}

// ------------------------------------------------------------ layout
function Shell({ children, onClose, title, subtitle, progress, right }: {
  children: React.ReactNode
  onClose: () => void
  title: string
  subtitle?: string
  progress?: number
  right?: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col pb-safe pt-safe">
      <div className="flex items-center gap-2">
        <IconButton label={tr('Close')} onClick={onClose} className="-ml-2">
          <X className="size-7" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-extrabold">{title}</div>
          {subtitle && <div className="text-xs font-bold text-ink-soft tabular">{subtitle}</div>}
        </div>
        {right}
      </div>
      {progress !== undefined && <ProgressBar value={progress} className="mt-2" />}
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </div>
  )
}

function Stat({ label, value, cls }: { label: string; value: number | string; cls: string }) {
  return (
    <div className={clsx('rounded-2xl p-3', cls)}>
      <div className="font-display text-3xl font-extrabold tabular">{value}</div>
      <div className="text-xs font-extrabold uppercase tracking-wide">{label}</div>
    </div>
  )
}

function SpeakButton({ text, size = 'md' }: { text: string; size?: 'md' | 'lg' }) {
  return (
    <motion.button
      data-noflip
      whileTap={{ scale: 0.9 }}
      onClick={() => speak(text)}
      aria-label={tr('Play pronunciation')}
      className={clsx('grid shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand', size === 'lg' ? 'size-28 rounded-[2rem] brand-gradient text-white shadow-pop' : 'size-12')}
    >
      <Volume2 className={size === 'lg' ? 'size-12' : 'size-6'} />
    </motion.button>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto pt-4 text-center text-xs font-extrabold uppercase tracking-wider text-ink-faint">{children}</div>
}

// ------------------------------------------------------------ faces
function Front({ v, mode, guess, onGuess }: { v: Vocab; mode: Mode; guess: string | null; onGuess: (a: string) => void }) {
  const full = withArticle(v)
  switch (mode) {
    case 'en_de':
      return (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr(v.word_type)}</div>
          <div lang="en" className={clsx('word-fit mt-2 w-full font-display font-extrabold leading-tight', fitText(v.english, 'lg'))}>{v.english}</div>
          <Hint>{tr('How do you say this in German?')}</Hint>
        </div>
      )
    case 'article':
      return (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div lang="de" className={clsx('word-fit w-full font-display font-extrabold leading-tight', fitText(v.german, 'hero'))}>{v.german}</div>
          <div lang="en" className="word-fit mt-2 w-full font-semibold text-ink-soft">{v.english}</div>
          <div className="mt-8 grid w-full grid-cols-3 gap-3">
            {(['der', 'die', 'das'] as const).map((a) => (
              <button
                key={a}
                data-noflip
                onClick={() => onGuess(a)}
                disabled={!!guess}
                className={clsx('h-16 rounded-2xl border-2 border-line bg-elev text-2xl font-extrabold shadow-[0_3px_0_0_var(--line)] active:translate-y-[3px] active:shadow-none', articleColor[a])}
              >
                {a}
              </button>
            ))}
          </div>
          <Hint>{tr('Pick the article')}</Hint>
        </div>
      )
    case 'fill_blank':
      return (
        <div className="flex flex-1 flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr('Fill the gap')}</div>
          <div lang="de" className={clsx('word-fit mt-3 font-display font-extrabold leading-snug', fitText(blank(v), 'md'))}>{blank(v)}</div>
          {v.example_en && <div className="mt-3 font-semibold text-ink-soft">{v.example_en}</div>}
          <Hint>{tr('Which word is missing?')}</Hint>
        </div>
      )
    case 'listen':
      return (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <SpeakButton text={full} size="lg" />
          <div className="mt-6 font-bold text-ink-soft">{tr('Listen — what\'s the word?')}</div>
          <Hint>{tr('Tap the card to reveal')}</Hint>
        </div>
      )
    case 'sentence':
      return (
        <div className="flex flex-1 flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr('Say it in German')}</div>
          <div className={clsx('word-fit mt-3 font-display font-extrabold leading-snug', fitText(v.example_en ?? blank(v), 'md'))}>{v.example_en ?? blank(v)}</div>
          <div className="mt-4 rounded-2xl bg-sunken p-3 font-bold text-ink-soft">{tr('Use:')}{' '}<span lang="en" className="word-fit text-ink">{v.english}</span>
          </div>
          <Hint>{tr('Think of the full sentence, then flip')}</Hint>
        </div>
      )
    default:
      return (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr(v.word_type)}</div>
          <div lang="de" className={clsx('word-fit mt-2 w-full font-display font-extrabold leading-tight', fitText(v.german, 'hero'))}>
            {v.article && <span className={clsx('mr-2', articleColor[v.article])}>{v.article}</span>}
            <span className={nounColor[v.article ?? '']}>{v.german}</span>
          </div>
          {v.pronunciation && <div className="mt-2 font-semibold text-ink-faint">/{v.pronunciation.replace(/^\/|\/$/g, '')}/</div>}
          <div className="mt-6">
            <SpeakButton text={full} />
          </div>
          <Hint>{tr('What does it mean?')}</Hint>
        </div>
      )
  }
}

function Back({ v, mode, guess }: { v: Vocab; mode: Mode; guess: string | null }) {
  const full = withArticle(v)
  const highlighted = useMemo(() => {
    if (!v.example_de) return null
    const i = v.example_de.toLowerCase().indexOf(v.german.toLowerCase())
    if (i < 0) return v.example_de
    return (
      <>
        {v.example_de.slice(0, i)}
        <mark className="rounded bg-gold-soft px-0.5 text-ink">{v.example_de.slice(i, i + v.german.length)}</mark>
        {v.example_de.slice(i + v.german.length)}
      </>
    )
  }, [v])

  return (
    <div className="flex flex-1 flex-col">
      {mode === 'article' && guess && (
        <div className={clsx('mb-3 rounded-2xl px-3 py-2 text-center font-extrabold', guess === v.article ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
          {guess === v.article ? tr('Richtig! {0} {1}', v.article, v.german) : tr('Not "{0}" — it\'s {1}', guess, v.article)}
        </div>
      )}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div lang="de" className={clsx('word-fit font-display font-extrabold leading-tight', fitText(v.german, 'lg'))}>
            {v.article && <span className={clsx('mr-2', articleColor[v.article])}>{v.article}</span>}
            <span className={nounColor[v.article ?? '']}>{v.german}</span>
          </div>
          {v.pronunciation && <div className="font-semibold text-ink-faint">/{v.pronunciation.replace(/^\/|\/$/g, '')}/</div>}
        </div>
        <SpeakButton text={full} />
      </div>
      <div lang="en" className={clsx('word-fit mt-3 font-extrabold text-brand', v.english.length > 60 ? 'text-lg' : v.english.length > 30 ? 'text-xl' : 'text-2xl')}>{v.english}</div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
        <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{tr(v.word_type)}</span>
        <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{v.level}</span>
        <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{tr(v.category)}</span>
        {v.plural && <span className="rounded-full bg-sunken px-2.5 py-1 text-ink-soft">{tr('Pl. die {0}', v.plural)}</span>}
      </div>
      {v.example_de && (
        <button data-noflip onClick={() => speak(v.example_de!)} className="mt-4 rounded-2xl bg-sunken p-3 text-left">
          <div className="flex items-start gap-2 font-bold">
            <Volume2 className="mt-0.5 size-4 shrink-0 text-brand" />
            <span lang="de" className="word-fit">{highlighted}</span>
          </div>
          {v.example_en && <div lang="en" className="word-fit mt-1 pl-6 text-sm font-semibold text-ink-soft">{v.example_en}</div>}
        </button>
      )}
      {v.state?.note && <div className="word-fit mt-3 rounded-2xl bg-gold-soft p-3 text-sm font-semibold">📝 {v.state.note}</div>}
      {v.contributor_name && <div className="mt-auto pt-3 text-xs font-bold text-ink-faint">{tr('Added by {0}', v.contributor_name)}</div>}
    </div>
  )
}
