import { tr } from '../../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Shuffle, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { COMMON_WORDS, berlinToday } from '../../content/common'
import { speak } from '../../lib/tts'
import { haptic } from '../../lib/haptics'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Confetti } from '../../components/ui/Confetti'
import type { Vocab } from '../../lib/types'
import { full, LEVELS, meaning, rewardWin, type GLevel } from './shared'

// Wortsuche: a daily word-search board per level (the same for everyone that day).
// The clues are English; find the German words hidden in the grid.

// ------------------------------------------------------------------ seeded randomness
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function seededShuffle<T>(arr: T[], rand: () => number) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ------------------------------------------------------------------ board
interface Placed {
  word: Vocab
  text: string // upper-case letters in the grid
  r: number
  c: number
  dr: number
  dc: number
}
interface Board {
  size: number
  grid: string[][]
  placed: Placed[]
}

const CONFIG: Record<GLevel, { size: number; words: number; reverse: boolean }> = {
  A1: { size: 9, words: 6, reverse: false },
  A2: { size: 10, words: 7, reverse: false },
  B1: { size: 10, words: 8, reverse: true },
  B2: { size: 11, words: 9, reverse: true },
  C1: { size: 11, words: 10, reverse: true },
}
// filler letters roughly follow German letter frequency
const FILL = 'EEEEEEENNNNIIIIISSSSRRRRAAAATTTTDDDHHHUUULLLCCGGMMOOBBWFKZPVÜÄÖJY'
const DAY_MS = 86_400_000

function boardWords(level: GLevel, size: number) {
  const ok = (w: Vocab) => ['noun', 'verb', 'adjective', 'adverb'].includes(w.word_type) && /^[a-zA-ZäöüÄÖÜ]{3,}$/.test(w.german) && w.german.length <= size - 1
  const own = COMMON_WORDS.filter((w) => w.level === level && ok(w))
  // also easier words so small levels have enough
  const idx = LEVELS.indexOf(level)
  // A1 has nothing easier: its spare words come from A2
  const easier = COMMON_WORDS.filter((w) => (idx === 0 ? w.level === 'A2' : LEVELS.indexOf(w.level as GLevel) < idx) && ok(w))
  return { own, easier }
}

/** Builds a board. Daily boards take the next words from a fixed order, so words don't repeat for weeks. */
function buildBoard(level: GLevel, seedKey: string, day: number | null): Board {
  const cfg = CONFIG[level]
  const rand = rng(hash(seedKey))
  const { own, easier } = boardWords(level, cfg.size)
  const ordered = seededShuffle(own, rng(hash(`order:${level}`)))
  const pool =
    day === null
      ? seededShuffle([...own, ...easier], rand)
      : // today's slice of the fixed order; if a word does not fit, use easier words, never tomorrow's
        [...Array.from({ length: cfg.words }, (_, i) => ordered[(day * cfg.words + i) % ordered.length]), ...seededShuffle(easier, rand)]

  const dirs: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1]]
  if (cfg.reverse) dirs.push([0, -1], [-1, 0], [-1, -1], [1, -1])

  const grid: string[][] = Array.from({ length: cfg.size }, () => Array(cfg.size).fill(''))
  const placed: Placed[] = []
  const used = new Set<string>()
  for (const w of pool) {
    if (placed.length >= cfg.words) break
    const text = w.german.toUpperCase()
    if (used.has(text) || placed.some((p) => p.text.includes(text) || text.includes(p.text))) continue
    for (let attempt = 0; attempt < 150; attempt++) {
      const [dr, dc] = dirs[Math.floor(rand() * dirs.length)]
      const r = Math.floor(rand() * cfg.size)
      const c = Math.floor(rand() * cfg.size)
      const er = r + dr * (text.length - 1)
      const ec = c + dc * (text.length - 1)
      if (er < 0 || er >= cfg.size || ec < 0 || ec >= cfg.size) continue
      let fits = true
      for (let i = 0; i < text.length; i++) {
        const cell = grid[r + dr * i][c + dc * i]
        if (cell && cell !== text[i]) {
          fits = false
          break
        }
      }
      if (!fits) continue
      for (let i = 0; i < text.length; i++) grid[r + dr * i][c + dc * i] = text[i]
      placed.push({ word: w, text, r, c, dr, dc })
      used.add(text)
      break
    }
  }
  for (const row of grid) for (let c = 0; c < row.length; c++) if (!row[c]) row[c] = FILL[Math.floor(rand() * FILL.length)]
  return { size: cfg.size, grid, placed }
}

