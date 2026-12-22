import axiosInstance from 'configs/axios';
import { FIREBASE_VAPID_KEY, getFirebaseMessaging } from 'configs/firebase';
import { getToken, MessagePayload, onMessage } from 'firebase/messaging';
import { formatNotificationMessage } from 'components/NotificationMeta';

export type WebPushStatus = 'unsupported' | 'missing_vapid_key' | 'default' | 'granted' | 'denied';

export interface WebPushResult {
  status: WebPushStatus;
  token: string | null;
  synced: boolean;
}

export interface DesktopNotificationOptions {
  title: string;
  body?: string;
  tag?: string;
  url?: string;
  icon?: string;
  durationMs?: number;
  silent?: boolean;
  onlyWhenInactive?: boolean;
  onClick?: () => void;
}

const FCM_TOKEN_STORAGE_KEY = 'fcm_web_token';
const FCM_TOKEN_SYNCED_KEY = 'fcm_web_token_synced';
const SERVICE_WORKER_PATH = '/firebase-messaging-sw.js';

function hasBrowserNotificationSupport(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isNotificationSecureContext(): boolean {
  return typeof window !== 'undefined' && Boolean(window.isSecureContext);
}

function hasServiceWorkerSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(window.isSecureContext)
  );
}

export function hasWebPushVapidKey(): boolean {
  return Boolean(FIREBASE_VAPID_KEY);
}

