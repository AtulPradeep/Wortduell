import { tr } from '../lib/i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { ChevronLeft, ChevronRight, Flag, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import { loadWords } from '../lib/words'
import { api } from '../lib/api'
import { toast } from '../stores/ui'
import { errorMessage } from '../lib/supabase'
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
import { Chip } from '../components/ui/Segmented'

const SWIPE_THRESHOLD = 90
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

type Sort = 'newest' | 'flagged' | 'az' | 'za' | 'level' | 'oldest'
const SORTS: { value: Sort; label: string }[] = [
  { value: 'newest', label: tr('Newest') },
  { value: 'flagged', label: tr('🚩 Flagged first') },
  { value: 'az', label: 'A → Z' },
  { value: 'za', label: 'Z → A' },
  { value: 'level', label: tr('Level A1 → C1') },
  { value: 'oldest', label: tr('Oldest') },
]
const SORT_KEY = 'wd-deck-sort'
const savedSort = (): Sort => {
  try {
    const v = localStorage.getItem(SORT_KEY) as Sort | null
    return v && SORTS.some((x) => x.value === v) ? v : 'newest'
  } catch {
    return 'newest'
  }
}

/** German alphabetical order, ignoring case and umlaut accents (ä sorts with a). */
const byGerman = new Intl.Collator('de', { sensitivity: 'base' })

function ordered(words: Vocab[], sort: Sort, flagged: Set<string>): Vocab[] {
  const list = [...words] // loaded newest first
  switch (sort) {
    case 'oldest':
      return list.reverse()
    case 'az':
      return list.sort((a, b) => byGerman.compare(a.german, b.german))
    case 'za':
      return list.sort((a, b) => byGerman.compare(b.german, a.german))
    case 'level':
      return list.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) || byGerman.compare(a.german, b.german))
    case 'flagged':
      return list.sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)))
    default:
      return list
  }
}

/** Browse every player-added word. Swipe left = next, right = previous. Flag words to practise them more. */
export default function WordDeck() {
  const navigate = useNavigate()
  const meId = useAuth((s) => s.me?.id)
  const { data, error, loading, reload } = useAsync(async () => {
    const [words, states] = await Promise.all([loadWords(), api.myWordStates().catch(() => [])])
    return { words: words.filter((w) => w.contributed_by), flagged: new Set(states.filter((st) => st.is_difficult).map((st) => st.vocab_id)) }
  }, [])
  const [flagged, setFlagged] = useState<Set<string> | null>(null)
  const flags = flagged ?? data?.flagged ?? new Set<string>()
  const [sort, setSortState] = useState<Sort>(savedSort)
  const [onlyFlagged, setOnlyFlagged] = useState(false)
  const [index, setIndex] = useState(0)
  // the order is fixed when the list or the sort changes, so flagging a card does not make it jump away
  const [orderFlags, setOrderFlags] = useState<Set<string> | null>(null)
  const words = useMemo(() => {
    const base = orderFlags ?? data?.flagged ?? new Set<string>()
    const list = ordered(data?.words ?? [], sort, base)
    return onlyFlagged ? list.filter((w) => base.has(w.id)) : list
  }, [data, sort, onlyFlagged, orderFlags])
  const word = words[index]

  const setSort = (v: Sort) => {
    setSortState(v)
    setOrderFlags(new Set(flags))
    setIndex(0)
    try {
      localStorage.setItem(SORT_KEY, v)
    } catch {
      /* not remembered */
    }
  }
  const toggleOnlyFlagged = () => {
    setOrderFlags(new Set(flags))
    setOnlyFlagged((v) => !v)
    setIndex(0)
  }

  const toggleFlag = async (w: Vocab) => {
    if (!meId) return
    const on = !flags.has(w.id)
    const next = new Set(flags)
    if (on) next.add(w.id)
    else next.delete(w.id)
    setFlagged(next)
    haptic(on ? 'success' : 'tap')
    try {
      await api.setWordFlags(w.id, meId, { is_difficult: on })
      if (on) toast({ title: tr('🚩 Flagged'), body: tr('It comes back in “Difficult words” flashcards.') })
    } catch (e) {
      const back = new Set(next)
      if (on) back.delete(w.id)
      else back.add(w.id)
      setFlagged(back)
      toast({ title: tr('Could not save the flag'), body: errorMessage(e), tone: 'error' })
    }
  }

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
        {flags.size > 0 && (
          <Button size="sm" variant="secondary" icon={<Flag className="size-4" />} onClick={() => navigate('/learn/flashcards?mode=de_en&scope=difficult')}>
            {tr('Practise {0}', flags.size)}
          </Button>
        )}
      </div>

      {data && data.words.length > 1 && (
        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
          <Chip active={onlyFlagged} onClick={toggleOnlyFlagged}>{tr('🚩 Only flagged ({0})', flags.size)}</Chip>
          {SORTS.map((x) => (
            <Chip key={x.value} active={sort === x.value} onClick={() => setSort(x.value)}>{x.label}</Chip>
          ))}
        </div>
      )}

      {loading && !data ? (
        <Skeleton className="mt-4 h-[55dvh] w-full rounded-[2rem]" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : !word && onlyFlagged ? (
        <EmptyState icon="🚩" title={tr('No flagged words yet')} body={tr('Tap the flag on a card to keep the word here and practise it more often.')} action={<Button onClick={toggleOnlyFlagged}>{tr('Show all words')}</Button>} />
      ) : !word ? (
        <EmptyState icon="📭" title={tr('No words yet')} body={tr('Words added by players show up here.')} action={<Button onClick={() => navigate('/vocabulary/add')}>{tr('Add words')}</Button>} />
      ) : (
        <>
          <ProgressBar value={index + 1} max={words.length} className="mt-2" />
          <BrowseCard
            key={word.id}
            word={word}
            isMine={word.contributed_by === meId}
            flagged={flags.has(word.id)}
            onFlag={() => void toggleFlag(word)}
            addedBy={word.contributed_by === meId ? 'you' : (word.contributor_name ?? 'a former player')}
            onPrev={index > 0 ? () => setIndex(index - 1) : undefined}
            onNext={index < words.length - 1 ? () => setIndex(index + 1) : undefined}
          />
        </>
      )}
    </div>
  )
}

function BrowseCard({ word, isMine, addedBy, flagged, onFlag, onPrev, onNext }: {
  word: Vocab
  isMine: boolean
  addedBy: string
  flagged: boolean
  onFlag: () => void
  onPrev?: () => void
  onNext?: () => void
}) {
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
          <button
            onClick={onFlag}
            onPointerDownCapture={(e) => e.stopPropagation()}
            aria-pressed={flagged}
            aria-label={flagged ? tr('Remove flag') : tr('Flag this word')}
            className={clsx('absolute right-4 top-4 grid size-11 place-items-center rounded-2xl transition-colors', flagged ? 'bg-bad text-white' : 'bg-sunken text-ink-faint')}
          >
            <Flag className={clsx('size-5', flagged && 'fill-current')} />
          </button>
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