// ------------------------------------------------------------------ saved progress
interface Progress {
  found: string[]
  ms?: number
}
const storeKey = (date: string, level: GLevel) => `wd-wordsearch:${date}:${level}`
function loadProgress(date: string, level: GLevel): Progress {
  try {
    return JSON.parse(localStorage.getItem(storeKey(date, level)) ?? '{"found":[]}') as Progress
  } catch {
    return { found: [] }
  }
}
function saveProgress(date: string, level: GLevel, p: Progress) {
  try {
    localStorage.setItem(storeKey(date, level), JSON.stringify(p))
  } catch {
    /* storage unavailable */
  }
}
/** Days in a row the daily board was solved (at any level). */
function solvedStreak(today: string) {
  let n = 0
  for (let d = Date.parse(today + 'T12:00:00Z'); ; d -= DAY_MS) {
    const date = new Date(d).toISOString().slice(0, 10)
    const solved = LEVELS.some((l) => loadProgress(date, l).ms !== undefined)
    if (!solved) {
      if (date === today) continue
      break
    }
    n++
  }
  return n
}

const COLORS = ['#38bdf8', '#34d399', '#f472b6', '#facc15', '#a78bfa', '#fb923c', '#4ade80', '#f87171', '#60a5fa', '#c084fc']
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

// ------------------------------------------------------------------ component


