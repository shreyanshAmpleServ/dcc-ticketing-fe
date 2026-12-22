import axiosInstance from 'configs/axios';
import { FIREBASE_VAPID_KEY, getFirebaseMessaging } from 'configs/firebase';
import { getToken, MessagePayload, onMessage } from 'firebase/messaging';

export type WebPushStatus = 'unsupported' | 'missing_vapid_key' | 'default' | 'granted' | 'denied';

export interface WebPushResult {
  status: WebPushStatus;
  token: string | null;
  synced: boolean;
}

const FCM_TOKEN_STORAGE_KEY = 'fcm_web_token';
const FCM_TOKEN_SYNCED_KEY = 'fcm_web_token_synced';
const SERVICE_WORKER_PATH = '/firebase-messaging-sw.js';

function hasWebPushBrowserSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    window.isSecureContext
  );
}

export function getInitialWebPushStatus(): WebPushStatus {
  if (!hasWebPushBrowserSupport()) {
    return 'unsupported';
  }
  if (!FIREBASE_VAPID_KEY) {
    return 'missing_vapid_key';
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
  if (!hasWebPushBrowserSupport()) {
    return { status: 'unsupported', token: null, synced: false };
  }

  if (!FIREBASE_VAPID_KEY) {
    return { status: 'missing_vapid_key', token: null, synced: false };
  }

  const messaging = await getFirebaseMessaging();
  if (!messaging) {
    return { status: 'unsupported', token: null, synced: false };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { status: permission, token: null, synced: false };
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
