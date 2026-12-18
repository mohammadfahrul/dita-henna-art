import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Booking, BookingStatus } from '@/types/database.types';
import { notificationService } from '@/services/adminOpsService';
import { idbGet, idbSet } from '@/utils/localMediaStore';
import { resolveStorageImageUrl } from '@/utils/imageUpload';

const IDB_BOOKINGS_KEY = 'bookings_list';

async function readLocalBookingsList(): Promise<any[]> {
  const fromIdb = await idbGet<any[]>(IDB_BOOKINGS_KEY);
  let fromLs: any[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
    if (Array.isArray(parsed)) fromLs = parsed;
  } catch {
    fromLs = [];
  }

  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    return fromIdb;
  }
  if (fromLs.length > 0) {
    await idbSet(IDB_BOOKINGS_KEY, fromLs);
  }
  return fromLs;
}

async function writeLocalBookingsList(items: any[]): Promise<boolean> {
  const idbOk = await idbSet(IDB_BOOKINGS_KEY, items);
  let lsOk = false;
  try {
    localStorage.setItem('dita_local_bookings', JSON.stringify(items));
    lsOk = true;
  } catch {
    // Strip heavy base64 attachments in localStorage fallback; IndexedDB keeps full records
    try {
      const compact = items.map((b) => ({
        ...b,
        attachments: Array.isArray(b.attachments)
          ? b.attachments.map((a: any) => ({ name: a.name, size: a.size, url: a.url?.startsWith('data:') ? '' : a.url }))
          : [],
      }));
      localStorage.setItem('dita_local_bookings', JSON.stringify(compact));
      lsOk = true;
    } catch {
      // ignore if localStorage is completely full
    }
  }
  return idbOk || lsOk;
}

