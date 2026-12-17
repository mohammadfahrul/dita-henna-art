-- ============================================================================
-- Migration: Recovery lookup booking by WhatsApp number + event date
-- ============================================================================

CREATE OR REPLACE FUNCTION public.find_booking_by_whatsapp_and_date(
    p_whatsapp TEXT,
    p_event_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_digits TEXT;
    v_suffix TEXT;
    result JSONB;
BEGIN
    v_digits := regexp_replace(COALESCE(p_whatsapp, ''), '\D', '', 'g');
    IF v_digits = '' OR p_event_date IS NULL THEN
        RETURN NULL;
    END IF;

    IF left(v_digits, 2) = '62' THEN
        v_suffix := substr(v_digits, 3);
    ELSIF left(v_digits, 1) = '0' THEN
        v_suffix := substr(v_digits, 2);
    ELSE
        v_suffix := v_digits;
    END IF;

    SELECT to_jsonb(b) || jsonb_build_object(
        'booking_addons', COALESCE((SELECT jsonb_agg(to_jsonb(ba)) FROM public.booking_addons ba WHERE ba.booking_id = b.id), '[]'::jsonb),
        'booking_status_history', COALESCE((SELECT jsonb_agg(to_jsonb(bsh) ORDER BY bsh.created_at DESC) FROM public.booking_status_history bsh WHERE bsh.booking_id = b.id), '[]'::jsonb)
    ) INTO result
    FROM public.bookings b
    WHERE b.event_date = p_event_date
      AND (
        CASE
          WHEN left(regexp_replace(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g'), 2) = '62'
            THEN substr(regexp_replace(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g'), 3)
          WHEN left(regexp_replace(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g'), 1) = '0'
            THEN substr(regexp_replace(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g'), 2)
          ELSE regexp_replace(COALESCE(b.customer_whatsapp, ''), '\D', '', 'g')
        END
      ) = v_suffix
    ORDER BY b.created_at DESC
    LIMIT 1;

    RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.find_booking_by_whatsapp_and_date(TEXT, DATE) TO public;
