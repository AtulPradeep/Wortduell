import { tr } from '../../lib/i18n'
import clsx from 'clsx'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from './Button'

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton rounded-2xl', className)} />
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-label={tr('Loading')}>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-44 w-full rounded-[1.5rem]" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  )
}

export function EmptyState({ icon, title, body, action }: { icon: string; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 text-5xl">{icon}</div>
      <h3 className="font-display text-xl font-extrabold">{title}</h3>
      {body && <p className="mt-1 max-w-xs text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="m-4 flex flex-col items-center rounded-3xl bg-bad-soft px-6 py-8 text-center">
      <AlertTriangle className="mb-2 size-8 text-bad" />
      <p className="font-bold text-ink">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" icon={<RefreshCw className="size-4" />} onClick={onRetry}>{tr('Try again')}</Button>
      )}
    </div>
  )
}
