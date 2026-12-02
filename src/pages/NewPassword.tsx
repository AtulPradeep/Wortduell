import { tr } from '../lib/i18n'
import { useAuth } from '../stores/auth'
import { PasswordForm } from '../components/account/PasswordForm'
import { Button } from '../components/ui/Button'

/** Shown after logging in with a temporary password from the admin. */
export default function NewPassword({ onDone }: { onDone: () => void }) {
  const signOut = useAuth((s) => s.signOut)
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 pb-safe pt-safe">
      <div className="text-center text-6xl">🔑</div>
      <h1 className="mt-4 text-center font-display text-3xl font-extrabold">{tr('Choose a new password')}</h1>
      <p className="mb-6 mt-2 text-center font-semibold text-ink-soft">{tr('The admin gave you a temporary password. Pick your own to continue.')}</p>
      <PasswordForm temporary onDone={onDone} />
      <Button block variant="ghost" className="mt-3" onClick={() => void signOut()}>{tr('Sign out')}</Button>
    </div>
  )
}
