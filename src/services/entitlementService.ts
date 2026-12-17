import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { BookingEntitlement } from '@/types/database.types';

export const entitlementService = {
  /**
   * Fetch all Royal Bride entitlements
   */
  async getEntitlements(): Promise<any[]> {
    if (!isSupabaseConfigured) {
      return JSON.parse(localStorage.getItem('dita_local_entitlements') || '[]');
    }

    try {
      const { data, error } = await supabase
        .from('booking_entitlements')
        .select(`
          *,
          bookings (
            booking_code,
            customer_name,
            customer_whatsapp,
            event_date,
            package_name_snapshot
          )
        `)
        .order('created_at', { ascending: false });

      if (error || !data) {
        return JSON.parse(localStorage.getItem('dita_local_entitlements') || '[]');
      }
      return data;
    } catch {
      return JSON.parse(localStorage.getItem('dita_local_entitlements') || '[]');
    }
  },

  /**
   * Mark entitlement as used for Lamaran or After Wedding
   */
  async markUsed(
    entitlementId: string,
    sessionType: 'LAMARAN' | 'AFTER_WEDDING',
    usedEventDate: string,
    adminNotes?: string
  ): Promise<boolean> {
    const existing = JSON.parse(localStorage.getItem('dita_local_entitlements') || '[]');
    const updated = existing.map((e: any) => {
      if (e.id === entitlementId) {
        return {
          ...e,
          session_type: sessionType,
          is_used: true,
          used_at: new Date().toISOString(),
          used_event_date: usedEventDate,
          admin_notes: adminNotes || e.admin_notes,
          updated_at: new Date().toISOString(),
        };
      }
      return e;
    });
    localStorage.setItem('dita_local_entitlements', JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('booking_entitlements')
          .update({
            session_type: sessionType,
            is_used: true,
            used_at: new Date().toISOString(),
            used_event_date: usedEventDate,
            admin_notes: adminNotes,
            updated_at: new Date().toISOString(),
          })
          .eq('id', entitlementId);
      } catch (err) {
        console.warn('Supabase markUsed entitlement warning:', err);
      }
    }

    return true;
  },
};
