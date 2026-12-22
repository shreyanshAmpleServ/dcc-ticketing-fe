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
  icon?: string;
  durationMs?: number;
  onlyWhenInactive?: boolean;
  onClick?: () => void;
}

const FCM_TOKEN_STORAGE_KEY = 'fcm_web_token';
const FCM_TOKEN_SYNCED_KEY = 'fcm_web_token_synced';
const SERVICE_WORKER_PATH = '/firebase-messaging-sw.js';

function hasBrowserNotificationSupport(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function hasWebPushBrowserSupport(): boolean {
  return (
    hasBrowserNotificationSupport() &&
    'serviceWorker' in navigator &&
    window.isSecureContext
  );
}

export function hasWebPushVapidKey(): boolean {
  return Boolean(FIREBASE_VAPID_KEY);
}

export function getInitialWebPushStatus(): WebPushStatus {
  if (!hasBrowserNotificationSupport()) {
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
  if (existing) {
    return existing;
  }
  return navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: '/' });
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
  if (!hasBrowserNotificationSupport()) {
    return { status: 'unsupported', token: null, synced: false };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { status: permission, token: null, synced: false };
  }

  // Native desktop notifications already work without FCM VAPID key / service worker.
  if (!FIREBASE_VAPID_KEY || !hasWebPushBrowserSupport()) {
    return { status: 'granted', token: null, synced: false };
  }

  const messaging = await getFirebaseMessaging();
  if (!messaging) {
    return { status: 'granted', token: null, synced: false };
  }

  try {
    const serviceWorkerRegistration = await registerFirebaseServiceWorker();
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

/**
 * Displays an OS/browser desktop notification popup visible even when the user
 * is working in another tab or another application, auto-closing after a few seconds.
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

  const notifOptions: NotificationOptions = {
    body: body || undefined,
    icon,
    badge: '/favicon.ico',
    tag,
    requireInteraction: false,
    silent: true
  };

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
    // Fallback for browsers that disallow `new Notification()` (e.g. mobile Chrome)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration(SERVICE_WORKER_PATH)
        .then(registration => registration || navigator.serviceWorker.ready)
        .then(registration => {
          if (!registration) return;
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
        .catch(() => {});
      return true;
    }
    return false;
  }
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
