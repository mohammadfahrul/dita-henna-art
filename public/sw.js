/* Dita Henna Art Service Worker — Mobile Push & Notifications */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function formatIncomingNotification(raw) {
  const type = raw.notifType || raw.type || 'ALERT';
  const bodyText = String(raw.body || raw.message || '').replace(/\s+/g, ' ').trim();
  const shortBody = bodyText.length > 120 ? bodyText.slice(0, 119).trimEnd() + '…' : bodyText;

  if (type === 'BOOKING_NEW') {
    return {
      title: raw.title || 'Booking Baru • Dita Henna Art',
      body: shortBody || 'Terdapat pengajuan jadwal reservasi baru dari klien.',
      url: raw.url || '/admin/bookings',
      tag: raw.tag || 'dita-booking',
    };
  }
  if (type === 'INQUIRY') {
    return {
      title: raw.title || 'Pertanyaan Klien • Dita Henna Art',
      body: shortBody || 'Seorang calon klien mengirimkan pertanyaan baru.',
      url: raw.url || '/admin/notifications',
      tag: raw.tag || 'dita-inquiry',
    };
  }
  if (type === 'DP_UPLOADED') {
    return {
      title: raw.title || 'Pembayaran DP Masuk • Dita Henna Art',
      body: shortBody || 'Bukti pembayaran DP baru telah diunggah dan menunggu verifikasi.',
      url: raw.url || '/admin/payments',
      tag: raw.tag || 'dita-payment',
    };
  }
  if (type === 'RESCHEDULE') {
    return {
      title: raw.title || 'Perubahan Jadwal • Dita Henna Art',
      body: shortBody || 'Terdapat pengajuan perubahan jadwal acara dari klien.',
      url: raw.url || '/admin/bookings',
      tag: raw.tag || 'dita-reschedule',
    };
  }

  return {
    title: raw.title || 'Pemberitahuan • Dita Henna Art',
    body: shortBody || 'Terdapat pembaruan baru pada layanan Dita Henna Art.',
    url: raw.url || '/admin/notifications',
    tag: raw.tag || 'dita-alert',
  };
}

// Handle Web Push events from backend when browser tab is closed
self.addEventListener('push', (event) => {
  let raw = {};
  if (event.data) {
    try {
      raw = event.data.json();
    } catch {
      raw = { body: event.data.text() };
    }
  }

  const formatted = formatIncomingNotification(raw);

  event.waitUntil(
    self.registration.showNotification(formatted.title, {
      body: formatted.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      tag: formatted.tag,
      renotify: true,
      data: { url: formatted.url },
    })
  );
});

// Handle notification trigger requests posted by active browser pages
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'SHOW_NOTIFICATION') return;

  const formatted = formatIncomingNotification(event.data.payload || {});
  event.waitUntil(
    self.registration.showNotification(formatted.title, {
      body: formatted.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      tag: formatted.tag,
      renotify: true,
      data: { url: formatted.url },
    })
  );
});

// Focus or open the admin target URL when tapped on mobile
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || '/admin/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            client.navigate(targetPath);
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetPath);
      }
    })
  );
});
