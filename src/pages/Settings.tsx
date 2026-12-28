import { lang, setLang, tr } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { ChevronRight, Download, Monitor, Moon, Sun } from 'lucide-react'
import { useAuth, useTone } from '../stores/auth'
import { toast, useUi } from '../stores/ui'
import { errorMessage } from '../lib/supabase'
import { api } from '../lib/api'
import { download } from '../lib/csv'
import { feedbackOn, haptic, setFeedback } from '../lib/haptics'
import { readAloudOn, setReadAloud, speak } from '../lib/tts'
import { genderMode, setGenderMode, type GenderMode } from '../lib/genderColors'
import { GenderWord } from '../components/ui/GenderWord'
import { hasSpeechConsent, setSpeechConsent } from '../lib/speech'
import { PasswordForm } from '../components/account/PasswordForm'
import { DeleteAccount } from '../components/account/DeleteAccount'
import { LegalLinks } from '../components/account/LegalLinks'
import { useAsync } from '../hooks/useAsync'
import { notificationsSupported, requestNotificationPermission, showSystemNotification } from '../lib/notify'
import { LEVELS, type Level, type Preferences } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Segmented } from '../components/ui/Segmented'
import { useSeason } from '../lib/season'
import { Button } from '../components/ui/Button'
import { Avatar } from '../components/ui/Avatar'
import { Input, Label } from '../components/ui/Field'
import { PageSkeleton } from '../components/ui/States'

