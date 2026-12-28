import { tr } from '../../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Timer, X } from 'lucide-react'
import clsx from 'clsx'
import { markSeen } from '../../lib/recent'
import { speak } from '../../lib/tts'
import { haptic } from '../../lib/haptics'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Confetti } from '../../components/ui/Confetti'
import type { Vocab } from '../../lib/types'
import { fitText } from '../../lib/fitText'
import { best, full, gameWords, meaning, rewardWin, saveBest, type GLevel } from './shared'

// Blitz: does the German word match the English meaning? Answer as fast as you can.
// Streaks multiply your points.

const SECONDS = 60

interface Round {
  word: Vocab
  shown: string
  match: boolean
}

function makeRounds(words: Vocab[]): Round[] {
  return words.map((w, i) => {
    const match = Math.random() < 0.5
    if (match) return { word: w, shown: meaning(w), match }
    // a wrong meaning from a nearby word of the same type, so it is not too obvious
    const others = words.slice(i + 1, i + 40).concat(words.slice(Math.max(0, i - 40), i))
    const decoy = others.find((o) => o.word_type === w.word_type && meaning(o).toLowerCase() !== meaning(w).toLowerCase()) ?? others[0]
    return decoy ? { word: w, shown: meaning(decoy), match: false } : { word: w, shown: meaning(w), match: true }
  })
}

