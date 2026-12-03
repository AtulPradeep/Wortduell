import { tr } from '../lib/i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { Flag, X } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { haptic } from '../lib/haptics'
import { saveQuestionMistake } from '../lib/mistakes'
import { formatDuration } from '../lib/text'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { ChallengeAnswer, ChallengeDetail, Question, ReportTarget } from '../lib/types'
import { QuestionView, type Feedback } from '../components/quiz/QuestionView'
import { ReportSheet } from '../components/safety/ReportSheet'
import { WrongMessages } from '../components/quiz/WrongMessages'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Confetti } from '../components/ui/Confetti'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

export default function ChallengePlay() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const meId = useAuth((s) => s.me?.id) ?? ''
  const [c, setC] = useState<ChallengeDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [question, setQuestion] = useState<Question | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState<ChallengeAnswer | null>(null)
  const [busy, setBusy] = useState(false)
  const [countdown, setCountdown] = useState(0)
  /** server clock minus device clock, so both players count down together */
  const offset = useRef(0)
  const inFlight = useRef(false)

  const load = useCallback(async () => {
    try {
      const d = await api.challenge(id)
      offset.current = new Date(d.server_now).getTime() - Date.now()
      setC(d)
      setError(null)
      // never replace the question while its feedback is on screen
      setQuestion((q) => q ?? d.question)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])
  useRealtime(['challenges', 'challenge_players'], () => void load())
  useOnResume(() => void load())

  // live duels: poll as a fallback in case Realtime is slow
  const polling = c?.kind === 'live' && (c.status === 'pending' || c.status === 'active')
  useEffect(() => {
    if (!polling) return
    const t = setInterval(() => void load(), 3000)
    return () => clearInterval(t)
  }, [polling, load])

  // countdown before a live duel
  const startsAt = c?.status === 'active' && c.started_at ? new Date(c.started_at).getTime() : 0
  useEffect(() => {
    if (!startsAt) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((startsAt - Date.now() - offset.current) / 1000))
      setCountdown(left)
      if (left === 0) {
        clearInterval(t)
        void load()
      }
    }
    const t = setInterval(tick, 250)
    tick()
    return () => clearInterval(t)
  }, [startsAt, load])

  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      await load()
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
      await load()
    } finally {
      setBusy(false)
    }
  }

  const onAnswer = async (answer: string) => {
    if (!question || inFlight.current || feedback) return
    inFlight.current = true
    setBusy(true)
    try {
      const res = await api.answerChallenge(id, question.position, answer)
      haptic(res.correct ? 'success' : 'error')
      setFeedback({ correct: res.correct, correct_answer: res.correct_answer.split(';')[0].trim(), explanation: res.explanation, points: res.points, speed_bonus: res.speed_bonus })
      if (!res.correct) saveQuestionMistake('challenge', question, answer, res.correct_answer.split(';')[0].trim(), res.explanation)
      setPending(res)
    } catch (e) {
      toast({ title: tr('Could not submit answer'), body: errorMessage(e), tone: 'error' })
      setQuestion(null)
      await load()
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const onContinue = () => {
    if (!pending) return
    setQuestion(pending.next_question)
    setFeedback(null)
    setPending(null)
    void load()
  }

  if (error && !c) return <ErrorState message={error} onRetry={() => void load()} />
  if (!c) return <PageSkeleton />

  const other = c.creator.id === meId ? c.opponent : c.creator
  const isCreator = c.creator.id === meId
  const mine = c.players.find((p) => p.user_id === meId)
  const theirs = c.players.find((p) => p.user_id === other.id)
  const title = c.title ?? (c.kind === 'live' ? tr('Live duel') : tr('5-question exam'))
  const playing = c.status === 'active' || (!!feedback && !!question)

  return (
    <div className="flex min-h-dvh flex-col pb-safe pt-safe">
      <div className="flex items-center gap-2">
        <button onClick={() => navigate('/challenges')} aria-label={tr('Close')} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
          <X className="size-7" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-extrabold">{title}</div>
          <div className="truncate text-xs font-bold text-ink-soft">{isCreator ? tr('You challenged {0}', other.display_name) : tr('From {0}', other.display_name)}</div>
        </div>
      </div>

      {playing && c.kind === 'live' && mine && theirs && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Progress name={tr('You')} p={mine} total={c.total} tone="p1" />
          <Progress name={other.display_name} p={theirs} total={c.total} tone="p2" />
        </div>
      )}

      {playing && question && countdown === 0 ? (
        <>
          {c.kind === 'custom' && <ProgressBar value={pending ? pending.position : question.position} max={c.total} className="mt-3" />}
          <div className="flex flex-1 flex-col pt-4">
            <QuestionView question={question} feedback={feedback} submitting={busy} onAnswer={(a) => void onAnswer(a)} onContinue={onContinue} continueLabel={pending?.finished ? tr('Finish') : tr('Continue')} />
          </div>
        </>
      ) : c.status === 'finished' ? (
        <Result c={c} meId={meId} />
      ) : c.status === 'active' ? (
        c.kind === 'live' && !c.started_at ? (
          <Center emoji={other.avatar_emoji} title={tr('Waiting for {0}', other.display_name)}>
            <p className="font-semibold text-ink-soft">{tr('The duel starts when you both have this screen open.')}</p>
            {isCreator && (
              <Button variant="secondary" loading={busy} onClick={() => void act(() => api.cancelChallenge(id))}>{tr('Cancel challenge')}</Button>
            )}
          </Center>
        ) : countdown > 0 ? (
          <Center emoji={other.avatar_emoji} title={tr('Get ready!')}>
            <motion.div key={countdown} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-8xl font-extrabold text-brand" aria-live="polite">
              {countdown}
            </motion.div>
          </Center>
        ) : mine?.finished ? (
          <Center emoji="⏳" title={tr('Waiting for {0}', other.display_name)}>
            <p className="font-semibold text-ink-soft">{tr('You got {0} of {1}. The result appears here.', mine.correct, c.total)}</p>
          </Center>
        ) : isCreator && c.kind === 'custom' ? (
          <Center emoji="👀" title={tr('{0} is playing', other.display_name)}>
            <p className="font-semibold text-ink-soft">{tr('You\'ll be notified when they finish.')}</p>
          </Center>
        ) : (
          <PageSkeleton />
        )
      ) : c.status === 'pending' ? (
        isCreator ? (
          <Center emoji={other.avatar_emoji} title={tr('Waiting for {0}', other.display_name)}>
            <p className="font-semibold text-ink-soft">{c.kind === 'live' ? tr('They have 48 hours to accept. The duel starts when you both have it open.') : tr('They have 7 days to accept.')}</p>
            <Button variant="secondary" loading={busy} onClick={() => void act(() => api.cancelChallenge(id))}>{tr('Cancel challenge')}</Button>
          </Center>
        ) : (
          <Center emoji={other.avatar_emoji} title={tr('{0} challenged you!', other.display_name)}>
            <p className="font-semibold text-ink-soft">
              {c.kind === 'live' ? tr('Same 5 questions, same moment. It starts when you both have it open.') : tr('{0} questions written for you. Get 3 right to win. One attempt.', c.total)}
            </p>
            <div className="grid w-full max-w-xs gap-3">
              <Button block size="lg" loading={busy} onClick={() => void act(() => api.respondChallenge(id, true))}>{tr('Accept')}</Button>
              <Button block variant="secondary" disabled={busy} onClick={() => void act(() => api.respondChallenge(id, false))}>{tr('Decline')}</Button>
            </div>
          </Center>
        )
      ) : (
        <EmptyState icon="💤" title={c.status === 'expired' ? tr('This challenge expired') : c.status === 'declined' ? tr('Challenge declined') : tr('Challenge cancelled')} action={<Button onClick={() => navigate('/challenges')}>{tr('Back to challenges')}</Button>} />
      )}
    </div>
  )
}

