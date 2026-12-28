import { tr } from '../../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { markSeen } from '../../lib/recent'
import { shuffle } from '../../lib/text'
import { speak } from '../../lib/tts'
import { haptic } from '../../lib/haptics'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Confetti } from '../../components/ui/Confetti'
import type { Vocab } from '../../lib/types'
import { fitText } from '../../lib/fitText'
import { best, full, gameWords, meaning, rewardWin, saveBest, type GLevel } from './shared'

// Wortpaare: flip two cards at a time and match each German word with its meaning.

const PAIRS = 6

interface MCard {
  key: string
  pair: string
  text: string
  lang: 'de' | 'en'
  word: Vocab
}

function deal(words: Vocab[]): MCard[] {
  return shuffle(
    words.flatMap((w) => [
      { key: `${w.id}-de`, pair: w.id, text: full(w), lang: 'de' as const, word: w },
      { key: `${w.id}-en`, pair: w.id, text: meaning(w), lang: 'en' as const, word: w },
    ]),
  )
}

export function MemoryPairs({ level }: { level: GLevel }) {
  // a long queue of words; each board takes the next six
  const queue = useMemo(() => {
    const seenMeaning = new Set<string>()
    return gameWords(level, 'game-pairs', (w) => w.german.length <= 16).filter((w) => {
      // no two cards with the same English text on one board
      const m = meaning(w).toLowerCase()
      if (seenMeaning.has(m) || m.length > 22) return false
      seenMeaning.add(m)
      return true
    })
  }, [level])
  const [board, setBoard] = useState(0)
  const words = useMemo(() => queue.slice(board * PAIRS, board * PAIRS + PAIRS), [queue, board])
  const cards = useMemo(() => deal(words), [words])
  const [open, setOpen] = useState<string[]>([])
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)
  const [busy, setBusy] = useState(false)
  const done = cards.length > 0 && matched.size === words.length
  const key = `pairs:${level}`

  useEffect(() => {
    words.forEach((w) => markSeen('game-pairs', w.id))
  }, [words])

  useEffect(() => {
    if (!done) return
    saveBest(key, moves, true)
    rewardWin('wortpaare', moves <= 9)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  const flip = (c: MCard) => {
    if (busy || open.includes(c.key) || matched.has(c.pair)) return
    haptic('tap')
    if (c.lang === 'de') speak(c.text)
    const next = [...open, c.key]
    setOpen(next)
    if (next.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = next.map((k) => cards.find((x) => x.key === k)!)
    if (a.pair === b.pair) {
      haptic('success')
      setMatched((s) => new Set(s).add(a.pair))
      setOpen([])
    } else {
      setBusy(true)
      window.setTimeout(() => {
        haptic('error')
        setOpen([])
        setBusy(false)
      }, 900)
    }
  }

  const nextBoard = () => {
    setOpen([])
    setMatched(new Set())
    setMoves(0)
    setBoard((b) => b + 1)
  }

  const record = best(key, true)
  if (!cards.length) return null
  return (
    <div className="mt-4">
      {done && <Confetti count={50} />}
      <div className="flex items-center justify-between px-1 text-sm font-extrabold text-ink-soft">
        <span>{tr('Board {0}', board + 1)}</span>
        <span className="tabular">{tr('{0} moves · best {1}', moves, Number.isFinite(record) ? record : '—')}</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {cards.map((c) => {
          const isOpen = open.includes(c.key) || matched.has(c.pair)
          const isMatched = matched.has(c.pair)
          return (
            <motion.button
              key={c.key + (isOpen ? '-open' : '-closed')}
              onClick={() => flip(c)}
              initial={{ rotateY: 90 }}
              animate={{ rotateY: 0 }}
              transition={{ duration: 0.18 }}
              className={clsx(
                'h-24 min-w-0 overflow-hidden rounded-2xl p-1.5 text-center font-extrabold leading-tight',
                isOpen && fitText(c.text, 'sm'),
                !isOpen && 'brand-gradient text-2xl text-white/80 shadow-[0_3px_0_0_var(--brand-strong)]',
                isOpen && !isMatched && (c.lang === 'de' ? 'bg-elev ring-2 ring-brand' : 'bg-elev ring-2 ring-line'),
                isMatched && 'bg-good-soft text-good ring-2 ring-good',
              )}
            >
              {isOpen ? (
                <span lang={c.lang} className="word-fit flex h-full flex-col items-center justify-center overflow-hidden">
                  {c.lang === 'en' && <span className="text-[10px] text-ink-faint">EN</span>}
                  <span className="line-clamp-4 w-full">{c.text}</span>
                </span>
              ) : (
                '?'
              )}
            </motion.button>
          )
        })}
      </div>
      {done ? (
        <Card className="mt-4 text-center">
          <div className="font-display text-xl font-extrabold text-good">{tr('All pairs found in {0} moves! 🎉', moves)}</div>
          <div className="mt-3 space-y-1 text-left text-sm font-semibold">
            {words.map((w) => (
              <button key={w.id} onClick={() => speak(full(w))} className="block w-full truncate rounded-lg px-2 py-1 text-left hover:bg-sunken">
                <span className="font-extrabold">{full(w)}</span> <span className="text-ink-soft">— {meaning(w)}</span>
              </button>
            ))}
          </div>
          <Button className="mt-4" block size="lg" onClick={nextBoard}>{tr('Next board')}</Button>
        </Card>
      ) : (
        <p className="mt-4 text-center text-xs font-semibold text-ink-faint">{tr('Find each German word and its English meaning. Fewer moves = better.')}</p>
      )}
    </div>
  )
}
