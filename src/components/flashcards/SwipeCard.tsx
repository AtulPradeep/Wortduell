import { tr } from '../../lib/i18n'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import clsx from 'clsx'
import { haptic } from '../../lib/haptics'
import { Button } from '../ui/Button'

export type Grade = 0 | 1 | 2 | 3

const SWIPE_THRESHOLD = 110

/**
 * Big flashcard: tap to flip (3D), swipe right = know (grade 2), swipe left = practise (grade 0).
 * Keyboard: Space/Enter flips, → knows, ← practise, 1–4 grade explicitly.
 * Remount with a new `key` for each card.
 */
export function SwipeCard({ front, back, flipped, onFlip, onGrade, disabled, accent = 'brand' }: {
  front: ReactNode
  back: ReactNode
  flipped: boolean
  onFlip: () => void
  onGrade: (grade: Grade) => void
  disabled?: boolean
  accent?: 'brand' | 'p1' | 'p2'
}) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-250, 0, 250], [-14, 0, 14])
  const knowOpacity = useTransform(x, [20, SWIPE_THRESHOLD], [0, 1])
  const practiseOpacity = useTransform(x, [-SWIPE_THRESHOLD, -20], [1, 0])
  const tint = useTransform(
    x,
    [-200, 0, 200],
    ['color-mix(in oklab, var(--bad) 18%, transparent)', 'rgba(0,0,0,0)', 'color-mix(in oklab, var(--good) 18%, transparent)'],
  )
  const done = useRef(false)

  const fling = useCallback(
    (dir: 1 | -1, grade: Grade) => {
      if (done.current || disabled) return
      done.current = true
      haptic(dir === 1 ? 'success' : 'tap')
      void animate(x, dir * (window.innerWidth + 200), { duration: 0.28, ease: 'easeIn' }).then(() => onGrade(grade))
    },
    [disabled, onGrade, x],
  )

  const grade = useCallback(
    (g: Grade) => {
      if (g >= 2) fling(1, g)
      else fling(-1, g)
    },
    [fling],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        onFlip()
      } else if (e.key === 'ArrowRight') grade(2)
      else if (e.key === 'ArrowLeft') grade(0)
      else if (flipped && ['1', '2', '3', '4'].includes(e.key)) grade((Number(e.key) - 1) as Grade)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipped, grade, onFlip])

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative min-h-[52dvh] flex-1 [perspective:1200px]">
        <motion.div
          className="absolute inset-0 touch-pan-y"
          style={{ x, rotate }}
          drag={disabled ? false : 'x'}
          dragElastic={0.9}
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={(_, info) => {
            if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 700) fling(1, 2)
            else if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -700) fling(-1, 0)
          }}
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        >
          <motion.div
            className="relative h-full w-full cursor-pointer [transform-style:preserve-3d]"
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            onTap={(e) => {
              // elements marked data-noflip (e.g. audio / article buttons) handle their own taps
              if ((e.target as HTMLElement | null)?.closest?.('[data-noflip]')) return
              if (Math.abs(x.get()) < 5) onFlip()
            }}
          >
            {/* iOS Safari still hit-tests faces hidden by backface-visibility, so the
                invisible side must not receive taps (otherwise front buttons are dead) */}
            <Face accent={accent} inactive={flipped}>{front}</Face>
            <Face accent={accent} back inactive={!flipped}>
              {back}
            </Face>
          </motion.div>

          <motion.div className="pointer-events-none absolute inset-0 rounded-[2rem]" style={{ background: tint }} />
          <motion.div
            style={{ opacity: knowOpacity }}
            className="pointer-events-none absolute left-6 top-8 -rotate-12 rounded-xl border-4 border-good px-3 py-1 font-display text-2xl font-extrabold text-good"
          >{tr('WEISS ICH')}</motion.div>
          <motion.div
            style={{ opacity: practiseOpacity }}
            className="pointer-events-none absolute right-6 top-8 rotate-12 rounded-xl border-4 border-bad px-3 py-1 font-display text-2xl font-extrabold text-bad"
          >{tr('ÜBEN')}</motion.div>
        </motion.div>
      </div>

      <div className="mt-5 min-h-[6.5rem]">
        {flipped ? (
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { g: 0, label: tr('Again'), cls: 'bg-bad-soft text-bad' },
                { g: 1, label: tr('Hard'), cls: 'bg-gold-soft text-flame' },
                { g: 2, label: tr('Good'), cls: 'bg-good-soft text-good' },
                { g: 3, label: tr('Easy'), cls: 'bg-brand-soft text-brand' },
              ] as const
            ).map((b) => (
              <motion.button
                key={b.g}
                whileTap={{ scale: 0.94 }}
                disabled={disabled}
                onClick={() => grade(b.g)}
                className={clsx('h-14 rounded-2xl text-sm font-extrabold', b.cls)}
              >
                {b.label}
              </motion.button>
            ))}
            <p className="col-span-4 mt-1 text-center text-xs font-bold text-ink-faint">{tr('Swipe → I know it · ← need practice')}</p>
          </div>
        ) : (
          <div>
            <Button block size="lg" variant="secondary" onClick={onFlip} disabled={disabled}>{tr('Show answer')}</Button>
            <p className="mt-2 text-center text-xs font-bold text-ink-faint">{tr('Tap the card to flip · swipe to grade')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function Face({ children, back, accent, inactive }: { children: ReactNode; back?: boolean; accent: 'brand' | 'p1' | 'p2'; inactive?: boolean }) {
  return (
    <div
      className={clsx(
        'absolute inset-0 flex flex-col overflow-y-auto rounded-[2rem] bg-elev p-6 shadow-pop ring-1 ring-line [backface-visibility:hidden]',
        back && '[transform:rotateY(180deg)]',
        inactive && 'pointer-events-none',
      )}
      aria-hidden={inactive}
    >
      <div
        className={clsx(
          'absolute inset-x-0 top-0 h-2 rounded-t-[2rem]',
          accent === 'p1' ? 'bg-p1' : accent === 'p2' ? 'bg-p2' : 'brand-gradient',
        )}
      />
      {children}
    </div>
  )
}
