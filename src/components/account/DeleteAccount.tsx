import { tr } from '../../lib/i18n'
import { useState } from 'react'
import { api } from '../../lib/api'
import { supabase, errorMessage } from '../../lib/supabase'
import { useAuth } from '../../stores/auth'
import { Button } from '../ui/Button'
import { Input, Label } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

/** Deletes the account for good after the password is confirmed. */
export function DeleteAccount({ className }: { className?: string }) {
  const email = useAuth((s) => s.session?.user.email) ?? ''
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const remove = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const { error: wrong } = await supabase.auth.signInWithPassword({ email, password })
      if (wrong) {
        setError(/invalid login/i.test(wrong.message) ? tr('The password is not correct.') : errorMessage(wrong))
        return
      }
      await api.deleteMyAccount()
      // the server session is gone already: only clean up this device
      await supabase.auth.signOut({ scope: 'local' })
      for (const k of Object.keys(localStorage)) if (k.startsWith('wd-')) localStorage.removeItem(k)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button block variant="ghost" className={className} onClick={() => setOpen(true)}>
        <span className="text-bad">{tr('Delete account')}</span>
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={tr('Delete account?')}>
        <form onSubmit={remove} className="space-y-4 pb-4">
          <p className="font-semibold text-ink-soft">{tr('Your login, scores, friends, progress and messages are deleted for good. Words you added stay without your name. This cannot be undone.')}</p>
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <label className="block">
            <Label>{tr('Confirm with your password')}</Label>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{error}</p>}
          <Button type="submit" block variant="danger" loading={busy} disabled={!password}>{tr('Delete for good')}</Button>
          <Button block variant="secondary" onClick={() => setOpen(false)} type="button">{tr('Cancel')}</Button>
        </form>
      </Sheet>
    </>
  )
}
