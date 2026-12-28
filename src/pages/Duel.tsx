import { tr, trServer } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import clsx from 'clsx'
import { CheckCircle2, ChevronDown, ChevronRight, Clock, Flag, Hourglass, Lock, Play, RotateCcw, Swords, Trophy, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth, usePlayer, useTone } from '../stores/auth'
import { formatDate, formatDuration } from '../lib/text'
import type { CircleMember, DuelOutcome, DuelReviewItem, DuelState, MatchHistoryItem, ReportTarget } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { ReportSheet } from '../components/safety/ReportSheet'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Confetti } from '../components/ui/Confetti'
import { EmptyState, ErrorState, PageSkeleton, Skeleton } from '../components/ui/States'

const REASON: Record<string, string> = {
  score: tr('Decided by score'),
  time: tr('Same score — decided by time'),
  draw: tr('Shared first place — same score and time'),
  forfeit: tr('Decided by forfeit (not played before midnight)'),
  alone: tr('Nobody else in your circle played'),
  nobody: tr('Nobody in your circle played'),
}

export default function Duel() {
  const navigate = useNavigate()
  const state = useAsync(() => api.duelState(), [])
  const history = useAsync(() => api.matchHistory(10), [])

  const reloadAll = () => {
    void state.reload({ silent: true })
    void history.reload({ silent: true })
  }
  useRealtime(['quiz_attempts', 'daily_quizzes', 'daily_results', 'vocabulary'], reloadAll)
  useOnResume(reloadAll)

  const notEnoughView = (count: number | null, min: number) => (
    <div>
      <PageHeader title={tr('Daily Duel')} />
      <EmptyState
        icon="📚"
        title={tr('Add words to unlock the duel')}
        body={tr('The duel only tests words added by players. {0}at least {1} are needed to start dueling.', count !== null ? tr('There are {0} so far — ', count) : '', min)}
        action={<Button onClick={() => navigate('/vocabulary/add')}>{tr('Add words')}</Button>}
      />
    </div>
  )

  if (state.loading && !state.data) return <PageSkeleton />
  if (state.error && !state.data) {
    const m = state.error.match(/(?:at least|mindestens) (\d+) (?:words|Wörter)/i)
    if (m) return notEnoughView(null, Number(m[1]))
    return (
      <div>
        <PageHeader title={tr('Daily Duel')} />
        <ErrorState message={state.error} onRetry={() => void state.reload()} />
      </div>
    )
  }
  if (state.data?.status === 'not_enough_words') return notEnoughView(state.data.word_count ?? 0, state.data.min_words ?? 4)
  const s = state.data!
  const settled = s.status === 'settled' && !!s.result
  const won = settled && s.result?.outcome === 'win'
  const friends = s.circle.filter((m) => !m.is_me)
  const waitingFor = friends.filter((m) => !m.finished).length

  return (
    <div>
      {won && <Confetti once={`duel-win:${s.quiz_date}`} />}
      <PageHeader title={tr('Daily Duel')} subtitle={formatDate(s.quiz_date, { weekday: 'long', day: 'numeric', month: 'long' })} />

      {s.friend_count === 0 && (
        <Link to="/friends" className="mb-3 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3 ring-1 ring-brand/30">
          <UserPlus className="size-6 shrink-0 text-brand" />
          <div className="min-w-0 flex-1 text-sm font-bold">{tr('No friends yet — you can still play, but results only count against friends.')}</div>
          <span className="text-sm font-extrabold text-brand">{tr('Add')}</span>
        </Link>
      )}

      {settled ? (
        <ResultCard s={s} />
      ) : s.me?.finished ? (
        <Card className="p-5 text-center">
          <Hourglass className="mx-auto size-10 text-brand" />
          <h2 className="mt-2 font-display text-2xl font-extrabold">
            {friends.length ? tr('Waiting for {0} of {1} friend{2}', waitingFor, friends.length, friends.length === 1 ? '' : 's') : tr('Result pending')}
          </h2>
          <p className="mt-1 font-semibold text-ink-soft">{tr('Your result is decided once all friends played — or at midnight.')}</p>
          <div className="mt-4 inline-flex items-baseline gap-2 rounded-2xl bg-sunken px-5 py-3">
            <span className="font-display text-4xl font-extrabold tabular">{s.me.score}</span>
            <span className="font-bold text-ink-soft">{tr('pts · {0}/{1} · {2}', s.me.correct, s.total_questions, formatDuration(s.me.duration_ms))}</span>
          </div>
          <Countdown deadline={s.deadline} />
          <ReviewToggle quizId={s.quiz_id} />
          <Button className="mt-3" variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => navigate('/duel/practice')}>{tr('Practice while you wait')}</Button>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl text-white brand-gradient">
              <Swords className="size-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold">{s.me?.started ? tr('Duel in progress') : tr('Today\'s duel is ready')}</h2>
              <p className="text-sm font-semibold text-ink-soft">
                {friends.length === 0 ? tr('Same quiz for everyone today.') : tr('{0} of {1} friends already played.', friends.filter((f) => f.finished).length, friends.length)}
              </p>
            </div>
          </div>
          <Button block size="lg" className="mt-5" icon={<Play className="size-5" />} onClick={() => navigate('/duel/play')}>
            {s.me?.started ? tr('Resume (question {0}/{1})', Math.min(s.me.position + 1, s.total_questions), s.total_questions) : tr('Start duel')}
          </Button>
          <Countdown deadline={s.deadline} />
          <Rules total={s.total_questions} />
        </Card>
      )}

      <SectionTitle>{tr('Your circle today')}</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden !p-0">
        {s.circle.map((m, i) => (
          <CircleRow key={m.id} m={m} rank={m.finished && m.score !== null ? i + 1 : null} total={s.total_questions} />
        ))}
      </Card>

      <Link to="/challenges" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <span className="text-2xl">🎯</span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">{tr('Challenge a friend')}</div>
            <div className="text-sm font-semibold text-ink-soft">{tr('Your own 5-question exam, or a live duel')}</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      <SectionTitle action={<Link to="/leaderboard" className="text-sm font-extrabold text-brand">{tr('Leaderboard →')}</Link>}>{tr('Recent duels')}</SectionTitle>
      {history.loading && !history.data ? (
        <Skeleton className="h-24" />
      ) : history.error ? (
        <ErrorState message={history.error} onRetry={() => void history.reload()} />
      ) : !history.data?.length ? (
        <Card>
          <EmptyState icon="🗓️" title={tr('No results yet')} body={tr('Your results appear here once they are decided.')} />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden !p-0">
          {history.data.map((m) => (
            <HistoryRow key={m.id} m={m} />
          ))}
        </Card>
      )}
    </div>
  )
}

