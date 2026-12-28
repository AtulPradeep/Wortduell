import { locale, tr, trServer } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, BookMarked, Brain, Check, ChevronRight, Ear, Flag, Gamepad2, Languages, MessagesSquare, Mic, NotebookPen, Puzzle, Sparkles, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { speak } from '../lib/tts'
import { articleColor, nounColor } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { errorMessage } from '../lib/supabase'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Chip } from '../components/ui/Segmented'
import { Ring, ProgressBar } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import type { DailyChallenge, Level } from '../lib/types'
import { COMMON_CATEGORIES, COMMON_WORDS, commonWordOfTheDay } from '../content/common'
import { flaggedIds, localStats } from '../lib/localProgress'
import { MISSED_TASK_PENALTY } from '../lib/levels'
import { AcademyCard } from '../components/academy/AcademyCard'
import { useMistakes } from '../lib/mistakes'

const CAT_ICON: Record<string, string> = {
  people: '👪', body: '🫀', home: '🏠', clothing: '👕', food: '🍎', shopping: '🛒', city: '🏙️', travel: '✈️',
  nature: '🌳', animals: '🐾', work: '💼', school: '🎓', tech: '📱', time: '⏰', abstract: '💡', feelings: '💛',
  leisure: '🎨', 'more nouns': '📦', verbs: '🏃', adjectives: '🎨', adverbs: '⏩', 'function words': '🔗', phrases: '💬', numbers: '🔢',
}
const COMMON_MODES = [
  { mode: 'de_en', label: tr('DE → EN') },
  { mode: 'en_de', label: tr('EN → DE') },
  { mode: 'article', label: 'der/die/das' },
  { mode: 'listen', label: tr('Listen') },
] as const

export const FLASHCARD_MODES = [
  { mode: 'de_en', title: tr('German → English'), icon: '🇩🇪', desc: tr('Classic recall') },
  { mode: 'en_de', title: tr('English → German'), icon: '🇬🇧', desc: tr('Active recall') },
  { mode: 'article', title: tr('Der, die, das?'), icon: '🎯', desc: tr('Article guessing') },
  { mode: 'fill_blank', title: tr('Missing word'), icon: '🧩', desc: tr('Fill the gap') },
  { mode: 'listen', title: tr('Listen & identify'), icon: '🎧', desc: tr('Train your ear') },
  { mode: 'sentence', title: tr('Sentence completion'), icon: '✍️', desc: tr('Words in context') },
] as const

const SCOPES = [
  { value: 'due', label: tr('Due') },
  { value: 'new', label: tr('New') },
  { value: 'difficult', label: tr('Difficult') },
  { value: 'favourites', label: tr('Favourites') },
  { value: 'all', label: tr('All') },
] as const

type Scope = (typeof SCOPES)[number]['value']

