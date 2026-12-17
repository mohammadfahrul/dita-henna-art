-- Operational fixes for public booking status tracking and automatic DP_VERIFICATION transition

-- 1. Safe single-booking lookup by exact booking_code for public tracking portal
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
    SELECT to_jsonb(b) || jsonb_build_object(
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
    INTO result
    FROM public.bookings b
    WHERE UPPER(b.booking_code) = UPPER(TRIM(p_code))
    LIMIT 1;

    RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_booking_status_by_code(TEXT) TO public;

-- 2. Automatically move booking status from APPROVED -> DP_VERIFICATION when customer uploads DP proof
CREATE OR REPLACE FUNCTION public.handle_payment_proof_uploaded()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (NEW.payment_type = 'DP' AND NEW.status = 'PENDING') THEN
        UPDATE public.bookings
        SET
            status = 'DP_VERIFICATION',
            updated_at = timezone('utc'::text, now())
        WHERE id = NEW.booking_id
          AND status = 'APPROVED';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_handle_payment_proof_uploaded ON public.payments;
CREATE TRIGGER trigger_handle_payment_proof_uploaded
    AFTER INSERT ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.handle_payment_proof_uploaded();

-- 3. Public busy dates summary (without exposing any customer PII)
CREATE OR REPLACE FUNCTION public.get_public_busy_dates()
RETURNS TABLE (event_date DATE)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT DISTINCT b.event_date
    FROM public.bookings b
    WHERE b.status IN ('CONFIRMED', 'DP_VERIFICATION')
      AND b.event_date >= CURRENT_DATE;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_busy_dates() TO public;

-- 4. Client self-service reschedule request RPC (validates max_reschedule_days_notice, min_booking_days_notice, and calendar_blocks)
CREATE OR REPLACE FUNCTION public.request_booking_reschedule(
    p_booking_code TEXT,
    p_new_date DATE,
    p_new_time TIME,
    p_reason TEXT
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
BEGIN
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE UPPER(booking_code) = UPPER(TRIM(p_booking_code))
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Kode booking tidak ditemukan.');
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

GRANT EXECUTE ON FUNCTION public.request_booking_reschedule(TEXT, DATE, TIME, TEXT) TO public;

-- 5. Client reviews table & moderation columns
CREATE TABLE IF NOT EXISTS public.client_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_code VARCHAR(30),
    client_name VARCHAR(150) NOT NULL,
    event_info VARCHAR(200) NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    is_verified_client BOOLEAN NOT NULL DEFAULT false,
    is_published BOOLEAN NOT NULL DEFAULT true,
    is_featured BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.client_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published reviews" ON public.client_reviews;
CREATE POLICY "Public can view published reviews"
    ON public.client_reviews FOR SELECT TO public
    USING (is_published = true);

DROP POLICY IF EXISTS "Public can submit reviews" ON public.client_reviews;
CREATE POLICY "Public can submit reviews"
    ON public.client_reviews FOR INSERT TO public
    WITH CHECK (rating BETWEEN 1 AND 5);

DROP POLICY IF EXISTS "Admins full access on client_reviews" ON public.client_reviews;
CREATE POLICY "Admins full access on client_reviews"
    ON public.client_reviews FOR ALL TO authenticated
    USING (public.is_admin());
