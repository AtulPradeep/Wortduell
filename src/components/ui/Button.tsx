import { motion, type HTMLMotionProps } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { haptic } from '../../lib/haptics'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'good' | 'gold'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'brand-gradient text-white shadow-[0_4px_0_0_var(--brand-strong)] active:shadow-none active:translate-y-[4px]',
  secondary: 'bg-elev text-ink border-2 border-line shadow-[0_3px_0_0_var(--line)] active:shadow-none active:translate-y-[3px]',
  ghost: 'bg-transparent text-ink-soft hover:bg-sunken',
  danger: 'bg-bad text-white shadow-[0_4px_0_0_color-mix(in_oklab,var(--bad)_70%,black)] active:shadow-none active:translate-y-[4px]',
  good: 'bg-good text-white shadow-[0_4px_0_0_color-mix(in_oklab,var(--good)_70%,black)] active:shadow-none active:translate-y-[4px]',
  gold: 'bg-gold text-[#3a2a00] shadow-[0_4px_0_0_color-mix(in_oklab,var(--gold)_70%,black)] active:shadow-none active:translate-y-[4px]',
}

const sizes: Record<Size, string> = {
  sm: 'h-10 px-4 text-sm rounded-xl gap-1.5',
  md: 'h-12 px-5 text-base rounded-2xl gap-2',
  lg: 'h-14 px-6 text-lg rounded-2xl gap-2',
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  loading?: boolean
  block?: boolean
  icon?: ReactNode
  children?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, block, icon, children, className, disabled, onClick, ...rest }: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: disabled || loading ? 1 : 0.97 }}
      className={clsx(
        'inline-flex select-none items-center justify-center font-extrabold tracking-tight transition-[transform,box-shadow,background-color,opacity] duration-100 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      disabled={disabled || loading}
      onClick={(e) => {
        haptic('tap')
        onClick?.(e)
      }}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" /> : icon}
      {children}
    </motion.button>
  )
}

export function IconButton({ label, children, className, ...rest }: HTMLMotionProps<'button'> & { label: string; children: ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      aria-label={label}
      title={label}
      className={clsx('grid size-11 place-items-center rounded-2xl text-ink-soft hover:bg-sunken active:bg-sunken', className)}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
