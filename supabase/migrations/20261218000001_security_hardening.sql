-- Security hardening migration:
-- 1. Mask sensitive PII in public booking status lookup RPC
-- 2. Require 4-digit WhatsApp verification for client self-service reschedule
-- 3. Move BOOKING_NEW and DP_UPLOADED notifications to server-side DB triggers
-- 4. Tighten public INSERT RLS policies on booking_addons, booking_attachments, notifications, and storage

-- 1. Safe single-booking lookup with masked PII for public portal
CREATE OR REPLACE FUNCTION public.get_booking_status_by_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT (
        to_jsonb(b)
        - 'event_lat'
        - 'event_lng'
        - 'location_map_url'
        || jsonb_build_object(
            'customer_whatsapp',
            CASE
                WHEN LENGTH(REGEXP_REPLACE(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g')) >= 4
                THEN '****' || RIGHT(REGEXP_REPLACE(b.customer_whatsapp, '\D', '', 'g'), 4)
                ELSE '****'
            END,
            'customer_email',
            CASE
                WHEN b.customer_email IS NOT NULL AND POSITION('@' IN b.customer_email) > 1
                THEN LEFT(b.customer_email, 2) || '***@' || SPLIT_PART(b.customer_email, '@', 2)
                ELSE NULL
            END,
            'booking_addons', COALESCE((
                SELECT jsonb_agg(to_jsonb(ba))
                FROM public.booking_addons ba
                WHERE ba.booking_id = b.id
            ), '[]'::jsonb),
            'booking_status_history', COALESCE((
                SELECT jsonb_agg(to_jsonb(bsh) ORDER BY bsh.created_at DESC)
                FROM public.booking_status_history bsh
                WHERE bsh.booking_id = b.id
            ), '[]'::jsonb)
        )
    )
    INTO result
    FROM public.bookings b
    WHERE UPPER(b.booking_code) = UPPER(TRIM(p_code))
    LIMIT 1;

    RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_booking_status_by_code(TEXT) TO public;

-- 2. Client self-service reschedule RPC with 4-digit WhatsApp verification
DROP FUNCTION IF EXISTS public.request_booking_reschedule(TEXT, DATE, TIME, TEXT);

CREATE OR REPLACE FUNCTION public.request_booking_reschedule(
    p_booking_code TEXT,
    p_new_date DATE,
    p_new_time TIME,
    p_reason TEXT,
    p_whatsapp_last4 TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_booking RECORD;
    v_max_reschedule_days INTEGER := 4;
    v_min_booking_days INTEGER := 7;
    v_blocked_exists BOOLEAN := false;
    v_summary TEXT;
    v_clean_wa TEXT;
    v_clean_last4 TEXT;
BEGIN
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE UPPER(booking_code) = UPPER(TRIM(p_booking_code))
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Kode booking tidak ditemukan.');
    END IF;

    -- Verify last 4 digits of customer WhatsApp
    v_clean_wa := REGEXP_REPLACE(COALESCE(v_booking.customer_whatsapp, ''), '\D', '', 'g');
    v_clean_last4 := REGEXP_REPLACE(COALESCE(p_whatsapp_last4, ''), '\D', '', 'g');
    IF LENGTH(v_clean_last4) <> 4 OR RIGHT(v_clean_wa, 4) <> v_clean_last4 THEN
        RETURN jsonb_build_object('success', false, 'error', '4 digit terakhir nomor WhatsApp tidak sesuai dengan data pemesanan.');
    END IF;

    IF v_booking.status NOT IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DP_VERIFICATION', 'CONFIRMED') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Status pemesanan saat ini tidak dapat diajukan ubah jadwal.');
    END IF;

    SELECT COALESCE(NULLIF(setting_value, '')::INTEGER, 4)
    INTO v_max_reschedule_days
    FROM public.system_settings
    WHERE setting_key = 'max_reschedule_days_notice'
    LIMIT 1;

    SELECT COALESCE(NULLIF(setting_value, '')::INTEGER, 7)
    INTO v_min_booking_days
    FROM public.system_settings
    WHERE setting_key = 'min_booking_days_notice'
    LIMIT 1;

    IF (v_booking.event_date - CURRENT_DATE) < v_max_reschedule_days THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', format('Pengajuan ubah jadwal hanya dapat dilakukan maksimal H-%s sebelum tanggal acara.', v_max_reschedule_days)
        );
    END IF;

    IF (p_new_date - CURRENT_DATE) < v_min_booking_days THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', format('Tanggal acara pengganti minimal H-%s dari hari ini.', v_min_booking_days)
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.calendar_blocks cb
        WHERE p_new_date BETWEEN cb.start_date AND cb.end_date
    ) INTO v_blocked_exists;

    IF v_blocked_exists THEN
        RETURN jsonb_build_object('success', false, 'error', 'Tanggal pengganti yang dipilih sedang ditutup.');
    END IF;

    v_summary := format('Usulan jadwal baru: %s pukul %s WITA. Alasan: %s', p_new_date::TEXT, p_new_time::TEXT, COALESCE(p_reason, '-'));

    UPDATE public.bookings
    SET
        status = 'RESCHEDULE_REQUESTED',
        original_event_date = COALESCE(original_event_date, event_date),
        reschedule_notes = v_summary,
        updated_at = timezone('utc'::text, now())
    WHERE id = v_booking.id;

    INSERT INTO public.notifications (title, message, type, reference_id)
    VALUES (
        'Pengajuan Ubah Jadwal',
        format('Klien %s (%s) mengajukan perubahan jadwal ke %s.', v_booking.customer_name, v_booking.booking_code, p_new_date::TEXT),
        'RESCHEDULE',
        v_booking.booking_code
    );

    RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_booking_reschedule(TEXT, DATE, TIME, TEXT, TEXT) TO public;