function CircleRow({ m, rank, total }: { m: CircleMember; rank: number | null; total: number }) {
  const tone = useTone()
  const hidden = m.finished && m.score === null
  return (
    <Link to={`/player/${m.id}`} className={clsx('flex items-center gap-3 px-4 py-3 active:bg-sunken', m.is_me && 'bg-p1-soft/50')}>
      <span className="w-6 text-center font-display font-extrabold text-ink-faint tabular">{rank ?? '–'}</span>
      <Avatar emoji={m.avatar_emoji} tone={tone(m.id)} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-extrabold">{m.is_me ? tr('You') : m.display_name}</span>
          {m.outcome && <OutcomeBadge outcome={m.outcome} />}
        </div>
        <div className="mt-0.5">
          {m.finished ? (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-good">
              <CheckCircle2 className="size-3.5" />{' '}{tr('Finished')}</span>
          ) : m.started ? (
            <span className="text-xs font-extrabold text-gold">{tr('Playing…')}</span>
          ) : (
            <span className="text-xs font-extrabold text-ink-faint">{tr('Not started')}</span>
          )}
        </div>
      </div>
      <div className="text-right">
        {hidden ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-faint">
            <Lock className="size-3.5" />{' '}{tr('hidden until')}<br />{tr('you finish')}</span>
        ) : m.score !== null ? (
          <>
            <div className="font-display text-xl font-extrabold tabular">{m.score}</div>
            <div className="text-[11px] font-bold text-ink-faint">
              {m.correct}/{total} · {formatDuration(m.duration_ms)}
            </div>
          </>
        ) : null}
      </div>
      <ChevronRight className="size-4 shrink-0 text-ink-faint" />
    </Link>
  )
}

function OutcomeBadge({ outcome }: { outcome: DuelOutcome }) {
  const map: Record<DuelOutcome, [string, string]> = {
    win: [tr('🏆 Win'), 'bg-good-soft text-good'],
    loss: [tr('Loss'), 'bg-bad-soft text-bad'],
    draw: [tr('Draw'), 'bg-gold-soft text-gold'],
    none: [tr('No result'), 'bg-sunken text-ink-faint'],
  }
  const [label, cls] = map[outcome]
  return <span className={clsx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold', cls)}>{label}</span>
}

function Countdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const ms = Math.max(0, new Date(deadline).getTime() - now)
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const sec = Math.floor((ms % 60_000) / 1000)
  return (
    <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-sunken py-2 text-sm font-extrabold text-ink-soft">
      <Clock className="size-4" />{tr('Ends in')}{' '}<span className="tabular text-ink">
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
      </span>
      <span className="text-ink-faint">{tr('· Berlin time')}</span>
    </div>
  )
}

