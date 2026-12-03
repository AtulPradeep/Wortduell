import { tr, trServer } from '../lib/i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { haptic } from '../lib/haptics'
import { saveQuestionMistake } from '../lib/mistakes'
import { formatDuration } from '../lib/text'
import { toast } from '../stores/ui'
import type { AnswerResult, DuelState, Question } from '../lib/types'
import { QuestionView, type Feedback } from '../components/quiz/QuestionView'
import { WrongMessages } from '../components/quiz/WrongMessages'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import { ProgressBar, Ring } from '../components/ui/Progress'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { Button } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { Confetti } from '../components/ui/Confetti'
import { ErrorState, PageSkeleton } from '../components/ui/States'

interface Finish {
  score: number
  perfect_bonus: number
  state: DuelState | null
}

export default function DuelPlay() {
  const navigate = useNavigate()
  const [question, setQuestion] = useState<Question | null>(null)
  const [total, setTotal] = useState(15)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState<AnswerResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [finish, setFinish] = useState<Finish | null>(null)
  const inFlight = useRef(false)

  const sync = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.startDuel()
      if (res.finished || !res.question) {
        navigate('/duel', { replace: true })
        return
      }
      setQuestion(res.question)
      setTotal(res.total ?? 15)
      setScore(res.score ?? 0)
      setFeedback(null)
      setPending(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    void sync()
  }, [sync])

  const onAnswer = async (answer: string) => {
    if (!question || inFlight.current || feedback) return
    inFlight.current = true
    setSubmitting(true)
    try {
      const res = await api.answer(question.position, answer)
      haptic(res.correct ? 'success' : 'error')
      setFeedback({ correct: res.correct, correct_answer: res.correct_answer, explanation: res.explanation, points: res.points, speed_bonus: res.speed_bonus })
      if (!res.correct) saveQuestionMistake('duel', question, answer, res.correct_answer, res.explanation)
      setScore(res.score)
      setPending(res)
    } catch (e) {
      const msg = errorMessage(e)
      if (/already (answered|completed)|bereits (beantwortet|abgeschlossen)/i.test(msg)) {
        toast({ title: tr('Synced with server'), body: tr('That question was already answered.') })
        await sync()
      } else {
        toast({ title: tr('Could not submit answer'), body: msg, tone: 'error' })
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const onContinue = async () => {
    if (!pending) return
    if (pending.finished) {
      let state: DuelState | null = null
      try {
        state = await api.duelState()
      } catch {
        /* show finish screen anyway */
      }
      setFinish({ score: pending.score, perfect_bonus: pending.perfect_bonus, state })
      return
    }
    setQuestion(pending.next_question)
    setFeedback(null)
    setPending(null)
  }

  if (finish) return <FinishScreen finish={finish} total={total} />
  if (loading && !question) return <PageSkeleton />
  if (error) return <ErrorState message={error} onRetry={() => void sync()} />
  if (!question) return null

  const position = pending ? pending.position : question.position
  const limit = question.qtype === 'typing' || question.qtype === 'sentence_order' ? 25 : 10

  return (
    <div className="flex min-h-dvh flex-col pt-safe">
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <button onClick={() => setConfirmExit(true)} aria-label={tr('Leave duel')} className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
          <X className="size-6" />
        </button>
        <div className="flex-1">
          <ProgressBar value={position} max={total} />
          <div className="mt-1 text-xs font-extrabold text-ink-faint">{tr('Question {0} / {1}', Math.min(question.position + 1, total), total)}</div>
        </div>
        <SpeedRing key={question.id} seconds={limit} stopped={!!feedback} />
        <div className="min-w-14 text-right font-display text-2xl font-extrabold text-gold">
          <AnimatedNumber value={score} />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-2">
        <QuestionView question={question} feedback={feedback} submitting={submitting} onAnswer={(a) => void onAnswer(a)} onContinue={() => void onContinue()} continueLabel={pending?.finished ? tr('Finish') : tr('Continue')} />
      </div>

      <Sheet open={confirmExit} onClose={() => setConfirmExit(false)} title={tr('Leave the duel?')}>
        <p className="font-semibold text-ink-soft">{tr('Your answers are saved and you can resume any time before midnight. But the clock for the current question keeps running — leaving now will cost you the speed bonus and adds to your total time.')}</p>
        <div className="mt-5 grid gap-3 pb-2">
          <Button block onClick={() => setConfirmExit(false)}>{tr('Keep playing')}</Button>
          <Button block variant="secondary" onClick={() => navigate('/duel')}>{tr('Leave for now')}</Button>
        </div>
      </Sheet>
    </div>
  )
}

function SpeedRing({ seconds, stopped }: { seconds: number; stopped: boolean }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (stopped) return
    const start = Date.now()
    const t = setInterval(() => {
      const l = Math.max(0, seconds - (Date.now() - start) / 1000)
      setLeft(l)
      if (l <= 0) clearInterval(t)
    }, 100)
    return () => clearInterval(t)
  }, [seconds, stopped])
  return (
    <div title={tr('Speed bonus timer')} aria-label={tr('{0} seconds left for speed bonus', Math.ceil(left))}>
      <Ring value={left} max={seconds} size={40} stroke={5} tone={left > 0 ? 'gold' : 'brand'}>
        <span className="text-[11px] font-extrabold tabular">{left > 0 ? `⚡${Math.ceil(left)}` : '—'}</span>
      </Ring>
    </div>
  )
}

