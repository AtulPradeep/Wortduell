// German text-to-speech via the Web Speech API (works offline on iOS/Android).
let cachedVoice: SpeechSynthesisVoice | null | undefined

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  if (cachedVoice !== undefined && cachedVoice !== null) return cachedVoice
  const voices = window.speechSynthesis.getVoices()
  const de = voices.filter((v) => v.lang?.toLowerCase().startsWith('de'))
  // prefer high quality / natural voices when available
  cachedVoice =
    de.find((v) => /premium|enhanced|natural|neural/i.test(v.name)) ??
    de.find((v) => v.lang === 'de-DE') ??
    de[0] ??
    null
  return cachedVoice
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = undefined
    pickVoice()
  }
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function speak(text: string, opts: { rate?: number; onEnd?: () => void } = {}) {
  if (!ttsSupported() || !text) return
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'de-DE'
  u.rate = opts.rate ?? 0.9
  const voice = pickVoice()
  if (voice) u.voice = voice
  if (opts.onEnd) u.onend = opts.onEnd
  synth.speak(u)
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel()
}