export const bookingService = {
  /**
   * Submit new booking request (Customer)
   * Tries Supabase Edge Function first, falls back to direct insert or local state.
   */
  async submitBooking(bookingData: any): Promise<{ success: boolean; bookingCode: string; error?: string }> {
    const bookingCode = bookingData.booking_code;

    // Always update IndexedDB & local storage for offline resiliency & immediate client feedback
    const existing = await readLocalBookingsList();
    const filtered = existing.filter((b: any) => b.booking_code !== bookingCode);
    filtered.unshift(bookingData);
    await writeLocalBookingsList(filtered);

    // Also record initial status history in local
    try {
      const localHistories = JSON.parse(localStorage.getItem('dita_local_status_history') || '[]');
      localHistories.unshift({
        id: Math.random().toString(36).substring(2, 9),
        booking_id: bookingCode,
        previous_status: 'SUBMITTED',
        new_status: 'SUBMITTED',
        changed_by_name: 'Sistem Reservasi',
        notes: 'Permintaan booking berhasil diajukan oleh client.',
        created_at: new Date().toISOString(),
      });
      localStorage.setItem('dita_local_status_history', JSON.stringify(localHistories.slice(0, 100)));
    } catch {
      // ignore storage quota
    }

    // Always update local storage notification & broadcast to live admin tabs
    await notificationService.createNotification(
      {
        title: 'Booking Baru Masuk',
        message: `${bookingData.customer_name} memesan ${bookingData.package_name_snapshot} untuk tanggal ${bookingData.event_date} (${bookingCode}).`,
        type: 'BOOKING_NEW',
        reference_id: bookingCode,
      },
      { skipSupabaseInsert: true }
    );

    // If Royal Bride, record local entitlement
    if (bookingData.package_slug === 'royal-bride' || bookingData.package_name_snapshot?.includes('ROYAL BRIDE')) {
      try {
        const localEntitlements = JSON.parse(localStorage.getItem('dita_local_entitlements') || '[]');
        const hasEntitlement = localEntitlements.some((e: any) => e.booking_id === bookingCode);
        if (!hasEntitlement) {
          localEntitlements.unshift({
            id: Math.random().toString(36).substring(2, 9),
            booking_id: bookingCode,
            session_type: null,
            is_used: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            bookings: {
              booking_code: bookingCode,
              customer_name: bookingData.customer_name,
              customer_whatsapp: bookingData.customer_whatsapp,
              event_date: bookingData.event_date,
              package_name_snapshot: bookingData.package_name_snapshot,
            },
          });
          localStorage.setItem('dita_local_entitlements', JSON.stringify(localEntitlements));
        }
      } catch {
        // ignore storage quota
      }
    }

    if (isSupabaseConfigured) {
      try {
        // Resolve data: URL design references to Supabase Storage ('design-references') first
        const resolvedAttachments = Array.isArray(bookingData.attachments)
          ? await Promise.all(
              bookingData.attachments.map(async (att: any) => {
                const rawUrl = att?.url || att?.file_url || '';
                const finalUrl = rawUrl.startsWith('data:')
                  ? await resolveStorageImageUrl(rawUrl, 'ref', 'design-references')
                  : rawUrl;
                return {
                  ...att,
                  url: finalUrl,
                  file_url: finalUrl,
                  file_name: att?.name || att?.file_name || 'referensi-desain.jpg',
                };
              })
            )
          : [];

        const payloadForServer = {
          ...bookingData,
          attachments: resolvedAttachments,
        };

        // Try Edge Function first
        const { data: edgeData, error: edgeErr } = await supabase.functions.invoke('submit-booking', {
          body: payloadForServer,
        });

        if (!edgeErr && edgeData?.booking_code) {
          if (edgeData.booking_code !== bookingCode) {
            try {
              const saved = await readLocalBookingsList();
              const synced = saved.map((b: any) =>
                b.booking_code === bookingCode
                  ? { ...b, booking_code: edgeData.booking_code, attachments: resolvedAttachments }
                  : b
              );
              await writeLocalBookingsList(synced);
            } catch {
              // ignore
            }
          }
          return { success: true, bookingCode: edgeData.booking_code };
        }

        // Fallback: Direct database insert via Public RLS policy
        const { error: dbError } = await supabase.from('bookings').insert({
          booking_code: bookingCode,
          customer_name: bookingData.customer_name,
          customer_whatsapp: bookingData.customer_whatsapp,
          customer_email: bookingData.customer_email || null,
          event_type: bookingData.event_type,
          event_date: bookingData.event_date,
          event_time: bookingData.event_time,
          event_address: bookingData.event_address,
          event_city: bookingData.event_city,
          event_lat: bookingData.event_lat ?? null,
          event_lng: bookingData.event_lng ?? null,
          location_map_url: bookingData.location_map_url || null,
          event_notes:
            [
              bookingData.event_notes?.trim(),
              bookingData.design_notes?.trim()
                ? `Catatan Desain: ${bookingData.design_notes.trim()}`
                : '',
            ]
              .filter(Boolean)
              .join('\n\n') || null,

          package_id: bookingData.package_id,
          package_name_snapshot: bookingData.package_name_snapshot,
          package_price_snapshot: bookingData.package_price_snapshot,
          package_features_snapshot: bookingData.package_features_snapshot,

          deposit_amount: bookingData.deposit_amount,
          addons_total: bookingData.addons_total,
          transport_cost: bookingData.transport_cost || 0,
          total_amount: bookingData.total_amount,
          remaining_amount: bookingData.remaining_amount,

          status: 'SUBMITTED',
        });

        if (dbError) {
          console.error('Supabase direct insert error:', dbError);
          throw new Error(`Gagal menyimpan booking ke server: ${dbError.message}`);
        } else {
          // Resolve inserted booking UUID via SECURITY DEFINER RPC to attach addons & design references
          const hasAddons = Array.isArray(bookingData.addons) && bookingData.addons.length > 0;
          if (resolvedAttachments.length > 0 || hasAddons) {
            try {
              const { data: rpcBooking } = await supabase.rpc('get_booking_status_by_code', {
                p_code: bookingCode,
              });
              if (rpcBooking?.id) {
                if (hasAddons) {
                  const addonRows = bookingData.addons.map((a: any) => ({
                    booking_id: rpcBooking.id,
                    service_id: a.service_id,
                    service_name_snapshot: a.service_name,
                    price_per_unit_snapshot: a.unit_price,
                    quantity: a.quantity,
                    subtotal: a.total_price,
                  }));
                  await supabase.from('booking_addons').insert(addonRows);
                }

                if (resolvedAttachments.length > 0) {
                  const attachmentRows = resolvedAttachments
                    .filter((a: any) => a.file_url || a.url)
                    .map((a: any) => ({
                      booking_id: rpcBooking.id,
                      file_url: a.file_url || a.url,
                      file_name: a.file_name || a.name || 'referensi-desain.jpg',
                      file_type: a.file_type || 'image/jpeg',
                      file_size: typeof a.size === 'number' ? a.size : typeof a.file_size === 'number' ? a.file_size : null,
                    }));
                  if (attachmentRows.length > 0) {
                    const { error: attErr } = await supabase
                      .from('booking_attachments')
                      .insert(attachmentRows);
                    if (attErr) {
                      console.warn('Supabase booking_attachments insert warning:', attErr.message);
                    }
                  }
                }
              }
            } catch {
              // ignore secondary attachment/addon insert warning
            }
          }

          await notificationService.createNotification(
            {
              title: 'Booking Baru Masuk',
              message: `${bookingData.customer_name} memesan ${bookingData.package_name_snapshot} untuk tanggal ${bookingData.event_date} (${bookingCode}).`,
              type: 'BOOKING_NEW',
              reference_id: bookingCode,
            },
            { skipLocal: true }
          );
        }
      } catch (err: any) {
        console.error('Supabase booking service error:', err);
        throw err;
      }
    }

    return { success: true, bookingCode };
  },

  /**
   * Fetch all bookings with filtering & sorting (Admin)
   */
  async getBookings(filters?: { status?: string; search?: string; date?: string }): Promise<Booking[]> {
    if (!isSupabaseConfigured) {
      let localBookings: Booking[] = await readLocalBookingsList();
      if (filters?.status && filters.status !== 'ALL') {
        localBookings = localBookings.filter((b) => b.status === filters.status);
      }
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        localBookings = localBookings.filter(
          (b) =>
            b.booking_code?.toLowerCase().includes(s) ||
            b.customer_name?.toLowerCase().includes(s) ||
            b.customer_whatsapp?.includes(s)
        );
      }
      if (filters?.date) {
        localBookings = localBookings.filter((b) => b.event_date === filters.date);
      }
      return localBookings;
    }

    try {
      let query = supabase
        .from('bookings')
        .select(`
          *,
          booking_addons (*),
          booking_attachments (*),
          booking_status_history (*)
        `)
        .order('created_at', { ascending: false });

      if (filters?.status && filters.status !== 'ALL') {
        query = query.eq('status', filters.status);
      }
      if (filters?.search) {
        query = query.or(
          `booking_code.ilike.%${filters.search}%,customer_name.ilike.%${filters.search}%,customer_whatsapp.ilike.%${filters.search}%`
        );
      }
      if (filters?.date) {
        query = query.eq('event_date', filters.date);
      }

      const { data, error } = await query;
      if (error || !data) {
        return JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      }
      return data as Booking[];
    } catch {
      return JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
    }
  },

  /**
   * Fetch single booking by unique code
   */
  async getBookingByCode(bookingCode: string): Promise<Booking | null> {
    const local = await readLocalBookingsList();
    const localMatch = local.find(
      (b: any) => b.booking_code?.toUpperCase() === bookingCode.toUpperCase()
    );

    if (!isSupabaseConfigured) {
      return localMatch || null;
    }

    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          booking_addons (*),
          booking_attachments (*),
          booking_status_history (*)
        `)
        .eq('booking_code', bookingCode.toUpperCase())
        .single();

      if (!error && data) return data as Booking;

      // Fallback to SECURITY DEFINER RPC for public tracking lookup
      const { data: rpcData, error: rpcErr } = await supabase.rpc('get_booking_status_by_code', {
        p_code: bookingCode.toUpperCase(),
      });
      if (!rpcErr && rpcData) {
        return rpcData as Booking;
      }

      return localMatch || null;
    } catch {
      return localMatch || null;
    }
  },

  /**
   * Public recovery lookup by WhatsApp number + event date (when client forgot booking code)
   */
  async findBookingByWhatsAppAndDate(whatsapp: string, eventDate: string): Promise<Booking | null> {
    const normalizeWaSuffix = (raw: string) => {
      const digits = (raw || '').replace(/\D/g, '');
      if (digits.startsWith('62')) return digits.slice(2);
      if (digits.startsWith('0')) return digits.slice(1);
      return digits;
    };

    const targetSuffix = normalizeWaSuffix(whatsapp);
    if (!targetSuffix || !eventDate) return null;

    const local = await readLocalBookingsList();
    const localMatch = local.find(
      (b: any) =>
        b.event_date === eventDate &&
        normalizeWaSuffix(b.customer_whatsapp || '') === targetSuffix
    );

    if (!isSupabaseConfigured) {
      return localMatch || null;
    }

    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc('find_booking_by_whatsapp_and_date', {
        p_whatsapp: whatsapp.trim(),
        p_event_date: eventDate,
      });
      if (!rpcErr && rpcData) {
        return rpcData as Booking;
      }
      return localMatch || null;
    } catch {
      return localMatch || null;
    }
  },

  /**
   * Update booking status (Admin: Approve, Reject, Confirm, Reschedule, etc.)
   */
  async updateStatus(
    bookingIdOrCode: string,
    newStatus: BookingStatus,
    adminNotes?: string
  ): Promise<boolean> {
    // Update local IndexedDB & storage
    const local = await readLocalBookingsList();
    const updated = local.map((b: any) => {
      if (b.id === bookingIdOrCode || b.booking_code === bookingIdOrCode) {
        return {
          ...b,
          status: newStatus,
          admin_notes: adminNotes || b.admin_notes,
          updated_at: new Date().toISOString(),
        };
      }
      return b;
    });
    await writeLocalBookingsList(updated);

    // Record status history in local
    const localHistories = JSON.parse(localStorage.getItem('dita_local_status_history') || '[]');
    localHistories.unshift({
      id: Math.random().toString(36).substring(2, 9),
      booking_id: bookingIdOrCode,
      previous_status: 'PREVIOUS',
      new_status: newStatus,
      changed_by_name: 'Admin Dita Henna',
      notes: adminNotes || `Status diubah menjadi ${newStatus}`,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem('dita_local_status_history', JSON.stringify(localHistories));

    if (isSupabaseConfigured) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          (bookingIdOrCode || '').trim()
        );
        const filterCol = isUuid ? 'id' : 'booking_code';
        const { error: updErr } = await supabase
          .from('bookings')
          .update({
            status: newStatus,
            admin_notes: adminNotes,
            updated_at: new Date().toISOString(),
          })
          .eq(filterCol, bookingIdOrCode);

        if (updErr) {
          console.error('Supabase updateStatus error:', updErr.message);
          return false;
        }
      } catch (err) {
        console.warn('Supabase updateStatus warning:', err);
        return false;
      }
    }

    return true;
  },

  /**
   * Fetch all blocked dates (local + Supabase calendar_blocks)
   */
  async getBlockedDates(): Promise<string[]> {
    let localBlocked: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('dita_local_blocked_dates') || '[]');
      if (Array.isArray(parsed)) localBlocked = parsed;
    } catch {
      localBlocked = [];
    }

    if (!isSupabaseConfigured) {
      return localBlocked;
    }

    try {
      const { data, error } = await supabase
        .from('calendar_blocks')
        .select('start_date, end_date');

      if (error || !data) {
        return localBlocked;
      }

      const dbDates = new Set<string>(localBlocked);
      data.forEach((row: { start_date: string; end_date: string }) => {
        if (!row.start_date) return;
        const start = new Date(`${row.start_date}T00:00:00`);
        const end = new Date(`${row.end_date || row.start_date}T00:00:00`);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          dbDates.add(`${y}-${m}-${day}`);
        }
      });

      return Array.from(dbDates);
    } catch {
      return localBlocked;
    }
  },

  /**
   * Block a specific date (Admin)
   */
  async blockDate(dateStr: string, reason = 'Tanggal ditutup oleh admin'): Promise<boolean> {
    try {
      const current: string[] = JSON.parse(localStorage.getItem('dita_local_blocked_dates') || '[]');
      if (!current.includes(dateStr)) {
        const updated = [...current, dateStr];
        localStorage.setItem('dita_local_blocked_dates', JSON.stringify(updated));
      }
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.from('calendar_blocks').insert({
          start_date: dateStr,
          end_date: dateStr,
          reason: reason || 'Tanggal ditutup oleh admin',
        });
      } catch (err) {
        console.warn('Supabase blockDate warning:', err);
      }
    }

    return true;
  },

  /**
   * Unblock a specific date (Admin)
   */
  async unblockDate(dateStr: string): Promise<boolean> {
    try {
      const current: string[] = JSON.parse(localStorage.getItem('dita_local_blocked_dates') || '[]');
      const updated = current.filter((d) => d !== dateStr);
      localStorage.setItem('dita_local_blocked_dates', JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('calendar_blocks')
          .delete()
          .lte('start_date', dateStr)
          .gte('end_date', dateStr);
      } catch (err) {
        console.warn('Supabase unblockDate warning:', err);
      }
    }

    return true;
  },

  /**
   * Check for schedule conflicts (Confirmed bookings or Calendar blocks)
   */
  async checkConflicts(eventDate: string): Promise<any[]> {
    const conflicts: any[] = [];

    let localBlocked: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('dita_local_blocked_dates') || '[]');
      if (Array.isArray(parsed)) localBlocked = parsed;
    } catch {
      localBlocked = [];
    }

    if (localBlocked.includes(eventDate)) {
      conflicts.push({
        conflict_type: 'CALENDAR_BLOCK',
        description: 'Tanggal ditutup / tidak tersedia untuk pemesanan.',
        event_time: '00:00:00',
        booking_code: '',
      });
    }

    if (!isSupabaseConfigured) {
      const local: Booking[] = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      const confirmedSameDay = local.filter(
        (b) => b.event_date === eventDate && b.status === 'CONFIRMED'
      );
      confirmedSameDay.forEach((b) => {
        conflicts.push({
          conflict_type: 'CONFIRMED_BOOKING',
          description: `Booking Resmi: ${b.customer_name} (${b.package_name_snapshot})`,
          event_time: b.event_time,
          booking_code: b.booking_code,
        });
      });
      return conflicts;
    }

    try {
      const { data, error } = await supabase.rpc('check_schedule_conflict', {
        target_date: eventDate,
      });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data;
      }

      // Direct table fallback for calendar_blocks if RPC unavailable
      const { data: blocksData } = await supabase
        .from('calendar_blocks')
        .select('reason')
        .lte('start_date', eventDate)
        .gte('end_date', eventDate);

      if (blocksData && blocksData.length > 0) {
        blocksData.forEach((b: { reason: string }) => {
          conflicts.push({
            conflict_type: 'CALENDAR_BLOCK',
            description: b.reason || 'Tanggal ditutup / tidak tersedia.',
            event_time: '00:00:00',
            booking_code: '',
          });
        });
      }

      return conflicts;
    } catch {
      return conflicts;
    }
  },

  /**
   * Public summary of blocked & busy dates for the availability calendar
   */
  async getPublicScheduleSummary(): Promise<{ blockedDates: string[]; busyDates: string[] }> {
    const blockedDates = await this.getBlockedDates();
    const busySet = new Set<string>();

    try {
      const local: Booking[] = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      local.forEach((b) => {
        if (b.event_date && (b.status === 'CONFIRMED' || b.status === 'DP_VERIFICATION')) {
          busySet.add(b.event_date);
        }
      });
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('get_public_busy_dates');
        if (!error && Array.isArray(data)) {
          data.forEach((row: { event_date: string }) => {
            if (row.event_date) busySet.add(row.event_date);
          });
        }
      } catch {
        // ignore if RPC not yet deployed
      }
    }

    return {
      blockedDates,
      busyDates: Array.from(busySet),
    };
  },

  /**
   * Client self-service reschedule request
   */
  async requestReschedule(params: {
    bookingCode: string;
    newDate: string;
    newTime: string;
    reason: string;
    whatsappLast4: string;
  }): Promise<{ success: boolean; error?: string }> {
    const cleanCode = params.bookingCode.trim().toUpperCase();
    const cleanLast4 = params.whatsappLast4.replace(/\D/g, '').slice(-4);
    const summaryText = `Usulan jadwal baru: ${params.newDate} pukul ${params.newTime} WITA. Alasan: ${params.reason.trim()}`;

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('request_booking_reschedule', {
          p_booking_code: cleanCode,
          p_new_date: params.newDate,
          p_new_time: params.newTime,
          p_reason: params.reason.trim(),
          p_whatsapp_last4: cleanLast4,
        });

        if (error) {
          return { success: false, error: error.message };
        }
        if (data && data.success === false) {
          return { success: false, error: data.error || 'Pengajuan reschedule ditolak.' };
        }
      } catch (err: any) {
        return { success: false, error: err?.message || 'Gagal mengajukan reschedule.' };
      }
    }

    // Update local cache
    try {
      const local: Booking[] = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      const updated = local.map((b) => {
        if (b.booking_code?.toUpperCase() === cleanCode) {
          return {
            ...b,
            status: 'RESCHEDULE_REQUESTED' as BookingStatus,
            original_event_date: b.original_event_date || b.event_date,
            reschedule_notes: summaryText,
            updated_at: new Date().toISOString(),
          };
        }
        return b;
      });
      localStorage.setItem('dita_local_bookings', JSON.stringify(updated));
    } catch {
      // ignore
    }

    await notificationService.createNotification({
      title: 'Pengajuan Ubah Jadwal',
      message: `Klien ${cleanCode} mengajukan perubahan jadwal ke ${params.newDate} (${params.newTime} WITA).`,
      type: 'RESCHEDULE',
      reference_id: cleanCode,
    });

    return { success: true };
  },

  /**
   * Admin: Approve or Reject a client's reschedule request
   */
  async resolveReschedule(
    bookingIdOrCode: string,
    approved: boolean,
    newDate?: string,
    newTime?: string,
    adminNotes?: string
  ): Promise<boolean> {
    const nextStatus: BookingStatus = approved ? 'RESCHEDULE_APPROVED' : 'RESCHEDULE_REJECTED';

    try {
      const local: Booking[] = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      const updated = local.map((b) => {
        if (b.id === bookingIdOrCode || b.booking_code === bookingIdOrCode) {
          return {
            ...b,
            status: nextStatus,
            ...(approved && newDate ? { event_date: newDate } : {}),
            ...(approved && newTime ? { event_time: newTime } : {}),
            admin_notes: adminNotes || b.admin_notes,
            updated_at: new Date().toISOString(),
          };
        }
        return b;
      });
      localStorage.setItem('dita_local_bookings', JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const payload: Record<string, any> = {
          status: nextStatus,
          admin_notes: adminNotes,
          updated_at: new Date().toISOString(),
        };
        if (approved && newDate) payload.event_date = newDate;
        if (approved && newTime) payload.event_time = newTime;

        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          (bookingIdOrCode || '').trim()
        );
        const { error: resErr } = await supabase
          .from('bookings')
          .update(payload)
          .eq(isUuid ? 'id' : 'booking_code', bookingIdOrCode);
        if (resErr) {
          console.error('Supabase resolveReschedule error:', resErr.message);
          return false;
        }
      } catch (err) {
        console.warn('Supabase resolveReschedule warning:', err);
      }
    }

    return true;
  },

  /**
   * Admin: Update transport cost and recalculate total & remaining amounts
   */
  async updateTransportCost(
    bookingIdOrCode: string,
    transportCost: number
  ): Promise<{ success: boolean; totalAmount?: number; remainingAmount?: number }> {
    const cleanCost = Math.max(0, Math.round(Number(transportCost) || 0));
    let nextTotal: number | undefined;
    let nextRemaining: number | undefined;

    try {
      const local: Booking[] = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
      const updated = local.map((b) => {
        if (b.id === bookingIdOrCode || b.booking_code === bookingIdOrCode) {
          const baseTotal = Number(b.package_price_snapshot || 0) + Number(b.addons_total || 0);
          nextTotal = baseTotal + cleanCost;
          nextRemaining = Math.max(0, nextTotal - Number(b.deposit_amount || 0));
          return {
            ...b,
            transport_cost: cleanCost,
            total_amount: nextTotal,
            remaining_amount: nextRemaining,
            updated_at: new Date().toISOString(),
          };
        }
        return b;
      });
      localStorage.setItem('dita_local_bookings', JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          (bookingIdOrCode || '').trim()
        );
        const { data: existing } = await supabase
          .from('bookings')
          .select('id, package_price_snapshot, addons_total, deposit_amount')
          .eq(isUuid ? 'id' : 'booking_code', bookingIdOrCode)
          .maybeSingle();

        if (existing) {
          const baseTotal =
            Number(existing.package_price_snapshot || 0) + Number(existing.addons_total || 0);
          nextTotal = baseTotal + cleanCost;
          nextRemaining = Math.max(0, nextTotal - Number(existing.deposit_amount || 0));

          await supabase
            .from('bookings')
            .update({
              transport_cost: cleanCost,
              total_amount: nextTotal,
              remaining_amount: nextRemaining,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
        }
      } catch (err) {
        console.warn('Supabase updateTransportCost warning:', err);
      }
    }

    return { success: true, totalAmount: nextTotal, remainingAmount: nextRemaining };
  },
};
