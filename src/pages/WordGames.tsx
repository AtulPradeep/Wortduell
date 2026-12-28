import { tr } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Heart, Lightbulb, SkipForward, Timer, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { markSeen } from '../lib/recent'
import { api } from '../lib/api'
import { articleColor, shuffle } from '../lib/text'
import { speak, ttsSupported } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { useAuth } from '../stores/auth'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Confetti } from '../components/ui/Confetti'
import type { Vocab } from '../lib/types'
import { best, defaultLevel, full, gameWords, LEVELS, plainWord, rewardWin, saveBest, up, type GLevel } from './games/shared'
import { ArticleRain } from './games/ArticleRain'
import { MemoryPairs } from './games/MemoryPairs'
import { Blitz } from './games/Blitz'
import { Survival } from './games/Survival'
import { WordSearch } from './games/WordSearch'

// Optional games with the built-in words. Just for fun: no XP, no streaks, no penalties.

type Game = 'search' | 'hunt' | 'tiles' | 'rain' | 'pairs' | 'blitz' | 'survival'
const LIVES = 6
const TILE_SECONDS = 90
const KEYS = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß']

const GAMES: { id: Game; icon: string; title: string; desc: string }[] = [
  { id: 'search', icon: '🔍', title: tr('Wortsuche'), desc: tr('A new word-search board every day') },
  { id: 'rain', icon: '🌧️', title: tr('Artikel-Regen'), desc: tr('Catch falling words with der, die or das') },
  { id: 'hunt', icon: '🔎', title: tr('Wortjagd'), desc: tr('Guess the hidden word letter by letter') },
  { id: 'survival', icon: '❤️‍🔥', title: tr('Überleben'), desc: tr('One mistake and it is over · weekly top list') },
  { id: 'blitz', icon: '⚡', title: tr('Blitz'), desc: tr('Right or wrong? 60 seconds, go!') },
  { id: 'pairs', icon: '🃏', title: tr('Wortpaare'), desc: tr('Flip cards, match German and English') },
  { id: 'tiles', icon: '🧩', title: tr('Buchstabensalat'), desc: tr('Unscramble letter tiles against the clock') },
]

