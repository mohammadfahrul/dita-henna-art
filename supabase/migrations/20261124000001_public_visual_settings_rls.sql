-- Allow public visitors to read public showcase images, frames, and portfolio henna categories
DROP POLICY IF EXISTS "Public can view general system settings" ON public.system_settings;

CREATE POLICY "Public can view general system settings"
    ON public.system_settings
    FOR SELECT
    TO public
    USING (
        setting_key IN (
            'whatsapp_number',
            'instagram',
            'facebook',
            'bank_name',
            'bank_account_number',
            'bank_account_holder',
            'operational_area',
            'dita_about_image',
            'dita_about_image_frame',
            'home_showcase_image',
            'home_showcase_image_frame',
            'brand_logo',
            'brand_logo_frame',
            'henna_categories'
        )
    );
