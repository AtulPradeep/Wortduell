import clsx from 'clsx'
import { motion } from 'framer-motion'

export function ProgressBar({ value, max = 1, tone = 'brand', className, height = 'h-3' }: {
  value: number
  max?: number
  tone?: 'brand' | 'p1' | 'p2' | 'gold' | 'good' | 'flame'
  className?: string
  height?: string
}) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0)) * 100
  const fill = { brand: 'brand-gradient', p1: 'bg-p1', p2: 'bg-p2', gold: 'bg-gold', good: 'bg-good', flame: 'bg-flame' }[tone]
  return (
    <div className={clsx('w-full overflow-hidden rounded-full bg-sunken', height, className)} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <motion.div
        className={clsx('relative h-full rounded-full', fill)}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      >
        <div className="absolute inset-x-2 top-[3px] h-[3px] rounded-full bg-white/35" />
      </motion.div>
    </div>
  )
}

export function Ring({ value, max, size = 64, stroke = 7, tone = 'brand', children }: {
  value: number
  max: number
  size?: number
  stroke?: number
  tone?: 'brand' | 'p1' | 'p2' | 'good' | 'gold'
  children?: React.ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, max ? value / max : 0))
  const color = { brand: 'var(--brand)', p1: 'var(--p1)', p2: 'var(--p2)', good: 'var(--good)', gold: 'var(--gold)' }[tone]
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--bg-sunken)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ type: 'spring', stiffness: 80, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
