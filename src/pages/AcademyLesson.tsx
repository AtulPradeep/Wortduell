import { tr } from '../lib/i18n'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lightbulb, Volume2 } from 'lucide-react'
import { ACADEMY, exerciseById, lessonById, type AcademyLesson } from '../content/academy'
import { academyState, dailyMixIds, finishLesson, lessonOpen, markActive, mistakes, starsFor, streak } from '../lib/academy'
import { shuffle } from '../lib/text'
import { speak } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { useAcademyAccess } from '../hooks/useAcademyAccess'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Confetti } from '../components/ui/Confetti'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'
import { AcademyQuiz, type QuizItem, type QuizResult } from '../components/academy/AcademyQuiz'
import { AcademyLocked, Rich, Stars } from '../components/academy/AcademyParts'

export default function AcademyLessonPage() {
  const { id = '' } = useParams()
  const access = useAcademyAccess()
  if (access.loading) return <PageSkeleton />
  if (access.error) return <ErrorState message={access.error} onRetry={() => void access.reload()} />
  if (!access.unlocked) {
    return (
      <div>
        <PageHeader title={tr('Grammar Academy')} back="/learn" />
        <AcademyLocked xp={access.xp} />
      </div>
    )
  }
  if (id === 'mix' || id === 'mistakes') return <Practice key={id} mode={id} />
  const lesson = lessonById(id)
  if (!lesson || !lessonOpen(lesson)) {
    return (
      <div>
        <PageHeader title={tr('Grammar Academy')} back="/learn/academy" />
        <EmptyState icon="🔒" title={lesson ? tr('Finish the lesson before this one first') : tr('Lesson not found')} />
      </div>
    )
  }
  return <Lesson key={lesson.id} lesson={lesson} />
}

