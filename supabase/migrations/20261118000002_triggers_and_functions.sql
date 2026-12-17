-- ==============================================================================
-- DITA HENNA ART — BOOKING MANAGEMENT SYSTEM
-- Migration 02: Automated Triggers, Status Auditing, & Business Functions
-- ==============================================================================

-- 1. Universal updated_at Timestamp Function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

-- Apply updated_at triggers
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_customers_updated_at ON public.customers;
CREATE TRIGGER trigger_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_packages_updated_at ON public.packages;
CREATE TRIGGER trigger_packages_updated_at
    BEFORE UPDATE ON public.packages
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_additional_services_updated_at ON public.additional_services;
CREATE TRIGGER trigger_additional_services_updated_at
    BEFORE UPDATE ON public.additional_services
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_bookings_updated_at ON public.bookings;
CREATE TRIGGER trigger_bookings_updated_at
    BEFORE UPDATE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_booking_entitlements_updated_at ON public.booking_entitlements;
CREATE TRIGGER trigger_booking_entitlements_updated_at
    BEFORE UPDATE ON public.booking_entitlements
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_payments_updated_at ON public.payments;
CREATE TRIGGER trigger_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_portfolio_items_updated_at ON public.portfolio_items;
CREATE TRIGGER trigger_portfolio_items_updated_at
    BEFORE UPDATE ON public.portfolio_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trigger_system_settings_updated_at
    BEFORE UPDATE ON public.system_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 2. Automatic Status History Logging Trigger
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.log_booking_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
        INSERT INTO public.booking_status_history (
            booking_id,
            previous_status,
            new_status,
            changed_by,
            notes,
            created_at
        ) VALUES (
            NEW.id,
            OLD.status,
            NEW.status,
            auth.uid(),
            NEW.admin_notes,
            timezone('utc'::text, now())
        );

        -- If status changed to CONFIRMED, update customer transaction aggregates
        IF (NEW.status = 'CONFIRMED' AND NEW.customer_id IS NOT NULL) THEN
            UPDATE public.customers
            SET
                total_bookings = total_bookings + 1,
                total_spent = total_spent + NEW.total_amount
            WHERE id = NEW.customer_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_log_booking_status_change ON public.bookings;
CREATE TRIGGER trigger_log_booking_status_change
    AFTER UPDATE OF status ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.log_booking_status_change();

-- ==============================================================================
-- 3. Automatic Royal Bride Entitlement Trigger
-- Ensures Package 04 Royal Bride always generates exactly one entitlement row
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_royal_bride_entitlement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    pkg_slug VARCHAR(60);
BEGIN
    SELECT slug INTO pkg_slug FROM public.packages WHERE id = NEW.package_id;

    -- If the package is Royal Bride (or contains 'ROYAL BRIDE' in snapshot name)
    IF (pkg_slug = 'royal-bride' OR NEW.package_name_snapshot ILIKE '%ROYAL BRIDE%') THEN
        INSERT INTO public.booking_entitlements (
            booking_id,
            session_type,
            is_used,
            created_at,
            updated_at
        ) VALUES (
            NEW.id,
            null,
            false,
            timezone('utc'::text, now()),
            timezone('utc'::text, now())
        )
        ON CONFLICT (booking_id) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_handle_royal_bride_entitlement ON public.bookings;
CREATE TRIGGER trigger_handle_royal_bride_entitlement
    AFTER INSERT ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.handle_royal_bride_entitlement();

-- ==============================================================================
-- 4. Automatic Customer Link & Profile Sync
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.sync_booking_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    found_customer_id UUID;
BEGIN
    -- Only run if customer_id is not already provided
    IF NEW.customer_id IS NULL THEN
        -- Find existing customer by WhatsApp
        SELECT id INTO found_customer_id
        FROM public.customers
        WHERE whatsapp_number = NEW.customer_whatsapp
        LIMIT 1;

        IF found_customer_id IS NULL THEN
            -- Insert new customer record
            INSERT INTO public.customers (
                full_name,
                whatsapp_number,
                email,
                total_bookings,
                total_spent
            ) VALUES (
                NEW.customer_name,
                NEW.customer_whatsapp,
                NEW.customer_email,
                0,
                0.00
            ) RETURNING id INTO found_customer_id;
        END IF;

        NEW.customer_id = found_customer_id;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_sync_booking_customer ON public.bookings;
CREATE TRIGGER trigger_sync_booking_customer
    BEFORE INSERT ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.sync_booking_customer();

-- ==============================================================================
-- 5. Business Helper Functions
-- ==============================================================================

-- Function to check schedule conflicts on a given event date
CREATE OR REPLACE FUNCTION public.check_schedule_conflict(
    target_date DATE,
    exclude_booking_id UUID DEFAULT NULL
)
RETURNS TABLE (
    conflict_type TEXT,
    description TEXT,
    event_time TIME,
    booking_code VARCHAR(30)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Check Confirmed Bookings
    RETURN QUERY
    SELECT
        'CONFIRMED_BOOKING'::TEXT,
        ('Booking Resmi: ' || b.customer_name || ' (' || b.package_name_snapshot || ')')::TEXT,
        b.event_time,
        b.booking_code
    FROM public.bookings b
    WHERE b.event_date = target_date
      AND b.status = 'CONFIRMED'
      AND (exclude_booking_id IS NULL OR b.id != exclude_booking_id);

    -- Check Calendar Blocks (Day Off / Fully Booked)
    RETURN QUERY
    SELECT
        'CALENDAR_BLOCK'::TEXT,
        ('Blok Tanggal Libur: ' || cb.reason)::TEXT,
        '00:00:00'::TIME,
        ''::VARCHAR(30)
    FROM public.calendar_blocks cb
    WHERE target_date BETWEEN cb.start_date AND cb.end_date;
END;
$$;
