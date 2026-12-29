import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Package, AdditionalService } from '@/types/database.types';
import { INITIAL_PACKAGES, INITIAL_ADDITIONAL_SERVICES } from '@/constants/packages';
import { resolveStorageImageUrl } from '@/utils/imageUpload';
import { idbGet, idbSet } from '@/utils/localMediaStore';

const LOCAL_PACKAGES_KEY = 'dita_local_packages';
const LOCAL_SERVICES_KEY = 'dita_local_services';
const LOCAL_CATEGORIES_KEY = 'dita_henna_categories';

export const DEFAULT_HENNA_CATEGORIES: string[] = [
  'Bridal',
  'Engagement',
  'Elegant',
  'White',
  'Custom',
  'Bridesmaid',
];

export const packageService = {
  /**
   * Fetch all active packages with their features
   */
  async getPackages(includeInactive = false): Promise<Package[]> {
    let localPackages: Package[] | null = await idbGet<Package[]>('packages_list') ?? null;
    if (!localPackages) {
      try {
        const saved = localStorage.getItem(LOCAL_PACKAGES_KEY);
        if (saved) localPackages = JSON.parse(saved);
      } catch {
        localPackages = null;
      }
    }

    if (!isSupabaseConfigured) {
      const list = localPackages || INITIAL_PACKAGES;
      return includeInactive ? list : list.filter((p) => p.is_active);
    }

    try {
      let query = supabase
        .from('packages')
        .select(`
          *,
          package_features (
            id,
            feature_text,
            sort_order
          )
        `)
        .order('sort_order', { ascending: true });

      if (!includeInactive) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query;

      if (error || !data || data.length === 0) {
        const list = localPackages || INITIAL_PACKAGES;
        return includeInactive ? list : list.filter((p) => p.is_active);
      }

      const localMap = new Map((localPackages || []).map((p) => [p.id, p]));
      return data.map((pkg: any) => {
        const localMatch = localMap.get(pkg.id);
        return {
          id: pkg.id,
          slug: pkg.slug,
          name: pkg.name,
          tagline: pkg.tagline,
          price: Number(pkg.price),
          description: pkg.description,
          image_url: pkg.image_url,
          image_frame: localMatch?.image_frame ?? pkg.image_frame,
          is_active: pkg.is_active,
          sort_order: pkg.sort_order,
          features: (pkg.package_features || [])
            .sort((a: any, b: any) => a.sort_order - b.sort_order)
            .map((f: any) => f.feature_text),
        };
      });
    } catch (err) {
      console.error('Error fetching packages from Supabase:', err);
      const list = localPackages || INITIAL_PACKAGES;
      return includeInactive ? list : list.filter((p) => p.is_active);
    }
  },

  /**
   * Fetch active additional services (bridesmaid, palm henna, transport)
   */
  async getAdditionalServices(includeInactive = false): Promise<AdditionalService[]> {
    const filterTransport = (list: AdditionalService[]) =>
      list.filter((s) => s.code !== 'TRANSPORT');

    if (!isSupabaseConfigured) {
      const saved = localStorage.getItem(LOCAL_SERVICES_KEY);
      if (saved) {
        const parsed = filterTransport(JSON.parse(saved));
        return includeInactive ? parsed : parsed.filter((s: AdditionalService) => s.is_active);
      }
      const fallback = filterTransport(INITIAL_ADDITIONAL_SERVICES);
      return includeInactive ? fallback : fallback.filter((s) => s.is_active);
    }

    try {
      let query = supabase
        .from('additional_services')
        .select('*')
        .neq('code', 'TRANSPORT')
        .order('sort_order', { ascending: true });

      if (!includeInactive) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query;

      if (error || !data) {
        const fallback = filterTransport(INITIAL_ADDITIONAL_SERVICES);
        return includeInactive ? fallback : fallback.filter((s) => s.is_active);
      }

      return data
        .filter((s: any) => s.code !== 'TRANSPORT')
        .map((s: any) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          unit: s.unit,
          price_per_unit: Number(s.price_per_unit),
          description: s.description,
          is_active: s.is_active,
        }));
    } catch (err) {
      console.error('Error fetching additional services:', err);
      const fallback = filterTransport(INITIAL_ADDITIONAL_SERVICES);
      return includeInactive ? fallback : fallback.filter((s) => s.is_active);
    }
  },

  /**
   * Admin: Update package details, features & pricing
   */
  async updatePackage(id: string, updates: Partial<Package>): Promise<boolean> {
    const resolvedUpdates: Partial<Package> = { ...updates };
    if (resolvedUpdates.image_url && resolvedUpdates.image_url.startsWith('data:')) {
      resolvedUpdates.image_url = await resolveStorageImageUrl(resolvedUpdates.image_url, 'packages');
    }

    const packages = await this.getPackages(true);
    const updated = packages.map((p) => {
      if (p.id === id) {
        return { ...p, ...resolvedUpdates };
      }
      return p;
    });
    await idbSet('packages_list', updated);
    try {
      localStorage.setItem(LOCAL_PACKAGES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.warn('localStorage updatePackage warning:', err);
    }

    if (isSupabaseConfigured) {
      try {
        const updatePayload: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (resolvedUpdates.name !== undefined) updatePayload.name = resolvedUpdates.name;
        if (resolvedUpdates.tagline !== undefined) updatePayload.tagline = resolvedUpdates.tagline;
        if (resolvedUpdates.price !== undefined) updatePayload.price = resolvedUpdates.price;
        if (resolvedUpdates.description !== undefined) updatePayload.description = resolvedUpdates.description;
        if (resolvedUpdates.image_url !== undefined) updatePayload.image_url = resolvedUpdates.image_url;
        if (resolvedUpdates.is_active !== undefined) updatePayload.is_active = resolvedUpdates.is_active;

        const { error } = await supabase
          .from('packages')
          .update(updatePayload)
          .eq('id', id);

        if (error) console.warn('Supabase updatePackage warning:', error);

        if (Array.isArray(resolvedUpdates.features)) {
          const cleanFeatures = resolvedUpdates.features
            .map((f) => f.trim())
            .filter(Boolean);

          const { error: deleteFeatErr } = await supabase
            .from('package_features')
            .delete()
            .eq('package_id', id);

          if (deleteFeatErr) {
            console.warn('Supabase delete package_features warning:', deleteFeatErr);
          } else if (cleanFeatures.length > 0) {
            const rows = cleanFeatures.map((feature_text, idx) => ({
              package_id: id,
              feature_text,
              sort_order: idx + 1,
            }));
            const { error: insertFeatErr } = await supabase
              .from('package_features')
              .insert(rows);
            if (insertFeatErr) {
              console.warn('Supabase insert package_features warning:', insertFeatErr);
            }
          }
        }
      } catch (err) {
        console.warn('Supabase updatePackage error:', err);
      }
    }

    return true;
  },

  /**
   * Admin: Add new package
   */
  async createPackage(newPkg: Omit<Package, 'id'>): Promise<boolean> {
    const id = Math.random().toString(36).substring(2, 10);
    const resolvedImageUrl = newPkg.image_url?.startsWith('data:')
      ? await resolveStorageImageUrl(newPkg.image_url, 'packages')
      : newPkg.image_url;
    const item: Package = {
      id,
      ...newPkg,
      image_url: resolvedImageUrl,
    };

    const packages = await this.getPackages(true);
    packages.push(item);
    try {
      localStorage.setItem(LOCAL_PACKAGES_KEY, JSON.stringify(packages));
    } catch (err) {
      console.warn('localStorage createPackage warning:', err);
    }
    return true;
  },

  /**
   * Admin: Delete package
   */
  async deletePackage(id: string): Promise<boolean> {
    const packages = await this.getPackages(true);
    const filtered = packages.filter((p) => p.id !== id);
    localStorage.setItem(LOCAL_PACKAGES_KEY, JSON.stringify(filtered));
    return true;
  },

  /**
   * Admin: Update additional service
   */
  async updateAdditionalService(id: string, updates: Partial<AdditionalService>): Promise<boolean> {
    const services = await this.getAdditionalServices(true);
    const updated = services.map((s) => {
      if (s.id === id) {
        return { ...s, ...updates };
      }
      return s;
    });
    localStorage.setItem(LOCAL_SERVICES_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('additional_services')
          .update({
            code: updates.code,
            name: updates.name,
            unit: updates.unit,
            price_per_unit: updates.price_per_unit,
            description: updates.description,
            is_active: updates.is_active,
          })
          .eq('id', id);
        if (error) console.warn('Supabase updateAdditionalService warning:', error);
      } catch (err) {
        console.warn('Supabase updateAdditionalService error:', err);
      }
    }
    return true;
  },

  /**
   * Admin: Create additional service
   */
  async createAdditionalService(newService: Omit<AdditionalService, 'id'>): Promise<boolean> {
    const services = await this.getAdditionalServices(true);

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('additional_services')
          .insert({
            code: newService.code,
            name: newService.name,
            unit: newService.unit,
            price_per_unit: newService.price_per_unit,
            description: newService.description,
            is_active: newService.is_active,
            sort_order: services.length + 1,
          })
          .select()
          .single();

        if (!error && data) {
          services.push({
            id: data.id,
            code: data.code,
            name: data.name,
            unit: data.unit,
            price_per_unit: Number(data.price_per_unit),
            description: data.description,
            is_active: data.is_active,
          });
          localStorage.setItem(LOCAL_SERVICES_KEY, JSON.stringify(services));
          return true;
        }
        if (error) console.warn('Supabase createAdditionalService warning:', error);
      } catch (err) {
        console.warn('Supabase createAdditionalService error:', err);
      }
    }

    const id = Math.random().toString(36).substring(2, 10);
    const item: AdditionalService = {
      id,
      ...newService,
    };
    services.push(item);
    localStorage.setItem(LOCAL_SERVICES_KEY, JSON.stringify(services));
    return true;
  },

  /**
   * Admin: Delete additional service
   */
  async deleteAdditionalService(id: string): Promise<boolean> {
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('additional_services')
          .delete()
          .eq('id', id);
        if (error) {
          console.warn('Supabase deleteAdditionalService warning:', error);
        }
      } catch (err) {
        console.warn('Supabase deleteAdditionalService error:', err);
      }
    }

    const services = await this.getAdditionalServices(true);
    const filtered = services.filter((s) => s.id !== id);
    localStorage.setItem(LOCAL_SERVICES_KEY, JSON.stringify(filtered));
    return true;
  },
};

