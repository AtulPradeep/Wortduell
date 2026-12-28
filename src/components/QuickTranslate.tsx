import { tr } from '../lib/i18n'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Languages, NotebookPen } from 'lucide-react'

/** Search bar on Home: type a word and jump straight into the translator. */
export function QuickTranslate() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const go = () => navigate(q.trim() ? `/translate?q=${encodeURIComponent(q.trim())}` : '/translate')
  return (
    <div className="mt-3 flex gap-2">
      <form
        className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-elev pl-4 pr-1.5 shadow-card ring-1 ring-line/60 focus-within:ring-2 focus-within:ring-brand"
        onSubmit={(e) => {
          e.preventDefault()
          go()
        }}
      >
        <Languages className="size-5 shrink-0 text-brand" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={450}
          enterKeyHint="search"
          placeholder={tr('Translate a word…')}
          aria-label={tr('Translate a word')}
          className="h-full min-w-0 flex-1 bg-transparent font-semibold text-ink placeholder:text-ink-faint focus:outline-none"
        />
        <button type="submit" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand active:scale-95" aria-label={tr('Translate')}>
          <ArrowRight className="size-4" />
        </button>
      </form>
      <Link to="/notes" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-elev text-gold shadow-card ring-1 ring-line/60" aria-label={tr('Notes')}>
        <NotebookPen className="size-5" />
      </Link>
    </div>
  )
}
