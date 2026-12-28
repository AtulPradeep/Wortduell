import { tr } from '../../lib/i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Heart, Trophy, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { COMMON_WORDS } from '../../content/common'
import { freshFirst, markSeen } from '../../lib/recent'
import { speak } from '../../lib/tts'
import { comboTone, haptic } from '../../lib/haptics'
import { recordAnswer } from '../../lib/learnStats'
import { shuffle } from '../../lib/text'
import { fitText } from '../../lib/fitText'
import { api } from '../../lib/api'
import { useAsync } from '../../hooks/useAsync'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Confetti } from '../../components/ui/Confetti'
import { GenderWord } from '../../components/ui/GenderWord'
import type { SurvivalBoard, Vocab } from '../../lib/types'
import { best, full, LEVELS, meaning, rewardWin, saveBest, type GLevel } from './shared'

// Überleben: answer until your first mistake. Every 8 right answers the words get one level harder
// and the clock gets shorter. Harder words are worth more points (A1 1 … C1 5).

const STEP = 8
const SEEN = 'game-survival'
const PLAYABLE = ['noun', 'verb', 'adjective', 'adverb']

interface Q {
  word: Vocab
  toGerman: boolean // English shown, pick the German word
  options: string[]
  answer: string
}

const limitFor = (right: number) => Math.max(4, 10 - right * 0.2)

function makeQuestion(word: Vocab, pool: Vocab[], toGerman: boolean): Q {
  const label = (w: Vocab) => (toGerman ? full(w) : meaning(w))
  const answer = label(word)
  const seen = new Set([answer.toLowerCase(), meaning(word).toLowerCase(), word.german.toLowerCase()])
  const distract: string[] = []
  // same word type first, so the options look alike
  for (const w of [...shuffle(pool.filter((o) => o.word_type === word.word_type)), ...shuffle(pool)]) {
    const l = label(w)
    if (seen.has(l.toLowerCase()) || seen.has(meaning(w).toLowerCase()) || seen.has(w.german.toLowerCase())) continue
    seen.add(l.toLowerCase())
    seen.add(meaning(w).toLowerCase())
    seen.add(w.german.toLowerCase())
    distract.push(l)
    if (distract.length === 3) break
  }
  return { word, toGerman, answer, options: shuffle([answer, ...distract]) }
}

