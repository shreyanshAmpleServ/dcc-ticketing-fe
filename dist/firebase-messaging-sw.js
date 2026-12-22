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

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
});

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

function cleanNotificationBody(input) {
    if (!input) return '';
    let text = String(input)
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/<blockquote[^>]*>[\s\S]*?<\/blockquote>/gi, ' ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?>/g, ' ')
        .replace(/&nbsp;/gi, ' ');

    const quotePattern =
        /(?:^|[\s\n\r])On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?)[\s\S]{0,260}?\bwrote:\s*(?:[\s\S]*)?$/i;

    const match = quotePattern.exec(text);
    if (match) {
        text = text.slice(0, match.index);
    }

    return text
        .replace(/(?:^|[\s\n\r])-{2,}\s*(?:Original Message|Forwarded message)\s*-{2,}[\s\S]*$/i, '')
        .replace(/(?:^|\n)\s*_{6,}[\s\S]*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function resolveNotificationTag(data) {
    if (!data) return undefined;
    if (data.tag) return String(data.tag);
    if (data.type === 'new_ticket' && data.ticketId) return `ticket-created-${data.ticketId}`;
    if (data.notificationId) return `notif-${data.notificationId}`;
    if (data.ticketId) return `ticket-${data.ticketId}`;
    return undefined;
}

// Show notifications for data-only background messages.
// When payload.notification is present, FCM already displays it automatically.
messaging.onBackgroundMessage((payload) => {
    if (!payload || payload.notification) {
        return;
    }

    const data = payload.data || {};
    const title = data.title || 'New Notification';
    const tag = resolveNotificationTag(data);
    const options = {
        body: cleanNotificationBody(data.body || data.message || ''),
        icon: data.icon || '/favicon.ico',
        badge: '/favicon.ico',
        tag,
        requireInteraction: false,
        renotify: false,
        data: {
            ...data,
            url: resolveTargetUrl(data)
        }
    };

    return self.registration.showNotification(title, options).then(() => {
        if (!tag) return;
        return new Promise((resolve) => {
            setTimeout(() => {
                self.registration
                    .getNotifications({ tag })
                    .then((list) => list.forEach((item) => item.close()))
                    .catch(() => { })
                    .finally(resolve);
            }, 6000);
        });
    });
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
                        if ('navigate' in client && client.url !== targetUrl) {
                            return client
                                .navigate(targetUrl)
                                .then((navigatedClient) => (navigatedClient ? navigatedClient.focus() : client.focus()))
                                .catch(() => client.focus());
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
