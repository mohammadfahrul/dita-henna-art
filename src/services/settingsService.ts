import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { ImageFrameConfig } from '@/types/database.types';
import { resolveStorageImageUrl } from '@/utils/imageUpload';
import { idbSet, idbGetByPrefix } from '@/utils/localMediaStore';

export interface SystemSettings {
  whatsapp_number: string;
  instagram: string;
  facebook: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  operational_area: string;
  press_on_nails_penalty: number;
  min_booking_days_notice: number;
  max_reschedule_days_notice: number;
  dita_about_image?: string;
  dita_about_image_frame?: ImageFrameConfig;
  home_showcase_image?: string;
  home_showcase_image_frame?: ImageFrameConfig;
  brand_logo?: string;
  brand_logo_frame?: ImageFrameConfig;
  mobile_push_ntfy_topic?: string;
  mobile_push_telegram_token?: string;
  mobile_push_telegram_chat_id?: string;
  base_location_1_label?: string;
  base_location_1_lat?: string;
  base_location_1_lng?: string;
  base_location_2_label?: string;
  base_location_2_lat?: string;
  base_location_2_lng?: string;
  active_base_location?: '1' | '2' | '';
  transport_free_radius_km?: number;
  transport_rate_per_km?: number;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  whatsapp_number: '6285796603940',
  instagram: 'dita.henna',
  facebook: 'Dita Henna Art',
  bank_name: 'BCA (Bank Central Asia)',
  bank_account_number: '1234-5678-90',
  bank_account_holder: 'Dita Henna Art',
  operational_area: 'Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (Sulawesi Tengah)',
  press_on_nails_penalty: 50000,
  min_booking_days_notice: 7,
  max_reschedule_days_notice: 4,
  dita_about_image: '/images/profile-dita.jpg',
  dita_about_image_frame: { zoom: 100, posX: 50, posY: 15 },
  home_showcase_image: 'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=900&q=80',
  home_showcase_image_frame: { zoom: 100, posX: 50, posY: 50 },
  brand_logo: '',
  brand_logo_frame: { zoom: 100, posX: 50, posY: 50 },
  mobile_push_ntfy_topic: '',
  mobile_push_telegram_token: '',
  mobile_push_telegram_chat_id: '',
  base_location_1_label: '',
  base_location_1_lat: '',
  base_location_1_lng: '',
  base_location_2_label: '',
  base_location_2_lat: '',
  base_location_2_lng: '',
  active_base_location: '',
  transport_free_radius_km: 5,
  transport_rate_per_km: 4000,
};

const LOCAL_SETTINGS_KEY = 'dita_system_settings';
const LOCAL_OVERRIDES_KEY = 'dita_system_settings_overrides';
const IDB_SETTING_PREFIX = 'setting:';
const IDB_OVERRIDE_PREFIX = 'setting_override:';

function readLocalStorageSettings(): Partial<SystemSettings> {
  try {
    const saved = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (saved) {
      return JSON.parse(saved) || {};
    }
  } catch {
    // ignore malformed localStorage
  }
  return {};
}

async function readLocalSettings(): Promise<SystemSettings> {
  const fromStorage = readLocalStorageSettings();
  const fromIdb = await idbGetByPrefix<any>(IDB_SETTING_PREFIX);
  return { ...DEFAULT_SETTINGS, ...fromStorage, ...fromIdb };
}

async function readLocalOverrides(): Promise<Record<string, any>> {
  let fromStorage: Record<string, any> = {};
  try {
    const saved = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (saved) fromStorage = JSON.parse(saved) || {};
  } catch {
    // ignore
  }
  const fromIdb = await idbGetByPrefix<any>(IDB_OVERRIDE_PREFIX);
  return { ...fromStorage, ...fromIdb };
}

async function writeLocalOverride(key: string, value: any | null): Promise<void> {
  await idbSet(`${IDB_OVERRIDE_PREFIX}${key}`, value === null ? undefined : value);
  try {
    const saved = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    const overrides = saved ? JSON.parse(saved) || {} : {};
    if (value === null) {
      delete overrides[key];
    } else {
      overrides[key] = value;
    }
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // IndexedDB already holds the override safely if localStorage hits quota
  }
}

function saveToLocalStorageSafely(key: string, value: any): boolean {
  const current = { ...readLocalStorageSettings(), [key]: value };
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(current));
    return true;
  } catch {
    // Strip large inline data: URLs from localStorage fallback (they live in IndexedDB)
    try {
      const compact: Record<string, any> = {};
      for (const [k, v] of Object.entries(current)) {
        if (typeof v === 'string' && v.startsWith('data:')) continue;
        compact[k] = v;
      }
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(compact));
    } catch {
      // ignore
    }
    return false;
  }
}

