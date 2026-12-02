import { tr } from '../../lib/i18n'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, back, right }: { title: ReactNode; subtitle?: ReactNode; back?: boolean | string; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-2 flex items-center gap-2 bg-bg/85 px-4 pb-3 pt-safe backdrop-blur-xl">
      {back && (
        <button
          onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
          aria-label={tr('Back')}
          className="-ml-2 grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken"
        >
          <ChevronLeft className="size-7" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="truncate text-sm font-semibold text-ink-soft">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}
