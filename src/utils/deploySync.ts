import { settingsService, SystemSettings } from '@/services/settingsService';
import { packageService, categoryService } from '@/services/packageService';
import { portfolioService } from '@/services/portfolioService';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { AdditionalService, Package, PortfolioItem } from '@/types/database.types';
import { idbSet } from '@/utils/localMediaStore';
import { resolveStorageImageUrl } from '@/utils/imageUpload';

function ensureUuid(id?: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (id && uuidRe.test(id)) return id;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface ProductionConfigBundle {
  version: number;
  exportedAt: string;
  settings: SystemSettings;
  categories: string[];
  packages: Package[];
  additionalServices: AdditionalService[];
  portfolio: PortfolioItem[];
}

const TEST_OPERATIONAL_LS_KEYS = [
  'dita_local_bookings',
  'dita_local_payments',
  'dita_local_status_history',
  'dita_local_entitlements',
  'dita_local_blocked_dates',
  'dita_local_notifications',
  'dita_local_audit_logs',
  'dita_recent_booking_codes',
  'dita_booking_draft',
];

/**
 * Menghapus seluruh data uji coba operasional (client, booking, pembayaran DP,
 * blok kalender, dan notifikasi) di perangkat lokal TANPA menghapus
 * portofolio, galeri, paket, layanan tambahan, dan pengaturan sistem.
 */
export async function clearLocalTestOperationalData(): Promise<void> {
  TEST_OPERATIONAL_LS_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
  try {
    sessionStorage.removeItem('latest_booking');
  } catch {
    // ignore
  }

  await Promise.all([
    idbSet('bookings_list', []),
    idbSet('payments_list', []),
    idbSet('booking_draft_images', []),
  ]);
}

async function clearBucketFiles(bucketId: string): Promise<void> {
  try {
    const { data: files, error } = await supabase.storage.from(bucketId).list('', { limit: 500 });
    if (error || !files || files.length === 0) return;

    const paths: string[] = [];
    for (const item of files) {
      if (item.id) {
        paths.push(item.name);
      } else {
        // Folder (e.g. subfolder inside bucket)
        const { data: subFiles } = await supabase.storage.from(bucketId).list(item.name, { limit: 500 });
        if (subFiles) {
          for (const sf of subFiles) {
            if (sf.id) paths.push(`${item.name}/${sf.name}`);
          }
        }
      }
    }

    if (paths.length > 0) {
      await supabase.storage.from(bucketId).remove(paths);
    }
  } catch {
    // ignore storage cleanup errors
  }
}

/**
 * Menghapus seluruh data booking/pembayaran/pelanggan/notifikasi uji coba
 * baik di Supabase maupun di cache lokal perangkat, TANPA menghapus
 * portofolio, paket, layanan tambahan, ulasan, akun admin, atau pengaturan sistem.
 */
export async function clearAllTestOperationalData(): Promise<void> {
  if (isSupabaseConfigured) {
    const tablesInOrder = [
      'payments',
      'booking_addons',
      'booking_attachments',
      'booking_status_history',
      'booking_entitlements',
      'bookings',
      'customers',
      'notifications',
    ] as const;

    for (const table of tablesInOrder) {
      const { error } = await supabase.from(table).delete().not('id', 'is', null);
      if (error) {
        throw new Error(`Gagal membersihkan tabel ${table}: ${error.message}`);
      }
    }

    await Promise.all([
      clearBucketFiles('payment-proofs'),
      clearBucketFiles('design-references'),
    ]);
  }

  await clearLocalTestOperationalData();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('dita-notifications-updated'));
  }
}

/**
 * Mengekspor seluruh gambar portofolio, galeri, paket, layanan tambahan,
 * kategori, dan pengaturan sistem (tanpa data client/booking test).
 */
