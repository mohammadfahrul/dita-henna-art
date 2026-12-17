import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { PortfolioItem } from '@/types/database.types';
import { resolveStorageImageUrl } from '@/utils/imageUpload';
import { idbGet, idbSet } from '@/utils/localMediaStore';

const LOCAL_PORTFOLIO_KEY = 'dita_local_portfolio';
const IDB_PORTFOLIO_KEY = 'portfolio_items';

// Kosongkan gambar default bawaan; galeri diisi dari unggahan asli di database / admin
export const INITIAL_PORTFOLIO_ITEMS: PortfolioItem[] = [];

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readLocalStoragePortfolio(): PortfolioItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_PORTFOLIO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function readLocalPortfolio(): Promise<PortfolioItem[]> {
  const fromIdb = await idbGet<PortfolioItem[]>(IDB_PORTFOLIO_KEY);
  if (Array.isArray(fromIdb)) {
    return fromIdb;
  }
  const fromLs = readLocalStoragePortfolio();
  if (fromLs.length > 0) {
    await idbSet(IDB_PORTFOLIO_KEY, fromLs);
  }
  return fromLs;
}

async function writeLocalPortfolio(items: PortfolioItem[]): Promise<boolean> {
  const idbSaved = await idbSet(IDB_PORTFOLIO_KEY, items);
  let lsSaved = false;
  try {
    localStorage.setItem(LOCAL_PORTFOLIO_KEY, JSON.stringify(items));
    lsSaved = true;
  } catch (err) {
    console.warn('localStorage writeLocalPortfolio warning:', err);
  }
  return idbSaved || lsSaved;
}

export const portfolioService = {
  /**
   * Fetch all published portfolio items (Public)
   */
  async getPublishedPortfolio(): Promise<PortfolioItem[]> {
    const allLocal = await readLocalPortfolio();
    const localItems = allLocal.filter((item) => item.is_published);

    if (!isSupabaseConfigured) {
      return localItems;
    }

    try {
      const { data, error } = await supabase
        .from('portfolio_items')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.warn('Supabase getPublishedPortfolio warning:', error.message);
        return localItems;
      }

      if (data && data.length > 0) {
        // Merge any local image_frame metadata if present
        const localMap = new Map(allLocal.map((i) => [i.id, i]));
        return (data as PortfolioItem[]).map((row) => ({
          ...row,
          image_frame: localMap.get(row.id)?.image_frame ?? row.image_frame,
        }));
      }

      return localItems;
    } catch {
      return localItems;
    }
  },

  /**
   * Fetch all portfolio items (Admin)
   */
  async getAllPortfolio(): Promise<PortfolioItem[]> {
    const localItems = await readLocalPortfolio();

    if (!isSupabaseConfigured) {
      return localItems;
    }

    try {
      const { data, error } = await supabase
        .from('portfolio_items')
        .select('*')
        .order('sort_order', { ascending: true });

      if (error) {
        console.warn('Supabase getAllPortfolio warning:', error.message);
        return localItems;
      }

      if (data && data.length > 0) {
        const localMap = new Map(localItems.map((i) => [i.id, i]));
        return (data as PortfolioItem[]).map((row) => ({
          ...row,
          image_frame: localMap.get(row.id)?.image_frame ?? row.image_frame,
        }));
      }

      return localItems;
    } catch {
      return localItems;
    }
  },

  /**
   * Add new portfolio item (Admin)
   */
  async addPortfolioItem(item: Omit<PortfolioItem, 'id' | 'created_at'>): Promise<boolean> {
    const resolvedImageUrl = await resolveStorageImageUrl(item.image_url, 'gallery');
    const newItem: PortfolioItem = {
      id: generateUuid(),
      ...item,
      image_url: resolvedImageUrl,
      created_at: new Date().toISOString(),
    };

    const current = await readLocalPortfolio();
    current.unshift(newItem);
    const localSaved = await writeLocalPortfolio(current);
    let remoteSaved = false;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('portfolio_items').insert({
        id: newItem.id,
        title: newItem.title,
        category: newItem.category,
        image_url: newItem.image_url,
        description: newItem.description || null,
        is_published: newItem.is_published,
        sort_order: newItem.sort_order,
      });

      if (error) {
        console.warn('Supabase addPortfolioItem warning:', error.message);
      } else {
        remoteSaved = true;
      }
    }

    if (!localSaved && !remoteSaved) {
      throw new Error('Gagal menyimpan foto portofolio ke penyimpanan lokal maupun database.');
    }

    return true;
  },

  /**
   * Update portfolio item (toggle publish, update title, category, image, frame)
   */
  async updatePortfolioItem(id: string, updates: Partial<PortfolioItem>): Promise<boolean> {
    const resolvedUpdates: Partial<PortfolioItem> = { ...updates };
    if (resolvedUpdates.image_url) {
      resolvedUpdates.image_url = await resolveStorageImageUrl(resolvedUpdates.image_url, 'gallery');
    }

    const current = await readLocalPortfolio();
    const exists = current.some((item) => item.id === id);
    const updated = exists
      ? current.map((item) => (item.id === id ? { ...item, ...resolvedUpdates } : item))
      : current;

    await writeLocalPortfolio(updated);

    if (isSupabaseConfigured) {
      const dbPayload: Record<string, any> = {};
      if (resolvedUpdates.title !== undefined) dbPayload.title = resolvedUpdates.title;
      if (resolvedUpdates.category !== undefined) dbPayload.category = resolvedUpdates.category;
      if (resolvedUpdates.image_url !== undefined) dbPayload.image_url = resolvedUpdates.image_url;
      if (resolvedUpdates.description !== undefined) dbPayload.description = resolvedUpdates.description;
      if (resolvedUpdates.is_published !== undefined) dbPayload.is_published = resolvedUpdates.is_published;
      if (resolvedUpdates.sort_order !== undefined) dbPayload.sort_order = resolvedUpdates.sort_order;
      dbPayload.updated_at = new Date().toISOString();

      if (Object.keys(dbPayload).length > 1) {
        const { error } = await supabase
          .from('portfolio_items')
          .update(dbPayload)
          .eq('id', id);

        if (error) {
          console.warn('Supabase updatePortfolioItem warning:', error.message);
        }
      }
    }

    return true;
  },

  /**
   * Delete portfolio item (Admin)
   */
  async deletePortfolioItem(id: string): Promise<boolean> {
    const current = await readLocalPortfolio();
    const filtered = current.filter((item) => item.id !== id);
    await writeLocalPortfolio(filtered);

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('portfolio_items').delete().eq('id', id);
      if (error) {
        console.warn('Supabase deletePortfolioItem warning:', error.message);
      }
    }

    return true;
  },
};
