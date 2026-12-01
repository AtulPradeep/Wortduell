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

export const recognitionSupported = () => getCtor() !== null

export function listenOnce(opts: {
  onInterim?: (text: string) => void
  onResult: (alternatives: string[]) => void
  onError: (message: string) => void
  onEnd?: () => void
}): () => void {
  const Ctor = getCtor()
  if (!Ctor) {
    opts.onError('Speech recognition is not supported in this browser.')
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
      'not-allowed': 'Microphone permission was denied.',
      'no-speech': 'No speech detected — try again.',
      'audio-capture': 'No microphone found.',
      network: 'Speech recognition needs a network connection.',
    }
    opts.onError(map[e.error] ?? `Speech recognition error: ${e.error}`)
  }
  rec.onend = () => opts.onEnd?.()
  rec.start()
  return () => rec.abort()
}