export function WordSearch({ level }: { level: GLevel }) {
  const today = berlinToday()
  const dayNo = Math.floor(Date.parse(today + 'T00:00:00Z') / DAY_MS)
  const [extra, setExtra] = useState(0) // 0 = today's board, >0 = bonus boards
  const [salt, setSalt] = useState('')
  const board = useMemo(() => buildBoard(level, extra ? `extra:${level}:${today}:${extra}:${salt}` : `daily:${level}:${today}`, extra ? null : dayNo), [level, today, dayNo, extra, salt])
  const [found, setFound] = useState<string[]>(() => loadProgress(today, level).found)
  const [doneMs, setDoneMs] = useState<number | undefined>(() => loadProgress(today, level).ms)
  const [showGerman, setShowGerman] = useState(level === 'A1')
  const [sel, setSel] = useState<{ a: [number, number]; b: [number, number] } | null>(null)
  const [tapStart, setTapStart] = useState<[number, number] | null>(null)
  const [wrong, setWrong] = useState(0)
  const started = useRef(0)
  useEffect(() => {
    started.current = Date.now()
  }, [])
  const dragging = useRef(false)
  const gridRef = useRef<HTMLDivElement>(null)
  const done = board.placed.length > 0 && found.length === board.placed.length
  const streak = solvedStreak(today)

  useEffect(() => {
    if (!extra) saveProgress(today, level, { found, ms: doneMs })
  }, [found, doneMs, extra, today, level])

  const cellAt = (x: number, y: number): [number, number] | null => {
    const el = gridRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    const c = Math.floor(((x - rect.left) / rect.width) * board.size)
    const r = Math.floor(((y - rect.top) / rect.height) * board.size)
    if (r < 0 || c < 0 || r >= board.size || c >= board.size) return null
    return [r, c]
  }

  // snap the selection to a straight line (row, column or diagonal)
  const snap = (a: [number, number], b: [number, number]): [number, number] => {
    const dr = b[0] - a[0]
    const dc = b[1] - a[1]
    if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) return b
    if (Math.abs(dr) > Math.abs(dc) * 2) return [b[0], a[1]]
    if (Math.abs(dc) > Math.abs(dr) * 2) return [a[0], b[1]]
    const d = Math.min(Math.abs(dr), Math.abs(dc))
    return [a[0] + Math.sign(dr) * d, a[1] + Math.sign(dc) * d]
  }

  const check = (a: [number, number], b: [number, number]) => {
    const hit = board.placed.find((p) => {
      const end: [number, number] = [p.r + p.dr * (p.text.length - 1), p.c + p.dc * (p.text.length - 1)]
      const same = (x: [number, number], y: [number, number]) => x[0] === y[0] && x[1] === y[1]
      return (same(a, [p.r, p.c]) && same(b, end)) || (same(b, [p.r, p.c]) && same(a, end))
    })
    if (hit && !found.includes(hit.text)) {
      haptic('success')
      speak(full(hit.word))
      const next = [...found, hit.text]
      setFound(next)
      if (next.length === board.placed.length) {
        if (!extra) setDoneMs(Date.now() - started.current)
        rewardWin('wortsuche', !extra)
      }
    } else if (!(a[0] === b[0] && a[1] === b[1])) {
      haptic('error')
      setWrong((w) => w + 1)
    }
  }

  const onDown = (e: React.PointerEvent) => {
    if (done) return
    const cell = cellAt(e.clientX, e.clientY)
    if (!cell) return
    dragging.current = true
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    setSel({ a: tapStart ?? cell, b: cell })
  }
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current || !sel) return
    const cell = cellAt(e.clientX, e.clientY)
    if (cell) setSel({ a: sel.a, b: snap(sel.a, cell) })
  }
  const onUp = () => {
    if (!dragging.current || !sel) return
    dragging.current = false
    const { a, b } = sel
    if (a[0] === b[0] && a[1] === b[1]) {
      // a tap: first tap marks the start, the next tap the end
      if (tapStart && !(tapStart[0] === a[0] && tapStart[1] === a[1])) {
        check(tapStart, snap(tapStart, a))
        setTapStart(null)
        setSel(null)
      } else {
        setTapStart(tapStart ? null : a)
        setSel(tapStart ? null : { a, b })
      }
      return
    }
    check(a, b)
    setTapStart(null)
    setSel(null)
  }

  const newBonus = () => {
    setExtra((x) => x + 1)
    setSalt(String(Math.random()))
    setFound([])
    setDoneMs(undefined)
    setTapStart(null)
    setSel(null)
    started.current = Date.now()
  }
  const backToDaily = () => {
    setExtra(0)
    const p = loadProgress(today, level)
    setFound(p.found)
    setDoneMs(p.ms)
  }

  const line = (a: [number, number], b: [number, number], color: string, key: string, opacity = 0.55) => (
    <line key={key} x1={a[1] + 0.5} y1={a[0] + 0.5} x2={b[1] + 0.5} y2={b[0] + 0.5} stroke={color} strokeOpacity={opacity} strokeWidth={0.78} strokeLinecap="round" />
  )

  return (
    <div className="mt-4">
      {done && <Confetti />}
      <div className="flex items-center justify-between px-1 text-sm font-extrabold text-ink-soft">
        <span>{extra ? tr('Bonus board') : tr('Daily board · {0}', today.split('-').reverse().slice(0, 2).join('.'))}</span>
        <span>{tr('{0}/{1} found', found.length, board.placed.length)}{streak > 0 && ` · 🔥 ${streak}`}</span>
      </div>

      <motion.div key={wrong} animate={wrong ? { x: [0, -6, 6, -4, 4, 0] } : {}} className="mt-3">
        <div
          ref={gridRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => { dragging.current = false; setSel(null) }}
          className="relative aspect-square w-full touch-none select-none rounded-3xl bg-elev p-0 shadow-card ring-1 ring-line"
        >
          <svg viewBox={`0 0 ${board.size} ${board.size}`} className="pointer-events-none absolute inset-0 size-full">
            {board.placed.map((p, i) =>
              found.includes(p.text) ? line([p.r, p.c], [p.r + p.dr * (p.text.length - 1), p.c + p.dc * (p.text.length - 1)], COLORS[i % COLORS.length], p.text) : null,
            )}
            {sel && line(sel.a, sel.b, 'var(--brand)', 'sel', 0.35)}
          </svg>
          <div className="relative grid size-full" style={{ gridTemplateColumns: `repeat(${board.size}, 1fr)` }}>
            {board.grid.flatMap((row, r) =>
              row.map((ch, c) => (
                <div key={`${r}-${c}`} className={clsx('grid place-items-center font-display font-extrabold', board.size > 10 ? 'text-lg' : 'text-xl', tapStart && tapStart[0] === r && tapStart[1] === c && 'text-brand')}>
                  {ch}
                </div>
              )),
            )}
          </div>
        </div>
      </motion.div>
      <p className="mt-2 text-center text-xs font-semibold text-ink-faint">{tapStart ? tr('Now tap the last letter') : tr('Swipe across a word — or tap its first and last letter')}</p>

      {done && (
        <Card className="mt-4 text-center">
          <div className="font-display text-xl font-extrabold text-good">{extra ? tr('Board solved! 🎉') : tr('Daily board solved{0}! 🎉', doneMs ? tr(' in {0}', fmt(doneMs)) : '')}</div>
          {!extra && <div className="text-sm font-semibold text-ink-soft">{tr('A new board appears tomorrow.')}</div>}
        </Card>
      )}

      <div className="mt-4 flex items-center justify-between px-1">
        <div className="text-sm font-extrabold text-ink-soft">{tr('Find these words')}</div>
        <button onClick={() => setShowGerman((s) => !s)} className="flex items-center gap-1 text-sm font-bold text-brand">
          {showGerman ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {showGerman ? tr('Hide German') : tr('Show German')}
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {board.placed.map((p, i) => {
          const isFound = found.includes(p.text)
          return (
            <button
              key={p.text}
              onClick={() => isFound && speak(full(p.word))}
              className={clsx('rounded-2xl px-3 py-2 text-left ring-1', isFound ? 'ring-transparent' : 'bg-elev ring-line')}
              style={isFound ? { background: `${COLORS[i % COLORS.length]}33` } : undefined}
            >
              <div className={clsx('truncate text-sm font-semibold', isFound ? 'text-ink-soft line-through' : 'text-ink')}>{meaning(p.word)}</div>
              <div className="flex items-center gap-1 truncate font-extrabold">
                {isFound || showGerman ? full(p.word) : `${p.word.article ? p.word.article + ' ' : ''}${'_ '.repeat(p.text.length).trim()}`}
                {isFound && <Volume2 className="size-3.5 shrink-0 text-ink-faint" />}
              </div>
            </button>
          )
        })}
      </div>

      <div className="mt-5 flex gap-2">
        {extra ? (
          <Button variant="secondary" block onClick={backToDaily}>{tr('Back to the daily board')}</Button>
        ) : null}
        {(done || extra > 0) && <Button block icon={<Shuffle className="size-4" />} onClick={newBonus}>{tr('Bonus board')}</Button>}
      </div>
    </div>
  )
}
