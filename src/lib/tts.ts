// German text-to-speech via the Web Speech API (works offline on iOS/Android).
// Without a German voice the browser would read German text with its default (often English) voice,
// so we always pick a German voice explicitly and tell the user once if the device has none.
import { tr } from './i18n'
import { toast } from '../stores/ui'

let cachedVoice: SpeechSynthesisVoice | null = null
let warned = false

const isGerman = (v: SpeechSynthesisVoice) => v.lang?.replace('_', '-').toLowerCase().startsWith('de')

function voices(): SpeechSynthesisVoice[] {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice) return cachedVoice
  const de = voices().filter(isGerman)
  const germany = de.filter((v) => /^de-de$/i.test(v.lang.replace('_', '-')))
  // prefer natural-sounding voices from Germany, then any German voice (Austria, Switzerland)
  cachedVoice =
    germany.find((v) => /premium|enhanced|natural|neural|google/i.test(v.name)) ??
    germany.find((v) => v.localService) ??
    germany[0] ??
    de[0] ??
    null
  return cachedVoice
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedVoice = null
    pickVoice()
  })
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Some browsers (Chrome) load their voices a moment after the page: wait briefly for them. */
function whenVoicesReady(): Promise<void> {
  if (voices().length) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', done)
      resolve()
    }
    window.speechSynthesis.addEventListener?.('voiceschanged', done)
    setTimeout(done, 800)
  })
}

function warnNoGermanVoice() {
  if (warned) return
  warned = true
  const ua = navigator.userAgent
  const how = /iPhone|iPad|Macintosh/.test(ua)
    ? tr('iPhone: Settings → Accessibility → Spoken Content → Voices → German. Mac: System Settings → Accessibility → Spoken Content → System voice → Manage voices.')
    : /Android/.test(ua)
      ? tr('Android: Settings → Text-to-speech → Speech Services by Google → Install voice data → German.')
      : tr('Install a German voice in your system\'s speech settings, or use Chrome or Edge.')
  toast({ title: tr('No German voice on this device'), body: how, tone: 'error' })
}

function say(text: string, opts: { rate?: number; onEnd?: () => void }) {
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'de-DE'
  u.rate = opts.rate ?? 0.9
  const voice = pickVoice()
  if (voice) {
    u.voice = voice
    u.lang = voice.lang
  } else if (voices().length) {
    warnNoGermanVoice()
  }
  if (opts.onEnd) u.onend = opts.onEnd
  synth.speak(u)
}

export function speak(text: string, opts: { rate?: number; onEnd?: () => void } = {}) {
  if (!ttsSupported() || !text) return
  // speak right away when voices are known (keeps iOS happy, which needs the tap's own call stack)
  if (voices().length) say(text, opts)
  else void whenVoicesReady().then(() => say(text, opts))
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel()
}

const READ_KEY = 'wd-read-aloud'
/** Read the German answer aloud after each answer (Settings, per device; off by default). */
export function readAloudOn(): boolean {
  try {
    return localStorage.getItem(READ_KEY) === 'on'
  } catch {
    return false
  }
}
export function setReadAloud(on: boolean) {
  try {
    if (on) localStorage.setItem(READ_KEY, 'on')
    else localStorage.removeItem(READ_KEY)
  } catch {
    /* storage unavailable */
  }
}
