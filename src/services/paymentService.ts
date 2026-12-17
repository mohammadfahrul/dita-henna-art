import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Payment, PaymentStatus, PaymentMethod } from '@/types/database.types';
import { notificationService } from '@/services/adminOpsService';
import { resolveStorageImageUrl } from '@/utils/imageUpload';
import { idbGet, idbSet } from '@/utils/localMediaStore';

const IDB_PAYMENTS_KEY = 'payments_list';

async function readLocalPaymentsList(): Promise<Payment[]> {
  const fromIdb = await idbGet<Payment[]>(IDB_PAYMENTS_KEY);
  let fromLs: Payment[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem('dita_local_payments') || '[]');
    if (Array.isArray(parsed)) fromLs = parsed;
  } catch {
    fromLs = [];
  }

  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    // Merge any newer items from localStorage that aren't in IndexedDB yet
    const idbIds = new Set(fromIdb.map((p) => p.id));
    const extra = fromLs.filter((p) => !idbIds.has(p.id));
    return [...extra, ...fromIdb];
  }
  return fromLs;
}

async function writeLocalPaymentsList(items: Payment[]): Promise<void> {
  await idbSet(IDB_PAYMENTS_KEY, items);
  try {
    localStorage.setItem('dita_local_payments', JSON.stringify(items));
  } catch {
    // Strip heavy base64 proof from localStorage fallback if quota exceeded; IndexedDB keeps full image
    try {
      const compact = items.map((p) => ({
        ...p,
        proof_file_url: p.proof_file_url?.startsWith('data:') ? '' : p.proof_file_url,
      }));
      localStorage.setItem('dita_local_payments', JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}

export const paymentService = {
  /**
   * Fetch all payments (Admin Finance)
   */
  async getPayments(): Promise<Payment[]> {
    const localPayments = await readLocalPaymentsList();

    if (!isSupabaseConfigured) {
      return localPayments;
    }

    try {
      const { data, error } = await supabase
        .from('payments')
        .select(`
          *,
          bookings (
            booking_code,
            customer_name,
            customer_whatsapp,
            package_name_snapshot
          )
        `)
        .order('created_at', { ascending: false });

      if (error || !data) {
        return localPayments;
      }

      const remoteList = data as Payment[];
      const remoteIds = new Set(remoteList.map((r) => r.id));
      const remoteFingerprints = new Set(
        remoteList.map((r) => {
          const code = (r as any).bookings?.booking_code || r.booking_id;
          return `${code}|${r.amount}|${r.payment_type}`;
        })
      );

      // Merge any local-only payments not yet present in remote Supabase response
      const unsyncedLocal = localPayments.filter((lp) => {
        if (remoteIds.has(lp.id)) return false;
        const code = (lp as any).booking_code || lp.booking_id;
        return !remoteFingerprints.has(`${code}|${lp.amount}|${lp.payment_type}`);
      });

      return [...unsyncedLocal, ...remoteList];
    } catch {
      return localPayments;
    }
  },

  /**
   * Record new payment / upload proof (Customer or Admin)
   */
  async recordPayment(payment: {
    booking_id: string;
    booking_code?: string;
    amount: number;
    payment_method: PaymentMethod;
    proof_file_url?: string;
    notes?: string;
  }): Promise<boolean> {
    const resolvedProofUrl = payment.proof_file_url?.startsWith('data:')
      ? await resolveStorageImageUrl(payment.proof_file_url, 'dp', 'payment-proofs')
      : payment.proof_file_url;

    const bookingRefCode = payment.booking_code || payment.booking_id;

    const newPayment = {
      id: Math.random().toString(36).substring(2, 10),
      ...payment,
      booking_code: bookingRefCode,
      proof_file_url: resolvedProofUrl,
      payment_type: 'DP' as const,
      status: 'PENDING' as PaymentStatus,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const existing = await readLocalPaymentsList();
    existing.unshift(newPayment as Payment);
    await writeLocalPaymentsList(existing);

    let remoteInserted = false;
    if (isSupabaseConfigured) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          payment.booking_id
        );
        let resolvedBookingId = isUuid ? payment.booking_id : '';

        if (!resolvedBookingId) {
          // Use SECURITY DEFINER RPC so anonymous client lookup works despite bookings RLS
          const { data: rpcBooking } = await supabase.rpc('get_booking_status_by_code', {
            p_code: bookingRefCode.trim().toUpperCase(),
          });
          if (rpcBooking?.id) {
            resolvedBookingId = rpcBooking.id;
          }
        }

        if (resolvedBookingId) {
          const { error: dbErr } = await supabase.from('payments').insert({
            booking_id: resolvedBookingId,
            payment_type: 'DP',
            amount: payment.amount,
            payment_method: payment.payment_method,
            proof_file_url: resolvedProofUrl || null,
            status: 'PENDING',
            notes: payment.notes || null,
          });
          if (dbErr) {
            console.warn('Supabase recordPayment insert warning:', dbErr.message);
          } else {
            remoteInserted = true;
          }
        } else {
          console.warn('Supabase recordPayment skipped: booking UUID tidak ditemukan untuk', bookingRefCode);
        }
      } catch (err) {
        console.warn('Supabase recordPayment warning:', err);
      }
    }

    await notificationService.createNotification({
      title: 'Pembayaran DP Masuk',
      message: `Bukti transfer DP sebesar Rp${Math.round(payment.amount).toLocaleString('id-ID')} untuk ${bookingRefCode} telah diunggah untuk verifikasi.`,
      type: 'DP_UPLOADED',
      reference_id: bookingRefCode,
    });

    if (isSupabaseConfigured && !remoteInserted) {
      console.info('Pembayaran disimpan ke cache lokal karena booking belum tersinkron ke server.');
    }

    return true;
  },

  /**
   * Verify or Reject payment (Admin Finance)
   */
  async verifyPayment(
    paymentId: string,
    status: PaymentStatus,
    adminNotes?: string,
    rejectedReason?: string
  ): Promise<boolean> {
    const existing = await readLocalPaymentsList();
    const updated = existing.map((p: any) => {
      if (p.id === paymentId) {
        return {
          ...p,
          status,
          notes: adminNotes || p.notes,
          rejected_reason: rejectedReason || p.rejected_reason,
          verified_at: status === 'VERIFIED' ? new Date().toISOString() : p.verified_at,
          updated_at: new Date().toISOString(),
        };
      }
      return p;
    });
    await writeLocalPaymentsList(updated);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('payments')
          .update({
            status,
            notes: adminNotes,
            rejected_reason: rejectedReason,
            verified_at: status === 'VERIFIED' ? new Date().toISOString() : null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', paymentId);
      } catch (err) {
        console.warn('Supabase verifyPayment warning:', err);
      }
    }

    return true;
  },
};