export default function WordGames() {
  const prefs = useAuth((s) => s.prefs)
  const [game, setGame] = useState<Game | null>(null)
  const [level, setLevel] = useState<GLevel>(defaultLevel(prefs?.learning_level))
  const g = GAMES.find((x) => x.id === game)
  const [xpToday, setXpToday] = useState<{ earned: number; cap: number } | null>(null)
  useEffect(() => {
    const load = () => api.gameXpToday().then(setXpToday).catch(() => {})
    load()
    window.addEventListener('wd-game-xp', load)
    return () => window.removeEventListener('wd-game-xp', load)
  }, [])
  return (
    <div>
      <PageHeader title={g ? `${g.icon} ${g.title}` : tr('Word games')} subtitle={tr('Win a game: +10 XP, great win: +15 XP')} back="/learn" />
      {xpToday && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-gold-soft px-4 py-2.5 text-sm font-extrabold text-flame">
          <span>⭐</span>
          <div className="min-w-0 flex-1">
            <div>{xpToday.earned >= xpToday.cap ? tr('Game XP done for today — play on for fun!') : tr('Game XP today: {0} / {1}', xpToday.earned, xpToday.cap)}</div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/60">
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (xpToday.earned / xpToday.cap) * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
      <Segmented value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />
      {!game ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {GAMES.map((x, i) => (
            <motion.button
              key={x.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setGame(x.id)}
              className={clsx('rounded-3xl bg-elev p-4 text-left shadow-card ring-1 ring-line', i === 0 && 'col-span-2 bg-gradient-to-br from-brand-soft to-elev')}
            >
              <div className="flex items-start justify-between">
                <div className="text-4xl">{x.icon}</div>
                {x.id === 'search' && <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-extrabold text-white">{tr('Daily')}</span>}
                {x.id === 'survival' && <span className="rounded-full bg-flame px-2.5 py-1 text-xs font-extrabold text-white">{tr('New')}</span>}
              </div>
              <div className="mt-2 font-display text-lg font-extrabold">{x.title}</div>
              <div className="text-sm font-semibold leading-snug text-ink-soft">{x.desc}</div>
            </motion.button>
          ))}
        </div>
      ) : (
        <>
          <button onClick={() => setGame(null)} className="mt-3 px-1 text-sm font-extrabold text-brand">{tr('← All games')}</button>
          {game === 'search' && <WordSearch key={level} level={level} />}
          {game === 'hunt' && <WordHunt key={level} level={level} />}
          {game === 'tiles' && <LetterTiles key={level} level={level} />}
          {game === 'rain' && <ArticleRain key={level} level={level} />}
          {game === 'pairs' && <MemoryPairs key={level} level={level} />}
          {game === 'blitz' && <Blitz key={level} level={level} />}
          {game === 'survival' && <Survival key={level} level={level} />}
        </>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Wortjagd
// Guess the hidden German word letter by letter from its English meaning.
function WordHunt({ level }: { level: GLevel }) {
  const queue = useMemo(() => gameWords(level, 'game-hunt', plainWord(4, 12)), [level])
  const [n, setN] = useState(0)
  const [guessed, setGuessed] = useState<Set<string>>(new Set())
  const [misses, setMisses] = useState(0)
  const [streak, setStreak] = useState(0)
  const [score, setScore] = useState(0)
  const word = queue.length ? queue[n % queue.length] : null
  const letters = word ? word.german.toLowerCase().split('') : []
  const won = !!word && letters.every((c) => guessed.has(c))
  const lost = misses >= LIVES
  const done = won || lost

  useEffect(() => {
    if (word) markSeen('game-hunt', word.id)
  }, [word])

  const guess = (c: string, hintCost = 0) => {
    if (!word || done || guessed.has(c)) return
    const m = misses + hintCost
    if (hintCost) setMisses(m)
    const next = new Set(guessed).add(c)
    setGuessed(next)
    if (letters.includes(c)) {
      haptic('tap')
      if (letters.every((x) => next.has(x))) {
        haptic('success')
        const pts = letters.length * (LIVES - m)
        setScore((s) => {
          saveBest(`hunt:${level}`, s + pts)
          return s + pts
        })
        setStreak((s) => s + 1)
        rewardWin('wortjagd', m === 0)
        speak(full(word))
      }
    } else {
      haptic('error')
      setMisses(m + 1)
      if (m + 1 >= LIVES) {
        setStreak(0)
        speak(full(word))
      }
    }
  }

  // a hint reveals one hidden letter and costs a life
  const hint = () => {
    const hidden = letters.filter((c) => !guessed.has(c))
    if (!hidden.length || done || misses >= LIVES - 1) return
    guess(hidden[Math.floor(Math.random() * hidden.length)], 1)
  }

  const next = () => {
    setGuessed(new Set())
    setMisses(0)
    setN((x) => x + 1)
  }

  // physical keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (/^[a-zäöüß]$/.test(k)) guess(k)
      else if (e.key === 'Enter' && done) next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!word) return null
  return (
    <div className="mt-4">
      {won && <Confetti count={40} />}
      <div className="flex items-center justify-between px-1 text-sm font-extrabold text-ink-soft">
        <span className="flex gap-0.5">
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} className={clsx('size-5', i < LIVES - misses ? 'fill-bad text-bad' : 'text-line')} />
          ))}
        </span>
        <span>{tr('🔥 {0} · {1} pts · best {2}', streak, score, best(`hunt:${level}`))}</span>
      </div>

      <Card className="mt-3 text-center">
        <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('Find the German word for')}</div>
        <div className="mt-1 font-display text-2xl font-extrabold">{word.english}</div>
        <div className="mt-1 text-sm font-semibold text-ink-faint">
          {word.word_type}
          {word.article && (
            <>
              {' · '}
              <span className={clsx('font-extrabold', articleColor[word.article])}>{word.article}</span>
            </>
          )}
          {' · '}
          {tr('{0} letters', letters.length)}
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {letters.map((c, i) => {
            const show = guessed.has(c) || lost
            return (
              <motion.div
                key={i}
                animate={guessed.has(c) ? { rotateY: [90, 0] } : {}}
                className={clsx(
                  'grid size-10 place-items-center rounded-xl border-2 font-display text-xl font-extrabold',
                  show ? (guessed.has(c) ? 'border-good bg-good-soft text-good' : 'border-bad bg-bad-soft text-bad') : 'border-line bg-sunken',
                )}
              >
                {show ? up(c) : ''}
              </motion.div>
            )
          })}
        </div>
        {done && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
            <div className={clsx('font-display text-xl font-extrabold', won ? 'text-good' : 'text-bad')}>{won ? tr('Gefunden! 🎉') : tr('Schade! It was:')}</div>
            <div className="mt-1 font-bold">{full(word)}</div>
            {word.example_de && <div className="mt-2 text-sm font-semibold text-ink-soft">„{word.example_de}“</div>}
            <div className="mt-4 flex justify-center gap-2">
              {ttsSupported() && <Button variant="secondary" size="sm" icon={<Volume2 className="size-4" />} onClick={() => speak(full(word))}>{tr('Listen')}</Button>}
              <Button size="sm" onClick={next}>{tr('Next word')}</Button>
            </div>
          </motion.div>
        )}
      </Card>

      {!done && (
        <>
          <div className="mt-4 space-y-1.5">
            {KEYS.map((row) => (
              <div key={row} className="flex justify-center gap-1">
                {row.split('').map((c) => {
                  const used = guessed.has(c)
                  const hit = used && letters.includes(c)
                  return (
                    <button
                      key={c}
                      onClick={() => guess(c)}
                      disabled={used}
                      className={clsx(
                        'h-11 min-w-0 flex-1 max-w-10 rounded-lg text-base font-extrabold transition-colors',
                        !used && 'bg-elev shadow-[0_2px_0_0_var(--line)] ring-1 ring-line active:translate-y-[2px] active:shadow-none',
                        hit && 'bg-good text-white',
                        used && !hit && 'bg-sunken text-ink-faint',
                      )}
                    >
                      {up(c)}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="secondary" size="sm" icon={<Lightbulb className="size-4" />} onClick={hint} disabled={misses >= LIVES - 1}>{tr('Reveal a letter (−1 ♥)')}</Button>
            <Button variant="ghost" size="sm" icon={<SkipForward className="size-4" />} onClick={() => { setStreak(0); setMisses(LIVES) }}>{tr('Give up')}</Button>
          </div>
        </>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Buchstabensalat
// Rebuild as many scrambled words as you can before the clock runs out.
interface Tile {
  id: number
  c: string
}

function scramble(word: string): Tile[] {
  const tiles = word.toLowerCase().split('').map((c, id) => ({ id, c }))
  for (let i = 0; i < 10; i++) {
    const s = shuffle(tiles)
    if (s.map((t) => t.c).join('') !== word.toLowerCase()) return s
  }
  return tiles.reverse()
}

function LetterTiles({ level }: { level: GLevel }) {
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready')
  const [queue, setQueue] = useState<Vocab[]>([])
  const [n, setN] = useState(0)
  const [tiles, setTiles] = useState<Tile[]>([])
  const [picked, setPicked] = useState<Tile[]>([])
  const [left, setLeft] = useState(TILE_SECONDS)
  const [score, setScore] = useState(0)
  const [results, setResults] = useState<{ w: Vocab; ok: boolean }[]>([])
  const [shake, setShake] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  const word = queue[n]

  const load = (w: Vocab | undefined) => {
    setPicked([])
    if (w) {
      setTiles(scramble(w.german))
      markSeen('game-tiles', w.id)
    }
  }

  const start = () => {
    const q = gameWords(level, 'game-tiles', plainWord(4, 10)).slice(0, 80)
    setQueue(q)
    setN(0)
    setScore(0)
    setResults([])
    setLeft(TILE_SECONDS)
    load(q[0])
    setState('play')
  }

  useEffect(() => {
    if (state !== 'play') return
    timer.current = window.setInterval(() => setLeft((s) => s - 1), 1000)
    return () => window.clearInterval(timer.current)
  }, [state])

  useEffect(() => {
    if (state === 'play' && left <= 0) {
      window.clearInterval(timer.current)
      saveBest(`tiles:${level}`, score)
      const found = results.filter((r) => r.ok).length
      if (found >= 5) rewardWin('buchstabensalat', found >= 10)
      setState('over')
    }
  }, [left, state, level, score, results])

  const advance = (ok: boolean) => {
    if (!word) return
    setResults((r) => [...r, { w: word, ok }])
    const k = n + 1
    setN(k)
    if (k >= queue.length) setLeft(0)
    else load(queue[k])
  }

  const tap = (t: Tile) => {
    if (!word) return
    haptic('tap')
    const next = [...picked, t]
    setPicked(next)
    if (next.length === tiles.length) {
      if (next.map((x) => x.c).join('') === word.german.toLowerCase()) {
        haptic('success')
        setScore((s) => s + next.length)
        speak(full(word))
        advance(true)
      } else {
        haptic('error')
        setShake((s) => s + 1)
        window.setTimeout(() => setPicked([]), 350)
      }
    }
  }

  if (state === 'ready') {
    return (
      <Card className="mt-4 text-center">
        <div className="text-5xl">🧩</div>
        <div className="mt-2 font-display text-xl font-extrabold">{tr('Buchstabensalat')}</div>
        <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('Put the letters in the right order. {0} seconds — as many words as you can! One point per letter.', TILE_SECONDS)}</p>
        <div className="mt-2 text-sm font-bold text-ink-faint">{tr('Best at {0}: {1}', level, best(`tiles:${level}`))}</div>
        <Button className="mt-5" block size="lg" onClick={start}>{tr('Start')}</Button>
      </Card>
    )
  }

  if (state === 'over') {
    const found = results.filter((r) => r.ok).length
    return (
      <div className="mt-4">
        {score > 0 && score >= best(`tiles:${level}`) && <Confetti />}
        <Card className="text-center">
          <div className="text-5xl">⏰</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">{score}</div>
          <div className="font-bold text-ink-soft">{tr('{0} words found · best {1}', found, best(`tiles:${level}`))}</div>
        </Card>
        <div className="mt-4 space-y-2">
          {results.map((r) => (
            <Card key={r.w.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className={clsx('font-extrabold', r.ok ? 'text-good' : 'text-bad')}>{full(r.w)}</div>
                <div className="truncate text-sm font-semibold text-ink-soft">{r.w.english}</div>
              </div>
              {ttsSupported() && <button aria-label={tr('Listen')} onClick={() => speak(full(r.w))}><Volume2 className="size-5 text-ink-faint" /></button>}
            </Card>
          ))}
        </div>
        <Button className="mt-5" block size="lg" onClick={start}>{tr('Play again')}</Button>
      </div>
    )
  }

  if (!word) return null
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between px-1 font-extrabold">
        <span className={clsx('flex items-center gap-1 tabular', left <= 10 ? 'text-bad' : 'text-ink-soft')}><Timer className="size-5" />{left}s</span>
        <span className="tabular text-ink-soft">{tr('{0} pts', score)}</span>
      </div>
      <Card className="mt-3 text-center">
        <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('Unscramble')}</div>
        <div className="mt-1 font-display text-2xl font-extrabold">{word.english}</div>
        {word.article && <div className={clsx('mt-1 font-extrabold', articleColor[word.article])}>{word.article} …</div>}

        {/* answer row */}
        <motion.div key={shake} animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : {}} className="mt-5 flex min-h-12 flex-wrap justify-center gap-1.5">
          {tiles.map((_, i) => {
            const t = picked[i]
            return (
              <button
                key={i}
                onClick={() => t && setPicked(picked.slice(0, i))}
                className={clsx('grid size-11 place-items-center rounded-xl border-2 font-display text-xl font-extrabold', t ? 'border-brand bg-brand-soft text-brand' : 'border-dashed border-line')}
              >
                {t ? up(t.c) : ''}
              </button>
            )
          })}
        </motion.div>

        {/* tile rack */}
        <div className="mt-5 flex flex-wrap justify-center gap-1.5 rounded-2xl bg-sunken p-3">
          {tiles.map((t) => {
            const used = picked.some((p) => p.id === t.id)
            return (
              <motion.button
                key={t.id}
                whileTap={{ scale: 0.9 }}
                disabled={used}
                onClick={() => tap(t)}
                className={clsx(
                  'grid size-11 place-items-center rounded-xl font-display text-xl font-extrabold',
                  used ? 'opacity-0' : 'bg-[#f3e3c3] text-[#5a3d12] shadow-[0_3px_0_0_#c9a96b]',
                )}
              >
                {up(t.c)}
              </motion.button>
            )
          })}
        </div>
      </Card>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setPicked([])}>{tr('Clear')}</Button>
        <Button variant="ghost" size="sm" icon={<SkipForward className="size-4" />} onClick={() => advance(false)}>{tr('Skip')}</Button>
      </div>
    </div>
  )
}
