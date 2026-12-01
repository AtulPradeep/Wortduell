import clsx from 'clsx'
import { motion, type HTMLMotionProps } from 'framer-motion'

export function Card({ className, children, interactive, ...rest }: HTMLMotionProps<'div'> & { interactive?: boolean }) {
  return (
    <motion.div
      whileTap={interactive ? { scale: 0.98 } : undefined}
      className={clsx('rounded-[var(--radius-card)] bg-elev p-4 shadow-card ring-1 ring-line/60', interactive && 'cursor-pointer', className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between px-1">
      <h2 className="font-display text-lg font-extrabold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}
