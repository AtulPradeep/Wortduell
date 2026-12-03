import { tr } from '../lib/i18n'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { saveQuestionMistake } from '../lib/mistakes'
import clsx from 'clsx'
import { loadWords } from '../lib/words'
import { errorMessage } from '../lib/supabase'
import { haptic } from '../lib/haptics'
import { buildPracticeQuiz, checkPracticeAnswer, type PracticeQuestion } from '../lib/practice'
import { useAuth } from '../stores/auth'
import type { Vocab } from '../lib/types'
import { QuestionView, type Feedback } from '../components/quiz/QuestionView'
import { ProgressBar } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { Confetti } from '../components/ui/Confetti'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

const LENGTH = 10

export default function Practice() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const prefs = useAuth((s) => s.prefs)
  const germanOnly = params.get('de') === '1' || (params.get('de') !== '0' && !!prefs?.german_only)

  const [vocab, setVocab] = useState<Vocab[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [quiz, setQuiz] = useState<PracticeQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [correct, setCorrect] = useState(0)
  const [done, setDone] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      setVocab(await loadWords())
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const restart = useCallback(() => {
    if (!vocab) return
    setQuiz(buildPracticeQuiz(vocab, LENGTH, { germanOnly }))
    setIndex(0)
    setFeedback(null)
    setCorrect(0)
    setDone(false)
  }, [vocab, germanOnly])

  useEffect(() => {
    restart()
  }, [restart])

  if (error) return <ErrorState message={error} onRetry={() => void load()} />
  if (!vocab) return <PageSkeleton />
  if (vocab.length < 6)
    return <EmptyState icon="📚" title={tr('Not enough words')} body={tr('Add at least 6 words to practise.')} action={<Button onClick={() => navigate('/vocabulary/add')}>{tr('Add words')}</Button>} />
  if (!quiz.length) return <PageSkeleton />

  const toggleGermanOnly = () => setParams({ de: germanOnly ? '0' : '1' }, { replace: true })

  if (done) {
    const great = correct >= LENGTH * 0.8
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center pb-safe pt-safe text-center">
        {correct === quiz.length && <Confetti />}
        <motion.div initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="text-7xl">
          {great ? '🎉' : '💪'}
        </motion.div>
        <h1 className="mt-3 font-display text-3xl font-extrabold">{great ? tr('Stark!') : tr('Weiter üben!')}</h1>
        <p className="mt-2 font-display text-5xl font-extrabold">{correct}/{quiz.length}</p>
        <p className="mt-2 max-w-xs text-sm font-semibold text-ink-faint">{tr('Practice only — doesn\'t affect official scores or streaks.')}</p>
        <div className="mt-8 grid w-full max-w-sm gap-3">
          <Button block size="lg" onClick={restart}>{tr('Play again')}</Button>
          <Button block variant="secondary" onClick={() => navigate('/duel')}>{tr('Back to duel')}</Button>
        </div>
      </div>
    )
  }

  const q = quiz[index]
  const onAnswer = (answer: string) => {
    if (feedback) return
    const ok = checkPracticeAnswer(q, answer)
    haptic(ok ? 'success' : 'error')
    if (ok) setCorrect((c) => c + 1)
    else saveQuestionMistake('practice', q.question, answer, q.answer, q.explanation)
    setFeedback({ correct: ok, correct_answer: q.answer, explanation: q.explanation })
  }
  const onContinue = () => {
    if (index + 1 >= quiz.length) setDone(true)
    else {
      setIndex(index + 1)
      setFeedback(null)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col pt-safe">
      <div className="sticky top-0 z-20 -mx-4 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} aria-label={tr('Close practice')} className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
            <X className="size-6" />
          </button>
          <ProgressBar value={index + (feedback ? 1 : 0)} max={quiz.length} tone="good" className="flex-1" />
          <button
            onClick={toggleGermanOnly}
            className={clsx('h-9 rounded-full px-3 text-xs font-extrabold', germanOnly ? 'bg-ink text-bg' : 'bg-sunken text-ink-soft')}
            aria-pressed={germanOnly}
          >{tr('🇩🇪 only')}</button>
        </div>
        <div className="mt-2 rounded-xl bg-brand-soft px-3 py-1.5 text-center text-xs font-extrabold text-brand">{tr('Practice — doesn\'t affect official scores or streaks')}</div>
      </div>
      <div className="flex flex-1 flex-col pt-2">
        <QuestionView question={q.question} feedback={feedback} onAnswer={onAnswer} onContinue={onContinue} continueLabel={index + 1 >= quiz.length ? tr('Finish') : tr('Continue')} />
      </div>
    </div>
  )
}
