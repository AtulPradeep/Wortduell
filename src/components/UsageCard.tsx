import { locale, tr } from '../lib/i18n'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { Card, SectionTitle } from './ui/Card'

function duration(seconds: number) {
  const m = Math.round(seconds / 60)
  return m < 60 ? tr('{0} min', m) : tr('{0} h {1} min', Math.floor(m / 60), m % 60)
}

/** Own time in the app: today, the last 7 days and in total. Hidden if the server lacks it. */
export function UsageCard() {
  const { data } = useAsync(() => api.usage(), [])
  if (!data) return null
  const max = Math.max(60, ...data.days.map((d) => d.seconds))
  const week = data.days.reduce((n, d) => n + d.seconds, 0)
  return (
    <>
      <SectionTitle>{tr('Time spent')}</SectionTitle>
      <Card>
        <div className="grid grid-cols-3 gap-2 text-center">
          {([[tr('Today'), data.today], [tr('7 days'), week], [tr('Total'), data.total]] as const).map(([label, s]) => (
            <div key={label}>
              <div className="font-display text-xl font-extrabold tabular">{duration(s)}</div>
              <div className="text-xs font-bold text-ink-faint">{label}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex h-24 items-end gap-2" aria-hidden>
          {data.days.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="brand-gradient w-full rounded-lg" style={{ height: `${Math.max(3, (d.seconds / max) * 72)}px`, opacity: d.seconds ? 1 : 0.25 }} />
              <div className="text-[11px] font-bold text-ink-faint">{new Date(d.day + 'T12:00:00').toLocaleDateString(locale, { weekday: 'short' })}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs font-semibold text-ink-faint">{tr('Only you see this. Time counts while the app is open and in use.')}</p>
      </Card>
    </>
  )
}