function Rules({ total }: { total: number }) {
  const rows = [
    ['🎯', tr('{0} questions — the same quiz for everyone today', total)],
    ['☝️', tr('One attempt only — progress saves if you leave')],
    ['✅', tr('+10 per correct answer · ⚡ +5 speed bonus · 💯 +25 perfect')],
    ['🏆', tr('You win if you beat every friend who played')],
    ['⏱️', tr('Tie on points? Faster total time wins')],
    ['⏳', tr('Result pending until all friends played or midnight')],
    ['🚪', tr('Friends skip and you played? You win by forfeit')],
  ]
  return (
    <details className="group mt-4 rounded-2xl bg-sunken text-sm font-semibold text-ink-soft">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-4 font-extrabold [&::-webkit-details-marker]:hidden">{tr('How it works')}<ChevronDown className="size-5 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="grid gap-2 px-4 pb-4">
      {rows.map(([icon, text]) => (
        <li key={text} className="flex gap-2">
          <span>{icon}</span>
          {text}
        </li>
      ))}
      </ul>
    </details>
  )
}

function ResultCard({ s }: { s: DuelState }) {
  const navigate = useNavigate()
  const tone = useTone()
  const player = usePlayer()
  const me = useAuth((st) => st.me)
  const r = s.result!
  const beater = player(r.beaten_by)
  const win = r.outcome === 'win'
  const loss = r.outcome === 'loss'
  const draw = r.outcome === 'draw'

  const headline = win ? tr('You won! 🏆') : loss ? tr('{0} wins', r.beaten_by_name ?? tr('A friend')) : draw ? tr('Shared first place!') : tr('No result today')
  const sub = win
    ? r.reason === 'forfeit'
      ? tr('Your friends did not play in time.')
      : tr('Best in your circle — streak +1.')
    : loss
      ? r.reason === 'forfeit'
        ? tr('You did not play before midnight. Streak reset.')
        : tr('Your winning streak was reset. Revenge tomorrow!')
      : draw
        ? tr('Streaks stay as they are.')
        : tr('Nobody to compete with — streaks unchanged.')
  const heroEmoji = win ? (me?.avatar_emoji ?? '🏆') : beater?.avatar_emoji

  return (
    <Card className="overflow-hidden !p-0">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        className={clsx('px-5 py-6 text-center text-white', win ? 'brand-gradient' : loss ? 'bg-gradient-to-br from-slate-600 to-slate-800' : 'bg-ink-soft')}
      >
        {heroEmoji && (win || loss) && (
          <motion.div initial={{ y: -20, scale: 0.5 }} animate={{ y: 0, scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 260 }} className="relative mx-auto mb-2 w-fit">
            <Avatar emoji={heroEmoji} tone={win ? 'p1' : tone(beater?.id)} size="xl" ring />
            <Trophy className="absolute -right-2 -top-2 size-9 fill-gold text-gold drop-shadow" />
          </motion.div>
        )}
        <h2 className="font-display text-3xl font-extrabold">{headline}</h2>
        <p className="mt-1 font-bold text-white/85">{sub}</p>
        {r.rank && r.participants > 1 ? (
          <p className="mt-2 font-display text-lg font-extrabold">{tr('Rank {0} of {1}', r.rank, r.participants)}</p>
        ) : null}
        {r.reason && <p className="mt-2 text-xs font-extrabold uppercase tracking-wider text-white/70">{REASON[r.reason] ?? r.reason}</p>}
      </motion.div>

      {s.me?.finished && (
        <div className="flex items-baseline justify-center gap-2 border-b border-line py-3">
          <span className="font-display text-3xl font-extrabold tabular">{s.me.score}</span>
          <span className="font-bold text-ink-soft">{tr('pts · {0}/{1} · {2}', s.me.correct, s.total_questions, formatDuration(s.me.duration_ms))}</span>
        </div>
      )}

      <div className="space-y-3 p-4">
        {s.me?.finished && <ReviewToggle quizId={s.quiz_id} />}
        <Button block icon={<RotateCcw className="size-5" />} onClick={() => navigate('/duel/practice')}>{tr('Rematch for fun')}</Button>
        <p className="text-center text-xs font-semibold text-ink-faint">{tr('Rematches don\'t affect official scores or streaks.')}</p>
      </div>
    </Card>
  )
}

