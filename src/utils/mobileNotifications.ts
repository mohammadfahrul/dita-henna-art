/**
 * Mobile Smartphone & Browser Notification Utilities
 * - Registers PWA Service Worker (/sw.js) for Android Chrome & iOS Safari PWA notifications
 * - Provides BroadcastChannel + custom DOM event dispatch for instant multi-tab alerts
 * - Plays a soft luxury chime when an admin receives a booking or inquiry
 */

export const NOTIFICATION_CHANNEL_NAME = 'dita_notifications_channel';
const MOBILE_PREF_KEY = 'dita_mobile_notif_enabled';

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function isMobilePushPreferenceEnabled(): boolean {
  try {
    return localStorage.getItem(MOBILE_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setMobilePushPreferenceEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(MOBILE_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => reg)
      .catch((err) => {
        console.warn('Service Worker registration warning:', err);
        return null;
      });
  }

  return swRegistrationPromise;
}

export async function requestMobileNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';

  await registerNotificationServiceWorker();
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    setMobilePushPreferenceEnabled(true);
  }
  return permission;
}

export function playGentleNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(587.33, 0, 0.22); // D5
    playTone(880.0, 0.14, 0.35); // A5
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export interface FormattedMobileNotification {
  title: string;
  body: string;
  url: string;
  tag: string;
}

function truncateText(text: string, maxLen = 120): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Automatically format a notification's title, concise body, tag, and target route
 * based on the incoming notification category.
 */
export function formatMobileNotificationContent(input: {
  id?: string;
  type?: string;
  title?: string;
  message?: string;
  reference_id?: string;
}): FormattedMobileNotification {
  const type = input.type || 'ALERT';
  const rawMessage = (input.message || '').trim();
  const suffixId = input.id ? `-${input.id}` : '';

  switch (type) {
    case 'BOOKING_NEW':
      return {
        title: 'Booking Baru • Dita Henna Art',
        body: truncateText(rawMessage || 'Terdapat pengajuan jadwal reservasi baru dari klien.'),
        url:
          input.reference_id && input.reference_id.startsWith('DHA-')
            ? `/admin/bookings/${input.reference_id}`
            : '/admin/bookings',
        tag: `dita-booking${suffixId}`,
      };
    case 'INQUIRY':
      return {
        title: 'Pertanyaan Klien • Dita Henna Art',
        body: truncateText(rawMessage || 'Seorang calon klien mengirimkan pertanyaan baru.'),
        url: '/admin/notifications',
        tag: `dita-inquiry${suffixId}`,
      };
    case 'DP_UPLOADED':
      return {
        title: 'Pembayaran DP Masuk • Dita Henna Art',
        body: truncateText(rawMessage || 'Bukti pembayaran DP baru telah diunggah dan menunggu verifikasi.'),
        url: '/admin/payments',
        tag: `dita-payment${suffixId}`,
      };
    case 'RESCHEDULE':
      return {
        title: 'Perubahan Jadwal • Dita Henna Art',
        body: truncateText(rawMessage || 'Terdapat pengajuan perubahan jadwal acara dari klien.'),
        url:
          input.reference_id && input.reference_id.startsWith('DHA-')
            ? `/admin/bookings/${input.reference_id}`
            : '/admin/bookings',
        tag: `dita-reschedule${suffixId}`,
      };
    default:
      return {
        title: input.title ? `${input.title} • Dita Henna Art` : 'Pemberitahuan • Dita Henna Art',
        body: truncateText(rawMessage || 'Terdapat pembaruan baru pada layanan Dita Henna Art.'),
        url: '/admin/notifications',
        tag: `dita-alert${suffixId}`,
      };
  }
}

export async function showMobilePushNotification(payload: {
  title?: string;
  body?: string;
  type?: string;
  reference_id?: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const formatted = payload.type
    ? formatMobileNotificationContent({
        type: payload.type,
        title: payload.title,
        message: payload.body,
        reference_id: payload.reference_id,
      })
    : {
        title: payload.title || 'Dita Henna Art',
        body: truncateText(payload.body || 'Terdapat pembaruan baru.'),
        url: payload.url || '/admin/notifications',
        tag: payload.tag || 'dita-henna-alert',
      };

  const finalTitle = formatted.title;
  const finalBody = formatted.body;
  const finalUrl = payload.url || formatted.url;
  const finalTag = payload.tag || formatted.tag;

  try {
    const reg = await registerNotificationServiceWorker();
    const activeReg =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? await Promise.race([
            navigator.serviceWorker.ready.catch(() => reg),
            new Promise<ServiceWorkerRegistration | null>((resolve) =>
              window.setTimeout(() => resolve(reg), 1500)
            ),
          ])
        : reg;

    if (activeReg) {
      await activeReg.showNotification(finalTitle, {
        body: finalBody,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: finalTag,
        data: { url: finalUrl },
      });
      return true;
    }

    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SHOW_NOTIFICATION',
        payload: {
          title: finalTitle,
          body: finalBody,
          url: finalUrl,
          tag: finalTag,
          notifType: payload.type,
          reference_id: payload.reference_id,
        },
      });
      return true;
    }

    new Notification(finalTitle, {
      body: finalBody,
      icon: '/icon-192.png',
      tag: finalTag,
    });
    return true;
  } catch (err) {
    console.warn('showMobilePushNotification warning:', err);
    return false;
  }
}

export function broadcastNewNotificationEvent(notification: {
  id: string;
  title: string;
  message: string;
  type: string;
  reference_id?: string;
  created_at: string;
}): void {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(new CustomEvent('dita-notification-new', { detail: notification }));

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(NOTIFICATION_CHANNEL_NAME);
      channel.postMessage({ type: 'NEW_NOTIFICATION', payload: notification });
      channel.close();
    } catch {
      // ignore
    }
  }
}
