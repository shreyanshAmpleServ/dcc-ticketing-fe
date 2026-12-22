// Firebase Cloud Messaging Service Worker (Web Push)
// Uses classic importScripts compat bundles matching firebase@13.5.1 in package.json.
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: 'AIzaSyC2OIFbo2dsUFeIbM5BcTgJlqreT6c1DfM',
  authDomain: 'ticketing-app-55fc5.firebaseapp.com',
  projectId: 'ticketing-app-55fc5',
  storageBucket: 'ticketing-app-55fc5.firebasestorage.app',
  messagingSenderId: '1083756476362',
  appId: '1:1083756476362:web:4d5afbee8be5ce9db5c133',
  measurementId: 'G-5HW2Y3LGQT'
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

function resolveTargetUrl(data) {
  const fallback = '/notifications';
  const rawUrl = data && data.url ? String(data.url) : data && data.ticketId ? `/tickets/${data.ticketId}` : fallback;

  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      return parsed.href;
    }
  } catch {
    // Ignore invalid URL and use fallback
  }

  return new URL(fallback, self.location.origin).href;
}

// Show notifications for data-only background messages.
// When payload.notification is present, FCM already displays it automatically.
messaging.onBackgroundMessage((payload) => {
  if (!payload || payload.notification) {
    return;
  }

  const data = payload.data || {};
  const title = data.title || 'New Notification';
  const options = {
    body: data.body || data.message || '',
    icon: data.icon || '/favicon.ico',
    badge: '/favicon.ico',
    tag: data.notificationId ? `notif-${data.notificationId}` : data.ticketId ? `ticket-${data.ticketId}` : undefined,
    data: {
      ...data,
      url: resolveTargetUrl(data)
    }
  };

  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const notifData = event.notification.data || {};
  // FCM nests custom data inside FCM_MSG.data for auto-displayed notification payloads.
  const payloadData = (notifData.FCM_MSG && notifData.FCM_MSG.data) || notifData;
  const targetUrl = resolveTargetUrl(payloadData);

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        try {
          if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
            if ('navigate' in client) {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        } catch {
          // Continue checking other clients
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