export const settingsService = {
  /**
   * Fetch all system settings
   */
  async getSettings(): Promise<SystemSettings> {
    const localSettings = await readLocalSettings();

    if (!isSupabaseConfigured) {
      return localSettings;
    }

    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('setting_key, setting_value');

      if (error || !data || data.length === 0) {
        return localSettings;
      }

      const settingsMap: any = { ...localSettings };
      const remoteKeys = new Set<string>();
      data.forEach((row) => {
        remoteKeys.add(row.setting_key);
        if (row.setting_key === 'press_on_nails_penalty' ||
            row.setting_key === 'min_booking_days_notice' ||
            row.setting_key === 'max_reschedule_days_notice' ||
            row.setting_key === 'transport_free_radius_km' ||
            row.setting_key === 'transport_rate_per_km') {
          settingsMap[row.setting_key] = Number(row.setting_value);
        } else if (
          row.setting_key === 'dita_about_image_frame' ||
          row.setting_key === 'home_showcase_image_frame' ||
          row.setting_key === 'brand_logo_frame'
        ) {
          try {
            settingsMap[row.setting_key] = JSON.parse(row.setting_value);
          } catch {
            settingsMap[row.setting_key] = row.setting_key === 'dita_about_image_frame'
              ? DEFAULT_SETTINGS.dita_about_image_frame
              : row.setting_key === 'home_showcase_image_frame'
                ? DEFAULT_SETTINGS.home_showcase_image_frame
                : DEFAULT_SETTINGS.brand_logo_frame;
          }
        } else {
          settingsMap[row.setting_key] = row.setting_value;
        }
      });

      // Apply local overrides ONLY for keys not returned by Supabase; clear stale overrides
      const overrides = await readLocalOverrides();
      for (const [k, v] of Object.entries(overrides)) {
        if (remoteKeys.has(k)) {
          writeLocalOverride(k, null).catch(() => {});
        } else if (v !== undefined) {
          settingsMap[k] = v;
        }
      }

      return settingsMap as SystemSettings;
    } catch {
      return localSettings;
    }
  },

  /**
   * Update setting value (Admin only)
   */
  async updateSetting(key: keyof SystemSettings, value: string | number | Record<string, any>): Promise<boolean> {
    let resolvedValue = value;
    if (
      (key === 'dita_about_image' || key === 'home_showcase_image' || key === 'brand_logo') &&
      typeof value === 'string' &&
      value.startsWith('data:')
    ) {
      resolvedValue = await resolveStorageImageUrl(value, 'settings');
    }

    const idbSaved = await idbSet(`${IDB_SETTING_PREFIX}${key}`, resolvedValue);
    const lsSaved = saveToLocalStorageSafely(key, resolvedValue);
    let synced = false;

    if (isSupabaseConfigured) {
      try {
        const serialized = typeof resolvedValue === 'object' ? JSON.stringify(resolvedValue) : String(resolvedValue);
        const { error } = await supabase
          .from('system_settings')
          .upsert({
            setting_key: key,
            setting_value: serialized,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'setting_key' });

        if (!error) {
          synced = true;
        } else {
          console.warn('Supabase updateSetting upsert warning:', error.message);
          const { data: existing } = await supabase
            .from('system_settings')
            .select('setting_key')
            .eq('setting_key', key)
            .maybeSingle();

          const fallbackRes = existing
            ? await supabase
                .from('system_settings')
                .update({ setting_value: serialized, updated_at: new Date().toISOString() })
                .eq('setting_key', key)
            : await supabase
                .from('system_settings')
                .insert({ setting_key: key, setting_value: serialized, updated_at: new Date().toISOString() });

          if (!fallbackRes.error) {
            synced = true;
          } else {
            console.warn('Supabase updateSetting fallback warning:', fallbackRes.error.message);
          }
        }
      } catch (err) {
        console.warn('Supabase updateSetting warning:', err);
      }

      await writeLocalOverride(key, synced ? null : resolvedValue);

      if (!synced) {
        throw new Error('Gagal menyinkronkan ke Supabase. Pastikan Anda login sebagai Super Admin dan koneksi stabil.');
      }
    }

    if (!idbSaved && !lsSaved && !synced) {
      throw new Error('Gagal menyimpan pengaturan gambar ke penyimpanan lokal maupun database.');
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dita-settings-updated', { detail: { key, value: resolvedValue } }));
    }

    return true;
  },
};
