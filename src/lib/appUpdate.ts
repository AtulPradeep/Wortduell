// Keeps the installed app up to date. iOS resumes Home Screen apps from memory instead of
// reloading them, so we look for a new version on every resume and reload once it is active.

/** Fired when a new version is active but the page could not reload by itself yet (shows a banner). */
export const UPDATE_EVENT = 'wd-update-ready'

/** Screens where a reload would interrupt something or lose input. */
const BUSY = [/^\/duel\/(play|practice)/, /^\/learn\/./, /^\/vocabulary\/add/, /^\/challenges\/./, /^\/words/]

function canReload() {
  const el = document.activeElement
  const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
  return !typing && !document.querySelector('[role=dialog]') && !BUSY.some((r) => r.test(location.pathname))
}

export function keepAppUpdated() {
  if (!('serviceWorker' in navigator)) return
  // the very first install also changes the controller; that is not an update
  let installed = !!navigator.serviceWorker.controller
  let timer: ReturnType<typeof setInterval> | undefined

  const reloadWhenIdle = () => {
    if (!canReload()) return
    clearInterval(timer)
    location.reload()
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!installed) {
      installed = true
      return
    }
    clearInterval(timer)
    timer = setInterval(reloadWhenIdle, 3000)
    reloadWhenIdle()
    // still here: in a duel, typing or a dialog. Offer a button instead of waiting silently.
    window.dispatchEvent(new Event(UPDATE_EVENT))
  })

  const check = () => {
    if (document.visibilityState !== 'visible') return
    navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {
      /* offline: try again on the next resume */
    })
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', check)
  // apps that stay open for hours (a laptop tab) also look every 30 minutes
  setInterval(check, 30 * 60 * 1000)
}
