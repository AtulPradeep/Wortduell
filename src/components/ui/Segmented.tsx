import clsx from 'clsx'
import { motion } from 'framer-motion'
import { useId } from 'react'

export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: React.ReactNode }[]
  className?: string
}) {
  const id = useId()
  return (
    <div className={clsx('flex rounded-2xl bg-sunken p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('relative h-10 flex-1 rounded-xl px-2 text-sm font-extrabold transition-colors', value === o.value ? 'text-ink' : 'text-ink-soft')}
        >
          {value === o.value && <motion.div layoutId={`seg-${id}`} className="absolute inset-0 rounded-xl bg-elev shadow-card" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'h-9 shrink-0 rounded-full px-3.5 text-sm font-bold transition-colors',
        active ? 'bg-ink text-bg' : 'bg-elev text-ink-soft ring-1 ring-line',
      )}
    >
      {children}
    </button>
  )
}
