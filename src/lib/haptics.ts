// Vibration and short tones for taps, swipes and answers. Both can be switched off in Settings (per device).
type Kind = 'tap' | 'swipe' | 'success' | 'error' | 'win' | 'tick'
type Setting = 'vibration' | 'sounds'

export function feedbackOn(s: Setting): boolean {
  try {
    return localStorage.getItem(`wd-${s}`) !== 'off'
  } catch {
    return true
  }
}

export function setFeedback(s: Setting, on: boolean) {
  try {
    if (on) localStorage.removeItem(`wd-${s}`)
    else localStorage.setItem(`wd-${s}`, 'off')
  } catch {
    /* storage unavailable: stays on */
  }
}

export function haptic(kind: Kind = 'tap') {
  if (feedbackOn('vibration')) vibrate(kind)
  // plain taps stay silent
  if (kind !== 'tap' && feedbackOn('sounds')) tone(kind)
}

/** A short rising tone for a combo: the pitch climbs with each answer in a row (Survival). */
export function comboTone(step: number) {
  if (!feedbackOn('sounds')) return
  const a = audio()
  if (!a || a.state !== 'running') return
  const f = 523 * Math.pow(2, Math.min(step, 24) / 12)
  note(a, f, 0, 0.08)
  note(a, f * 1.5, 0.06, 0.12)
}

// ------------------------------------------------------------ vibration
const PATTERN: Record<Kind, number | number[]> = { tap: 8, swipe: 14, success: [10, 40, 20], error: [30, 40, 30], win: [20, 60, 20, 60, 40], tick: 5 }
let iosSwitch: HTMLLabelElement | undefined

function vibrate(kind: Kind) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(PATTERN[kind])
    else if (/iphone|ipad|ipod/i.test((navigator as Navigator).userAgent)) iosTick()
  } catch {
    /* unsupported */
  }
}

/** iPhones have no vibration API. Toggling a native switch gives a light tick on some iOS versions, else nothing. */
function iosTick() {
  if (!iosSwitch) {
    iosSwitch = document.createElement('label')
    iosSwitch.ariaHidden = 'true'
    iosSwitch.style.display = 'none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    iosSwitch.append(input)
    document.head.append(iosSwitch)
  }
  iosSwitch.click()
}

// ------------------------------------------------------------ tones
let ctx: AudioContext | undefined

/** Browsers only allow sound after a touch, so the audio is prepared on the first one. */
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => feedbackOn('sounds') && audio(), { passive: true })

function audio(): AudioContext | undefined {
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    return ctx
  } catch {
    return undefined
  }
}

function tone(kind: Exclude<Kind, 'tap'>) {
  const a = audio()
  if (!a || a.state !== 'running') return
  if (kind === 'swipe') note(a, 520, 0, 0.09, 'sine', 260)
  else if (kind === 'tick') note(a, 1100, 0, 0.05)
  else if (kind === 'win') {
    // C – E – G – C fanfare
    ;[523, 659, 784].forEach((f, i) => note(a, f, i * 0.11, 0.14))
    note(a, 1047, 0.33, 0.45)
    note(a, 784, 0.33, 0.45, 'triangle')
  } else if (kind === 'success') {
    note(a, 660, 0, 0.1)
    note(a, 880, 0.09, 0.16)
  } else {
    note(a, 220, 0, 0.12, 'triangle')
    note(a, 175, 0.1, 0.18, 'triangle')
  }
}

function note(a: AudioContext, freq: number, delay: number, length: number, type: OscillatorType = 'sine', glideTo?: number) {
  const t = a.currentTime + delay
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + length)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.12, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(a.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}