// ------------------------------------------------------------ lesson
function Lesson({ lesson }: { lesson: AcademyLesson }) {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<'intro' | 'quiz' | 'done'>('intro')
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<(QuizResult & ReturnType<typeof finishLesson>) | null>(null)
  const [items, setItems] = useState<QuizItem[]>([])
  const prev = academyState().lessons[lesson.id]
  const track = ACADEMY.filter((l) => l.level === lesson.level)
  const nextInTrack = track[track.findIndex((l) => l.id === lesson.id) + 1]
  const nextOverall = ACADEMY[ACADEMY.findIndex((l) => l.id === lesson.id) + 1]
  const following = nextInTrack ?? nextOverall

  const start = () => {
    setItems(shuffle(lesson.exercises))
    setRound((r) => r + 1)
    setPhase('quiz')
    window.scrollTo(0, 0)
  }

  if (phase === 'quiz') {
    return (
      <div>
        <PageHeader title={tr(lesson.title)} subtitle={`${lesson.level} · ${lesson.de}`} back="/learn/academy" />
        <AcademyQuiz
          key={round}
          items={items}
          title={tr('Practice')}
          onDone={(r) => {
            setResult({ ...r, ...finishLesson(lesson.id, r.correct, r.total) })
            setPhase('done')
            haptic('success')
            window.scrollTo(0, 0)
          }}
        />
      </div>
    )
  }

  if (phase === 'done' && result) {
    return (
      <div>
        <PageHeader title={tr('Lesson complete')} back="/learn/academy" />
        {(result.stars >= 2 || result.levelDone) && <Confetti count={result.levelDone ? 160 : 80} />}
        <Card className="text-center">
          <div className="text-5xl">{lesson.emoji}</div>
          <div className="mt-2 font-display text-xl font-extrabold">{tr(lesson.title)}</div>
          <div className="mt-4 flex justify-center gap-2">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                initial={{ scale: 0, rotate: -45 }}
                animate={{ scale: i < result.stars ? 1 : 0.8, rotate: 0, transition: { delay: 0.25 + i * 0.3, type: 'spring', stiffness: 300 } }}
                className="text-5xl"
                style={{ filter: i < result.stars ? 'none' : 'grayscale(1) opacity(0.3)' }}
              >
                ⭐
              </motion.span>
            ))}
          </div>
          <div className="mt-3 font-display text-4xl font-extrabold tabular">{result.correct}/{result.total}</div>
          <div className="font-bold text-ink-soft">
            {result.stars === 3 ? tr('Perfect! Nothing to fix.') : result.stars === 2 ? tr('Great work — one more try for 3 stars?') : tr('Done! Practise again to earn more stars.')}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-sm font-extrabold">
            <div className="rounded-2xl bg-gold-soft p-2 text-flame">{result.xp > 0 ? tr('+{0} XP', result.xp) : tr('XP cap')}</div>
            <div className="rounded-2xl bg-sunken p-2">🔥 ×{result.bestCombo}{result.newRecord && result.bestCombo > 1 ? ` · ${tr('record!')}` : ''}</div>
            <div className="rounded-2xl bg-sunken p-2">{tr('{0}-day streak', streak())}</div>
          </div>
          {result.improved && <div className="mt-3 rounded-2xl bg-good-soft p-2 text-sm font-extrabold text-good">{tr('New best: {0} stars!', result.stars)}</div>}
        </Card>

        {result.levelDone && (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { delay: 1.2 } }}>
            <Card className="mt-4 bg-gold-soft text-center">
              <div className="text-5xl">🎓</div>
              <div className="mt-1 font-display text-xl font-extrabold">{tr('{0} certificate unlocked!', lesson.level)}</div>
              <div className="text-sm font-semibold text-ink-soft">{tr('You finished every {0} lesson. Collect all stars for the gold trophy.', lesson.level)}</div>
            </Card>
          </motion.div>
        )}

        <div className="mt-6 space-y-3">
          {following && lessonOpen(following) && (
            <Button block size="lg" onClick={() => navigate(`/learn/academy/${following.id}`)}>
              {tr('Next: {0}', tr(following.title))} {following.emoji}
            </Button>
          )}
          {result.stars < 3 && <Button block size="lg" variant={following ? 'secondary' : 'primary'} onClick={start}>{tr('Try for 3 stars')}</Button>}
          {result.correct < result.total && <Button block variant="secondary" onClick={() => navigate('/mistakes')}>📒 {tr('See my mistakes')}</Button>}
          <Button block variant="secondary" onClick={() => setPhase('intro')}>{tr('Read the rules again')}</Button>
          <Button block variant="ghost" onClick={() => navigate('/learn/academy')}>{tr('Back to the Academy')}</Button>
        </div>
      </div>
    )
  }

  // intro
  return (
    <div>
      <PageHeader title={tr(lesson.title)} subtitle={`${lesson.level} · ${lesson.de}`} back="/learn/academy" right={prev ? <Stars n={prev.stars} /> : undefined} />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mesh rounded-[var(--radius-card)] p-5 shadow-card ring-1 ring-line/60">
        <div className="text-4xl">{lesson.emoji}</div>
        <div className="mt-2 font-display text-xl font-extrabold leading-snug">{lesson.hook}</div>
        {prev && <div className="mt-2 text-sm font-bold text-ink-soft">{tr('Best: {0}% · played {1}×', prev.best, prev.plays)}</div>}
      </motion.div>
      {prev && (
        <Button className="mt-3" block variant="secondary" onClick={start}>{tr('Skip to practice')}</Button>
      )}

      <h2 className="mb-2 mt-6 px-1 font-display text-lg font-extrabold">{tr('The rules')}</h2>
      <Card className="space-y-3">
        {lesson.rules.map((r, i) => (
          <div key={i} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-extrabold text-brand">{i + 1}</span>
            <p className="font-semibold leading-snug"><Rich text={r} /></p>
          </div>
        ))}
      </Card>

      <h2 className="mb-2 mt-6 px-1 font-display text-lg font-extrabold">{tr('Examples · tap to listen')}</h2>
      <div className="space-y-2">
        {lesson.examples.map((e) => (
          <button key={e.de} onClick={() => speak(e.de)} className="flex w-full items-start gap-3 rounded-2xl bg-elev p-3 text-left shadow-card active:scale-[0.99]">
            <Volume2 className="mt-0.5 size-5 shrink-0 text-brand" />
            <div className="min-w-0">
              <div className="font-bold">{e.de}</div>
              <div className="text-sm font-semibold text-ink-soft">{e.en}</div>
            </div>
          </button>
        ))}
      </div>

      <Card className="mt-4 flex gap-3 bg-gold-soft">
        <Lightbulb className="size-6 shrink-0 text-flame" />
        <div>
          <div className="text-xs font-extrabold uppercase tracking-wider text-flame">{tr('Memory trick')}</div>
          <p className="font-semibold leading-snug">{lesson.tip}</p>
        </div>
      </Card>

      <div className="mt-6">
        <Button block size="lg" onClick={start}>{tr('Start practice · {0} questions', lesson.exercises.length)}</Button>
        <p className="mt-2 text-center text-xs font-semibold text-ink-faint">{tr('3 stars for a perfect run. Wrong answers come back once at the end.')}</p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------ daily mix & mistake gym
function Practice({ mode }: { mode: 'mix' | 'mistakes' }) {
  const navigate = useNavigate()
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<QuizResult | null>(null)
  const build = () => {
    const ids = mode === 'mix' ? dailyMixIds(10) : shuffle(mistakes()).slice(0, 10)
    return ids.map((x) => exerciseById(x)?.exercise).filter((e): e is QuizItem => !!e)
  }
  const [items, setItems] = useState<QuizItem[]>(build)
  const title = mode === 'mix' ? tr('Daily mix') : tr('Mistake gym')

  if (!items.length && !result) {
    return (
      <div>
        <PageHeader title={title} back="/learn/academy" />
        <EmptyState
          icon={mode === 'mix' ? '📘' : '🎉'}
          title={mode === 'mix' ? tr('Finish a lesson first') : tr('No mistakes to fix 🎉')}
          action={<Button onClick={() => navigate('/learn/academy')}>{tr('Back to the Academy')}</Button>}
        />
      </div>
    )
  }

  if (result) {
    const stars = starsFor(result.correct, result.total)
    const left = mistakes().length
    return (
      <div>
        <PageHeader title={title} back="/learn/academy" />
        {stars >= 2 && <Confetti />}
        <Card className="text-center">
          <div className="text-6xl">{mode === 'mix' ? '🔀' : '💪'}</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">{result.correct}/{result.total}</div>
          <Stars n={stars} size="size-7" className="mt-2 justify-center" />
          <div className="mt-2 font-bold text-ink-soft">
            {mode === 'mistakes' ? (left ? tr('{0} mistakes left in the gym', left) : tr('Gym empty — every mistake fixed!')) : tr('Daily goal done — see you tomorrow!')}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-extrabold">
            <div className="rounded-2xl bg-gold-soft p-2 text-flame">{result.xp > 0 ? tr('+{0} XP', result.xp) : tr('XP cap')}</div>
            <div className="rounded-2xl bg-sunken p-2">{tr('{0}-day streak', streak())}</div>
          </div>
        </Card>
        <div className="mt-6 space-y-3">
          {(mode === 'mix' || left > 0) && (
            <Button block size="lg" onClick={() => { setItems(build()); setResult(null); setRound((r) => r + 1) }}>{tr('Another round')}</Button>
          )}
          <Button block variant="ghost" onClick={() => navigate('/learn/academy')}>{tr('Back to the Academy')}</Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title={title} subtitle={tr('Grammar Academy')} back="/learn/academy" />
      <AcademyQuiz
        key={round}
        items={items}
        title={title}
        onDone={(r) => {
          markActive()
          setResult(r)
          haptic('success')
          window.scrollTo(0, 0)
        }}
      />
    </div>
  )
}
