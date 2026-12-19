/**
 * Browser notifications are opt-in. We only call the Notification API after the
 * user has explicitly granted permission in Settings, and silently skip when the
 * browser does not support it.
 */
export function canUseBrowserNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!canUseBrowserNotifications()) return 'unsupported'
  return Notification.permission
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!canUseBrowserNotifications()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

import { appAssetUrl } from '@/lib/appPaths'

export function showBrowserNotification(title: string, body: string): void {
  if (!canUseBrowserNotifications() || Notification.permission !== 'granted') return
  try {
    const notification = new Notification(title, {
      body,
      icon: appAssetUrl('favicon.svg'),
      tag: 'worknest-demo',
    })
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
  } catch {
    // Some browsers require a service worker for notifications; in-app notifications still work.
  }
}
