import { tr } from '../../lib/i18n'
import { Link } from 'react-router-dom'
import clsx from 'clsx'

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav className={clsx('flex flex-wrap justify-center gap-x-4 text-xs font-bold text-ink-faint', className)} aria-label={tr('Legal')}>
      <Link className="py-2 underline" to="/impressum">{tr('Imprint')}</Link>
      <Link className="py-2 underline" to="/datenschutz">{tr('Privacy')}</Link>
      <Link className="py-2 underline" to="/nutzung">{tr('Terms')}</Link>
    </nav>
  )
}