export function Survival({ level }: { level: GLevel }) {
  const start = LEVELS.indexOf(level)
  const pools = useMemo(
    () => LEVELS.map((l) => freshFirst(COMMON_WORDS.filter((w) => w.level === l && PLAYABLE.includes(w.word_type) && w.german.length <= 22 && meaning(w).length <= 40), SEEN)),
    [],
  )
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready')
  const [q, setQ] = useState<Q | null>(null)
  const [right, setRight] = useState(0)
  const [score, setScore] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [left, setLeft] = useState(10)
  const [missed, setMissed] = useState<Q | null>(null)
  const [board, setBoard] = useState<SurvivalBoard | null>(null)
  const [newBest, setNewBest] = useState(false)
  const used = useRef(new Set<string>())
  const deadline = useRef(0)
  const lastTick = useRef(0)
  const key = 'survival'

  const initial = useAsync(() => api.survivalBoard().catch(() => null), [])
  const shownBoard = board ?? initial.data ?? null

  const lvl = Math.min(LEVELS.length - 1, start + Math.floor(right / STEP))

  const next = useCallback(
    (rightSoFar: number) => {
      const li = Math.min(LEVELS.length - 1, start + Math.floor(rightSoFar / STEP))
      const pool = pools[li].length >= 8 ? pools[li] : pools.flat()
      const word = pool.find((w) => !used.current.has(w.id)) ?? pool[Math.floor(Math.random() * pool.length)]
      used.current.add(word.id)
      markSeen(SEEN, word.id)
      const question = makeQuestion(word, pool, rightSoFar % 3 === 2)
      setQ(question)
      setPicked(null)
      const limit = limitFor(rightSoFar)
      deadline.current = performance.now() + limit * 1000
      lastTick.current = Math.ceil(limit)
      setLeft(limit)
      if (!question.toGerman) speak(full(word))
    },
    [pools, start],
  )

  const begin = () => {
    used.current = new Set()
    setRight(0)
    setScore(0)
    setMissed(null)
    setNewBest(false)
    setState('play')
    next(0)
  }

  const finish = useCallback(
    (finalScore: number, words: number) => {
      const isBest = finalScore > 0 && finalScore > best(key)
      saveBest(key, finalScore)
      setNewBest(isBest)
      if (words >= 15) rewardWin('ueberleben', words >= 30)
      if (finalScore > 0) api.submitSurvival(finalScore, words).then(setBoard).catch(() => {})
      setState('over')
    },
    [],
  )

  const fail = useCallback(
    (question: Q, chosen: string | null) => {
      haptic('error')
      recordAnswer(false)
      setPicked(chosen ?? '')
      setMissed(question)
      speak(full(question.word))
      window.setTimeout(() => finish(score, right), 1400)
    },
    [finish, score, right],
  )

  // the clock: a smooth bar, ticks in the last three seconds, a miss when it runs out
  useEffect(() => {
    if (state !== 'play' || !q || picked !== null) return
    let raf = 0
    const loop = () => {
      const s = Math.max(0, (deadline.current - performance.now()) / 1000)
      setLeft(s)
      const whole = Math.ceil(s)
      if (whole < lastTick.current) {
        lastTick.current = whole
        if (whole > 0 && whole <= 3) haptic('tick')
      }
      if (s <= 0) fail(q, null)
      else raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [state, q, picked, fail])

  const choose = (opt: string) => {
    if (!q || picked !== null || state !== 'play') return
    if (opt !== q.answer) return fail(q, opt)
    setPicked(opt)
    recordAnswer(true)
    comboTone(right)
    if ((right + 1) % STEP === 0 && lvl < LEVELS.length - 1) haptic('success')
    const r = right + 1
    setRight(r)
    setScore((s) => s + lvl + 1)
    window.setTimeout(() => next(r), 450)
  }

  // ------------------------------------------------------------ screens
  const Board = shownBoard && shownBoard.top.length > 0 && (
    <Card className="mt-4">
      <div className="mb-2 flex items-center gap-2 font-display font-extrabold">
        <Trophy className="size-5 text-gold" /> {tr('This week')}
      </div>
      <ol className="space-y-1.5">
        {shownBoard.top.slice(0, 10).map((p, i) => (
          <li key={p.id} className={clsx('flex items-center gap-3 rounded-xl px-2 py-1.5', p.is_me && 'bg-brand-soft')}>
            <span className="w-5 text-center font-extrabold tabular text-ink-faint">{i + 1}</span>
            <span className="text-xl">{p.emoji}</span>
            <span className="min-w-0 flex-1 truncate font-bold">{p.is_me ? tr('You') : p.name}</span>
            <span className="font-display font-extrabold tabular">{p.best}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs font-semibold text-ink-faint">{tr('You and your friends · resets every Monday')}</p>
    </Card>
  )

  if (state === 'ready') {
    return (
      <div className="mt-4">
        <Card className="text-center">
          <div className="text-5xl">❤️‍🔥</div>
          <div className="mt-2 font-display text-xl font-extrabold">{tr('Überleben')}</div>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            {tr('One mistake and it is over. Every {0} right answers the words get harder and the clock gets faster. Harder words give more points.', STEP)}
          </p>
          <div className="mt-2 text-sm font-bold text-ink-faint">
            {tr('Your best: {0}', best(key))}
            {shownBoard ? ` · ${tr('this week: {0}', shownBoard.best)}` : ''}
          </div>
          <Button className="mt-5" block size="lg" onClick={begin}>{tr('Start at {0}', level)}</Button>
        </Card>
        {Board}
      </div>
    )
  }

  if (state === 'over') {
    return (
      <div className="mt-4">
        {newBest && <Confetti />}
        <Card className="text-center">
          <div className="text-5xl">{newBest ? '🏆' : '💀'}</div>
          <div className="mt-2 font-display text-5xl font-extrabold tabular">{score}</div>
          <div className="mt-1 font-bold text-ink-soft">{tr('{0} words in a row · reached {1}', right, LEVELS[lvl])}</div>
          <div className="mt-1 text-sm font-bold text-ink-faint">{newBest ? tr('New personal best!') : tr('Your best: {0}', best(key))}</div>
        </Card>
        {missed && (
          <Card className="mt-3 py-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr('The word that got you')}</div>
            <button onClick={() => speak(full(missed.word))} className="mt-1 flex w-full items-center gap-2 text-left">
              <span lang="de" className="min-w-0 flex-1 font-extrabold">
                <GenderWord article={missed.word.article} german={missed.word.german} /> <span className="font-semibold text-ink-soft">= {meaning(missed.word)}</span>
              </span>
              <Volume2 className="size-5 shrink-0 text-brand" />
            </button>
          </Card>
        )}
        {Board}
        <Button className="mt-5" block size="lg" onClick={begin}>{tr('Play again')}</Button>
      </div>
    )
  }

  if (!q) return null
  const limit = limitFor(right)
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between px-1 font-extrabold">
        <span className="flex items-center gap-1.5 text-bad">
          <Heart className="size-5 fill-bad" /> <span className="rounded-full bg-sunken px-2 py-0.5 text-xs text-ink-soft">{LEVELS[lvl]}</span>
        </span>
        <span className="tabular text-ink-soft">
          {right > 0 && <span className="mr-2 text-flame">🔥 {right}</span>}
          {tr('{0} pts', score)}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken">
        <div className={clsx('h-full rounded-full', left <= 3 ? 'bg-bad' : 'bg-brand')} style={{ width: `${(left / limit) * 100}%` }} />
      </div>
      <motion.div key={q.word.id} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.12 }}>
        <Card className="mt-3 py-8 text-center">
          {q.toGerman ? (
            <div lang="en" className={clsx('word-fit px-3 font-display font-extrabold text-brand', fitText(meaning(q.word), 'md'))}>{meaning(q.word)}</div>
          ) : (
            <div lang="de" className={clsx('word-fit px-3 font-display font-extrabold', fitText(full(q.word), 'md'))}>
              <GenderWord article={q.word.article} german={q.word.german} />
            </div>
          )}
          <div className="mt-2 text-xs font-extrabold uppercase tracking-wider text-ink-faint">{q.toGerman ? tr('Pick the German word') : tr('What does it mean?')}</div>
        </Card>
      </motion.div>
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {q.options.map((opt) => {
          const isAnswer = picked !== null && opt === q.answer
          const isWrong = picked === opt && opt !== q.answer
          return (
            <motion.button
              key={opt}
              whileTap={{ scale: picked !== null ? 1 : 0.97 }}
              disabled={picked !== null}
              onClick={() => choose(opt)}
              lang={q.toGerman ? 'de' : 'en'}
              className={clsx(
                'word-fit min-h-14 rounded-2xl border-2 px-4 py-3 text-left text-lg font-extrabold',
                isAnswer && 'border-good bg-good-soft text-good',
                isWrong && 'border-bad bg-bad-soft text-bad',
                !isAnswer && !isWrong && 'border-line bg-elev shadow-[0_3px_0_0_var(--line)]',
              )}
            >
              {opt}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
