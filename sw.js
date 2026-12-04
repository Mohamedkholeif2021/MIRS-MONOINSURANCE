// MIRS Service Worker — Background Notifications & Offline Shell
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'TRIGGER_NOTIFICATION') {
    const { title, body, tag, url } = event.data;
    self.registration.showNotification(title || 'MIRS — تنبيه إعادة صرف تأمين', {
      body: body || 'يوجد مريض مستحق لإعادة صرف التأمين اليوم',
      icon: './logo.svg',
      badge: './logo.svg',
      tag: tag || 'mirs-alarm',
      requireInteraction: true,
      data: { targetUrl: url || './?tab=patients&filter=today' },
      actions: [
        { action: 'open', title: 'فتح النظام' },
        { action: 'dismiss', title: 'إغلاق' }
      ]
    });
  }
});

self.addEventListener('push', (event) => {
  let payload = { title: 'MIRS — تنبيه تأمين', body: 'تنبيه جديد في نظام التأمين' };
  try {
    payload = event.data ? event.data.json() : payload;
  } catch (e) {
    payload.body = event.data ? event.data.text() : payload.body;
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './logo.svg',
      badge: './logo.svg',
      requireInteraction: true,
      data: { targetUrl: payload.url || './?tab=patients&filter=today' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  const targetUrl = event.notification.data?.targetUrl || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
