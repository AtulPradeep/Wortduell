import { tr } from '../lib/i18n'
import { useState } from 'react'
import { Share2 } from 'lucide-react'
import { api } from '../lib/api'
import { formatDate } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { WeeklyRecap } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Segmented } from '../components/ui/Segmented'
import { ErrorState, PageSkeleton } from '../components/ui/States'

const range = (r: WeeklyRecap) => `${formatDate(r.from)} – ${formatDate(r.to)}`
const top = (r: WeeklyRecap) => (r.players[0]?.xp > 0 ? r.players[0] : null)
const streak = (r: WeeklyRecap) => [...r.players].sort((a, b) => b.streak - a.streak)[0]

/** Draws the recap as a 1080×1350 image. */
async function drawCard(r: WeeklyRecap): Promise<Blob | null> {
  const cv = document.createElement('canvas')
  cv.width = 1080
  cv.height = 1350
  const x = cv.getContext('2d')
  if (!x) return null
  const g = x.createLinearGradient(0, 0, 1080, 1350)
  g.addColorStop(0, '#7c5cff')
  g.addColorStop(1, '#ff4f8b')
  x.fillStyle = g
  x.fillRect(0, 0, 1080, 1350)
  x.fillStyle = '#fff'
  x.textAlign = 'center'
  const line = (t: string, y: number, size: number, weight = 800) => {
    x.font = `${weight} ${size}px Nunito, system-ui, sans-serif`
    x.fillText(t, 540, y, 980)
  }
  line('Wortduell', 150, 84)
  line(range(r), 220, 42, 600)
  const t = top(r)
  line(tr('Player of the week'), 380, 46, 600)
  line(t ? `${t.emoji} ${t.name}` : tr('Nobody yet'), 475, 88)
  if (t) line(tr('{0} XP', t.xp), 545, 50, 600)
  line(tr('Hardest word'), 710, 46, 600)
  line(r.hardest ? r.hardest.german : '—', 805, 84)
  if (r.hardest) line(tr('missed {0}×', r.hardest.wrong), 875, 50, 600)
  const s = streak(r)
  line(tr('Longest streak right now'), 1040, 46, 600)
  line(s && s.streak > 0 ? tr('{0} {1} · {2} days', s.emoji, s.name, s.streak) : '—', 1130, 72)
  return new Promise((res) => cv.toBlob(res, 'image/png'))
}

export default function Recap() {
  const meId = useAuth((s) => s.me?.id)
  const [week, setWeek] = useState<'1' | '0'>('1')
  const { data: r, error, loading, reload } = useAsync(() => api.weeklyRecap(Number(week)), [week])
  const [busy, setBusy] = useState(false)

  const share = async () => {
    if (!r) return
    setBusy(true)
    try {
      const blob = await drawCard(r)
      const file = blob && new File([blob], 'wortduell-recap.png', { type: 'image/png' })
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: tr('Wortduell recap') })
      } else if (blob) {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'wortduell-recap.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast({ title: tr('Could not share the recap'), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader back title={tr('Weekly recap')} subtitle={r ? range(r) : undefined} />
      <Segmented value={week} onChange={setWeek} options={[{ value: '1', label: tr('Last week') }, { value: '0', label: tr('This week') }]} />
      {loading ? (
        <PageSkeleton />
      ) : error || !r ? (
        <ErrorState message={error ?? 'Could not load the recap.'} onRetry={() => void reload()} />
      ) : (
        <>
          <div className="brand-gradient mt-4 space-y-5 rounded-[2rem] p-6 text-center text-white shadow-pop">
            <Fact label={tr('Player of the week')} value={top(r) ? `${top(r)!.emoji} ${top(r)!.name}` : 'Nobody yet'} sub={top(r) ? tr('{0} XP', top(r)!.xp) : undefined} />
            <Fact label={tr('Hardest word')} value={r.hardest?.german ?? '—'} sub={r.hardest ? tr('{0} · missed {1}×{2}', r.hardest.english, r.hardest.wrong, r.hardest.author ? tr(' · by {0}', r.hardest.author) : '') : undefined} />
            <Fact label={tr('Longest streak right now')} value={streak(r)?.streak > 0 ? `${streak(r).emoji} ${streak(r).name}` : '—'} sub={streak(r)?.streak > 0 ? tr('{0} days', streak(r).streak) : undefined} />
          </div>
          <Button block size="lg" className="mt-4" loading={busy} icon={<Share2 className="size-5" />} onClick={() => void share()}>{tr('Share')}</Button>
          <Card className="mt-4 divide-y divide-line overflow-hidden !p-0">
            {r.players.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-2xl">{p.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-extrabold">{p.id === meId ? tr('You') : p.name}</div>
                  <div className="text-xs font-semibold text-ink-soft">{tr('{0} duel wins · {1} words added', p.wins, p.words)}</div>
                </div>
                <span className="font-display font-extrabold text-gold tabular">{tr('{0} XP', p.xp)}</span>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-sm font-bold text-white/85">{label}</div>
      <div className="break-words font-display text-3xl font-extrabold">{value}</div>
      {sub && <div className="text-sm font-bold text-white/85">{sub}</div>}
    </div>
  )
}