export default function Learn() {
  const prefs = useAuth((s) => s.prefs)
  const navigate = useNavigate()
  const [scope, setScope] = useState<Scope>('due')

  // word of the day comes from the built-in bank (same for both players each day)
  const wotd = { data: commonWordOfTheDay(), loading: false, error: null as string | null, reload: async () => {} }
  const due = useAsync(() => api.reviewQueue(100, 'due'), [])
  const [commonLevel, setCommonLevel] = useState<Level | 'all'>(prefs?.learning_level && ['A1', 'A2', 'B1', 'B2', 'C1'].includes(prefs.learning_level) ? prefs.learning_level : 'A1')
  const [commonMode, setCommonMode] = useState<(typeof COMMON_MODES)[number]['mode']>('de_en')
  const flaggedCount = useMemo(() => {
    const ids = flaggedIds()
    return COMMON_WORDS.filter((w) => ids.has(w.id)).length
  }, [])
  const [allTopics, setAllTopics] = useState(false)
  const catStats = useMemo(() => {
    const pool = COMMON_WORDS.filter((w) => commonLevel === 'all' || w.level === commonLevel)
    return COMMON_CATEGORIES.map((cat) => {
      const words = pool.filter((w) => w.category === cat && (commonMode !== 'article' || !!w.article))
      return { cat, ...localStats(words) }
    }).filter((c) => c.total > 0)
  }, [commonLevel, commonMode])
  const challenges = useAsync(() => api.challenges(), [])

  const dueCount = due.data?.filter((v) => v.state).length ?? 0
  const newCount = due.data?.filter((v) => !v.state).length ?? 0

  return (
    <div>
      <PageHeader title={tr('Learn')} subtitle={tr('Your level: {0} · change it in Settings', prefs?.learning_level ?? 'A1')} />

      {/* Word of the day */}
      {wotd.loading ? (
        <Skeleton className="h-48 w-full rounded-[1.5rem]" />
      ) : wotd.error ? (
        <ErrorState message={wotd.error} onRetry={() => void wotd.reload()} />
      ) : wotd.data ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mesh relative overflow-hidden rounded-[var(--radius-card)] p-5 shadow-card ring-1 ring-line/60">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand">
            <Sparkles className="size-4" />{' '}{tr('Word of the day')}<span className="ml-auto rounded-full bg-elev/70 px-2 py-0.5 text-ink-soft">{wotd.data.level}</span>
          </div>
          <div className="mt-3 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-display text-4xl font-extrabold leading-tight break-words">
                {wotd.data.article && <span className={clsx('mr-2', articleColor[wotd.data.article])}>{wotd.data.article}</span>}
                <span className={nounColor[wotd.data.article ?? '']}>{wotd.data.german}</span>
              </div>
              {wotd.data.pronunciation && <div className="mt-1 font-semibold text-ink-faint">/{wotd.data.pronunciation.replace(/^\/|\/$/g, '')}/</div>}
              <div className="mt-1 text-lg font-bold text-ink-soft">{wotd.data.english}</div>
            </div>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => speak(wotd.data!.article ? `${wotd.data!.article} ${wotd.data!.german}` : wotd.data!.german)}
              className="grid size-14 shrink-0 place-items-center rounded-2xl bg-elev text-brand shadow-card"
              aria-label={tr('Pronounce word of the day')}
            >
              <Volume2 className="size-7" />
            </motion.button>
          </div>
          {wotd.data.plural && <div className="mt-2 text-sm font-bold text-ink-soft">{tr('Plural: die {0}', wotd.data.plural)}</div>}
          {wotd.data.example_de && (
            <button onClick={() => speak(wotd.data!.example_de!)} className="mt-3 block w-full rounded-2xl bg-elev/70 p-3 text-left">
              <div className="font-bold">„{wotd.data.example_de}“</div>
              {wotd.data.example_en && <div className="text-sm font-semibold text-ink-soft">{wotd.data.example_en}</div>}
            </button>
          )}
        </motion.div>
      ) : (
        <EmptyState icon="📭" title={tr('No word of the day yet')} body={tr('Add some vocabulary first.')} />
      )}

      {/* Revision CTA */}
      <Card className="mt-4 flex items-center gap-4">
        {due.loading ? (
          <Skeleton className="size-[72px] rounded-full" />
        ) : (
          <Ring value={dueCount} max={Math.max(dueCount, 20)} size={72} tone="brand">
            <span className="font-display text-xl font-extrabold tabular">{dueCount}</span>
          </Ring>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg font-extrabold">{tr('Daily revision')}</div>
          <div className="text-sm font-semibold text-ink-soft">
            {due.error
              ? tr('Could not load your queue')
              : dueCount + newCount === 0
                ? tr('Only your own words — add some first')
                : tr('{0} due · {1} not yet studied', dueCount, newCount)}
          </div>
        </div>
        {dueCount + newCount === 0 && !due.loading ? (
          <Button size="md" variant="secondary" onClick={() => navigate('/vocabulary/add')}>{tr('Add')}</Button>
        ) : (
          <Button size="md" icon={<ArrowRight className="size-5" />} onClick={() => navigate(`/learn/flashcards?mode=de_en&scope=${dueCount ? 'due' : 'new'}`)} disabled={due.loading}>
            {dueCount ? tr('Start') : tr('Learn')}
          </Button>
        )}
      </Card>

      {/* Everything answered wrong, to revise */}
      <MistakesLink />

      {/* Progress dashboard */}
      <Link to="/progress" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-good-soft text-2xl">📈</div>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">{tr('Progress')}</div>
            <div className="truncate text-sm font-semibold text-ink-soft">{tr('Words per week, weakest grammar topics')}</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      {/* Grammar Academy (from level 3) */}
      <AcademyCard />

      {/* Daily challenges */}
      <SectionTitle>{tr('Daily challenges')}</SectionTitle>
      {challenges.loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : challenges.error ? (
        <ErrorState message={challenges.error} onRetry={() => void challenges.reload()} />
      ) : !challenges.data?.length ? (
        <p className="px-1 text-sm font-semibold text-ink-soft">{tr('No challenges today.')}</p>
      ) : (
        <div className="space-y-2">
          <TaskPenaltyReminder tasks={challenges.data} />
          {challenges.data.map((c) => (
            <ChallengeRow key={c.key} c={c} onClaimed={() => void challenges.reload({ silent: true })} />
          ))}
        </div>
      )}

      {/* Flashcard modes */}
      <SectionTitle>{tr('Your words · flashcards')}</SectionTitle>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {SCOPES.map((s) => (
          <Chip key={s.value} active={scope === s.value} onClick={() => setScope(s.value)}>
            {s.label}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {FLASHCARD_MODES.map((m, i) => (
          <motion.div key={m.mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03 } }}>
            <Link to={`/learn/flashcards?mode=${m.mode}&scope=${scope}`} className="block h-full">
              <Card interactive className="h-full">
                <div className="text-3xl">{m.icon}</div>
                <div className="mt-2 font-extrabold leading-tight">{m.title}</div>
                <div className="text-xs font-semibold text-ink-soft">{m.desc}</div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* Flagged words */}
      <SectionTitle>{tr('🚩 Flagged words')}</SectionTitle>
      <Card className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{tr('{0} common {1}', flaggedCount, flaggedCount === 1 ? 'word' : 'words')}</div>
          <div className="text-sm font-semibold text-ink-soft">{flaggedCount ? tr('They also come back more often in your decks') : tr('Tap the flag on a common word to keep it here')}</div>
        </div>
        {flaggedCount > 0 && (
          <Button size="sm" onClick={() => navigate('/learn/flashcards?source=common&flagged=1&mode=de_en')}>{tr('Practise')}</Button>
        )}
      </Card>

      {/* Built-in common words: learning only */}
      <SectionTitle action={<Link to="/learn/words" className="text-sm font-extrabold text-brand">{tr('Browse all')}</Link>}>{tr('Common German words')}</SectionTitle>
      <p className="-mt-1 mb-3 px-1 text-xs font-bold text-ink-faint">{tr('{0} built-in words · learning only, never in the duel or scores · progress syncs across your devices', COMMON_WORDS.length.toLocaleString(locale))}</p>
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {(['A1', 'A2', 'B1', 'B2', 'C1', 'all'] as const).map((l) => (
          <Chip key={l} active={commonLevel === l} onClick={() => setCommonLevel(l)}>
            {l === 'all' ? tr('All levels') : l}
          </Chip>
        ))}
      </div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {COMMON_MODES.map((m) => (
          <Chip key={m.mode} active={commonMode === m.mode} onClick={() => setCommonMode(m.mode)}>
            {m.label}
          </Chip>
        ))}
      </div>
      <Link to={`/learn/flashcards?source=common&mode=${commonMode}&level=${commonLevel}`} className="mb-3 block">
        <Card interactive className="flex items-center gap-3 bg-brand-soft">
          <span className="text-2xl">🃏</span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">{tr('All topics')} · {commonLevel === 'all' ? tr('All levels') : commonLevel}</div>
            <div className="text-sm font-semibold text-ink-soft">{tr('{0} flashcards, 20 per round', catStats.reduce((n, c) => n + c.total, 0).toLocaleString(locale))}</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(allTopics ? catStats : catStats.slice(0, 6)).map((c) => (
          <Link key={c.cat} to={`/learn/flashcards?source=common&mode=${commonMode}&level=${commonLevel}&cat=${encodeURIComponent(c.cat)}`} className="block">
            <Card interactive className="h-full !p-3">
              <div className="flex items-center justify-between">
                <span className="text-2xl">{CAT_ICON[c.cat] ?? '📘'}</span>
                {c.due > 0 && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand">{tr('{0} due', c.due)}</span>}
              </div>
              <div className="mt-1 font-extrabold capitalize leading-tight">{tr(c.cat)}</div>
              <div className="text-xs font-semibold text-ink-soft tabular">{tr('{0}/{1} seen', c.seen, c.total)}</div>
              <ProgressBar value={c.seen} max={c.total} tone="good" height="h-1.5" className="mt-1.5" />
            </Card>
          </Link>
        ))}
      </div>
      {catStats.length > 6 && (
        <Button className="mt-3" variant="secondary" block onClick={() => setAllTopics((v) => !v)}>
          {allTopics ? tr('Show fewer topics') : tr('Show all {0} topics', catStats.length)}
        </Button>
      )}
      <Link to="/learn/words" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-flame">
            <BookMarked className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">{tr('Dictionary')}</div>
            <div className="truncate text-sm font-semibold text-ink-soft">{tr('Search & listen to all built-in words')}</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      {/* Practice */}
      <SectionTitle>{tr('Practice')}</SectionTitle>
      <div className="space-y-3">
        <PracticeLink to="/learn/flashcards?mode=de_en&scope=difficult" icon={<Flag className="size-6" />} tone="bg-bad-soft text-bad" title={tr('Difficult words')} desc={tr('Your words you often get wrong')} />
        <PracticeLink to="/learn/grammar" icon={<Brain className="size-6" />} tone="bg-brand-soft text-brand" title={tr('Grammar challenges')} desc={tr('Articles, cases, word order, Konjunktiv…')} />
        <PracticeLink to="/learn/sentences" icon={<Puzzle className="size-6" />} tone="bg-p1-soft text-p1" title={tr('Sentence builder')} desc={tr('Build German sentences from English')} />
        <PracticeLink to="/learn/speaking" icon={<Mic className="size-6" />} tone="bg-p2-soft text-p2" title={tr('Speaking practice')} desc={tr('Read aloud and check your pronunciation')} />
        <PracticeLink to="/learn/talk" icon={<MessagesSquare className="size-6" />} tone="bg-gold-soft text-flame" title={tr('Talk time')} desc={tr('Answer questions & role-play real situations')} />
        <PracticeLink to="/learn/flashcards?mode=listen&scope=all" icon={<Ear className="size-6" />} tone="bg-good-soft text-good" title={tr('Listening drill')} desc={tr('Hear your words, recognise them')} />
      </div>

      {/* Tools */}
      <SectionTitle>{tr('Tools')}</SectionTitle>
      <div className="space-y-3">
        <PracticeLink to="/translate" icon={<Languages className="size-6" />} tone="bg-brand-soft text-brand" title={tr('Translator')} desc={tr('German ⇄ English dictionary, offline')} />
        <PracticeLink to="/notes" icon={<NotebookPen className="size-6" />} tone="bg-gold-soft text-gold" title={tr('Notes')} desc={tr('Important words to remember')} />
      </div>

      {/* Optional games */}
      <SectionTitle>{tr('Games')}</SectionTitle>
      <div className="space-y-3">
        <PracticeLink to="/learn/games" icon={<Gamepad2 className="size-6" />} tone="bg-p1-soft text-p1" title={tr('Word games')} desc={tr('Seven games — win for up to 100 XP a day')} />
      </div>
    </div>
  )
}

/** Shown when opening Learn: which daily tasks are still open and what they cost after midnight. */
function TaskPenaltyReminder({ tasks }: { tasks: DailyChallenge[] }) {
  const open = tasks.filter((c) => (c.penalty ?? 0) > 0 && c.progress < c.target)
  const penalty = tasks.find((c) => (c.penalty ?? 0) > 0)?.penalty ?? MISSED_TASK_PENALTY
  if (!open.length) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-good-soft px-4 py-3 text-sm font-bold text-good">
        <span className="text-xl">✅</span>
        <span>{tr('All daily tasks done — no XP lost tonight.')}</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-sm font-bold text-bad">
      <span className="text-xl">⏰</span>
      <span>
        {tr('{0} open — finish before midnight or lose {1} XP ({2} XP each). Listening and speaking are free.', open.length === 1 ? tr('1 task') : tr('{0} tasks', open.length), open.length * penalty, penalty)}
      </span>
    </div>
  )
}

function MistakesLink() {
  const n = useMistakes().length
  return (
    <Link to="/mistakes" className="mt-4 block">
      <Card interactive className="flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-bad-soft text-2xl">📒</div>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{tr('My mistakes')}</div>
          <div className="truncate text-sm font-semibold text-ink-soft">{n ? tr('{0} questions to revise', n) : tr('Wrong answers from the whole app land here')}</div>
        </div>
        {n > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-bad px-2 text-sm font-extrabold text-white">{n}</span>}
        <ChevronRight className="size-5 text-ink-faint" />
      </Card>
    </Link>
  )
}

function PracticeLink({ to, icon, tone, title, desc }: { to: string; icon: React.ReactNode; tone: string; title: string; desc: string }) {
  return (
    <Link to={to} className="block">
      <Card interactive className="flex items-center gap-3">
        <div className={clsx('grid size-12 shrink-0 place-items-center rounded-2xl', tone)}>{icon}</div>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{title}</div>
          <div className="truncate text-sm font-semibold text-ink-soft">{desc}</div>
        </div>
        <ChevronRight className="size-5 text-ink-faint" />
      </Card>
    </Link>
  )
}

function ChallengeRow({ c, onClaimed }: { c: DailyChallenge; onClaimed: () => void }) {
  const [claiming, setClaiming] = useState(false)
  const complete = c.progress >= c.target
  const claim = async () => {
    setClaiming(true)
    try {
      const xp = await api.claimChallenge(c.key)
      toast({ title: tr('+{0} XP', xp), body: `${c.icon} ${trServer(c.title)}`, tone: 'xp' })
      onClaimed()
    } catch (e) {
      toast({ title: tr('Could not claim'), body: errorMessage(e), tone: 'error' })
    } finally {
      setClaiming(false)
    }
  }
  return (
    <Card className={clsx('flex items-center gap-3 py-3', c.claimed && 'opacity-70')}>
      <div className="text-2xl">{c.icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-extrabold">{trServer(c.title)}</span>
          <span className="shrink-0 text-xs font-extrabold">
            <span className="text-gold">{tr('+{0} XP', c.xp_reward)}</span>
            {!complete && (c.penalty ?? 0) > 0 && <span className="ml-1.5 text-bad">{tr('−{0} if missed', c.penalty)}</span>}
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <ProgressBar value={c.progress} max={c.target} tone={complete ? 'good' : 'brand'} height="h-2" />
          <span className="shrink-0 text-xs font-bold tabular text-ink-soft">
            {c.progress}/{c.target}
          </span>
        </div>
      </div>
      {c.claimed ? (
        <div className="grid size-10 place-items-center rounded-full bg-good-soft text-good" aria-label={tr('Claimed')}>
          <Check className="size-5" strokeWidth={3} />
        </div>
      ) : complete ? (
        <Button size="sm" variant="gold" loading={claiming} onClick={() => void claim()}>{tr('Claim')}</Button>
      ) : null}
    </Card>
  )
}
