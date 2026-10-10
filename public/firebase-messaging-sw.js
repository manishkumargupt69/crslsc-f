/* eslint-disable no-undef */
/* global firebase */

importScripts('https://www.gstatic.com/firebasejs/12.12.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.12.1/firebase-messaging-compat.js');

async function loadFcmConfig() {
  try {
    const response = await fetch('/config/fcm.json', { cache: 'no-cache' });
    if (!response.ok) return null;
    const config = await response.json();
    return config && config.enabled ? config : null;
  } catch (e) {
    return null;
  }
}

loadFcmConfig().then((config) => {
  if (!config?.firebaseConfig) return;

  firebase.initializeApp(config.firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const notification = payload?.notification || {};
    const data = payload?.data || {};

    const title = notification.title || data.title || '';
    const body = notification.body || data.body || '';
    const image = data.image || notification.image;
    const url = data.url || '';

    if (!title && !body) return;

    self.registration.showNotification(title || body, {
      body: title ? body : '',
      data: { url },
      image: image || undefined,
      icon: image || undefined,
    });
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification?.close();
  const targetUrl = event.notification?.data?.url;
  if (!targetUrl) return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({ type: 'fcm:navigate', url: targetUrl });
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});

