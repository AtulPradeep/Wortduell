import { useState } from 'react'
import { tr } from '../../lib/i18n'
import { api } from '../../lib/api'
import { errorMessage } from '../../lib/supabase'
import { toast } from '../../stores/ui'
import type { ReportTarget } from '../../lib/types'
import { Button } from '../ui/Button'
import { Textarea } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

/** Sends a report to the admin. `target` null = closed. */
export function ReportSheet({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => {
    setReason('')
    onClose()
  }
  return (
    <Sheet open={!!target} onClose={close} title={tr('Report')}>
      <form
        className="space-y-4 pb-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!target || busy) return
          setBusy(true)
          try {
            await api.reportContent(target, reason)
            toast({ title: tr('Reported. Thanks!'), tone: 'success' })
            close()
          } catch (err) {
            toast({ title: tr('Something went wrong'), body: errorMessage(err), tone: 'error' })
          } finally {
            setBusy(false)
          }
        }}
      >
        <p className="font-semibold text-ink-soft">{tr('The admin checks it. The other player is not told who reported it.')}</p>
        <Textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder={tr('What is wrong? (optional)')} aria-label={tr('What is wrong? (optional)')} />
        <Button type="submit" block variant="danger" loading={busy}>{tr('Send report')}</Button>
      </form>
    </Sheet>
  )
}
