-- ==============================================================================
-- DITA HENNA ART — BOOKING MANAGEMENT SYSTEM
-- Migration 04: Storage Buckets & File Access Control Policies
-- ==============================================================================

-- 1. Create Buckets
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

-- ==============================================================================
-- 2. Storage Objects RLS Policies
-- ==============================================================================

-- Public Buckets Read Access
CREATE POLICY "Public can view portfolio images"
    ON storage.objects
    FOR SELECT
    TO public
    USING (bucket_id = 'portfolio');

CREATE POLICY "Public can view package images"
    ON storage.objects
    FOR SELECT
    TO public
    USING (bucket_id = 'package-images');

-- Uploading Design References (Anonymous customer during booking)
CREATE POLICY "Public can upload design references"
    ON storage.objects
    FOR INSERT
    TO public
    WITH CHECK (bucket_id = 'design-references');

-- Uploading Payment Proofs (Customer after booking approved)
CREATE POLICY "Public can upload payment proofs"
    ON storage.objects
    FOR INSERT
    TO public
    WITH CHECK (bucket_id = 'payment-proofs');

-- Admin full access to manage all storage buckets
CREATE POLICY "Admins have full access to all storage files"
    ON storage.objects
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.is_active = true
        )
    );
