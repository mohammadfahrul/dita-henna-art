-- ==============================================================================
-- DITA HENNA ART — COMPLETE CONSOLIDATED SUPABASE DATABASE SCHEMA & SEED
-- Can be directly pasted and executed in Supabase SQL Editor
-- Includes: Extensions, Enums, Tables, Constraints, Indexes, Triggers, RLS, Storage, & Seeds
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ENUMS
DO $$ BEGIN
    CREATE TYPE booking_status AS ENUM (
        'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DP_VERIFICATION',
        'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED',
        'RESCHEDULE_REQUESTED', 'RESCHEDULE_APPROVED', 'RESCHEDULE_REJECTED'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_type AS ENUM ('DP', 'FULL', 'REMAINDER', 'ADDON', 'TRANSPORT', 'PENALTY');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_status AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_method AS ENUM ('BANK_TRANSFER', 'E_WALLET', 'CASH');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE entitlement_session_type AS ENUM ('LAMARAN', 'AFTER_WEDDING');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE notification_type AS ENUM ('BOOKING_NEW', 'DP_UPLOADED', 'RESCHEDULE', 'INQUIRY', 'ALERT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 3. TABLES
CREATE TABLE IF NOT EXISTS public.roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    module VARCHAR(50) NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
    role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    avatar_url TEXT,
    role_id UUID REFERENCES public.roles(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    whatsapp_number VARCHAR(30) NOT NULL,
    email VARCHAR(255),
    total_bookings INTEGER NOT NULL DEFAULT 0 CHECK (total_bookings >= 0),
    total_spent NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (total_spent >= 0),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(60) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    tagline VARCHAR(255),
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    description TEXT,
    image_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.package_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
    feature_text TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.additional_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    unit VARCHAR(50) NOT NULL DEFAULT 'tangan',
    price_per_unit NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_per_unit >= 0),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_code VARCHAR(30) UNIQUE NOT NULL,
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_whatsapp VARCHAR(30) NOT NULL,
    customer_email VARCHAR(255),
    event_type VARCHAR(100) NOT NULL,
    event_date DATE NOT NULL,
    event_time TIME NOT NULL DEFAULT '08:00:00',
    event_address TEXT NOT NULL,
    event_city VARCHAR(100) NOT NULL DEFAULT 'Kec. Balaesang',
    event_lat DOUBLE PRECISION,
    event_lng DOUBLE PRECISION,
    location_map_url TEXT,
    event_notes TEXT,
    package_id UUID REFERENCES public.packages(id) ON DELETE RESTRICT,
    package_name_snapshot VARCHAR(150) NOT NULL,
    package_price_snapshot NUMERIC(12, 2) NOT NULL CHECK (package_price_snapshot >= 0),
    package_features_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    deposit_amount NUMERIC(12, 2) NOT NULL CHECK (deposit_amount >= 0),
    addons_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (addons_total >= 0),
    transport_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (transport_cost >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    remaining_amount NUMERIC(12, 2) NOT NULL CHECK (remaining_amount >= 0),
    status booking_status NOT NULL DEFAULT 'SUBMITTED',
    cancellation_reason TEXT,
    rejection_reason TEXT,
    original_event_date DATE,
    reschedule_notes TEXT,
    press_on_nails_returned BOOLEAN NOT NULL DEFAULT false,
    press_on_nails_penalty NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (press_on_nails_penalty >= 0),
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.booking_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    service_id UUID REFERENCES public.additional_services(id) ON DELETE SET NULL,
    service_name VARCHAR(150) NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
    notes TEXT
);

CREATE TABLE IF NOT EXISTS public.booking_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100),
    file_size INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.booking_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    previous_status booking_status NOT NULL,
    new_status booking_status NOT NULL,
    changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.booking_entitlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE UNIQUE,
    session_type entitlement_session_type,
    is_used BOOLEAN NOT NULL DEFAULT false,
    used_at TIMESTAMPTZ,
    used_event_date DATE,
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    payment_type payment_type NOT NULL DEFAULT 'DP',
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method payment_method NOT NULL DEFAULT 'BANK_TRANSFER',
    proof_file_url TEXT,
    status payment_status NOT NULL DEFAULT 'PENDING',
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    rejected_reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.calendar_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type notification_type NOT NULL DEFAULT 'BOOKING_NEW',
    reference_id TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    module VARCHAR(50) NOT NULL,
    record_id VARCHAR(100),
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.portfolio_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(150) NOT NULL,
    category VARCHAR(60) NOT NULL,
    image_url TEXT NOT NULL,
    description TEXT,
    is_published BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key VARCHAR(80) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. INDEXES
CREATE INDEX IF NOT EXISTS idx_bookings_booking_code ON public.bookings(booking_code);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_event_date ON public.bookings(event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_id ON public.bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_whatsapp ON public.bookings(customer_whatsapp);
CREATE INDEX IF NOT EXISTS idx_customers_whatsapp ON public.customers(whatsapp_number);
CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON public.payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_calendar_blocks_dates ON public.calendar_blocks(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON public.audit_logs(module, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_portfolio_items_published ON public.portfolio_items(is_published, sort_order);

-- 5. TRIGGERS & FUNCTIONS
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_customers_updated_at ON public.customers;
CREATE TRIGGER trigger_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_packages_updated_at ON public.packages;
CREATE TRIGGER trigger_packages_updated_at BEFORE UPDATE ON public.packages FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_additional_services_updated_at ON public.additional_services;
CREATE TRIGGER trigger_additional_services_updated_at BEFORE UPDATE ON public.additional_services FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_bookings_updated_at ON public.bookings;
CREATE TRIGGER trigger_bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_booking_entitlements_updated_at ON public.booking_entitlements;
CREATE TRIGGER trigger_booking_entitlements_updated_at BEFORE UPDATE ON public.booking_entitlements FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_payments_updated_at ON public.payments;
CREATE TRIGGER trigger_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_portfolio_items_updated_at ON public.portfolio_items;
CREATE TRIGGER trigger_portfolio_items_updated_at BEFORE UPDATE ON public.portfolio_items FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trigger_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trigger_system_settings_updated_at BEFORE UPDATE ON public.system_settings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.log_booking_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
        INSERT INTO public.booking_status_history (
            booking_id, previous_status, new_status, changed_by, notes, created_at
        ) VALUES (
            NEW.id, OLD.status, NEW.status, auth.uid(), NEW.admin_notes, timezone('utc'::text, now())
        );

        IF (NEW.status = 'CONFIRMED' AND NEW.customer_id IS NOT NULL) THEN
            UPDATE public.customers
            SET total_bookings = total_bookings + 1, total_spent = total_spent + NEW.total_amount
            WHERE id = NEW.customer_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_log_booking_status_change ON public.bookings;
CREATE TRIGGER trigger_log_booking_status_change AFTER UPDATE OF status ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.log_booking_status_change();

CREATE OR REPLACE FUNCTION public.handle_royal_bride_entitlement()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pkg_slug VARCHAR(60);
BEGIN
    SELECT slug INTO pkg_slug FROM public.packages WHERE id = NEW.package_id;
    IF (pkg_slug = 'royal-bride' OR NEW.package_name_snapshot ILIKE '%ROYAL BRIDE%') THEN
        INSERT INTO public.booking_entitlements (booking_id, session_type, is_used, created_at, updated_at)
        VALUES (NEW.id, null, false, timezone('utc'::text, now()), timezone('utc'::text, now()))
        ON CONFLICT (booking_id) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_handle_royal_bride_entitlement ON public.bookings;
CREATE TRIGGER trigger_handle_royal_bride_entitlement AFTER INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.handle_royal_bride_entitlement();

CREATE OR REPLACE FUNCTION public.sync_booking_customer()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE found_customer_id UUID;
BEGIN
    IF NEW.customer_id IS NULL THEN
        SELECT id INTO found_customer_id FROM public.customers WHERE whatsapp_number = NEW.customer_whatsapp LIMIT 1;
        IF found_customer_id IS NULL THEN
            INSERT INTO public.customers (full_name, whatsapp_number, email, total_bookings, total_spent)
            VALUES (NEW.customer_name, NEW.customer_whatsapp, NEW.customer_email, 0, 0.00)
            RETURNING id INTO found_customer_id;
        END IF;
        NEW.customer_id = found_customer_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_sync_booking_customer ON public.bookings;
CREATE TRIGGER trigger_sync_booking_customer BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.sync_booking_customer();

CREATE OR REPLACE FUNCTION public.check_schedule_conflict(target_date DATE, exclude_booking_id UUID DEFAULT NULL)
RETURNS TABLE (conflict_type TEXT, description TEXT, event_time TIME, booking_code VARCHAR(30))
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    RETURN QUERY
    SELECT 'CONFIRMED_BOOKING'::TEXT, ('Booking Resmi: ' || b.customer_name || ' (' || b.package_name_snapshot || ')')::TEXT, b.event_time, b.booking_code
    FROM public.bookings b
    WHERE b.event_date = target_date AND b.status = 'CONFIRMED' AND (exclude_booking_id IS NULL OR b.id != exclude_booking_id);

    RETURN QUERY
    SELECT 'CALENDAR_BLOCK'::TEXT, ('Blok Tanggal Libur: ' || cb.reason)::TEXT, '00:00:00'::TIME, ''::VARCHAR(30)
    FROM public.calendar_blocks cb
    WHERE target_date BETWEEN cb.start_date AND cb.end_date;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_booking_status_by_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE result JSONB;
BEGIN
    SELECT to_jsonb(b) || jsonb_build_object(
        'booking_addons', COALESCE((SELECT jsonb_agg(to_jsonb(ba)) FROM public.booking_addons ba WHERE ba.booking_id = b.id), '[]'::jsonb),
        'booking_status_history', COALESCE((SELECT jsonb_agg(to_jsonb(bsh) ORDER BY bsh.created_at DESC) FROM public.booking_status_history bsh WHERE bsh.booking_id = b.id), '[]'::jsonb)
    ) INTO result
    FROM public.bookings b
    WHERE UPPER(b.booking_code) = UPPER(TRIM(p_code))
    LIMIT 1;
    RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_booking_status_by_code(TEXT) TO public;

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

CREATE OR REPLACE FUNCTION public.handle_payment_proof_uploaded()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (NEW.payment_type = 'DP' AND NEW.status = 'PENDING') THEN
        UPDATE public.bookings
        SET status = 'DP_VERIFICATION', updated_at = timezone('utc'::text, now())
        WHERE id = NEW.booking_id AND status = 'APPROVED';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_handle_payment_proof_uploaded ON public.payments;
CREATE TRIGGER trigger_handle_payment_proof_uploaded AFTER INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.handle_payment_proof_uploaded();

CREATE OR REPLACE FUNCTION public.get_public_busy_dates()
RETURNS TABLE (event_date DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT DISTINCT b.event_date FROM public.bookings b
    WHERE b.status IN ('CONFIRMED', 'DP_VERIFICATION') AND b.event_date >= CURRENT_DATE;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_busy_dates() TO public;

CREATE OR REPLACE FUNCTION public.request_booking_reschedule(
    p_booking_code TEXT, p_new_date DATE, p_new_time TIME, p_reason TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_booking RECORD;
    v_max_reschedule_days INTEGER := 4;
    v_min_booking_days INTEGER := 7;
    v_blocked_exists BOOLEAN := false;
    v_summary TEXT;
BEGIN
    SELECT * INTO v_booking FROM public.bookings WHERE UPPER(booking_code) = UPPER(TRIM(p_booking_code)) LIMIT 1;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Kode booking tidak ditemukan.'); END IF;
    IF v_booking.status NOT IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DP_VERIFICATION', 'CONFIRMED') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Status pemesanan saat ini tidak dapat diajukan ubah jadwal.');
    END IF;
    SELECT COALESCE(NULLIF(setting_value, '')::INTEGER, 4) INTO v_max_reschedule_days FROM public.system_settings WHERE setting_key = 'max_reschedule_days_notice' LIMIT 1;
    SELECT COALESCE(NULLIF(setting_value, '')::INTEGER, 7) INTO v_min_booking_days FROM public.system_settings WHERE setting_key = 'min_booking_days_notice' LIMIT 1;
    IF (v_booking.event_date - CURRENT_DATE) < v_max_reschedule_days THEN
        RETURN jsonb_build_object('success', false, 'error', format('Pengajuan ubah jadwal hanya dapat dilakukan maksimal H-%s sebelum tanggal acara.', v_max_reschedule_days));
    END IF;
    IF (p_new_date - CURRENT_DATE) < v_min_booking_days THEN
        RETURN jsonb_build_object('success', false, 'error', format('Tanggal acara pengganti minimal H-%s dari hari ini.', v_min_booking_days));
    END IF;
    SELECT EXISTS (SELECT 1 FROM public.calendar_blocks cb WHERE p_new_date BETWEEN cb.start_date AND cb.end_date) INTO v_blocked_exists;
    IF v_blocked_exists THEN RETURN jsonb_build_object('success', false, 'error', 'Tanggal pengganti yang dipilih sedang ditutup.'); END IF;
    v_summary := format('Usulan jadwal baru: %s pukul %s WITA. Alasan: %s', p_new_date::TEXT, p_new_time::TEXT, COALESCE(p_reason, '-'));
    UPDATE public.bookings SET status = 'RESCHEDULE_REQUESTED', original_event_date = COALESCE(original_event_date, event_date), reschedule_notes = v_summary, updated_at = timezone('utc'::text, now()) WHERE id = v_booking.id;
    INSERT INTO public.notifications (title, message, type, reference_id) VALUES ('Pengajuan Ubah Jadwal', format('Klien %s (%s) mengajukan perubahan jadwal ke %s.', v_booking.customer_name, v_booking.booking_code, p_new_date::TEXT), 'RESCHEDULE', v_booking.booking_code);
    RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_booking_reschedule(TEXT, DATE, TIME, TEXT) TO public;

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

-- 6. RLS HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS VARCHAR(50) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT r.name FROM public.profiles p JOIN public.roles r ON p.role_id = r.id WHERE p.id = auth.uid() AND p.is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active = true);
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.current_user_role() = 'SUPER_ADMIN';
$$;

ALTER TABLE public.client_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view published reviews" ON public.client_reviews;
CREATE POLICY "Public can view published reviews" ON public.client_reviews FOR SELECT TO public USING (is_published = true);
DROP POLICY IF EXISTS "Public can submit reviews" ON public.client_reviews;
CREATE POLICY "Public can submit reviews" ON public.client_reviews FOR INSERT TO public WITH CHECK (rating BETWEEN 1 AND 5);
DROP POLICY IF EXISTS "Admins full access on client_reviews" ON public.client_reviews;
CREATE POLICY "Admins full access on client_reviews" ON public.client_reviews FOR ALL TO authenticated USING (public.is_admin());

-- RLS POLICIES

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.additional_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Public read policies
CREATE POLICY "Public can view active packages" ON public.packages FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Public can view package features" ON public.package_features FOR SELECT TO public USING (true);
CREATE POLICY "Public can view active additional services" ON public.additional_services FOR SELECT TO public USING (is_active = true);
CREATE POLICY "Public can view published portfolio" ON public.portfolio_items FOR SELECT TO public USING (is_published = true);
CREATE POLICY "Public can view calendar blocks" ON public.calendar_blocks FOR SELECT TO public USING (true);
CREATE POLICY "Public can view general system settings" ON public.system_settings FOR SELECT TO public USING (setting_key IN ('whatsapp_number', 'instagram', 'facebook', 'bank_name', 'bank_account_number', 'bank_account_holder', 'operational_area', 'dita_about_image', 'dita_about_image_frame', 'home_showcase_image', 'home_showcase_image_frame', 'brand_logo', 'brand_logo_frame', 'henna_categories'));

-- Public booking submission
CREATE POLICY "Public can submit booking request" ON public.bookings FOR INSERT TO public WITH CHECK (status = 'SUBMITTED' AND deposit_amount = ROUND(package_price_snapshot * 0.5, 2));
CREATE POLICY "Public can insert booking addons" ON public.booking_addons FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can insert booking attachments" ON public.booking_attachments FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can upload payment proof" ON public.payments FOR INSERT TO public WITH CHECK (status = 'PENDING');

-- Admin access policies
CREATE POLICY "Super Admin full access on roles" ON public.roles FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on permissions" ON public.permissions FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on role_permissions" ON public.role_permissions FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on profiles" ON public.profiles FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on audit_logs" ON public.audit_logs FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on system_settings" ON public.system_settings FOR ALL TO authenticated USING (public.is_super_admin());

CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can view roles" ON public.roles FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on customers" ON public.customers FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on packages" ON public.packages FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on package_features" ON public.package_features FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on additional_services" ON public.additional_services FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on bookings" ON public.bookings FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on booking_addons" ON public.booking_addons FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on booking_attachments" ON public.booking_attachments FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on booking_status_history" ON public.booking_status_history FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on booking_entitlements" ON public.booking_entitlements FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on payments" ON public.payments FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on calendar_blocks" ON public.calendar_blocks FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on notifications" ON public.notifications FOR ALL TO authenticated USING (public.is_admin());
CREATE POLICY "Admins full access on portfolio_items" ON public.portfolio_items FOR ALL TO authenticated USING (public.is_admin());

-- 7. STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('portfolio', 'portfolio', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('package-images', 'package-images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('design-references', 'design-references', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('payment-proofs', 'payment-proofs', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public can view portfolio images" ON storage.objects FOR SELECT TO public USING (bucket_id = 'portfolio');
CREATE POLICY "Public can view package images" ON storage.objects FOR SELECT TO public USING (bucket_id = 'package-images');
CREATE POLICY "Public can upload design references" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'design-references');
CREATE POLICY "Public can upload payment proofs" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'payment-proofs');
CREATE POLICY "Public can submit client inquiry notifications" ON public.notifications FOR INSERT TO public WITH CHECK (type IN ('BOOKING_NEW', 'DP_UPLOADED', 'INQUIRY'));
CREATE POLICY "Admins have full access to all storage files" ON storage.objects FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active = true));

-- 8. SEED DATA
INSERT INTO public.roles (id, name, description) VALUES
    ('00000000-0000-0000-0000-000000000001', 'SUPER_ADMIN', 'Pemilik usaha (Dita) dengan akses penuh ke seluruh modul dan audit logs.'),
    ('00000000-0000-0000-0000-000000000002', 'ADMIN_BOOKING', 'Mengelola permintaan booking, detail pelanggan, dan kalender acara.'),
    ('00000000-0000-0000-0000-000000000003', 'ADMIN_FINANCE', 'Mengelola pembayaran, verifikasi DP, dan pelunasan.'),
    ('00000000-0000-0000-0000-000000000004', 'ADMIN_CONTENT', 'Mengelola portofolio, foto, paket, dan informasi website.')
ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO public.permissions (code, name, module, description) VALUES
    ('dashboard.view', 'Lihat Dashboard', 'dashboard', 'Akses statistik overview'),
    ('bookings.view', 'Lihat Daftar Booking', 'bookings', 'Melihat daftar dan detail booking'),
    ('bookings.manage', 'Kelola Status Booking', 'bookings', 'Approve, reject, update status booking'),
    ('calendar.view', 'Lihat Kalender', 'calendar', 'Melihat jadwal dan acara'),
    ('calendar.manage', 'Kelola Kalender & Blok', 'calendar', 'Membuat blok hari libur / jadwal'),
    ('customers.view', 'Lihat Data Pelanggan', 'customers', 'Melihat riwayat customer'),
    ('customers.manage', 'Kelola Data Pelanggan', 'customers', 'Menambah / mengedit catatan pelanggan'),
    ('payments.view', 'Lihat Pembayaran', 'payments', 'Melihat daftar transfer'),
    ('payments.verify', 'Verifikasi Pembayaran', 'payments', 'Memverifikasi atau menolak bukti transfer'),
    ('packages.manage', 'Kelola Paket', 'packages', 'Mengubah harga, nama, dan fasilitas paket'),
    ('services.manage', 'Kelola Layanan Tambahan', 'services', 'Mengubah tarif layanan ekstra'),
    ('portfolio.manage', 'Kelola Galeri Portofolio', 'portfolio', 'Upload, edit, dan hapus foto hasil henna'),
    ('admins.manage', 'Kelola Akun Admin', 'admins', 'Menambah dan mengatur role admin lain'),
    ('audit.view', 'Lihat Audit Logs', 'audit_logs', 'Melihat riwayat aksi admin'),
    ('settings.manage', 'Kelola Pengaturan Sistem', 'settings', 'Mengubah nomor WA dan rekening bank')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001', id FROM public.permissions ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000002', id FROM public.permissions WHERE module IN ('dashboard', 'bookings', 'calendar', 'customers') ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000003', id FROM public.permissions WHERE module IN ('dashboard', 'payments', 'bookings') ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000004', id FROM public.permissions WHERE module IN ('dashboard', 'portfolio', 'packages', 'services') ON CONFLICT DO NOTHING;

INSERT INTO public.packages (id, slug, name, tagline, price, description, image_url, is_active, sort_order) VALUES
    ('10000000-0000-0000-0000-000000000001', 'basic', 'PACKAGE 01 — BASIC', 'Simpel & Elegan untuk Momen Spesial', 320000.00, 'Pilihan tepat untuk tampilan henna yang anggun, minimalis, dan elegan dengan kenyamanan maksimal.', 'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=800&q=80', true, 1),
    ('10000000-0000-0000-0000-000000000002', 'luxury', 'PACKAGE 02 — LUXURY', 'Detail Mewah untuk Penampilan Paripurna', 500000.00, 'Sentuhan detail henna tangan dan kaki yang lebih padat dan mewah untuk memancarkan aura pengantin.', 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80', true, 2),
    ('10000000-0000-0000-0000-000000000003', 'elegant', 'PACKAGE 03 — ELEGANT', 'Eksklusif Custom Sesuai Referensi Impian', 750000.00, 'Bebas konsultasi dan custom desain tanpa batas kerumitan berdasarkan referensi impian calon pengantin.', 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80', true, 3),
    ('10000000-0000-0000-0000-000000000004', 'royal-bride', 'PACKAGE 04 — ROYAL BRIDE', 'Kemewahan Tertinggi & Free Sesi Tambahan', 1000000.00, 'Paket terlengkap dengan jangkauan setengah lengan, formula premium, dan hak istimewa 1 sesi gratis untuk Lamaran atau After Wedding.', 'https://images.unsplash.com/photo-1582738411706-bfc8e691d1c2?auto=format&fit=crop&w=800&q=80', true, 4)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name, tagline = EXCLUDED.tagline, price = EXCLUDED.price,
    description = EXCLUDED.description, image_url = EXCLUDED.image_url,
    is_active = EXCLUDED.is_active, sort_order = EXCLUDED.sort_order;

INSERT INTO public.package_features (package_id, feature_text, sort_order) VALUES
    ('10000000-0000-0000-0000-000000000001', 'Henna untuk kedua tangan', 1),
    ('10000000-0000-0000-0000-000000000001', 'Area desain sampai pergelangan tangan', 2),
    ('10000000-0000-0000-0000-000000000001', 'Desain simpel dan elegan', 3),
    ('10000000-0000-0000-0000-000000000001', 'Termasuk satu pasang Press On Nails', 4),
    ('10000000-0000-0000-0000-000000000001', 'Press On Nails dikembalikan setelah acara', 5),
    ('10000000-0000-0000-0000-000000000002', 'Henna tangan (kedua tangan)', 1),
    ('10000000-0000-0000-0000-000000000002', 'Henna kaki (kedua kaki)', 2),
    ('10000000-0000-0000-0000-000000000002', 'Desain lebih detail dan mewah', 3),
    ('10000000-0000-0000-0000-000000000002', 'Menggunakan henna berkualitas', 4),
    ('10000000-0000-0000-0000-000000000002', 'Termasuk satu pasang Press On Nails', 5),
    ('10000000-0000-0000-0000-000000000002', 'Press On Nails dikembalikan setelah acara', 6),
    ('10000000-0000-0000-0000-000000000003', 'Henna tangan (kedua tangan)', 1),
    ('10000000-0000-0000-0000-000000000003', 'Henna kaki (kedua kaki)', 2),
    ('10000000-0000-0000-0000-000000000003', 'Desain eksklusif sesuai keinginan client', 3),
    ('10000000-0000-0000-0000-000000000003', 'Client bebas mengirimkan referensi desain', 4),
    ('10000000-0000-0000-0000-000000000003', 'Tidak ada batas kompleksitas desain berdasarkan referensi', 5),
    ('10000000-0000-0000-0000-000000000003', 'Pilihan warna: Maroon, White, Gold, dan Latte', 6),
    ('10000000-0000-0000-0000-000000000003', 'Menggunakan henna berkualitas', 7),
    ('10000000-0000-0000-0000-000000000003', 'Termasuk satu pasang Press On Nails (dikembalikan setelah acara)', 8),
    ('10000000-0000-0000-0000-000000000003', 'Konsultasi desain gratis sebelum pemesanan', 9),
    ('10000000-0000-0000-0000-000000000004', 'Henna kedua tangan sampai setengah lengan', 1),
    ('10000000-0000-0000-0000-000000000004', 'Henna kaki (kedua kaki)', 2),
    ('10000000-0000-0000-0000-000000000004', 'Desain mewah dan elegan', 3),
    ('10000000-0000-0000-0000-000000000004', 'Request desain berdasarkan referensi client', 4),
    ('10000000-0000-0000-0000-000000000004', 'Pilihan warna: Maroon, White, Gold, dan Latte', 5),
    ('10000000-0000-0000-0000-000000000004', 'Menggunakan henna kualitas premium', 6),
    ('10000000-0000-0000-0000-000000000004', 'Free satu sesi henna untuk Lamaran atau After Wedding', 7),
    ('10000000-0000-0000-0000-000000000004', 'Sesi gratis mencakup kedua tangan tanpa batas kedaluwarsa (1x pakai)', 8),
    ('10000000-0000-0000-0000-000000000004', 'Free satu pasang Press On Nails', 9)
ON CONFLICT DO NOTHING;

INSERT INTO public.additional_services (id, code, name, unit, price_per_unit, description, is_active, sort_order) VALUES
    ('20000000-0000-0000-0000-000000000001', 'BRIDESMAID', 'Henna Bridesmaid / Keluarga', 'tangan', 35000.00, 'Henna simpel dan cantik untuk sahabat atau anggota keluarga terdekat.', true, 1),
    ('20000000-0000-0000-0000-000000000002', 'PALM_HENNA', 'Henna Telapak Tangan', 'tangan', 35000.00, 'Ukiran henna halus pada sisi telapak tangan untuk melengkapi keindahan foto bridal.', true, 2),
    ('20000000-0000-0000-0000-000000000003', 'TRANSPORT', 'Biaya Transportasi', 'lokasi', 0.00, 'Biaya menyesuaikan lokasi acara di Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (ditentukan admin).', true, 3)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name, unit = EXCLUDED.unit, price_per_unit = EXCLUDED.price_per_unit,
    description = EXCLUDED.description, is_active = EXCLUDED.is_active, sort_order = EXCLUDED.sort_order;

INSERT INTO public.system_settings (setting_key, setting_value, description) VALUES
    ('whatsapp_number', '6285796603940', 'Nomor WhatsApp admin utama untuk penerimaan order dan konfirmasi'),
    ('bank_name', 'BCA (Bank Central Asia)', 'Nama bank tujuan transfer Down Payment (DP)'),
    ('bank_account_number', '1234-5678-90', 'Nomor rekening bank tujuan transfer DP'),
    ('bank_account_holder', 'Dita Henna Art', 'Nama pemilik rekening bank resmi'),
    ('operational_area', 'Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (Sulawesi Tengah)', 'Cakupan wilayah operasional layanan'),
    ('press_on_nails_penalty', '50000', 'Denda kehilangan atau kerusakan 1 set / sebagian Press On Nails'),
    ('min_booking_days_notice', '7', 'Batas minimal hari pengajuan booking sebelum tanggal acara (H-7)'),
    ('max_reschedule_days_notice', '4', 'Batas maksimal pengajuan perubahan jadwal sebelum acara (H-4)')
ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, description = EXCLUDED.description;

INSERT INTO public.system_settings (setting_key, setting_value, description) VALUES
    ('base_location_1_label', '', 'Label titik kediaman 1 admin (diisi Super Admin)'),
    ('base_location_1_lat', '', 'Latitude kediaman 1 admin (privat)'),
    ('base_location_1_lng', '', 'Longitude kediaman 1 admin (privat)'),
    ('base_location_2_label', '', 'Label titik kediaman 2 admin (diisi Super Admin)'),
    ('base_location_2_lat', '', 'Latitude kediaman 2 admin (privat)'),
    ('base_location_2_lng', '', 'Longitude kediaman 2 admin (privat)'),
    ('active_base_location', '', 'Lokasi kediaman aktif saat ini (1, 2, atau kosong)'),
    ('transport_free_radius_km', '5', 'Radius gratis biaya transportasi dalam kilometer'),
    ('transport_rate_per_km', '4000', 'Tarif transportasi per kilometer di luar radius gratis (Rp)')
ON CONFLICT (setting_key) DO NOTHING;
