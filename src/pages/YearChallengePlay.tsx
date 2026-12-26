import { tr, trServer } from '../lib/i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { haptic } from '../lib/haptics'
import { saveQuestionMistake } from '../lib/mistakes'
import { toast } from '../stores/ui'
import type { AnswerResult, Question } from '../lib/types'
import { QuestionView, type Feedback } from '../components/quiz/QuestionView'
import { SpeedRing } from '../components/quiz/SpeedRing'
import { ProgressBar } from '../components/ui/Progress'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { Button } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { Confetti } from '../components/ui/Confetti'
import { ErrorState, PageSkeleton } from '../components/ui/States'

/** The New Year Challenge: 50 questions, same scoring as the duel, one try, resumable until it ends. */
export default function YearChallengePlay() {
  const navigate = useNavigate()
  const [question, setQuestion] = useState<Question | null>(null)
  const [total, setTotal] = useState(50)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState<AnswerResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [done, setDone] = useState<{ score: number; correct: number } | null>(null)
  const correct = useRef(0)
  const inFlight = useRef(false)

  const sync = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.startYearChallenge()
      if (res.finished || !res.question) {
        navigate('/profile', { replace: true })
        return
      }
      setQuestion(res.question)
      setTotal(res.total ?? 50)
      setScore(res.score ?? 0)
      setFeedback(null)
      setPending(null)
    } catch (e) {
      const msg = errorMessage(e)
      // not open (yet / any more): back to the profile, which shows when it starts
      if (/New Year Challenge (starts|is over)/.test(msg)) {
        toast({ title: trServer(msg) })
        navigate('/profile', { replace: true })
        return
      }
      setError(msg)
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
      const res = await api.answerYearChallenge(question.position, answer)
      haptic(res.correct ? 'success' : 'error')
      if (res.correct) correct.current += 1
      setFeedback({ correct: res.correct, correct_answer: res.correct_answer, explanation: res.explanation, points: res.points, speed_bonus: res.speed_bonus })
      if (!res.correct) saveQuestionMistake('duel', question, answer, res.correct_answer, res.explanation)
      setScore(res.score)
      setPending(res)
    } catch (e) {
      const msg = errorMessage(e)
      if (/already (answered|completed)/i.test(msg)) {
        toast({ title: tr('Synced with server'), body: tr('That question was already answered.') })
        await sync()
      } else if (/is over/.test(msg)) {
        toast({ title: trServer(msg) })
        navigate('/profile', { replace: true })
      } else {
        toast({ title: tr('Could not submit answer'), body: trServer(msg), tone: 'error' })
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const onContinue = async () => {
    if (!pending) return
    if (pending.finished) {
      // the server has the exact count (also from before a resume)
      let right = correct.current
      try {
        right = (await api.yearChallenge())?.me?.correct ?? right
      } catch {
        /* show what we counted */
      }
      setDone({ score: pending.score, correct: right })
      return
    }
    setQuestion(pending.next_question)
    setFeedback(null)
    setPending(null)
  }

  if (done) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center pb-safe pt-safe text-center">
        <Confetti count={90} />
        <motion.div initial={{ scale: 0.3, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }} className="text-7xl">🎆</motion.div>
        <h1 className="mt-3 font-display text-3xl font-extrabold">{tr('Challenge complete!')}</h1>
        <div className="mt-6 font-display text-7xl font-extrabold text-gold"><AnimatedNumber value={done.score} /></div>
        <div className="font-bold text-ink-soft">{tr('points · {0}/{1} right', done.correct, total)}</div>
        <p className="mt-6 max-w-sm font-semibold text-ink-soft">
          {tr('The Champion of the Year is announced at midnight. Your certificate will then be on your profile.')}
        </p>
        <Button className="mt-8 w-full max-w-sm" block size="lg" onClick={() => navigate('/profile', { replace: true })}>{tr('Back to profile')}</Button>
      </div>
    )
  }
  if (loading && !question) return <PageSkeleton />
  if (error) return <ErrorState message={trServer(error)} onRetry={() => void sync()} />
  if (!question) return null

  const position = pending ? pending.position : question.position
  const limit = question.qtype === 'typing' || question.qtype === 'sentence_order' ? 25 : 10

  return (
    <div className="flex min-h-dvh flex-col pt-safe">
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <button onClick={() => setConfirmExit(true)} aria-label={tr('Leave the challenge')} className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
          <X className="size-6" />
        </button>
        <div className="flex-1">
          <ProgressBar value={position} max={total} tone="gold" />
          <div className="mt-1 text-xs font-extrabold text-ink-faint">🎆 {tr('Question {0} / {1}', Math.min(question.position + 1, total), total)}</div>
        </div>
        <SpeedRing key={question.id} seconds={limit} stopped={!!feedback} />
        <div className="min-w-14 text-right font-display text-2xl font-extrabold text-gold">
          <AnimatedNumber value={score} />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-2">
        <QuestionView question={question} feedback={feedback} submitting={submitting} onAnswer={(a) => void onAnswer(a)} onContinue={() => void onContinue()} continueLabel={pending?.finished ? tr('Finish') : tr('Continue')} />
      </div>

      <Sheet open={confirmExit} onClose={() => setConfirmExit(false)} title={tr('Leave the challenge?')}>
        <p className="font-semibold text-ink-soft">{tr('Your answers are saved and you can continue until midnight. But the clock for the current question keeps running, so leaving now costs you the speed bonus.')}</p>
        <div className="mt-5 grid gap-3 pb-2">
          <Button block onClick={() => setConfirmExit(false)}>{tr('Keep playing')}</Button>
          <Button block variant="secondary" onClick={() => navigate('/profile')}>{tr('Leave for now')}</Button>
        </div>
      </Sheet>
    </div>
  )
}
