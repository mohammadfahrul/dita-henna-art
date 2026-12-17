-- ============================================================================
-- Migration: Interactive Location Pin (Client) & Dual-Base Transport Settings
-- ============================================================================

-- 1. Add optional geolocation & map URL columns to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS event_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS event_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS location_map_url TEXT;

-- 2. Seed default transport & dual-base keys in system_settings (empty by default for Super Admin)
-- Note: Base coordinates are intentionally NOT exposed in the public SELECT RLS policy.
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
