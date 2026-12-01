// Browser / PWA notifications. Shows system notifications through the service
// worker registration when available (required on Android), else window.Notification.
export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!notificationsSupported()) return 'denied'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

export async function showSystemNotification(title: string, body?: string, link?: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const options: NotificationOptions = { body, icon: '/pwa-192x192.png', badge: '/pwa-64x64.png', data: { link } }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(title, options)
      return
    }
  } catch {
    /* fall through */
  }
  try {
    new Notification(title, options)
  } catch {
    /* iOS outside of installed PWA */
  }
}
