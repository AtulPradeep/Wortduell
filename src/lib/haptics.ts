export function haptic(kind: 'tap' | 'success' | 'error' = 'tap') {
  try {
    if (!('vibrate' in navigator)) return
    navigator.vibrate(kind === 'tap' ? 8 : kind === 'success' ? [10, 40, 20] : [30, 40, 30])
  } catch {
    /* unsupported */
  }
}