function Center({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-7xl">{emoji}</div>
      <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      {children}
    </div>
  )
}

function Progress({ name, p, total, tone }: { name: string; p: ChallengeDetail['players'][number]; total: number; tone: 'p1' | 'p2' }) {
  return (
    <div>
      <div className="mb-1 flex justify-between gap-2 text-sm font-extrabold">
        <span className="truncate">{name}</span>
        <span className="tabular">{p.finished ? '🏁 ' : ''}{p.score}</span>
      </div>
      <ProgressBar value={p.position} max={total} tone={tone} height="h-2.5" />
    </div>
  )
}

function Result({ c, meId }: { c: ChallengeDetail; meId: string }) {
  const [report, setReport] = useState<ReportTarget | null>(null)
  const navigate = useNavigate()
  const won = c.winner_id === meId
  const draw = !c.winner_id
  const other = c.creator.id === meId ? c.opponent : c.creator
  const mine = c.players.find((p) => p.user_id === meId)
  const review = c.review ?? []
  const wrong = mine?.finished
    ? review.flatMap((q) => {
        const a = q.answers?.[meId]
        return a && !a.correct ? [{ position: q.position, prompt: q.payload.prompt ?? q.payload.instruction, given: q.qtype === 'true_false' ? tr(a.given) : a.given, correct: q.qtype === 'true_false' ? tr(q.correct_answer) : q.correct_answer, message: a.message }] : []
      })
    : []
  return (
    <div className="pt-6">
      {won && <Confetti />}
      <div className="text-center">
        <div className="text-7xl">{draw ? '🤝' : won ? '🏆' : '😤'}</div>
        <h1 className="mt-2 font-display text-3xl font-extrabold">{draw ? tr('No winner') : won ? tr('You won!') : tr('{0} wins', other.display_name)}</h1>
        <div className="mt-4 flex justify-center gap-3">
          {c.players.map((p) => {
            const who = p.user_id === c.creator.id ? c.creator : c.opponent
            return (
              <Card key={p.user_id} className="flex min-w-32 flex-col items-center !p-3">
                <Avatar emoji={who.avatar_emoji} tone={p.user_id === meId ? 'p1' : 'p2'} />
                <div className="mt-1 font-extrabold">{p.user_id === meId ? tr('You') : who.display_name}</div>
                <div className="font-display text-2xl font-extrabold tabular">{p.correct}/{c.total}</div>
                <div className="text-xs font-bold text-ink-faint">
                  {c.kind === 'live' ? tr('{0} pts · ', p.score) : ''}{formatDuration(p.duration_ms)}
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {wrong.length > 0 && (
        <div className="mt-8">
          <WrongMessages kind="challenge" refId={c.id} items={wrong} />
        </div>
      )}

      <h2 className="mb-2 mt-8 px-1 font-display text-lg font-extrabold">{tr('All answers')}</h2>
      <ol className="space-y-2">
        {review.map((q) => (
          <li key={q.position} className="rounded-2xl bg-sunken p-3">
            <div className="break-words font-bold">{q.position + 1}. {q.payload.prompt}</div>
            <div className="mt-1 break-words text-sm font-extrabold text-good">✓ {q.qtype === 'true_false' ? tr(q.correct_answer) : q.correct_answer}</div>
            {Object.entries(q.answers ?? {}).map(([uid, a]) => (
              <div key={uid} className={clsx('mt-1.5 break-words rounded-xl px-2 py-1 text-sm font-bold', a.correct ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
                {uid === meId ? tr('You') : other.display_name}: {q.qtype === 'true_false' ? tr(a.given) : a.given || '∅'}
                {uid !== meId && a.message && (
                  <div className="flex items-center gap-1 text-ink">
                    <span className="min-w-0 flex-1 break-words">💬 {a.message}</span>
                    <button onClick={() => setReport({ kind: 'challenge_message', ref: c.id, user: uid, position: q.position })} aria-label={tr('Report')} className="grid size-9 shrink-0 place-items-center text-ink-faint"><Flag className="size-4" /></button>
                  </div>
                )}
              </div>
            ))}
          </li>
        ))}
      </ol>
      <div className="mt-6 grid gap-3 pb-4">
        <Button block size="lg" onClick={() => navigate(`/challenges/new?to=${other.id}`)}>{tr('Challenge {0} back', other.display_name)}</Button>
        <Button block variant="secondary" onClick={() => navigate('/challenges')}>{tr('Back to challenges')}</Button>
        {c.kind === 'custom' && c.opponent.id === meId && <Button block variant="ghost" icon={<Flag className="size-4" />} onClick={() => setReport({ kind: 'challenge', ref: c.id })}>{tr('Report this exam')}</Button>}
      </div>
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </div>
  )
}