function ReviewToggle({ quizId }: { quizId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3 text-left">
      <Button block variant="secondary" icon={<ChevronDown className={clsx('size-5 transition-transform', open && 'rotate-180')} />} onClick={() => setOpen((v) => !v)}>
        {open ? tr('Hide answers') : tr('Review answers')}
      </Button>
      <AnimatePresence>{open && <Review quizId={quizId} />}</AnimatePresence>
    </div>
  )
}

function Review({ quizId }: { quizId: string }) {
  const meId = useAuth((s) => s.me?.id)
  const player = usePlayer()
  const [report, setReport] = useState<ReportTarget | null>(null)
  const review = useAsync<DuelReviewItem[]>(() => api.duelReview(quizId), [quizId])
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-3 overflow-hidden">
      {review.loading ? (
        <Skeleton className="h-40" />
      ) : review.error ? (
        <ErrorState message={review.error} onRetry={() => void review.reload()} />
      ) : (
        <ol className="space-y-2">
          {(review.data ?? []).map((q) => {
            const answers = Object.entries(q.answers ?? {}).sort(([a], [b]) => (a === meId ? -1 : b === meId ? 1 : 0))
            return (
              <li key={q.position} className="rounded-2xl bg-sunken p-3">
                <div className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">
                  Q{q.position + 1} · {trServer(q.payload.instruction)}
                </div>
                <div className="font-bold">{q.payload.prompt ?? (q.payload.tts ? `🔊 ${q.payload.tts}` : '')}</div>
                <div className="mt-1 text-sm font-extrabold text-good">✓ {q.correct_answer}</div>
                <div className="mt-1 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
                  {answers.map(([uid, a]) => (
                    <AnswerPill key={uid} label={uid === meId ? tr('You') : (player(uid)?.display_name ?? tr('Friend'))} a={a} onReport={uid === meId ? undefined : () => setReport({ kind: 'duel_message', ref: quizId, user: uid, position: q.position })} />
                  ))}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </motion.div>
  )
}

function AnswerPill({ label, a, onReport }: { label: string; onReport?: () => void; a: { given: string; correct: boolean; points: number; time_ms: number; message?: string | null } }) {
  return (
    <div className={clsx('rounded-xl px-2 py-1 font-bold', a.correct ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
      {label}: {a.given || '∅'}{' '}
      <span className="text-xs opacity-70">
        +{a.points} · {formatDuration(a.time_ms)}
      </span>
      {a.message && (
        <div className="flex items-center gap-1 text-ink">
          <span className="min-w-0 flex-1 break-words">💬 {a.message}</span>
          {onReport && <button onClick={onReport} aria-label={tr('Report')} className="grid size-9 shrink-0 place-items-center text-ink-faint"><Flag className="size-4" /></button>}
        </div>
      )}
    </div>
  )
}

function HistoryRow({ m }: { m: MatchHistoryItem }) {
  const letter = m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : m.outcome === 'draw' ? 'D' : 'V'
  const detail =
    m.outcome === 'loss' && m.beaten_by_name
      ? tr('Beaten by {0}', m.beaten_by_name)
      : m.rank && m.participants > 1
        ? tr('Rank {0} of {1}', m.rank, m.participants)
        : m.reason
          ? (REASON[m.reason] ?? m.reason)
          : ''
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <ResultPill letter={letter} />
      <div className="min-w-0 flex-1">
        <div className="font-bold">{formatDate(m.quiz_date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
        <div className="truncate text-xs font-semibold text-ink-faint">{detail}</div>
      </div>
      <div className="text-right">
        <div className="font-display font-extrabold tabular">{m.score ?? '–'}</div>
        {m.top_score !== null && <div className="text-[11px] font-bold text-ink-faint">{tr('top {0}', m.top_score)}</div>}
      </div>
    </div>
  )
}

export function ResultPill({ letter }: { letter: string }) {
  const cls: Record<string, string> = {
    W: 'bg-good text-white',
    L: 'bg-bad text-white',
    D: 'bg-gold text-[#3a2a00]',
    V: 'bg-sunken text-ink-faint',
  }
  return <span className={clsx('grid size-9 shrink-0 place-items-center rounded-xl font-display font-extrabold', cls[letter] ?? 'bg-sunken text-ink-soft')}>{letter}</span>
}
