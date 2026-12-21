/**
 * Vercel Serverless Function: /api/notify
 * Sends Web Push notifications via OneSignal REST API to tagged admin devices
 * (Android Chrome/PWA & iOS 16.4+ Safari PWA), even when the app/browser is closed.
 */

function formatNotificationPayload(input: {
  title?: string;
  message?: string;
  type?: string;
  reference_id?: string;
}) {
  const rawMsg = String(input.message || '').replace(/\s+/g, ' ').trim();
  const shortMsg = rawMsg.length > 180 ? `${rawMsg.slice(0, 179).trimEnd()}…` : rawMsg;
  const ref = input.reference_id || '';

  switch (input.type) {
    case 'BOOKING_NEW':
      return {
        title: 'Booking Baru • Dita Henna Art',
        message: shortMsg || 'Terdapat pengajuan jadwal reservasi baru dari klien.',
        url: ref.startsWith('DHA-') ? `/admin/bookings/${ref}` : '/admin/bookings',
      };
    case 'DP_UPLOADED':
      return {
        title: 'Cek Resi & Pembayaran DP • Dita Henna Art',
        message: shortMsg || 'Bukti transfer DP baru telah diunggah dan menunggu verifikasi.',
        url: '/admin/payments',
      };
    case 'RESCHEDULE':
      return {
        title: 'Pengajuan Ubah Jadwal • Dita Henna Art',
        message: shortMsg || 'Terdapat pengajuan perubahan jadwal acara dari klien.',
        url: ref.startsWith('DHA-') ? `/admin/bookings/${ref}` : '/admin/bookings',
      };
    case 'INQUIRY':
      return {
        title: 'Pertanyaan Klien • Dita Henna Art',
        message: shortMsg || 'Seorang calon klien mengirimkan pertanyaan baru.',
        url: '/admin/notifications',
      };
    default:
      return {
        title: input.title ? `${input.title} • Dita Henna Art` : 'Pemberitahuan • Dita Henna Art',
        message: shortMsg || 'Terdapat pembaruan baru pada layanan Dita Henna Art.',
        url: ref === 'REVIEW' ? '/admin/reviews' : '/admin/notifications',
      };
  }
}

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const appId = (process.env.ONESIGNAL_APP_ID || process.env.VITE_ONESIGNAL_APP_ID || '').trim();
  const restApiKey = (process.env.ONESIGNAL_REST_API_KEY || '').trim();

  if (!appId || !restApiKey) {
    res.status(200).json({
      ok: false,
      configured: false,
      error: 'ONESIGNAL_APP_ID atau ONESIGNAL_REST_API_KEY belum diset di Environment Variables Vercel.',
    });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const formatted = formatNotificationPayload(body);

    const origin =
      req.headers?.origin ||
      (req.headers?.host ? `https://${req.headers.host}` : '');
    const targetUrl = origin ? `${origin}${formatted.url}` : formatted.url;

    const osRes = await fetch('https://api.onesignal.com/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${restApiKey}`,
      },
      body: JSON.stringify({
        app_id: appId,
        target_channel: 'push',
        headings: { en: formatted.title, id: formatted.title },
        contents: { en: formatted.message, id: formatted.message },
        url: targetUrl,
        chrome_web_icon: origin ? `${origin}/icon-192.png` : '/icon-192.png',
        chrome_web_badge: origin ? `${origin}/icon-192.png` : '/icon-192.png',
        filters: [{ field: 'tag', key: 'dita_admin', relation: '=', value: 'true' }],
      }),
    });

    const data = await osRes.json().catch(() => ({}));
    if (!osRes.ok) {
      res.status(200).json({
        ok: false,
        configured: true,
        error: data?.errors?.[0] || data?.error || `OneSignal HTTP ${osRes.status}`,
        raw: data,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      configured: true,
      id: data?.id || null,
      recipients: typeof data?.recipients === 'number' ? data.recipients : null,
      errors: data?.errors || [],
    });
  } catch (err: any) {
    res.status(500).json({
      ok: false,
      error: err?.message || 'Gagal memproses notifikasi OneSignal.',
    });
  }
}
