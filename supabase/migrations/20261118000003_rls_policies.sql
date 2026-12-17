-- ==============================================================================
-- DITA HENNA ART — BOOKING MANAGEMENT SYSTEM
-- Migration 03: Row-Level Security (RLS) & Access Control Policies
-- ==============================================================================

-- 1. Helper Functions for Authentication & Permissions (Avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS VARCHAR(50)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.name
    FROM public.profiles p
    JOIN public.roles r ON p.role_id = r.id
    WHERE p.id = auth.uid() AND p.is_active = true
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid() AND p.is_active = true
    );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.current_user_role() = 'SUPER_ADMIN';
$$;

-- ==============================================================================
-- 2. ENABLE ROW-LEVEL SECURITY ON ALL TABLES
-- ==============================================================================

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

-- ==============================================================================
-- 3. POLICIES: PUBLIC ACCESS (Read-only on public marketing entities)
-- ==============================================================================

-- Packages: Public can view active packages
CREATE POLICY "Public can view active packages"
    ON public.packages
    FOR SELECT
    TO public
    USING (is_active = true);

-- Package Features: Public can view package features
CREATE POLICY "Public can view package features"
    ON public.package_features
    FOR SELECT
    TO public
    USING (true);

-- Additional Services: Public can view active services
CREATE POLICY "Public can view active additional services"
    ON public.additional_services
    FOR SELECT
    TO public
    USING (is_active = true);

-- Portfolio: Public can view published portfolio
CREATE POLICY "Public can view published portfolio"
    ON public.portfolio_items
    FOR SELECT
    TO public
    USING (is_published = true);

-- Calendar Blocks: Public can read to know blocked dates
CREATE POLICY "Public can view calendar blocks"
    ON public.calendar_blocks
    FOR SELECT
    TO public
    USING (true);

-- Public System Settings (e.g. contact info, bank accounts, public page showcase images & categories)
CREATE POLICY "Public can view general system settings"
    ON public.system_settings
    FOR SELECT
    TO public
    USING (setting_key IN ('whatsapp_number', 'instagram', 'facebook', 'bank_name', 'bank_account_number', 'bank_account_holder', 'operational_area', 'dita_about_image', 'dita_about_image_frame', 'home_showcase_image', 'home_showcase_image_frame', 'brand_logo', 'brand_logo_frame', 'henna_categories'));

-- ==============================================================================
-- 4. POLICIES: BOOKING REQUEST CREATION (Anonymous Customers)
-- ==============================================================================

-- Bookings: Anyone can submit a booking request
CREATE POLICY "Public can submit booking request"
    ON public.bookings
    FOR INSERT
    TO public
    WITH CHECK (
        status = 'SUBMITTED' AND
        deposit_amount = ROUND(package_price_snapshot * 0.5, 2)
    );

-- Booking Addons: Public can insert addons for their new booking
CREATE POLICY "Public can insert booking addons"
    ON public.booking_addons
    FOR INSERT
    TO public
    WITH CHECK (true);

-- Booking Attachments: Public can upload design references
CREATE POLICY "Public can insert booking attachments"
    ON public.booking_attachments
    FOR INSERT
    TO public
    WITH CHECK (true);

-- Payments: Public can upload DP proof
CREATE POLICY "Public can upload payment proof"
    ON public.payments
    FOR INSERT
    TO public
    WITH CHECK (status = 'PENDING');

-- ==============================================================================
-- 5. POLICIES: ADMIN ACCESS (Authenticated Internal Team)
-- ==============================================================================

-- Super Admin: Full unrestricted access across all operational tables
CREATE POLICY "Super Admin full access on roles" ON public.roles FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on permissions" ON public.permissions FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on role_permissions" ON public.role_permissions FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on profiles" ON public.profiles FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on audit_logs" ON public.audit_logs FOR ALL TO authenticated USING (public.is_super_admin());
CREATE POLICY "Super Admin full access on system_settings" ON public.system_settings FOR ALL TO authenticated USING (public.is_super_admin());

-- General Admin Staff Access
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