export async function exportProductionConfigBundle(): Promise<ProductionConfigBundle> {
  const [settings, categories, packages, additionalServices, portfolio] = await Promise.all([
    settingsService.getSettings(),
    categoryService.getCategories(),
    packageService.getPackages(),
    packageService.getAdditionalServices(),
    portfolioService.getAllPortfolio(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    categories,
    packages,
    additionalServices,
    portfolio,
  };
}

/**
 * Mengimpor paket konfigurasi (.json) ke penyimpanan lokal, lalu menyinkronkan
 * ke Supabase apabila database sudah terhubung.
 */
export async function importProductionConfigBundle(
  bundle: ProductionConfigBundle
): Promise<{
  localSaved: boolean;
  supabaseSynced: boolean;
  syncError?: string;
  counts: { portfolio: number; packages: number };
}> {
  if (!bundle || typeof bundle !== 'object' || !bundle.settings) {
    throw new Error('Format file konfigurasi tidak valid.');
  }

  // 1. Save settings
  const settingsEntries = Object.entries(bundle.settings) as [keyof SystemSettings, any][];
  for (const [k, v] of settingsEntries) {
    if (v !== undefined) {
      await settingsService.updateSetting(k, v);
    }
  }

  // 2. Save categories
  if (Array.isArray(bundle.categories) && bundle.categories.length > 0) {
    await categoryService.saveCategories(bundle.categories);
  }

  // 3. Save packages
  const pkgList = Array.isArray(bundle.packages) ? bundle.packages : [];
  await idbSet('packages_list', pkgList);
  try {
    localStorage.setItem('dita_local_packages', JSON.stringify(pkgList));
  } catch {
    // IndexedDB already holds full packages
  }

  // 4. Save additional services
  const svcList = Array.isArray(bundle.additionalServices) ? bundle.additionalServices : [];
  try {
    localStorage.setItem('dita_local_services', JSON.stringify(svcList));
  } catch {
    // ignore
  }

  // 5. Save portfolio items
  const portList = Array.isArray(bundle.portfolio) ? bundle.portfolio : [];
  await idbSet('portfolio_items', portList);
  try {
    localStorage.setItem('dita_local_portfolio', JSON.stringify(portList));
  } catch {
    // IndexedDB already holds full portfolio items
  }

  let supabaseSynced = false;
  let syncError: string | undefined;
  if (isSupabaseConfigured) {
    const syncRes = await syncLocalConfigToSupabase(bundle);
    supabaseSynced = syncRes.synced;
    syncError = syncRes.error;
  }

  window.dispatchEvent(new Event('dita-settings-updated'));

  return {
    localSaved: true,
    supabaseSynced,
    syncError,
    counts: {
      portfolio: portList.length,
      packages: pkgList.length,
    },
  };
}

/**
 * Mendorong portofolio, paket, layanan tambahan, dan pengaturan dari browser lokal
 * langsung ke Supabase Storage & Database (untuk persiapan live / production).
 */
export async function syncLocalConfigToSupabase(
  overrideBundle?: ProductionConfigBundle
): Promise<{
  synced: boolean;
  portfolioCount: number;
  packagesCount: number;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return {
      synced: false,
      portfolioCount: 0,
      packagesCount: 0,
      error: 'Supabase belum dikonfigurasi di .env.',
    };
  }

  try {
    const bundle = overrideBundle || (await exportProductionConfigBundle());

    // 1. Sync System Settings (upload any data: image URLs first)
    for (const [k, rawVal] of Object.entries(bundle.settings)) {
      if (rawVal === undefined) continue;
      let val = rawVal;
      if (
        (k === 'dita_about_image' || k === 'home_showcase_image' || k === 'brand_logo') &&
        typeof rawVal === 'string' &&
        rawVal.startsWith('data:')
      ) {
        val = await resolveStorageImageUrl(rawVal, 'settings');
      }
      const serialized = typeof val === 'object' ? JSON.stringify(val) : String(val);
      await supabase
        .from('system_settings')
        .upsert(
          { setting_key: k, setting_value: serialized, updated_at: new Date().toISOString() },
          { onConflict: 'setting_key' }
        );
    }

    // 2. Sync Categories
    await supabase
      .from('system_settings')
      .upsert(
        {
          setting_key: 'henna_categories',
          setting_value: JSON.stringify(bundle.categories),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'setting_key' }
      );

    // 3. Sync Packages
    for (const pkg of bundle.packages) {
      const imageUrl = pkg.image_url?.startsWith('data:')
        ? await resolveStorageImageUrl(pkg.image_url, 'packages', 'package-images')
        : pkg.image_url;

      const { error: pkgErr } = await supabase.from('packages').upsert(
        {
          id: ensureUuid(pkg.id),
          slug: pkg.slug,
          name: pkg.name,
          tagline: pkg.tagline,
          price: pkg.price,
          description: pkg.description,
          image_url: imageUrl,
          is_active: pkg.is_active,
          sort_order: pkg.sort_order,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'slug' }
      );
      if (pkgErr) {
        console.warn('Supabase sync package warning:', pkgErr.message);
      }
    }

    // 4. Sync Additional Services
    for (const svc of bundle.additionalServices) {
      const { error: svcErr } = await supabase.from('additional_services').upsert(
        {
          id: ensureUuid(svc.id),
          code: svc.code,
          name: svc.name,
          unit: svc.unit,
          price_per_unit: svc.price_per_unit,
          description: svc.description,
          is_active: svc.is_active,
          sort_order: (svc as any).sort_order ?? 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'code' }
      );
      if (svcErr) {
        console.warn('Supabase sync service warning:', svcErr.message);
      }
    }

    // 5. Sync Portfolio Items
    let syncedPortfolio = 0;
    for (const item of bundle.portfolio) {
      const imageUrl = item.image_url?.startsWith('data:')
        ? await resolveStorageImageUrl(item.image_url, 'portfolio', 'portfolio')
        : item.image_url;

      const { error: portErr } = await supabase.from('portfolio_items').upsert(
        {
          id: ensureUuid(item.id),
          title: item.title || 'Karya Henna',
          category: item.category || 'Bridal',
          image_url: imageUrl,
          description: item.description || '',
          is_published: item.is_published ?? true,
          sort_order: item.sort_order ?? 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (portErr) {
        return {
          synced: false,
          portfolioCount: syncedPortfolio,
          packagesCount: bundle.packages.length,
          error: `Gagal menyimpan portofolio "${item.title}": ${portErr.message}`,
        };
      }
      syncedPortfolio += 1;
    }

    return {
      synced: true,
      portfolioCount: syncedPortfolio,
      packagesCount: bundle.packages.length,
    };
  } catch (err: any) {
    return {
      synced: false,
      portfolioCount: 0,
      packagesCount: 0,
      error: err?.message || 'Gagal menyinkronkan konfigurasi ke Supabase.',
    };
  }
}
