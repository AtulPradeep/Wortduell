import { tr } from '../lib/i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import { loadWords } from '../lib/words'
import { haptic } from '../lib/haptics'
import { articleColor, nounColor, withArticle } from '../lib/text'
import { speak } from '../lib/tts'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import type { Vocab } from '../lib/types'
import { fitText } from '../lib/fitText'
import { WordSocial } from '../components/flashcards/WordSocial'
import { Button, IconButton } from '../components/ui/Button'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'

const SWIPE_THRESHOLD = 90

/** Browse every player-added word, newest first. Swipe left = next, right = previous. No grading. */
export default function WordDeck() {
  const navigate = useNavigate()
  const meId = useAuth((s) => s.me?.id)
  const { data, error, loading, reload } = useAsync(async () => (await loadWords()).filter((w) => w.contributed_by), [])
  const [index, setIndex] = useState(0)
  const words = data ?? []
  const word = words[index]

  return (
    <div className="flex min-h-dvh flex-col pb-safe pt-safe">
      <div className="flex items-center gap-2">
        <IconButton label={tr('Close')} onClick={() => navigate('/')} className="-ml-2">
          <X className="size-7" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-extrabold">{tr('All words')}</div>
          {word && <div className="text-xs font-bold text-ink-soft tabular">{index + 1} / {words.length}</div>}
        </div>
      </div>

      {loading && !data ? (
        <Skeleton className="mt-4 h-[55dvh] w-full rounded-[2rem]" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : !word ? (
        <EmptyState icon="📭" title={tr('No words yet')} body={tr('Words added by players show up here.')} action={<Button onClick={() => navigate('/vocabulary/add')}>{tr('Add words')}</Button>} />
      ) : (
        <>
          <ProgressBar value={index + 1} max={words.length} className="mt-2" />
          <BrowseCard
            key={word.id}
            word={word}
            isMine={word.contributed_by === meId}
            addedBy={word.contributed_by === meId ? 'you' : (word.contributor_name ?? 'a former player')}
            onPrev={index > 0 ? () => setIndex(index - 1) : undefined}
            onNext={index < words.length - 1 ? () => setIndex(index + 1) : undefined}
          />
        </>
      )}
    </div>
  )
}

function BrowseCard({ word, isMine, addedBy, onPrev, onNext }: { word: Vocab; isMine: boolean; addedBy: string; onPrev?: () => void; onNext?: () => void }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-250, 0, 250], [-10, 0, 10])
  const leaving = useRef(false)

  const go = useCallback(
    (dir: 1 | -1) => {
      const done = dir === -1 ? onNext : onPrev
      if (!done || leaving.current) return
      leaving.current = true
      haptic('swipe')
      void animate(x, dir * (window.innerWidth + 200), { duration: 0.22, ease: 'easeIn' }).then(done)
    },
    [onNext, onPrev, x],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight') go(-1)
      else if (e.key === 'ArrowLeft') go(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  return (
    <div className="-mx-4 mt-4 flex flex-1 flex-col overflow-x-clip px-4">
      <div className="relative min-h-[46dvh] flex-1">
        <motion.div
          className="absolute inset-0 flex touch-pan-y flex-col overflow-y-auto rounded-[2rem] bg-elev p-6 text-center shadow-pop ring-1 ring-line"
          style={{ x, rotate }}
          drag="x"
          dragElastic={0.9}
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={(_, info) => {
            if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -700) go(-1)
            else if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 700) go(1)
          }}
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        >
          <div className="my-auto w-full min-w-0 py-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr(word.word_type)} · {word.level}</div>
            <div lang="de" className="mt-2 font-display font-extrabold leading-tight">
              {word.article && <div className={clsx('text-2xl', articleColor[word.article])}>{word.article}</div>}
              <div className={clsx('word-fit', nounColor[word.article ?? ''], fitText(word.german, 'lg'))}>{word.german}</div>
            </div>
            {word.plural && <div className="mt-1 text-sm font-semibold text-ink-faint">{tr('Plural: {0}', word.plural)}</div>}
            <div lang="en" className={clsx('word-fit mt-3 font-bold text-ink-soft', word.english.length > 50 ? 'text-base' : 'text-xl')}>{word.english}</div>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => speak(withArticle(word))}
              aria-label={tr('Play pronunciation')}
              className="mx-auto mt-5 grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"
            >
              <Volume2 className="size-6" />
            </motion.button>
            {word.example_de && (
              <div className="mt-5 rounded-2xl bg-sunken p-3">
                <div lang="de" className="word-fit font-bold">{word.example_de}</div>
                {word.example_en && <div lang="en" className="word-fit mt-1 text-sm font-semibold text-ink-soft">{word.example_en}</div>}
              </div>
            )}
          </div>
          <div className="truncate text-sm font-semibold text-ink-faint">{tr('Added by {0}', addedBy)}</div>
        </motion.div>
      </div>
      <div className="mt-4">
        <WordSocial word={word} isMine={isMine} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 pb-4">
        <Button variant="secondary" icon={<ChevronLeft className="size-5" />} disabled={!onPrev} onClick={() => go(1)}>{tr('Previous')}</Button>
        <Button variant="secondary" icon={<ChevronRight className="size-5" />} disabled={!onNext} onClick={() => go(-1)}>{tr('Next')}</Button>
      </div>
    </div>
  )
}
