/**
 * OneSignal Web Push SDK v16 Helper (Android Chrome/PWA & iOS 16.4+ Safari PWA)
 */

declare global {
  interface Window {
    OneSignalDeferred?: Array<(OneSignal: any) => void | Promise<void>>;
    OneSignal?: any;
  }
}

const ONESIGNAL_APP_ID = (import.meta.env.VITE_ONESIGNAL_APP_ID || '').trim();
const ONESIGNAL_SDK_SRC = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';

let initPromise: Promise<any | null> | null = null;

export function isOneSignalConfigured(): boolean {
  return Boolean(ONESIGNAL_APP_ID);
}

function loadOneSignalScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    if (document.querySelector(`script[src="${ONESIGNAL_SDK_SRC}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = ONESIGNAL_SDK_SRC;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat OneSignal SDK.'));
    document.head.appendChild(script);
  });
}

export async function initOneSignal(): Promise<any | null> {
  if (typeof window === 'undefined' || !ONESIGNAL_APP_ID) {
    return null;
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      await loadOneSignalScript();

      return await new Promise<any>((resolve) => {
        window.OneSignalDeferred!.push(async (OneSignal: any) => {
          try {
            await OneSignal.init({
              appId: ONESIGNAL_APP_ID,
              allowLocalhostAsSecureOrigin: true,
              serviceWorkerPath: '/OneSignalSDKWorker.js',
              serviceWorkerParam: { scope: '/' },
            });
            resolve(OneSignal);
          } catch (err) {
            console.warn('OneSignal init warning:', err);
            resolve(null);
          }
        });
      });
    } catch (err) {
      console.warn('OneSignal load warning:', err);
      return null;
    }
  })();

  return initPromise;
}

export async function tagAdminOneSignalDevice(role?: string | null): Promise<void> {
  const OneSignal = await initOneSignal();
  if (!OneSignal) return;
  try {
    await OneSignal.User.addTags({
      dita_admin: 'true',
      role: role || 'ADMIN',
    });
  } catch {
    // ignore tagging errors when user hasn't opted in yet
  }
}

export async function subscribeAdminOneSignal(
  role?: string | null
): Promise<{ ok: boolean; optedIn: boolean; error?: string }> {
  if (!ONESIGNAL_APP_ID) {
    return {
      ok: false,
      optedIn: false,
      error: 'VITE_ONESIGNAL_APP_ID belum diisi di Environment Variables.',
    };
  }

  const OneSignal = await initOneSignal();
  if (!OneSignal) {
    return {
      ok: false,
      optedIn: false,
      error: 'Gagal menginisialisasi OneSignal SDK.',
    };
  }

  try {
    await OneSignal.Notifications.requestPermission();
    await OneSignal.User.PushSubscription.optIn();
    await tagAdminOneSignalDevice(role);
    const optedIn = Boolean(OneSignal.User.PushSubscription.optedIn);
    return { ok: optedIn, optedIn };
  } catch (err: any) {
    return {
      ok: false,
      optedIn: false,
      error: err?.message || 'Izin notifikasi ditolak oleh browser.',
    };
  }
}

export async function getOneSignalSubscriptionStatus(): Promise<{
  configured: boolean;
  optedIn: boolean;
  permission: boolean;
}> {
  if (!ONESIGNAL_APP_ID) {
    return { configured: false, optedIn: false, permission: false };
  }
  const OneSignal = await initOneSignal();
  if (!OneSignal) {
    return { configured: true, optedIn: false, permission: false };
  }
  try {
    const permission = Boolean(OneSignal.Notifications.permission);
    const optedIn = Boolean(OneSignal.User.PushSubscription.optedIn);
    return { configured: true, optedIn, permission };
  } catch {
    return { configured: true, optedIn: false, permission: false };
  }
}