export function getInitialWebPushStatus(): WebPushStatus {
  if (!hasBrowserNotificationSupport() || !isNotificationSecureContext()) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getStoredWebPushToken(): string | null {
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeWebPushToken(token: string): void {
  try {
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredWebPushToken(): void {
  try {
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(FCM_TOKEN_SYNCED_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function registerFirebaseServiceWorker(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_PATH);
  if (existing && existing.active?.scriptURL?.includes(SERVICE_WORKER_PATH)) {
    return existing;
  }
  return navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: '/' });
}

function resolveNotificationTargetUrl(rawUrl?: string): string {
  const fallback = new URL('/notifications', window.location.origin).href;
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin === window.location.origin) {
      return parsed.href;
    }
  } catch {
    // Ignore invalid URL and use fallback
  }
  return fallback;
}

async function syncWebPushTokenWithBackend(userId: number, token: string): Promise<boolean> {
  const syncMarker = `${userId}:${token}`;
  try {
    if (sessionStorage.getItem(FCM_TOKEN_SYNCED_KEY) === syncMarker) {
      return true;
    }
  } catch {
    // Continue syncing if sessionStorage is unavailable
  }

  try {
    await axiosInstance.post('/notifications/device-tokens', {
      fcm_token: token,
      platform: 'web',
      user_agent: navigator.userAgent
    });
    try {
      sessionStorage.setItem(FCM_TOKEN_SYNCED_KEY, syncMarker);
    } catch {
      // Ignore storage errors
    }
    return true;
  } catch {
    // Backend endpoint may not be deployed yet; keep token locally without breaking UX
    return false;
  }
}

export async function enableWebPushForUser(
  userId: number,
  requestPermission: boolean
): Promise<WebPushResult> {
  if (!hasBrowserNotificationSupport() || !isNotificationSecureContext()) {
    return { status: 'unsupported', token: null, synced: false };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { status: permission, token: null, synced: false };
  }

  // Always register the service worker once permission is granted so OS-level
  // notifications work reliably across minimized windows and other tabs even
  // before a VAPID key is configured.
  let serviceWorkerRegistration: ServiceWorkerRegistration | null = null;
  if (hasServiceWorkerSupport()) {
    try {
      serviceWorkerRegistration = await registerFirebaseServiceWorker();
    } catch {
      serviceWorkerRegistration = null;
    }
  }

  if (!FIREBASE_VAPID_KEY || !serviceWorkerRegistration) {
    return { status: 'granted', token: null, synced: false };
  }

  const messaging = await getFirebaseMessaging();
  if (!messaging) {
    return { status: 'granted', token: null, synced: false };
  }

  try {
    const token = await getToken(messaging, {
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration
    });

    if (!token) {
      return { status: 'granted', token: null, synced: false };
    }

    storeWebPushToken(token);
    const synced = await syncWebPushTokenWithBackend(userId, token);
    return { status: 'granted', token, synced };
  } catch {
    return { status: 'granted', token: null, synced: false };
  }
}

function showViaWindowNotification(
  options: DesktopNotificationOptions,
  notifOptions: NotificationOptions,
  durationMs: number
): boolean {
  try {
    const notification = new Notification(options.title, notifOptions);
    const closeTimer =
      durationMs > 0
        ? window.setTimeout(() => {
            try {
              notification.close();
            } catch {
              // Ignore close errors
            }
          }, durationMs)
        : null;

    const clearCloseTimer = () => {
      if (closeTimer !== null) {
        window.clearTimeout(closeTimer);
      }
    };

    notification.onclick = () => {
      clearCloseTimer();
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      try {
        notification.close();
      } catch {
        // Ignore close errors
      }
      options.onClick?.();
    };
    notification.onclose = clearCloseTimer;
    notification.onerror = clearCloseTimer;
    return true;
  } catch {
    return false;
  }
}

/**
 * Displays an OS/browser desktop notification popup visible even when the browser
 * is minimized, on another tab, or behind another application.
 * Prefers ServiceWorkerRegistration.showNotification() so clicks reliably restore
 * minimized windows and popups render via the OS notification bridge, falling back
 * to `new Notification()` if the service worker is unavailable.
 */
export function showDesktopNotification(options: DesktopNotificationOptions): boolean {
  if (!hasBrowserNotificationSupport() || Notification.permission !== 'granted') {
    return false;
  }

  const onlyWhenInactive = options.onlyWhenInactive !== false;
  if (onlyWhenInactive && document.visibilityState === 'visible' && document.hasFocus()) {
    return false;
  }

  const durationMs = options.durationMs ?? 5500;
  const body = formatNotificationMessage(options.body);
  const icon = options.icon || '/favicon.ico';
  const tag = options.tag;
  const targetUrl = resolveNotificationTargetUrl(options.url);

  const notifOptions: NotificationOptions & { renotify?: boolean } = {
    body: body || undefined,
    icon,
    badge: '/favicon.ico',
    tag,
    requireInteraction: false,
    silent: options.silent ?? true,
    renotify: false,
    data: {
      url: targetUrl
    }
  };

  if (hasServiceWorkerSupport()) {
    navigator.serviceWorker
      .getRegistration(SERVICE_WORKER_PATH)
      .then(registration => {
        if (!registration || !registration.active) {
          throw new Error('Service worker not active yet');
        }
        return registration.showNotification(options.title, notifOptions).then(() => {
          if (durationMs > 0 && tag) {
            window.setTimeout(() => {
              registration
                .getNotifications({ tag })
                .then(items => items.forEach(item => item.close()))
                .catch(() => {});
            }, durationMs);
          }
        });
      })
      .catch(() => {
        showViaWindowNotification(options, notifOptions, durationMs);
      });
    return true;
  }

  return showViaWindowNotification(options, notifOptions, durationMs);
}

/**
 * Triggers an immediate OS-level desktop notification (even while this tab is active)
 * so the user can verify browser and OS notification settings on their device.
 */
export async function sendTestDesktopNotification(): Promise<boolean> {
  if (!hasBrowserNotificationSupport() || Notification.permission !== 'granted') {
    return false;
  }

  const title = 'Desktop Notifications Active';
  const body = 'Alerts will appear on your laptop even when the browser is minimized or on another tab.';
  const tag = `notif-test-${Date.now()}`;
  const notifOptions: NotificationOptions & { renotify?: boolean } = {
    body,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag,
    requireInteraction: false,
    silent: false,
    renotify: false,
    data: {
      url: resolveNotificationTargetUrl('/notifications')
    }
  };

  if (hasServiceWorkerSupport()) {
    try {
      const registration = await registerFirebaseServiceWorker();
      if (registration.active) {
        await registration.showNotification(title, notifOptions);
        window.setTimeout(() => {
          registration
            .getNotifications({ tag })
            .then(items => items.forEach(item => item.close()))
            .catch(() => {});
        }, 6000);
        return true;
      }
    } catch {
      // Fall back to window Notification below
    }
  }

  return showViaWindowNotification(
    { title, body, tag, durationMs: 6000, silent: false, onlyWhenInactive: false },
    notifOptions,
    6000
  );
}

export async function unregisterWebPushToken(): Promise<void> {
  const token = getStoredWebPushToken();
  if (!token) {
    clearStoredWebPushToken();
    return;
  }

  try {
    await axiosInstance.delete('/notifications/device-tokens', {
      data: { fcm_token: token }
    });
  } catch {
    // Never block logout if the backend endpoint is unavailable
  } finally {
    clearStoredWebPushToken();
  }
}

export function subscribeForegroundMessages(
  onPayload: (payload: MessagePayload) => void
): () => void {
  let active = true;
  let unsubscribe: (() => void) | null = null;

  getFirebaseMessaging()
    .then(messaging => {
      if (!active || !messaging) return;
      unsubscribe = onMessage(messaging, onPayload);
    })
    .catch(() => {
      // Ignore messaging initialization errors
    });

  return () => {
    active = false;
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };
}
