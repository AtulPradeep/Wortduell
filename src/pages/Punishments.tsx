import { useState } from 'react'
import clsx from 'clsx'
import { Archive, ArchiveRestore, Check, Minus, Plus, ShieldAlert } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { formatDate, timeAgo } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth, usePlayer, useTone } from '../stores/auth'
import { toast } from '../stores/ui'
import type { Dashboard, Profile, Punishment, PunishmentCase, PunishmentStatus } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { ProgressBar } from '../components/ui/Progress'
import { Sheet } from '../components/ui/Sheet'
import { Input, Label, Textarea } from '../components/ui/Field'
import { Confetti } from '../components/ui/Confetti'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

const EMOJIS = ['🍝', '☕', '🧽', '🗣️', '🌙', '🎁', '🥐', '💆', '🧺', '🍰', '🚗', '🎬']

const STATUS_LABEL: Record<PunishmentStatus, string> = {
  awaiting_choice: 'Winner is choosing',
  assigned: 'Assigned',
  acknowledged: 'Accepted',
  done_claimed: 'Done — awaiting approval',
  approved: 'Approved',
  cancelled: 'Cancelled',
}

interface Data {
  cases: PunishmentCase[]
  catalogue: Punishment[]
  dash: Dashboard
}

export default function Punishments() {
  const { me, players } = useAuth()
  const tone = useTone()
  const player = usePlayer()
  const q = useAsync<Data>(async () => {
    const [cases, catalogue, dash] = await Promise.all([api.punishmentCases(), api.punishments(), api.dashboard()])
    return { cases, catalogue, dash }
  }, [])
  const reload = () => void q.reload({ silent: true })
  useRealtime(['punishment_cases', 'punishments', 'player_stats'], reload)
  useOnResume(reload)

  if (q.loading && !q.data) return <PageSkeleton />
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={() => void q.reload()} />
  const { cases, catalogue, dash } = q.data!
  const meP = me!
  const byId = (id: string) => player(id) ?? undefined
  const active = cases.filter((c) => !(c.status === 'approved' && c.counter_reset) && c.status !== 'cancelled')
  const history = cases
  // loss counters: yours, plus the other person in any active case (if they are still a friend)
  const others = new Set(active.map((c) => (c.loser_id === meP.id ? c.winner_id : c.loser_id)))
  const counterPeople = [dash.me, ...dash.friends.filter((f) => others.has(f.id))]

  return (
    <div>
      <PageHeader title="Punishments" back subtitle={`${dash.settings.loss_threshold} losses = punishment`} />

      {/* (1) Loss counters */}
      <Card>
        <div className="space-y-4">
          {counterPeople.map((p) => {
            const left = Math.max(0, dash.settings.loss_threshold - p!.stats.loss_counter)
            return (
              <div key={p!.id} className="flex items-center gap-3">
                <Avatar emoji={p!.avatar_emoji} tone={tone(p!.id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-sm font-extrabold">
                    <span>{p!.display_name}{p!.id === meP.id && ' (you)'}</span>
                    <span className="tabular">{p!.stats.loss_counter}/{dash.settings.loss_threshold}</span>
                  </div>
                  <ProgressBar value={p!.stats.loss_counter} max={dash.settings.loss_threshold} tone={left === 0 ? 'flame' : tone(p!.id)} className="mt-1.5" />
                  <div className="mt-1 text-xs font-bold text-ink-faint">
                    {left === 0 ? '⚖️ Punishment due' : `${left} more loss${left === 1 ? '' : 'es'} until punishment`}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <p className="mt-4 rounded-xl bg-sunken px-3 py-2 text-xs font-bold text-ink-soft">
          🔒 Nothing resets automatically. A loss counter only goes back to 0 when the friend who beat you explicitly resets it after approving a completed punishment.
        </p>
      </Card>

      {/* (2) Active cases */}
      <SectionTitle>Active</SectionTitle>
      {active.length === 0 ? (
        <Card><EmptyState icon="😇" title="No open punishments" body="Everyone is behaving. For now." /></Card>
      ) : (
        <div className="space-y-3">
          {active.map((c) => (
            <CaseCard key={c.id} c={c} meId={meP.id} loser={byId(c.loser_id)} winner={byId(c.winner_id)} catalogue={catalogue.filter((p) => p.is_active)} tone={tone} onDone={reload} />
          ))}
        </div>
      )}

      {/* (3) Catalogue */}
      <SectionTitle>Punishment list</SectionTitle>
      <Catalogue catalogue={catalogue} meId={meP.id} players={players} onChange={reload} />

      {/* (4) Rules */}
      <SectionTitle>Rules</SectionTitle>
      <ThresholdEditor current={dash.settings.loss_threshold} isAdmin={meP.is_admin} onChange={reload} />

      {/* (5) History */}
      <SectionTitle>History</SectionTitle>
      {history.length === 0 ? (
        <Card><EmptyState icon="📜" title="No history yet" body="Every punishment will be recorded here." /></Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden !p-0">
          {history.map((c) => <HistoryRow key={c.id} c={c} loser={byId(c.loser_id)} winner={byId(c.winner_id)} />)}
        </Card>
      )}
    </div>
  )
}

function useAction() {
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, success: string, after?: () => void) => {
    setBusy(true)
    try {
      await fn()
      toast({ title: success, tone: 'success' })
      after?.()
    } catch (e) {
      toast({ title: 'Something went wrong', body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

function CaseCard({ c, meId, loser, winner, catalogue, tone, onDone }: {
  c: PunishmentCase
  meId: string
  loser?: Profile
  winner?: Profile
  catalogue: Punishment[]
  tone: (id: string | null | undefined) => 'p1' | 'p2'
  onDone: () => void
}) {
  const { busy, run } = useAction()
  const [choice, setChoice] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const iAmWinner = c.winner_id === meId
  const iAmLoser = c.loser_id === meId
  const loserName = loser?.display_name ?? 'Loser'
  const winnerName = winner?.display_name ?? 'Winner'

  return (
    <Card className="overflow-hidden !p-0">
      {celebrate && <Confetti />}
      <div className="flex items-center gap-3 bg-sunken px-4 py-3">
        {loser && <Avatar emoji={loser.avatar_emoji} tone={tone(loser.id)} size="sm" />}
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{iAmLoser ? 'Your punishment' : `${loserName}'s punishment`}</div>
          <div className="text-xs font-bold text-ink-faint">Triggered at {c.losses_at_trigger} losses · {timeAgo(c.triggered_at)}</div>
        </div>
        <span className="rounded-full bg-gold-soft px-2.5 py-1 text-xs font-extrabold text-gold">{STATUS_LABEL[c.status]}</span>
      </div>

      <div className="p-4">
        <Steps status={c.status} reset={c.counter_reset} />

        {c.punishment_title && (
          <div className="my-4 flex items-center gap-3 rounded-2xl bg-brand-soft p-4">
            <span className="text-4xl">{c.punishment_emoji}</span>
            <span className="font-display text-xl font-extrabold">{c.punishment_title}</span>
          </div>
        )}

        {c.status === 'awaiting_choice' &&
          (iAmWinner ? (
            <>
              <p className="mt-4 font-bold">Choose {loserName}'s punishment:</p>
              {catalogue.length === 0 ? (
                <p className="mt-2 text-sm font-semibold text-ink-soft">The punishment list is empty — add one below first.</p>
              ) : (
                <div className="mt-3 grid gap-2">
                  {catalogue.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setChoice(p.id)}
                      className={clsx('flex min-h-14 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left font-bold transition-colors', choice === p.id ? 'border-brand bg-brand-soft' : 'border-line bg-elev')}
                    >
                      <span className="text-2xl">{p.emoji}</span>
                      <span className="flex-1">{p.title}</span>
                      {choice === p.id && <Check className="size-5 text-brand" />}
                    </button>
                  ))}
                </div>
              )}
              <Button block size="lg" className="mt-4" disabled={!choice} loading={busy} onClick={() => choice && run(() => api.choosePunishment(c.id, choice), 'Punishment assigned ⚖️', onDone)}>
                Assign punishment
              </Button>
            </>
          ) : (
            <p className="mt-4 text-center font-bold text-ink-soft">😬 {winnerName} is choosing your punishment…</p>
          ))}

        {c.status === 'assigned' &&
          (iAmLoser ? (
            <Button block size="lg" loading={busy} onClick={() => run(() => api.acknowledgePunishment(c.id), 'Punishment accepted 🫡', onDone)}>
              Acknowledge
            </Button>
          ) : (
            <p className="text-center font-bold text-ink-soft">Waiting for {loserName} to acknowledge.</p>
          ))}

        {c.status === 'acknowledged' &&
          (iAmLoser ? (
            <Button block size="lg" variant="good" loading={busy} onClick={() => run(() => api.markPunishmentDone(c.id), 'Marked as done ✅', onDone)}>
              I did it!
            </Button>
          ) : (
            <p className="text-center font-bold text-ink-soft">{loserName} accepted. Waiting for them to complete it.</p>
          ))}

        {c.status === 'done_claimed' &&
          (iAmWinner ? (
            <Button
              block
              size="lg"
              variant="good"
              loading={busy}
              onClick={() =>
                run(() => api.approvePunishment(c.id), 'Punishment approved 🎉', () => {
                  setCelebrate(true)
                  onDone()
                })
              }
            >
              Approve — it's done
            </Button>
          ) : (
            <p className="text-center font-bold text-ink-soft">Waiting for {winnerName} to approve.</p>
          ))}

        {c.status === 'approved' && !c.counter_reset &&
          (iAmWinner ? (
            <>
              <p className="mb-3 text-sm font-semibold text-ink-soft">
                Approved. {loserName}'s loss counter stays where it is until you decide to reset it.
              </p>
              <Button block variant="secondary" icon={<ShieldAlert className="size-5" />} onClick={() => setConfirmReset(true)}>
                Reset {loserName}'s loss streak
              </Button>
            </>
          ) : (
            <p className="text-center font-bold text-ink-soft">Approved! Only {winnerName} can reset your loss streak.</p>
          ))}
      </div>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset loss streak?">
        <p className="font-semibold text-ink-soft">
          This sets {loserName}'s loss counter back to 0. This cannot be undone.
        </p>
        <div className="mt-5 grid gap-3 pb-2">
          <Button
            block
            variant="danger"
            loading={busy}
            onClick={() =>
              run(() => api.resetLossStreak(c.id), `${loserName}'s loss streak reset 🧼`, () => {
                setConfirmReset(false)
                onDone()
              })
            }
          >
            Yes, reset to 0
          </Button>
          <Button block variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button>
        </div>
      </Sheet>
    </Card>
  )
}

const STEPS: { key: PunishmentStatus | 'reset'; label: string }[] = [
  { key: 'awaiting_choice', label: 'Chosen' },
  { key: 'assigned', label: 'Accepted' },
  { key: 'acknowledged', label: 'Done' },
  { key: 'done_claimed', label: 'Approved' },
  { key: 'reset', label: 'Reset' },
]
const ORDER: PunishmentStatus[] = ['awaiting_choice', 'assigned', 'acknowledged', 'done_claimed', 'approved']

function Steps({ status, reset }: { status: PunishmentStatus; reset: boolean }) {
  const reached = reset ? 5 : ORDER.indexOf(status)
  return (
    <ol className="flex items-center gap-1" aria-label="Punishment progress">
      {STEPS.map((s, i) => {
        const done = i < reached
        return (
          <li key={s.key} className="flex flex-1 flex-col items-center gap-1">
            <div className={clsx('h-2 w-full rounded-full', done ? 'bg-good' : i === reached ? 'bg-gold' : 'bg-sunken')} />
            <span className={clsx('text-[10px] font-extrabold uppercase', done ? 'text-good' : 'text-ink-faint')}>{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Catalogue({ catalogue, meId, players, onChange }: { catalogue: Punishment[]; meId: string; players: Profile[]; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const { busy, run } = useAction()
  const visible = catalogue.filter((p) => showArchived || p.is_active)
  const titleOk = title.trim().length >= 2 && title.trim().length <= 120

  return (
    <>
      <Card className="!p-0">
        {visible.length === 0 ? (
          <EmptyState icon="🎯" title="No punishments yet" body="Add a few fun ones." />
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((p) => {
              const creator = players.find((x) => x.id === p.created_by)
              const mine = p.created_by === meId
              return (
                <li key={p.id} className={clsx('flex items-center gap-3 px-4 py-3', !p.is_active && 'opacity-50')}>
                  <span className="text-2xl">{p.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{p.title}</div>
                    {p.description && <div className="text-sm text-ink-soft">{p.description}</div>}
                    <div className="text-xs font-semibold text-ink-faint">{creator ? `Added by ${creator.display_name}` : 'Starter'}{!p.is_active && ' · archived'}</div>
                  </div>
                  {mine && (
                    <button
                      aria-label={p.is_active ? 'Archive' : 'Restore'}
                      className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken"
                      onClick={() => run(() => api.updatePunishment(p.id, { is_active: !p.is_active }), p.is_active ? 'Archived' : 'Restored', onChange)}
                    >
                      {p.is_active ? <Archive className="size-5" /> : <ArchiveRestore className="size-5" />}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" icon={<Plus className="size-5" />} onClick={() => setOpen(true)}>Add punishment</Button>
        <Button variant="ghost" onClick={() => setShowArchived((v) => !v)}>{showArchived ? 'Hide archived' : 'Show archived'}</Button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="New punishment">
        <form
          className="space-y-4 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!titleOk) return
            void run(
              () => api.addPunishment({ title: title.trim(), description: description.trim() || undefined, emoji, created_by: meId }),
              'Punishment added',
              () => {
                setOpen(false)
                setTitle('')
                setDescription('')
                onChange()
              },
            )
          }}
        >
          <div>
            <Label>Emoji</Label>
            <div className="grid grid-cols-6 gap-2">
              {EMOJIS.map((e) => (
                <button type="button" key={e} onClick={() => setEmoji(e)} className={clsx('h-12 rounded-2xl text-2xl', emoji === e ? 'bg-brand-soft ring-2 ring-brand' : 'bg-sunken')}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <Label hint={`${title.length}/120`}>Title</Label>
            <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Massage for 20 minutes" />
          </label>
          <label className="block">
            <Label hint="optional">Description</Label>
            <Textarea value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} placeholder="Any details…" />
          </label>
          <Button type="submit" block size="lg" disabled={!titleOk} loading={busy}>Add</Button>
        </form>
      </Sheet>
    </>
  )
}

function ThresholdEditor({ current, isAdmin, onChange }: { current: number; isAdmin: boolean; onChange: () => void }) {
  const [value, setValue] = useState(current)
  const [confirm, setConfirm] = useState(false)
  const { busy, run } = useAction()
  const changed = value !== current
  if (!isAdmin) {
    return (
      <Card className="flex items-center justify-between gap-3">
        <div>
          <div className="font-extrabold">Losses until punishment</div>
          <div className="text-sm font-semibold text-ink-soft">Only the admin can change this rule.</div>
        </div>
        <span className="font-display text-3xl font-extrabold tabular">{current}</span>
      </Card>
    )
  }
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-extrabold">Losses until punishment</div>
          <div className="text-sm font-semibold text-ink-soft">Applies to everyone (admin only).</div>
        </div>
        <div className="flex items-center gap-2">
          <button aria-label="Fewer" disabled={value <= 1} onClick={() => setValue((v) => Math.max(1, v - 1))} className="grid size-11 place-items-center rounded-2xl bg-sunken disabled:opacity-40">
            <Minus className="size-5" />
          </button>
          <span className="w-8 text-center font-display text-2xl font-extrabold tabular">{value}</span>
          <button aria-label="More" disabled={value >= 20} onClick={() => setValue((v) => Math.min(20, v + 1))} className="grid size-11 place-items-center rounded-2xl bg-sunken disabled:opacity-40">
            <Plus className="size-5" />
          </button>
        </div>
      </div>
      {changed && (
        <Button block className="mt-4" onClick={() => setConfirm(true)}>Save new rule</Button>
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Change the rules?">
        <p className="font-semibold text-ink-soft">
          Punishments will unlock after <b>{value}</b> losses instead of {current} for every player. Existing loss counters are kept.
        </p>
        <div className="mt-5 grid gap-3 pb-2">
          <Button block loading={busy} onClick={() => run(() => api.updateGameSettings(value), 'Rule updated', () => { setConfirm(false); onChange() })}>
            Confirm
          </Button>
          <Button block variant="secondary" onClick={() => { setValue(current); setConfirm(false) }}>Cancel</Button>
        </div>
      </Sheet>
    </Card>
  )
}

function HistoryRow({ c, loser, winner }: { c: PunishmentCase; loser?: Profile; winner?: Profile }) {
  const events: [string, string | null][] = [
    ['Triggered', c.triggered_at],
    ['Chosen', c.chosen_at],
    ['Accepted', c.acknowledged_at],
    ['Done', c.done_at],
    ['Approved', c.approved_at],
    ['Loss streak reset', c.counter_reset_at],
  ]
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-xl">{c.punishment_emoji ?? '⚖️'}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{c.punishment_title ?? 'Not chosen yet'}</div>
          <div className="text-xs font-semibold text-ink-faint">
            {loser?.display_name} ← {winner?.display_name} · {formatDate(c.triggered_at.slice(0, 10))}
          </div>
        </div>
        <span className="text-xs font-extrabold text-ink-soft">{STATUS_LABEL[c.status]}</span>
      </div>
      <ol className="mt-2 flex flex-wrap gap-1.5">
        {events.filter(([, at]) => at).map(([label, at]) => (
          <li key={label} className="rounded-full bg-sunken px-2 py-0.5 text-[11px] font-bold text-ink-soft">
            {label} · {formatDate(at!.slice(0, 10))}
          </li>
        ))}
      </ol>
    </div>
  )
}
