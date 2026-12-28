// Hides the opening animation from index.html once the app has started, but not before it has
// played for about 3 seconds.
const MIN_MS = 3000

declare global {
  interface Window {
    __splash?: { start: number } | null
  }
}

export function hideSplash() {
  const s = window.__splash
  const el = document.getElementById('splash')
  if (!s || !el) return
  const wait = Math.max(0, MIN_MS - (Date.now() - s.start))
  setTimeout(() => {
    window.__splash = null
    el.classList.add('sp-out')
    setTimeout(() => el.remove(), 600)
  }, wait)
}
