import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { notificationService } from '@/services/adminOpsService';

export interface ClientReview {
  id: string;
  booking_code?: string;
  client_name: string;
  event_info: string;
  rating: number;
  comment: string;
  is_verified_client: boolean;
  is_published?: boolean;
  is_featured?: boolean;
  created_at: string;
}

const LOCAL_REVIEWS_KEY = 'dita_local_reviews';

// Initial 3 authentic-style baseline reviews (replaced/pushed down as new client reviews arrive)
const INITIAL_REVIEWS: ClientReview[] = [
  {
    id: 'rev-1',
    booking_code: 'DHA-202611-0001',
    client_name: 'Nadia & Dimas',
    event_info: 'Bridal Wedding — Kota Palu',
    rating: 5,
    comment:
      'Hasil hennanya sangat rapi dan detail! Warna maroonnya pekat dan tahan lama sampai selesai acara ngunduh mantu. Kak Dita juga ramah sekali selama pengerjaan.',
    is_verified_client: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
  },
  {
    id: 'rev-2',
    client_name: 'Siti Rahma',
    event_info: 'Akad & Resepsi — Balaesang, Donggala',
    rating: 5,
    comment:
      'White hennanya mewah banget dengan swarovski dan glitter! Tamu-tamu pada salfok sama tangan aku. Press on nailsnya juga pas banget di kuku.',
    is_verified_client: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
  },
  {
    id: 'rev-3',
    client_name: 'Aura Pratiwi',
    event_info: 'Royal Bride Session — Kab. Donggala',
    rating: 5,
    comment:
      'Ambil paket Royal Bride sangat worth it, dapat free sesi lamaran dan hasilnya memuaskan banget. Desain custom sesuai request referensi dari Pinterest.',
    is_verified_client: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString(),
  },
];

export const reviewService = {
  /**
   * Fetch all reviews for admin moderation
   */
  async getAllReviews(): Promise<ClientReview[]> {
    let reviews: ClientReview[] = [];

    if (!isSupabaseConfigured) {
      const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
      if (saved) {
        reviews = JSON.parse(saved);
      } else {
        localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(INITIAL_REVIEWS));
        reviews = INITIAL_REVIEWS;
      }
    } else {
      try {
        const { data, error } = await supabase
          .from('client_reviews')
          .select('*')
          .order('created_at', { ascending: false });

        if (error || !data) {
          const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
          reviews = saved ? JSON.parse(saved) : INITIAL_REVIEWS;
        } else {
          reviews = data as ClientReview[];
        }
      } catch {
        const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
        reviews = saved ? JSON.parse(saved) : INITIAL_REVIEWS;
      }
    }

    return reviews.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  /**
   * Fetch published reviews (featured/pinned first, then newest)
   */
  async getLatestReviews(limit?: number): Promise<ClientReview[]> {
    const all = await this.getAllReviews();
    const sorted = all
      .filter((r) => r.is_published !== false)
      .sort((a, b) => {
        const featDiff = (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0);
        if (featDiff !== 0) return featDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
  },

  /**
   * Moderate review visibility or featured status (Admin)
   */
  async updateReviewModeration(
    id: string,
    updates: { is_published?: boolean; is_featured?: boolean }
  ): Promise<boolean> {
    try {
      const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
      const current: ClientReview[] = saved ? JSON.parse(saved) : [...INITIAL_REVIEWS];
      const updated = current.map((r) => (r.id === id ? { ...r, ...updates } : r));
      localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('client_reviews').update(updates).eq('id', id);
        if (error) {
          console.warn('Supabase updateReviewModeration error:', error);
          return false;
        }
      } catch (err) {
        console.warn('Supabase updateReviewModeration warning:', err);
        return false;
      }
    }
    return true;
  },

  /**
   * Delete review (Admin)
   */
  async deleteReview(id: string): Promise<boolean> {
    try {
      const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
      const current: ClientReview[] = saved ? JSON.parse(saved) : [...INITIAL_REVIEWS];
      const filtered = current.filter((r) => r.id !== id);
      localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(filtered));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('client_reviews').delete().eq('id', id);
        if (error) {
          console.warn('Supabase deleteReview error:', error);
          return false;
        }
      } catch (err) {
        console.warn('Supabase deleteReview warning:', err);
        return false;
      }
    }
    return true;
  },

  /**
   * Submit a new client review
   */
  async submitReview(payload: {
    client_name: string;
    event_info: string;
    rating: number;
    comment: string;
    booking_code?: string;
  }): Promise<{ success: boolean; review?: ClientReview; error?: string }> {
    const cleanCode = payload.booking_code?.trim().toUpperCase() || undefined;

    // Check if booking code exists in local bookings for verified badge
    let isVerified = false;
    if (cleanCode) {
      const localBookings = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      isVerified = localBookings.some(
        (b: any) => b.booking_code?.toUpperCase() === cleanCode
      );
    }

    const newReview: ClientReview = {
      id: `rev-${Math.random().toString(36).substring(2, 10)}`,
      booking_code: cleanCode,
      client_name: payload.client_name.trim(),
      event_info: payload.event_info.trim(),
      rating: Math.min(5, Math.max(1, payload.rating)),
      comment: payload.comment.trim(),
      is_verified_client: isVerified,
      is_published: true,
      is_featured: false,
      created_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('client_reviews')
          .insert({
            booking_code: newReview.booking_code || null,
            client_name: newReview.client_name,
            event_info: newReview.event_info,
            rating: newReview.rating,
            comment: newReview.comment,
            is_verified_client: newReview.is_verified_client,
            is_published: true,
            is_featured: false,
          })
          .select()
          .single();

        if (error) {
          console.error('Supabase submitReview error:', error);
          return { success: false, error: 'Gagal menyimpan ulasan ke server. Silakan coba lagi.' };
        }

        const inserted = (data as ClientReview) || newReview;
        const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
        const current: ClientReview[] = saved ? JSON.parse(saved) : [...INITIAL_REVIEWS];
        current.unshift(inserted);
        localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(current));

        notificationService
          .createNotification(
            {
              title: 'Ulasan Klien Baru',
              message: `${inserted.client_name} (${inserted.rating}★): "${inserted.comment}"`,
              type: 'ALERT',
              reference_id: 'REVIEW',
            },
            { skipSupabaseInsert: true, forcePush: true }
          )
          .catch(() => {});

        return { success: true, review: inserted };
      } catch (err) {
        console.error('Supabase submitReview exception:', err);
        return { success: false, error: 'Terjadi gangguan koneksi saat mengirim ulasan.' };
      }
    }

    const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
    const current: ClientReview[] = saved ? JSON.parse(saved) : [...INITIAL_REVIEWS];
    current.unshift(newReview);
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(current));

    return { success: true, review: newReview };
  },

  /**
   * Check if a booking code already submitted a review
   */
  async hasReviewedBooking(bookingCode: string): Promise<boolean> {
    if (!bookingCode) return false;
    const saved = localStorage.getItem(LOCAL_REVIEWS_KEY);
    const current: ClientReview[] = saved ? JSON.parse(saved) : INITIAL_REVIEWS;
    return current.some(
      (r) => r.booking_code?.toUpperCase() === bookingCode.toUpperCase()
    );
  },
};
