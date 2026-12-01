import { useState } from 'react'
import { motion } from 'framer-motion'
import { AtSign, Lock, Mail, User } from 'lucide-react'
import { useAuth } from '../stores/auth'
import { errorMessage } from '../lib/supabase'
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
  const [info, setInfo] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    const at = email.trim().indexOf('@')
    if (at < 1 || !email.trim().slice(at + 1).includes('.') || /\s/.test(email.trim())) return setError('Enter a valid e-mail address.')
    if (mode === 'signup') {
      if (!USERNAME_RE.test(username.trim().toLowerCase())) return setError('Username: 3–20 characters, letters, numbers or _.')
      if (!displayName.trim()) return setError('Enter your name.')
      if (password.length < 8) return setError('Password must be at least 8 characters.')
    } else if (!password) return setError('Enter your password.')

    setLoading(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else {
        const { needsConfirmation } = await signUp({ email, password, username, displayName })
        if (needsConfirmation) {
          setInfo('Almost there! Confirm your e-mail via the link we sent, then log in. The admin still has to approve your account.')
          setMode('login')
        }
      }
    } catch (err) {
      const msg = errorMessage(err)
      setError(
        /invalid login/i.test(msg)
          ? 'Wrong e-mail or password.'
          : /already registered/i.test(msg)
            ? 'This e-mail already has an account — log in instead.'
            : /signups not allowed/i.test(msg)
              ? 'Sign-up is disabled on this server.'
              : msg,
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col px-6 pb-safe pt-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
        <motion.div initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="mx-auto mb-5">
          <img src="/favicon.svg" alt="" className="size-20 drop-shadow-xl" />
        </motion.div>
        <h1 className="text-center font-display text-4xl font-extrabold tracking-tight">Wortduell</h1>
        <p className="mt-2 text-center font-semibold text-ink-soft">Five words a day. One duel with your friends.</p>

        <Segmented
          className="mt-8"
          value={mode}
          onChange={(m) => {
            setMode(m)
            setError(null)
          }}
          options={[
            { value: 'login', label: 'Log in' },
            { value: 'signup', label: 'Sign up' },
          ]}
        />

        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          {mode === 'signup' && (
            <>
              <label className="relative block">
                <User className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
                <Input autoComplete="name" placeholder="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="pl-12" aria-label="Your name" maxLength={40} />
              </label>
              <label className="relative block">
                <AtSign className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
                <Input
                  autoComplete="username"
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="pl-12"
                  aria-label="Username"
                  maxLength={20}
                />
              </label>
            </>
          )}
          <label className="relative block">
            <Mail className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
            <Input type="email" inputMode="email" autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-12" aria-label="E-mail" />
          </label>
          <label className="relative block">
            <Lock className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
            <Input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? 'Password' : 'Password (min. 8 characters)'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-12"
              aria-label="Password"
            />
          </label>
          {error && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{error}</p>}
          {info && <p className="rounded-xl bg-good-soft px-3 py-2 text-sm font-bold text-good">{info}</p>}
          <Button type="submit" size="lg" block loading={loading}>
            {mode === 'login' ? "Los geht's!" : 'Create account'}
          </Button>
        </form>
        {mode === 'signup' && (
          <p className="mt-4 text-center text-xs font-semibold text-ink-faint">New accounts need approval from the admin before you can play.</p>
        )}
      </div>
    </div>
  )
}