export function Blitz({ level }: { level: GLevel }) {
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready')
  const [rounds, setRounds] = useState<Round[]>([])
  const [n, setN] = useState(0)
  const [left, setLeft] = useState(SECONDS)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const [mistakes, setMistakes] = useState<Round[]>([])
  const timer = useRef<number | undefined>(undefined)
  const r = rounds[n]
  const key = `blitz:${level}`
  const mult = 1 + Math.floor(streak / 5)

  const start = () => {
    setRounds(makeRounds(gameWords(level, 'game-blitz', (w) => w.german.length <= 18).slice(0, 300)))
    setN(0)
    setLeft(SECONDS)
    setScore(0)
    setStreak(0)
    setMistakes([])
    setState('play')
  }

  useEffect(() => {
    if (state !== 'play') return
    if (flash) return
    timer.current = window.setInterval(() => setLeft((s) => s - 1), 1000)
    return () => window.clearInterval(timer.current)
  }, [state, flash])

  useEffect(() => {
    if (state === 'play' && left <= 0) {
      window.clearInterval(timer.current)
      saveBest(key, score)
      const right = n - mistakes.length
      if (right >= 15) rewardWin('blitz', right >= 20 && right / Math.max(1, n) >= 0.9)
      setState('over')
    }
  }, [left, state, key, score, n, mistakes.length])

  useEffect(() => {
    if (state === 'play' && r) markSeen('game-blitz', r.word.id)
  }, [state, r])

  const answer = (yes: boolean) => {
    if (!r || state !== 'play' || flash) return
    const ok = yes === r.match
    if (ok) {
      haptic('success')
      setScore((s) => s + mult)
      setStreak((s) => s + 1)
    } else {
      haptic('error')
      setStreak(0)
      setMistakes((m) => [...m, r])
    }
    // show the result on the card, then move on (the clock pauses meanwhile)
    setFlash(ok ? 'ok' : 'bad')
    window.setTimeout(() => {
      setFlash(null)
      if (n + 1 >= rounds.length) setLeft(0)
      else setN((x) => x + 1)
    }, ok ? 550 : 1500)
  }

  useEffect(() => {
    if (state !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') answer(true)
      else if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (state === 'ready') {
    return (
      <Card className="mt-4 text-center">
        <div className="text-5xl">⚡</div>
        <div className="mt-2 font-display text-xl font-extrabold">{tr('Blitz')}</div>
        <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('Does the German word match the English? Tap ✓ or ✗ as fast as you can. {0} seconds, streaks multiply your points!', SECONDS)}</p>
        <div className="mt-2 text-sm font-bold text-ink-faint">{tr('Best at {0}: {1}', level, best(key))}</div>
        <Button className="mt-5" block size="lg" onClick={start}>{tr('Start')}</Button>
      </Card>
    )
  }

  if (state === 'over') {
    return (
      <div className="mt-4">
        {score > 0 && score >= best(key) && <Confetti />}
        <Card className="text-center">
          <div className="text-5xl">⚡</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">{score}</div>
          <div className="mt-2 flex justify-center gap-3 font-extrabold">
            <span className="rounded-full bg-good-soft px-3 py-1 text-good">✓ {n - mistakes.length}</span>
            <span className="rounded-full bg-bad-soft px-3 py-1 text-bad">✗ {mistakes.length}</span>
          </div>
          <div className="mt-2 font-bold text-ink-soft">{tr('Best at {0}: {1}', level, best(key))}</div>
        </Card>
        {mistakes.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="px-1 text-sm font-extrabold text-ink-soft">{tr('Your mistakes')}</div>
            {mistakes.map((m) => (
              <Card key={m.word.id} className="py-3">
                <button onClick={() => speak(full(m.word))} className="block w-full text-left">
                  <div className="font-extrabold">{full(m.word)} = {meaning(m.word)}</div>
                  {!m.match && <div className="text-sm font-semibold text-bad">{tr('not „{0}“', m.shown)}</div>}
                </button>
              </Card>
            ))}
          </div>
        )}
        <Button className="mt-5" block size="lg" onClick={start}>{tr('Play again')}</Button>
      </div>
    )
  }

  if (!r) return null
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between px-1 font-extrabold">
        <span className={clsx('flex items-center gap-1 tabular', left <= 10 ? 'text-bad' : 'text-ink-soft')}><Timer className="size-5" />{left}s</span>
        <span className="tabular text-ink-soft">
          {mult > 1 && <span className="mr-2 text-flame">🔥 ×{mult}</span>}
          {tr('{0} pts', score)}
        </span>
      </div>
      <motion.div key={n} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.12 }}>
        <Card className={clsx('mt-3 py-8 text-center transition-colors', flash === 'ok' && 'bg-good-soft/40 ring-4 ring-good', flash === 'bad' && 'bg-bad-soft/40 ring-4 ring-bad')}>
          <div lang="de" className={clsx('word-fit px-3 font-display font-extrabold', fitText(full(r.word), 'md'))}>{full(r.word)}</div>
          <div className="my-3 text-2xl text-ink-faint">=</div>
          <div lang="en" className={clsx('word-fit px-3 font-display font-extrabold text-brand', r.shown.length > 40 ? 'text-lg' : 'text-2xl')}>{r.shown}</div>
          {flash && (
            <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={clsx('mx-auto mt-5 w-fit rounded-2xl px-4 py-2', flash === 'ok' ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
              <div className="font-display text-xl font-extrabold">{flash === 'ok' ? tr('✓ Richtig!') : tr('✗ Falsch')}</div>
              {flash === 'bad' && (
                <div className="text-sm font-bold text-ink">
                  {r.match ? tr('It does match: {0} = {1}', full(r.word), meaning(r.word)) : tr('{0} = {1}', full(r.word), meaning(r.word))}
                </div>
              )}
              {flash === 'ok' && !r.match && <div className="text-sm font-bold text-ink">{full(r.word)} = {meaning(r.word)}</div>}
            </motion.div>
          )}
        </Card>
      </motion.div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="danger" size="lg" disabled={!!flash} icon={<X className="size-6" strokeWidth={3} />} onClick={() => answer(false)}>{tr('Wrong')}</Button>
        <Button variant="good" size="lg" disabled={!!flash} icon={<Check className="size-6" strokeWidth={3} />} onClick={() => answer(true)}>{tr('Right')}</Button>
      </div>
      <p className="mt-3 text-center text-xs font-semibold text-ink-faint">{tr('Keyboard: ← wrong · → right')}</p>
    </div>
  )
}
