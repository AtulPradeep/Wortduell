import { tr } from '../../lib/i18n'
import { useState } from 'react'
import { supabase, errorMessage } from '../../lib/supabase'
import { useAuth } from '../../stores/auth'
import { toast } from '../../stores/ui'
import { Button } from '../ui/Button'
import { Input, Label } from '../ui/Field'

const MIN = 8

/** Change the password after confirming the current one (or the temporary one from the admin). */
export function PasswordForm({ temporary, onDone }: { temporary?: boolean; onDone?: () => void }) {
  const email = useAuth((s) => s.session?.user.email) ?? ''
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (next.length < MIN) return setError(tr('Password must be at least 8 characters.'))
    if (next !== repeat) return setError(tr('The new passwords do not match.'))
    if (next === current) return setError(tr('Choose a password different from the current one.'))
    setBusy(true)
    try {
      const { error: wrong } = await supabase.auth.signInWithPassword({ email, password: current })
      if (wrong) {
        setError(/invalid login/i.test(wrong.message) ? tr('The current password is not correct.') : errorMessage(wrong))
        return
      }
      const { error: failed } = await supabase.auth.updateUser({ password: next })
      if (failed) throw failed
      // sign out other devices that may still use the old password
      await supabase.auth.signOut({ scope: 'others' })
      setCurrent('')
      setNext('')
      setRepeat('')
      toast({ title: tr('Password changed'), tone: 'success' })
      onDone?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-left">
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <label className="block">
        <Label>{temporary ? tr('Temporary password') : tr('Current password')}</Label>
        <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </label>
      <label className="block">
        <Label>{tr('New password (min. 8 characters)')}</Label>
        <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </label>
      <label className="block">
        <Label>{tr('Repeat new password')}</Label>
        <Input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </label>
      {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{error}</p>}
      <Button type="submit" block loading={busy} disabled={!current || !next || !repeat}>{tr('Change password')}</Button>
    </form>
  )
}
