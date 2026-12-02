import { lang, setLang, tr } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AtSign, Lock, Mail, User } from 'lucide-react'
import { useAuth } from '../stores/auth'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { LegalLinks } from '../components/account/LegalLinks'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { Segmented } from '../components/ui/Segmented'

const USERNAME_RE = /^[a-z0-9_]{3,20}$/

export default function Login() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [forgot, setForgot] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const at = email.trim().indexOf('@')
    if (at < 1 || !email.trim().slice(at + 1).includes('.') || /\s/.test(email.trim())) return setError(tr('Enter a valid e-mail address.'))
    if (mode === 'signup') {
      if (!USERNAME_RE.test(username.trim().toLowerCase())) return setError(tr('Username: 3–20 characters, letters, numbers or _.'))
      if (!displayName.trim()) return setError(tr('Enter your name.'))
      if (password.length < 8) return setError(tr('Password must be at least 8 characters.'))
      if (!accepted) return setError(tr('Please accept the terms first.'))
    } else if (!password) return setError(tr('Enter your password.'))

    setLoading(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else {
        await signUp({ email, password, username, displayName })
      }
    } catch (err) {
      const msg = errorMessage(err)
      setError(
        /invalid login/i.test(msg)
          ? tr('Wrong e-mail or password.')
          : /already registered/i.test(msg)
            ? tr('This e-mail already has an account — log in instead.')
            : /signups not allowed/i.test(msg)
              ? tr('Sign-up is disabled on this server.')
              : msg,
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col px-6 pb-safe pt-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
        <button onClick={() => setLang(lang === 'de' ? 'en' : 'de')} className="mb-2 h-11 self-end px-2 text-sm font-extrabold text-brand">{lang === 'de' ? 'English' : 'Deutsch'}</button>
        <motion.div initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="mx-auto mb-5">
          <img src="/favicon.svg" alt="" className="size-20 drop-shadow-xl" />
        </motion.div>
        <h1 className="text-center font-display text-4xl font-extrabold tracking-tight">{tr('Wortduell')}</h1>
        <p className="mt-2 text-center font-semibold text-ink-soft">{tr('Five words a day. One duel with your friends.')}</p>

        <Segmented
          className="mt-8"
          value={mode}
          onChange={(m) => {
            setMode(m)
            setError(null)
          }}
          options={[
            { value: 'login', label: tr('Log in') },
            { value: 'signup', label: tr('Sign up') },
          ]}
        />

        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          {mode === 'signup' && (
            <>
              <label className="relative block">
                <User className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
                <Input autoComplete="name" placeholder={tr('Your name')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="pl-12" aria-label={tr('Your name')} maxLength={40} />
              </label>
              <label className="relative block">
                <AtSign className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
                <Input
                  autoComplete="username"
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder={tr('username')}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="pl-12"
                  aria-label={tr('Username')}
                  maxLength={20}
                />
              </label>
            </>
          )}
          <label className="relative block">
            <Mail className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
            <Input type="email" inputMode="email" autoComplete="email" placeholder={tr('E-mail')} value={email} onChange={(e) => setEmail(e.target.value)} className="pl-12" aria-label={tr('E-mail')} />
          </label>
          <label className="relative block">
            <Lock className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
            <Input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? tr('Password') : tr('Password (min. 8 characters)')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-12"
              aria-label={tr('Password')}
            />
          </label>
          {mode === 'signup' && (
            <label className="flex items-start gap-3 py-1 text-sm font-semibold text-ink-soft">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
              <span>{tr('I am at least 16 and accept the')}{' '}<Link className="text-brand underline" to="/nutzung" target="_blank">{tr('terms')}</Link>{tr('. The')}{' '}<Link className="text-brand underline" to="/datenschutz" target="_blank">{tr('privacy notice')}</Link>{' '}{tr('explains how my data is used.')}</span>
            </label>
          )}
          {error && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{error}</p>}
          <Button type="submit" size="lg" block loading={loading}>
            {mode === 'login' ? tr('Los geht\'s!') : tr('Create account')}
          </Button>
        </form>
        {mode === 'login' && (
          <button onClick={() => setForgot(true)} className="mt-3 h-11 text-sm font-extrabold text-brand">{tr('Forgot password?')}</button>
        )}
        {mode === 'signup' && (
          <p className="mt-4 text-center text-xs font-semibold text-ink-faint">{tr('New accounts need approval from the admin before you can play.')}</p>
        )}
        <LegalLinks className="mt-6" />
      </div>
      <ForgotPassword key={String(forgot)} open={forgot} onClose={() => setForgot(false)} initial={email} />
    </div>
  )
}

function ForgotPassword({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: string }) {
  const [email, setEmail] = useState(initial)
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)
  const close = () => {
    setState('idle')
    setError(null)
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title={tr('Forgot password?')}>
      {state === 'sent' ? (
        <div className="space-y-4 pb-4">
          <p className="font-semibold text-ink-soft">{tr('If this account exists, the admin has been told. Contact them yourself as well: they give you a temporary password, and you choose a new one after logging in.')}</p>
          <Button block onClick={close}>{tr('OK')}</Button>
        </div>
      ) : (
        <form
          className="space-y-4 pb-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setState('busy')
            setError(null)
            try {
              await api.requestPasswordReset(email.trim())
              setState('sent')
            } catch (err) {
              setError(errorMessage(err))
              setState('idle')
            }
          }}
        >
          <p className="font-semibold text-ink-soft">{tr('The admin can reset your password. We let them know that you need help.')}</p>
          <Input type="email" inputMode="email" autoComplete="email" placeholder={tr('E-mail')} aria-label={tr('E-mail')} value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{error}</p>}
          <Button type="submit" block loading={state === 'busy'} disabled={!email.trim().includes('@')}>{tr('Ask the admin')}</Button>
        </form>
      )}
    </Sheet>
  )
}
