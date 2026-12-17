-- Support mobile notifications for new bookings, DP uploads, and client inquiries
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'INQUIRY';

-- Ensure notifications table stores text/code or uuid cleanly when triggered from public forms
ALTER TABLE public.notifications
    ALTER COLUMN reference_id TYPE TEXT USING reference_id::TEXT;

-- Allow public booking/contact/DP forms to log incoming notifications
DROP POLICY IF EXISTS "Public can submit client inquiry notifications" ON public.notifications;
CREATE POLICY "Public can submit client inquiry notifications"
    ON public.notifications
    FOR INSERT
    TO public
    WITH CHECK (type IN ('BOOKING_NEW', 'DP_UPLOADED', 'INQUIRY'));

-- Enable Realtime broadcasts on notifications table so admin mobile PWA receives live alerts
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;
