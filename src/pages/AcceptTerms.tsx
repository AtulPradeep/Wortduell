import { useState } from 'react'
import { Link } from 'react-router-dom'
import { tr } from '../lib/i18n'
import { LEGAL_VERSION } from '../lib/operator'
import { supabase, errorMessage } from '../lib/supabase'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { DeleteAccount } from '../components/account/DeleteAccount'
import { LegalLinks } from '../components/account/LegalLinks'
import { Button } from '../components/ui/Button'

/** Asks signed-in players who have not accepted the current terms yet. */
export default function AcceptTerms() {
  const signOut = useAuth((s) => s.signOut)
  const [busy, setBusy] = useState(false)
  const accept = async () => {
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ data: { legal_version: LEGAL_VERSION, legal_accepted_at: new Date().toISOString() } })
    setBusy(false)
    if (error) toast({ title: tr('Could not save'), body: errorMessage(error), tone: 'error' })
  }
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 pb-safe pt-safe text-center">
      <div className="text-6xl">📜</div>
      <h1 className="mt-4 font-display text-3xl font-extrabold">{tr('Terms and privacy')}</h1>
      <p className="mb-6 mt-2 font-semibold text-ink-soft">
        {tr('To keep playing, confirm that you are at least 16 and accept the terms. The privacy notice explains how your data is used.')}
      </p>
      <div className="mb-6 flex justify-center gap-6 font-extrabold text-brand">
        <Link className="py-2 underline" to="/nutzung" target="_blank">{tr('Terms')}</Link>
        <Link className="py-2 underline" to="/datenschutz" target="_blank">{tr('Privacy')}</Link>
      </div>
      <Button block size="lg" loading={busy} onClick={() => void accept()}>{tr('I am at least 16 and accept')}</Button>
      <Button block variant="ghost" className="mt-3" onClick={() => void signOut()}>{tr('Sign out')}</Button>
      <DeleteAccount />
      <LegalLinks className="mt-4" />
    </div>
  )
}
