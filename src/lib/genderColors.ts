// Settings → Article colours: der / die / das in blue, pink and green (a well-known memory aid).
// "off" turns the colours off, "full" colours the noun too. Kept per device.
export type GenderMode = 'off' | 'article' | 'full'
const KEY = 'wd-gender-colors'

export function genderMode(): GenderMode {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'off' || v === 'full' ? v : 'article'
  } catch {
    return 'article'
  }
}

export function applyGenderMode(m: GenderMode = genderMode()) {
  document.documentElement.dataset.gender = m
}

export function setGenderMode(m: GenderMode) {
  try {
    if (m === 'article') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, m)
  } catch {
    /* storage unavailable */
  }
  applyGenderMode(m)
}
