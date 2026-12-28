export type NotificationSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermissionState(): NotificationSupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermissionState();
  }
}

export interface ShowNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}

/**
 * Displays a notification using ServiceWorkerRegistration.showNotification
 * when available (preferred on Android Chrome), falling back to window Notification.
 */
export async function showAppNotification(opts: ShowNotificationOptions): Promise<boolean> {
  if (getNotificationPermissionState() !== 'granted') return false;

  const notificationOptions: NotificationOptions = {
    body: opts.body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: opts.tag || 'medtrack-reminder',
    data: { url: opts.url || './?tab=today' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(opts.title, notificationOptions);
        return true;
      }
    }
    if ('Notification' in window) {
      new Notification(opts.title, notificationOptions);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
