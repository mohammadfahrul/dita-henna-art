import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Customer } from '@/types/database.types';

export const customerService = {
  /**
   * Fetch all customers with transaction history
   */
  async getCustomers(searchQuery?: string): Promise<Customer[]> {
    if (!isSupabaseConfigured) {
      let local: Customer[] = JSON.parse(localStorage.getItem('dita_local_customers') || '[]');
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        local = local.filter(
          (c) =>
            c.full_name?.toLowerCase().includes(q) ||
            c.whatsapp_number?.includes(q) ||
            c.email?.toLowerCase().includes(q)
        );
      }
      return local;
    }

    try {
      let query = supabase
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });

      if (searchQuery) {
        query = query.or(
          `full_name.ilike.%${searchQuery}%,whatsapp_number.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query;
      if (error || !data) {
        return JSON.parse(localStorage.getItem('dita_local_customers') || '[]');
      }
      return data as Customer[];
    } catch {
      return JSON.parse(localStorage.getItem('dita_local_customers') || '[]');
    }
  },

  /**
   * Update customer notes or details
   */
  async updateCustomer(customerId: string, notes: string): Promise<boolean> {
    const local = JSON.parse(localStorage.getItem('dita_local_customers') || '[]');
    const updated = local.map((c: any) => {
      if (c.id === customerId) {
        return { ...c, notes, updated_at: new Date().toISOString() };
      }
      return c;
    });
    localStorage.setItem('dita_local_customers', JSON.stringify(updated));

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('customers')
          .update({ notes, updated_at: new Date().toISOString() })
          .eq('id', customerId);
      } catch (err) {
        console.warn('Supabase updateCustomer warning:', err);
      }
    }

    return true;
  },
};
