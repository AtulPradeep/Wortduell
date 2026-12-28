import { tr } from '../../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import clsx from 'clsx'
import { markSeen } from '../../lib/recent'
import { speak } from '../../lib/tts'
import { haptic } from '../../lib/haptics'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Confetti } from '../../components/ui/Confetti'
import type { Vocab } from '../../lib/types'
import { fitText } from '../../lib/fitText'
import { best, gameWords, meaning, rewardWin, saveBest, type GLevel } from './shared'

// Artikel-Regen: a noun falls down; catch it with der, die or das before it lands.
// Every catch makes the next word fall faster.

const LIVES = 3
const ARTS = ['der', 'die', 'das'] as const
const ART_STYLE: Record<string, string> = {
  der: 'bg-p1 text-white shadow-[0_4px_0_0_color-mix(in_oklab,var(--p1)_65%,black)]',
  die: 'bg-p2 text-white shadow-[0_4px_0_0_color-mix(in_oklab,var(--p2)_65%,black)]',
  das: 'bg-good text-white shadow-[0_4px_0_0_color-mix(in_oklab,var(--good)_65%,black)]',
}
const fallTime = (caught: number) => Math.max(2.2, 7 - caught * 0.18)

export function ArticleRain({ level }: { level: GLevel }) {
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready')
  const [queue, setQueue] = useState<Vocab[]>([])
  const [n, setN] = useState(0)
  const [lives, setLives] = useState(LIVES)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  const [missed, setMissed] = useState<Vocab[]>([])
  const answered = useRef(false)
  const area = useRef<HTMLDivElement>(null)
  const [fall, setFall] = useState(300)
  useEffect(() => {
    if (state === 'play' && area.current) setFall(area.current.offsetHeight - 70)
  }, [state])
  const word = queue[n]
  const rewarded = useRef(false)

  // XP once per game, when it ends
  useEffect(() => {
    if (state === 'play') rewarded.current = false
    if (state === 'over' && !rewarded.current) {
      rewarded.current = true
      if (score >= 10) rewardWin('artikel_regen', score >= 25)
    }
  }, [state, score])
  const key = `rain:${level}`

  const start = () => {
    setQueue(gameWords(level, 'game-rain', (w) => !!w.article).slice(0, 400))
    setN(0)
    setLives(LIVES)
    setScore(0)
    setCombo(0)
    setMissed([])
    setFlash(null)
    answered.current = false
    setState('play')
  }

  useEffect(() => {
    if (state === 'play' && word) markSeen('game-rain', word.id)
  }, [state, word])

  const finishWord = (ok: boolean, text: string) => {
    if (!word || answered.current) return
    answered.current = true
    setFlash({ ok, text })
    if (ok) {
      haptic('success')
      const c = combo + 1
      setCombo(c)
      setScore((s) => s + 1 + Math.floor(c / 5))
    } else {
      haptic('error')
      setCombo(0)
      setMissed((m) => [...m, word])
      speak(`${word.article} ${word.german}`)
    }
    const left = ok ? lives : lives - 1
    if (!ok) setLives(left)
    window.setTimeout(() => {
      setFlash(null)
      if (left <= 0 || n + 1 >= queue.length) {
        setScore((s) => {
          saveBest(key, s)
          return s
        })
        setState('over')
      } else {
        answered.current = false
        setN((x) => x + 1)
      }
    }, ok ? 350 : 1100)
  }

  const pick = (a: string) => {
    if (!word) return
    finishWord(a === word.article, a === word.article ? `${word.article} ${word.german} ✓` : tr('It is {0} {1}', word.article, word.german))
  }

  // keyboard: 1 / 2 / 3
  useEffect(() => {
    if (state !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      const i = ['1', '2', '3'].indexOf(e.key)
      if (i >= 0) pick(ARTS[i])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (state === 'ready') {
    return (
      <Card className="mt-4 text-center">
        <div className="text-5xl">🌧️</div>
        <div className="mt-2 font-display text-xl font-extrabold">{tr('Artikel-Regen')}</div>
        <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('Words fall from the sky. Tap der, die or das before they land. It gets faster — 3 lives!')}</p>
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
          <div className="text-5xl">☔</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">{score}</div>
          <div className="font-bold text-ink-soft">{tr('Best at {0}: {1}', level, best(key))}</div>
        </Card>
        {missed.length > 0 && (
          <Card className="mt-4">
            <div className="mb-2 text-sm font-extrabold text-ink-soft">{tr('Remember these')}</div>
            <div className="flex flex-wrap gap-2">
              {missed.map((w) => (
                <button key={w.id} onClick={() => speak(`${w.article} ${w.german}`)} className="rounded-full bg-sunken px-3 py-1.5 text-sm font-bold">
                  <span className={clsx(w.article === 'der' ? 'text-p1' : w.article === 'die' ? 'text-p2' : 'text-good')}>{w.article}</span> {w.german}
                </button>
              ))}
            </div>
          </Card>
        )}
        <Button className="mt-5" block size="lg" onClick={start}>{tr('Play again')}</Button>
      </div>
    )
  }

  if (!word) return null
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between px-1 font-extrabold">
        <span className="flex gap-0.5">
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} className={clsx('size-5', i < lives ? 'fill-bad text-bad' : 'text-line')} />
          ))}
        </span>
        <span className="tabular text-ink-soft">
          {combo >= 5 && <span className="mr-2 text-flame">🔥 ×{1 + Math.floor(combo / 5)}</span>}
          {tr('{0} pts', score)}
        </span>
      </div>

      <div ref={area} className="relative mt-3 h-[46dvh] overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200/60 to-sunken ring-1 ring-line">
        <motion.div
          key={word.id}
          initial={{ y: -80 }}
          animate={{ y: fall }}
          style={{ opacity: flash ? 0.3 : 1 }}
          transition={{ duration: fallTime(score), ease: 'linear' }}
          onAnimationComplete={() => !answered.current && finishWord(false, tr('Too slow! {0} {1}', word.article, word.german))}
          className="absolute inset-x-0 top-0 flex justify-center"
        >
          <div className="mx-4 min-w-0 rounded-2xl bg-elev px-5 py-3 text-center shadow-card ring-1 ring-line">
            <div lang="de" className={clsx('word-fit font-display font-extrabold', fitText(word.german, 'md'))}>{word.german}</div>
            <div lang="en" className="word-fit line-clamp-2 text-xs font-semibold text-ink-faint">{meaning(word)}</div>
          </div>
        </motion.div>
        {flash && (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-x-4 bottom-4 flex justify-center">
            <div className={clsx('rounded-2xl px-4 py-2 font-display text-lg font-extrabold', flash.ok ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>{flash.text}</div>
          </motion.div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {ARTS.map((a) => (
          <motion.button key={a} whileTap={{ scale: 0.94 }} onClick={() => pick(a)} disabled={!!flash} className={clsx('h-16 rounded-2xl font-display text-2xl font-extrabold active:translate-y-[4px] active:shadow-none', ART_STYLE[a])}>
            {a}
          </motion.button>
        ))}
      </div>
    </div>
  )
}