-- 3. Server-side notification triggers for bookings & payments
CREATE OR REPLACE FUNCTION public.notify_on_booking_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.notifications (title, message, type, reference_id)
    VALUES (
        'Booking Baru Masuk',
        format('%s mengajukan booking %s untuk %s.', NEW.customer_name, NEW.booking_code, NEW.event_date::TEXT),
        'BOOKING_NEW',
        NEW.booking_code
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_on_booking_insert ON public.bookings;
CREATE TRIGGER trigger_notify_on_booking_insert
    AFTER INSERT ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.notify_on_booking_insert();

CREATE OR REPLACE FUNCTION public.notify_on_payment_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code TEXT;
    v_name TEXT;
BEGIN
    IF NEW.status = 'PENDING' THEN
        SELECT booking_code, customer_name INTO v_code, v_name
        FROM public.bookings
        WHERE id = NEW.booking_id
        LIMIT 1;

        INSERT INTO public.notifications (title, message, type, reference_id)
        VALUES (
            'Bukti Pembayaran DP Diunggah',
            format('Klien %s (%s) telah mengunggah bukti transfer DP.', COALESCE(v_name, 'Klien'), COALESCE(v_code, NEW.booking_id::TEXT)),
            'DP_UPLOADED',
            COALESCE(v_code, NEW.booking_id::TEXT)
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_on_payment_insert ON public.payments;
CREATE TRIGGER trigger_notify_on_payment_insert
    AFTER INSERT ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.notify_on_payment_insert();

-- 4. Tighten public INSERT RLS policies
DROP POLICY IF EXISTS "Public can insert booking addons" ON public.booking_addons;
CREATE POLICY "Public can insert booking addons"
    ON public.booking_addons FOR INSERT TO public
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.id = booking_id AND b.status = 'SUBMITTED'
        )
    );

DROP POLICY IF EXISTS "Public can insert booking attachments" ON public.booking_attachments;
CREATE POLICY "Public can insert booking attachments"
    ON public.booking_attachments FOR INSERT TO public
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.id = booking_id AND b.status = 'SUBMITTED'
        )
    );

DROP POLICY IF EXISTS "Public can submit client inquiry notifications" ON public.notifications;
CREATE POLICY "Public can submit client inquiry notifications"
    ON public.notifications FOR INSERT TO public
    WITH CHECK (type = 'INQUIRY');

DROP POLICY IF EXISTS "Public can upload design references" ON storage.objects;
CREATE POLICY "Public can upload design references"
    ON storage.objects FOR INSERT TO public
    WITH CHECK (
        bucket_id = 'design-references'
        AND LOWER(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    );

DROP POLICY IF EXISTS "Public can upload payment proofs" ON storage.objects;
CREATE POLICY "Public can upload payment proofs"
    ON storage.objects FOR INSERT TO public
    WITH CHECK (
        bucket_id = 'payment-proofs'
        AND LOWER(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'pdf')
    );