function FinishScreen({ finish, total }: { finish: Finish; total: number }) {
  const navigate = useNavigate()
  const me = finish.state?.me
  const friends = (finish.state?.circle ?? []).filter((m) => !m.is_me)
  const friendsDone = friends.filter((m) => m.finished).length
  const settled = finish.state?.status === 'settled'
  const perfect = finish.perfect_bonus > 0
  const meId = useAuth((s) => s.me?.id) ?? ''
  const quizId = finish.state?.quiz_id
  const review = useAsync(async () => (quizId && !perfect ? api.duelReview(quizId) : []), [quizId])
  const wrong = (review.data ?? []).flatMap((q) => {
    const a = q.answers?.[meId]
    return a && !a.correct
      ? [{ position: q.position, prompt: q.payload.prompt ?? q.payload.tts ?? trServer(q.payload.instruction), given: a.given, correct: q.correct_answer, message: a.message ?? null }]
      : []
  })
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center pb-safe pt-safe text-center">
      {perfect && <Confetti count={120} />}
      <motion.div initial={{ scale: 0.3, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }} className="text-7xl">
        {perfect ? '💯' : '🏁'}
      </motion.div>
      <h1 className="mt-3 font-display text-3xl font-extrabold">{perfect ? tr('Perfect duel!') : tr('Duel complete!')}</h1>
      <div className="mt-6 font-display text-7xl font-extrabold text-gold">
        <AnimatedNumber value={finish.score} />
      </div>
      <div className="font-bold text-ink-soft">{tr('points')}</div>

      <div className="mt-6 grid w-full max-w-sm grid-cols-2 gap-3">
        <Stat label={tr('Correct')} value={me ? `${me.correct}/${total}` : '—'} />
        <Stat label={tr('Time')} value={formatDuration(me?.duration_ms)} />
        <Stat label={tr('Speed bonus')} value={me ? `+${me.speed_bonus}` : '—'} />
        <Stat label={tr('Perfect bonus')} value={`+${finish.perfect_bonus}`} />
      </div>

      {quizId && wrong.length > 0 && (
        <div className="mt-8 w-full max-w-sm">
          <WrongMessages kind="duel" refId={quizId} items={wrong} />
        </div>
      )}

      <div className="mt-8 w-full max-w-sm">
        {friends.length > 0 && (
          <p className="mb-3 font-bold text-ink-soft">{tr('{0}/{1} friends finished', friendsDone, friends.length)}</p>
        )}
        {settled ? (
          <Button block size="lg" onClick={() => navigate('/duel', { replace: true })}>{tr('See result')}</Button>
        ) : (
          <>
            <p className="mb-3 font-bold text-ink-soft">{tr('⏳ Waiting for friends. You\'ll be notified when your result is in.')}</p>
            <Button block size="lg" variant="secondary" onClick={() => navigate('/duel', { replace: true })}>{tr('Back to duel')}</Button>
          </>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-elev p-3 shadow-card ring-1 ring-line/60">
      <div className="font-display text-2xl font-extrabold tabular">{value}</div>
      <div className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">{label}</div>
    </div>
  )
}