const EMOJIS = ['🦁', '🦋', '🦊', '🐼', '🐨', '🐯', '🐸', '🐙', '🦄', '🐝', '🦉', '🐧', '🐬', '🦜', '🐢', '🦔', '🐻', '🐰', '🐳', '🌻', '🍀', '🚀', '⚡', '🥨']

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export default function Settings() {
  const { me, prefs, setPrefs, setProfile } = useAuth()
  const tone = useTone()
  const { theme, setTheme } = useUi()
  const { season, effects, setEffects } = useSeason()
  const { data: dash } = useAsync(() => api.dashboard())
  const [name, setName] = useState(me?.display_name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [username, setUsername] = useState(me?.username ?? '')
  const [usernameErr, setUsernameErr] = useState<string | null>(null)
  const [savingUsername, setSavingUsername] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(notificationsSupported() ? Notification.permission : 'unsupported')
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null)

  const [sounds, setSounds] = useState(() => feedbackOn('sounds'))
  const [vibration, setVibration] = useState(() => feedbackOn('vibration'))
  const [readAloud, setReadAloudState] = useState(readAloudOn)
  const [gender, setGender] = useState<GenderMode>(genderMode)
  const [exporting, setExporting] = useState(false)
  const [speechOk, setSpeechOk] = useState(true)

  const exportData = async () => {
    setExporting(true)
    try {
      download('wortduell-data.json', JSON.stringify(await api.exportMyData(), null, 2), 'application/json')
    } catch (e) {
      toast({ title: tr('Could not export your data'), body: errorMessage(e), tone: 'error' })
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (!me || !prefs) return <PageSkeleton />

  const update = async (patch: Partial<Omit<Preferences, 'user_id'>>) => {
    try {
      await setPrefs(patch)
    } catch (e) {
      toast({ title: tr('Could not save'), body: errorMessage(e), tone: 'error' })
    }
  }

  const saveProfile = async (patch: { display_name?: string; avatar_emoji?: string }) => {
    try {
      await setProfile(patch)
      toast({ title: tr('Profile updated'), tone: 'success' })
    } catch (e) {
      toast({ title: tr('Could not save'), body: errorMessage(e), tone: 'error' })
    }
  }

  const toggleNotifications = async (on: boolean) => {
    if (!on) return update({ notifications_enabled: false })
    if (!notificationsSupported()) {
      setPermission('unsupported')
      toast({ title: tr('Notifications not supported here'), body: tr('On iPhone, install the app to the home screen first (iOS 16.4+).'), tone: 'error' })
      return
    }
    const p = await requestNotificationPermission()
    setPermission(p)
    if (p !== 'granted') {
      toast({ title: tr('Permission not granted'), body: tr('Allow notifications for this site in your browser settings.'), tone: 'error' })
      return
    }
    await update({ notifications_enabled: true })
  }

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true

  return (
    <div>
      <PageHeader title={tr('Settings')} back />

      <SectionTitle>{tr('Profile')}</SectionTitle>
      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar emoji={me.avatar_emoji} tone={tone(me.id)} size="lg" />
          <form
            className="flex flex-1 gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              const n = name.trim()
              if (!n || n.length > 40 || n === me.display_name) return
              setSavingName(true)
              await saveProfile({ display_name: n })
              setSavingName(false)
            }}
          >
            <Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label={tr('Display name')} />
            <Button type="submit" size="md" variant="secondary" loading={savingName} disabled={!name.trim() || name.trim() === me.display_name}>{tr('Save')}</Button>
          </form>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const u = username.trim().toLowerCase()
            setUsernameErr(null)
            if (!/^[a-z0-9_]{3,20}$/.test(u)) return setUsernameErr(tr('3–20 characters: a–z, 0–9 or _.'))
            if (u === me.username) return
            setSavingUsername(true)
            try {
              await setProfile({ username: u })
              toast({ title: tr('Username updated'), body: tr('You are now @{0}', u), tone: 'success' })
            } catch (err) {
              const msg = errorMessage(err)
              setUsernameErr(/duplicate|unique|profiles_username_key/i.test(msg) ? tr('That username is taken.') : msg)
            } finally {
              setSavingUsername(false)
            }
          }}
        >
          <Label hint={tr('friends find you by this')}>{tr('Username')}</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-ink-faint">@</span>
              <Input
                value={username}
                maxLength={20}
                autoCapitalize="off"
                autoCorrect="off"
                onChange={(e) => {
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  setUsernameErr(null)
                }}
                className="pl-9"
                invalid={!!usernameErr}
                aria-label={tr('Username')}
              />
            </div>
            <Button type="submit" size="md" variant="secondary" loading={savingUsername} disabled={!username || username === me.username}>{tr('Save')}</Button>
          </div>
          {usernameErr && <p className="mt-1 px-1 text-sm font-bold text-bad">{usernameErr}</p>}
        </form>
        <div>
          <Label>{tr('Avatar')}</Label>
          <div className="grid grid-cols-8 gap-1.5">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => e !== me.avatar_emoji && void saveProfile({ avatar_emoji: e })}
                className={clsx('grid aspect-square place-items-center rounded-xl text-2xl', e === me.avatar_emoji ? 'bg-brand-soft ring-2 ring-brand' : 'bg-sunken')}
                aria-label={tr('Avatar {0}', e)}
                aria-pressed={e === me.avatar_emoji}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <SectionTitle>{tr('Appearance')}</SectionTitle>
      <Card>
        <Segmented
          value={theme}
          onChange={(t) => {
            setTheme(t)
            void update({ theme: t })
          }}
          options={[
            { value: 'system', label: <span className="flex items-center justify-center gap-1.5"><Monitor className="size-4" />{tr('Auto')}</span> },
            { value: 'light', label: <span className="flex items-center justify-center gap-1.5"><Sun className="size-4" />{tr('Light')}</span> },
            { value: 'dark', label: <span className="flex items-center justify-center gap-1.5"><Moon className="size-4" />{tr('Dark')}</span> },
          ]}
        />
        {season === 'christmas' && (
          <div className="mt-4">
            <Toggle label={tr('Falling snow ❄️')} description={tr('Snowflakes for 10 seconds when you open the app, until 26 December.')} checked={effects} onChange={setEffects} />
          </div>
        )}
        {season === 'newyear' && (
          <div className="mt-4">
            <Toggle label={tr('Fireworks 🎆')} description={tr('Fireworks for 10 seconds when you open the app, until 6 January.')} checked={effects} onChange={setEffects} />
          </div>
        )}
      </Card>

      <SectionTitle>{tr('Language')}</SectionTitle>
      <Card>
        <Segmented value={lang} onChange={(l) => l !== lang && setLang(l)} options={[{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]} />
      </Card>

      <SectionTitle>{tr('Learning')}</SectionTitle>
      <Card className="space-y-4">
        <div>
          <Label hint={tr('Filters grammar, sentences & speaking')}>{tr('My level')}</Label>
          <div className="grid grid-cols-6 gap-1.5">
            {LEVELS.map((l) => (
              <button key={l} onClick={() => void update({ learning_level: l as Level })} className={clsx('h-11 rounded-xl text-sm font-extrabold', prefs.learning_level === l ? 'bg-ink text-bg' : 'bg-sunken text-ink-soft')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>{tr('Words from')}</Label>
          <Segmented value={prefs.word_scope ?? 'all'} onChange={(v) => void update({ word_scope: v })} options={[{ value: 'all', label: tr('All players') }, { value: 'friends', label: tr('Friends only') }]} />
          <p className="mt-1.5 px-1 text-xs font-semibold text-ink-faint">{tr('For the word list, All words, flashcards and practice. Duels stay the same for everyone.')}</p>
        </div>
        <Toggle
          label={tr('German-only practice')}
          description={tr('Practice quizzes hide English prompts and hints.')}
          checked={prefs.german_only}
          onChange={(v) => void update({ german_only: v })}
        />
        <div>
          <Label>{tr('Article colours')}</Label>
          <Segmented
            value={gender}
            onChange={(v) => {
              setGenderMode(v)
              setGender(v)
            }}
            options={[{ value: 'off', label: tr('Off') }, { value: 'article', label: tr('Article') }, { value: 'full', label: tr('Article + noun') }]}
          />
          <div lang="de" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 font-display text-lg font-extrabold">
            <span><GenderWord article="der" german="Tisch" /></span>
            <span><GenderWord article="die" german="Lampe" /></span>
            <span><GenderWord article="das" german="Buch" /></span>
          </div>
          <p className="mt-1 px-1 text-xs font-semibold text-ink-faint">{tr('Blue for der, pink for die, green for das. Colours help you remember the gender. On this device.')}</p>
        </div>
      </Card>

      <SectionTitle>{tr('Sound & vibration')}</SectionTitle>
      <Card className="space-y-4">
        <Toggle
          label={tr('Sounds')}
          description={tr('Short tones for swipes and answers.')}
          checked={sounds}
          onChange={(v) => {
            setFeedback('sounds', v)
            setSounds(v)
            if (v) haptic('success')
          }}
        />
        <Toggle
          label={tr('Vibration')}
          description={tr('On phones that support it. On iPhones it depends on the iOS version.')}
          checked={vibration}
          onChange={(v) => {
            setFeedback('vibration', v)
            setVibration(v)
            if (v) haptic('tap')
          }}
        />
        <Toggle
          label={tr('Read answers aloud')}
          description={tr('After each answer in duels, practice and grammar, the German is read aloud.')}
          checked={readAloud}
          onChange={(v) => {
            setReadAloud(v)
            setReadAloudState(v)
            if (v) speak('Richtig!')
          }}
        />
      </Card>

      <SectionTitle>{tr('Notifications')}</SectionTitle>
      <Card className="space-y-4">
        <Toggle
          label={tr('Reminders & alerts')}
          description={tr('Friends finished, punishments, and your daily reminders.')}
          checked={prefs.notifications_enabled}
          onChange={(v) => void toggleNotifications(v)}
        />
        {permission === 'denied' && (
          <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold">{tr('Notifications are blocked for this site. Enable them in your browser/system settings.')}</p>
        )}
        {permission === 'unsupported' && (
          <p className="rounded-xl bg-gold-soft px-3 py-2 text-sm font-bold">{tr('This browser can\'t show notifications.{0}', isIos && tr(' On iPhone: install Wortduell to the home screen (iOS 16.4+) and open it from there.'))}</p>
        )}
        {prefs.notifications_enabled && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['reminder_morning', tr('Morning'), tr('Add your words')],
                ['reminder_afternoon', tr('Afternoon'), tr('Friends check')],
                ['reminder_evening', tr('Evening'), tr('Duel waiting')],
              ] as const).map(([key, label, hint]) => (
                <label key={key} className="block">
                  <span className="mb-1 block px-1 text-xs font-extrabold text-ink-soft">{label}</span>
                  <Input
                    type="time"
                    value={prefs[key]?.slice(0, 5) ?? ''}
                    onChange={(e) => void update({ [key]: e.target.value || null })}
                    className="h-11 px-2 text-center"
                  />
                  <span className="mt-1 block px-1 text-[11px] font-bold text-ink-faint">{prefs[key] ? hint : tr('off')}</span>
                </label>
              ))}
            </div>
            <p className="text-xs font-semibold text-ink-faint">{tr('Clear a time to turn that reminder off. Reminders fire while the app is open or running in the background on this device.')}</p>
            <Button variant="secondary" block onClick={() => void showSystemNotification(tr('🇩🇪 Test from Wortduell'), tr('Notifications are working. Viel Erfolg!'), '/')}>{tr('Send test notification')}</Button>
          </>
        )}
      </Card>

      <SectionTitle>{tr('Game rules')}</SectionTitle>
      <Link to="/punishments">
        <Card interactive className="flex items-center gap-3">
          <span className="text-2xl">⚖️</span>
          <div className="flex-1">
            <div className="font-extrabold">{tr('Punishment after {0} losses', dash?.settings.loss_threshold ?? '…')}</div>
            <div className="text-sm font-semibold text-ink-soft">
              {me.is_admin ? tr('You are the admin — change the threshold and the punishment list') : tr('Only the admin can change the threshold. Add punishments to the list.')}
            </div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      <SectionTitle>{tr('Password')}</SectionTitle>
      <Card>
        <PasswordForm />
      </Card>

      <SectionTitle>{tr('Privacy')}</SectionTitle>
      <Card className="space-y-2">
        <Button block variant="secondary" icon={<Download className="size-5" />} loading={exporting} onClick={() => void exportData()}>{tr('Download my data')}</Button>
        {hasSpeechConsent() && speechOk && (
          <Button block variant="secondary" onClick={() => { setSpeechConsent(false); setSpeechOk(false) }}>{tr('Turn off speech recognition')}</Button>
        )}
        <DeleteAccount />
        <LegalLinks />
      </Card>

      <SectionTitle>{tr('About')}</SectionTitle>
      <Card className="space-y-3">
        <Link to="/guide" className="flex h-11 items-center justify-between font-extrabold">
          📖 {tr('How to use Wortduell')} <ChevronRight className="size-5 text-ink-faint" />
        </Link>
        {!standalone && (
          <div className="rounded-2xl bg-brand-soft p-4">
            <div className="font-extrabold">{tr('📲 Install the app')}</div>
            {installEvt ? (
              <Button
                block
                className="mt-3"
                icon={<Download className="size-5" />}
                onClick={async () => {
                  await installEvt.prompt()
                  setInstallEvt(null)
                }}
              >{tr('Install Wortduell')}</Button>
            ) : isIos ? (
              <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('In Safari tap')}{' '}<b>{tr('Share')}</b> → <b>{tr('Add to Home Screen')}</b>.</p>
            ) : (
              <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('In Chrome open the menu ⋮ →')}{' '}<b>{tr('Install app')}</b> / <b>{tr('Add to Home screen')}</b>.</p>
            )}
          </div>
        )}
        <Row label={tr('Version')} value={`v${import.meta.env.VITE_APP_VERSION ?? '1.0.0'}`} />
        <Row label={tr('Day boundary')} value={dash?.settings.timezone ?? 'Europe/Berlin'} />
        <Row label={tr('Duel length')} value={`${dash?.settings.quiz_length ?? 15} questions`} />
      </Card>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between font-bold">
      <span className="text-ink-soft">{label}</span>
      <span>{value}</span>
    </div>
  )
}

function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 text-left">
      <div className="flex-1">
        <div className="font-extrabold">{label}</div>
        {description && <div className="text-sm font-semibold text-ink-soft">{description}</div>}
      </div>
      <span className={clsx('relative h-8 w-14 shrink-0 rounded-full transition-colors', checked ? 'bg-good' : 'bg-line')}>
        <span className={clsx('absolute top-1 size-6 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-7' : 'translate-x-1')} />
      </span>
    </button>
  )
}