export const categoryService = {
  /**
   * Fetch configurable henna categories
   */
  async getCategories(): Promise<string[]> {
    const readLocal = (): string[] => {
      try {
        const raw = localStorage.getItem(LOCAL_CATEGORIES_KEY);
        if (!raw) return DEFAULT_HENNA_CATEGORIES;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_HENNA_CATEGORIES;
      } catch {
        return DEFAULT_HENNA_CATEGORIES;
      }
    };

    if (!isSupabaseConfigured) {
      return readLocal();
    }

    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'henna_categories')
        .single();

      if (!error && data?.setting_value) {
        const parsed = JSON.parse(data.setting_value);
        if (Array.isArray(parsed) && parsed.length > 0) {
          localStorage.setItem(LOCAL_CATEGORIES_KEY, JSON.stringify(parsed));
          return parsed;
        }
      }
      return readLocal();
    } catch {
      return readLocal();
    }
  },

  /**
   * Save updated henna categories list
   */
  async saveCategories(categories: string[]): Promise<boolean> {
    const cleaned = Array.from(
      new Set(categories.map((c) => c.trim()).filter(Boolean))
    );
    localStorage.setItem(LOCAL_CATEGORIES_KEY, JSON.stringify(cleaned));

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('system_settings')
          .upsert(
            {
              setting_key: 'henna_categories',
              setting_value: JSON.stringify(cleaned),
              description: 'Daftar kategori henna yang dapat dikustomisasi admin',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'setting_key' }
          );
      } catch (err) {
        console.warn('Supabase saveCategories warning:', err);
      }
    }

    return true;
  },
};
