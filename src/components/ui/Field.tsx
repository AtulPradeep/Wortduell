import clsx from 'clsx'
import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const base = 'w-full rounded-2xl border-2 border-line bg-elev px-4 font-semibold text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none transition-colors'

export function Label({ children, hint, warn }: { children: React.ReactNode; hint?: React.ReactNode; warn?: boolean }) {
  return (
    <span className="mb-1.5 flex items-center justify-between px-1 text-sm font-extrabold text-ink-soft">
      <span>{children}</span>
      {hint && <span className={clsx('text-xs font-bold', warn ? 'text-flame' : 'text-ink-faint')}>{hint}</span>}
    </span>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ className, invalid, ...rest }, ref) => <input ref={ref} className={clsx(base, 'h-12', invalid && 'border-bad', className)} {...rest} />,
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...rest }, ref) => (
  <textarea ref={ref} className={clsx(base, 'min-h-20 py-3', className)} {...rest} />
))

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx(base, 'h-12 appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10', className)} {...rest}>
      {children}
    </select>
  )
}
