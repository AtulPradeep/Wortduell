import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GUIDE, type GuideSection } from '../content/guide'
import { lang, tr } from '../lib/i18n'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Segmented } from '../components/ui/Segmented'

type Tab = 'start' | 'features' | 'improve'

/** How to start, what the app can do, and how to learn German faster. */
export default function Guide() {
  const [tab, setTab] = useState<Tab>('start')
  return (
    <div>
      <PageHeader back title={tr('How to use Wortduell')} />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'start', label: tr('Get started') }, { value: 'features', label: tr('Features') }, { value: 'improve', label: tr('Learn faster') }]} />
      <div className="mt-4 space-y-3">
        {GUIDE[lang][tab].map((s) => (
          <Section key={s.title} s={s} />
        ))}
      </div>
    </div>
  )
}

function Section({ s }: { s: GuideSection }) {
  return (
    <Card>
      <h2 className="flex items-start gap-2 font-display text-lg font-extrabold">
        <span aria-hidden>{s.icon}</span>
        {s.title}
      </h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 font-semibold text-ink-soft">
        {s.items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {s.link && (
        <Link to={s.link.to} className="mt-2 inline-block py-2 font-extrabold text-brand">
          {s.link.label} →
        </Link>
      )}
    </Card>
  )
}
