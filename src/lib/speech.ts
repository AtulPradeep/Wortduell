import { tr } from './i18n'
// Browser speech recognition (Chrome/Android/Safari 14.5+). Gracefully absent elsewhere.
type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

function getCtor(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const CONSENT_KEY = 'wd-speech-consent'

/** The browser vendor may process the recording, so recognition only runs after consent. */
export function hasSpeechConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY) === '1'
  } catch {
    return false
  }
}
export function setSpeechConsent(on: boolean) {
  try {
    if (on) localStorage.setItem(CONSENT_KEY, '1')
    else localStorage.removeItem(CONSENT_KEY)
  } catch {
    /* storage unavailable: asked again next time */
  }
}

export const recognitionSupported = () => getCtor() !== null

export function listenOnce(opts: {
  onInterim?: (text: string) => void
  onResult: (alternatives: string[]) => void
  onError: (message: string) => void
  onEnd?: () => void
}): () => void {
  const Ctor = getCtor()
  if (!Ctor) {
    opts.onError(tr('Speech recognition is not supported in this browser.'))
    return () => {}
  }
  const rec = new Ctor()
  rec.lang = 'de-DE'
  rec.interimResults = true
  rec.maxAlternatives = 3
  rec.continuous = false
  rec.onresult = (e) => {
    const last = e.results[e.results.length - 1]
    if (last.isFinal) {
      const alts: string[] = []
      for (let i = 0; i < last.length; i++) alts.push(last[i].transcript)
      opts.onResult(alts)
    } else {
      opts.onInterim?.(last[0].transcript)
    }
  }
  rec.onerror = (e) => {
    const map: Record<string, string> = {
      'not-allowed': tr('Microphone permission was denied.'),
      'no-speech': tr('No speech detected — try again.'),
      'audio-capture': tr('No microphone found.'),
      network: tr('Speech recognition needs a network connection.'),
    }
    opts.onError(map[e.error] ?? tr('Speech recognition error: {0}', e.error))
  }
  rec.onend = () => opts.onEnd?.()
  rec.start()
  return () => rec.abort()
}
