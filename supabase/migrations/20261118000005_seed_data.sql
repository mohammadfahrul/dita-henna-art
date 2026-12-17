-- ==============================================================================
-- DITA HENNA ART — BOOKING MANAGEMENT SYSTEM
-- Migration 05: Seed Data (Roles, Permissions, Official Packages, Services, Settings)
-- ==============================================================================

-- 1. Insert Core Roles
INSERT INTO public.roles (id, name, description)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'SUPER_ADMIN', 'Pemilik usaha (Dita) dengan akses penuh ke seluruh modul dan audit logs.'),
    ('00000000-0000-0000-0000-000000000002', 'ADMIN_BOOKING', 'Mengelola permintaan booking, detail pelanggan, dan kalender acara.'),
    ('00000000-0000-0000-0000-000000000003', 'ADMIN_FINANCE', 'Mengelola pembayaran, verifikasi DP, dan pelunasan.'),
    ('00000000-0000-0000-0000-000000000004', 'ADMIN_CONTENT', 'Mengelola portofolio, foto, paket, dan informasi website.')
ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description;

-- 2. Insert Permissions
INSERT INTO public.permissions (code, name, module, description)
VALUES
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

-- 3. Map Permissions to Roles
-- Super Admin has all permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001', id FROM public.permissions
ON CONFLICT DO NOTHING;

-- Admin Booking permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000002', id FROM public.permissions
WHERE module IN ('dashboard', 'bookings', 'calendar', 'customers')
ON CONFLICT DO NOTHING;

-- Admin Finance permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000003', id FROM public.permissions
WHERE module IN ('dashboard', 'payments', 'bookings')
ON CONFLICT DO NOTHING;

-- Admin Content permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000004', id FROM public.permissions
WHERE module IN ('dashboard', 'portfolio', 'packages', 'services')
ON CONFLICT DO NOTHING;

-- 4. Insert 4 Official Packages
INSERT INTO public.packages (id, slug, name, tagline, price, description, image_url, is_active, sort_order)
VALUES
    (
        '10000000-0000-0000-0000-000000000001',
        'basic',
        'PACKAGE 01 — BASIC',
        'Simpel & Elegan untuk Momen Spesial',
        320000.00,
        'Pilihan tepat untuk tampilan henna yang anggun, minimalis, dan elegan dengan kenyamanan maksimal.',
        'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=800&q=80',
        true,
        1
    ),
    (
        '10000000-0000-0000-0000-000000000002',
        'luxury',
        'PACKAGE 02 — LUXURY',
        'Detail Mewah untuk Penampilan Paripurna',
        500000.00,
        'Sentuhan detail henna tangan dan kaki yang lebih padat dan mewah untuk memancarkan aura pengantin.',
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
        true,
        2
    ),
    (
        '10000000-0000-0000-0000-000000000003',
        'elegant',
        'PACKAGE 03 — ELEGANT',
        'Eksklusif Custom Sesuai Referensi Impian',
        750000.00,
        'Bebas konsultasi dan custom desain tanpa batas kerumitan berdasarkan referensi impian calon pengantin.',
        'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80',
        true,
        3
    ),
    (
        '10000000-0000-0000-0000-000000000004',
        'royal-bride',
        'PACKAGE 04 — ROYAL BRIDE',
        'Kemewahan Tertinggi & Free Sesi Tambahan',
        1000000.00,
        'Paket terlengkap dengan jangkauan setengah lengan, formula premium, dan hak istimewa 1 sesi gratis untuk Lamaran atau After Wedding.',
        'https://images.unsplash.com/photo-1582738411706-bfc8e691d1c2?auto=format&fit=crop&w=800&q=80',
        true,
        4
    )
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    tagline = EXCLUDED.tagline,
    price = EXCLUDED.price,
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url,
    is_active = EXCLUDED.is_active,
    sort_order = EXCLUDED.sort_order;

-- 5. Insert Package Features
-- Package 01 Features
INSERT INTO public.package_features (package_id, feature_text, sort_order)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'Henna untuk kedua tangan', 1),
    ('10000000-0000-0000-0000-000000000001', 'Area desain sampai pergelangan tangan', 2),
    ('10000000-0000-0000-0000-000000000001', 'Desain simpel dan elegan', 3),
    ('10000000-0000-0000-0000-000000000001', 'Termasuk satu pasang Press On Nails', 4),
    ('10000000-0000-0000-0000-000000000001', 'Press On Nails dikembalikan setelah acara', 5)
ON CONFLICT DO NOTHING;

-- Package 02 Features
INSERT INTO public.package_features (package_id, feature_text, sort_order)
VALUES
    ('10000000-0000-0000-0000-000000000002', 'Henna tangan (kedua tangan)', 1),
    ('10000000-0000-0000-0000-000000000002', 'Henna kaki (kedua kaki)', 2),
    ('10000000-0000-0000-0000-000000000002', 'Desain lebih detail dan mewah', 3),
    ('10000000-0000-0000-0000-000000000002', 'Menggunakan henna berkualitas', 4),
    ('10000000-0000-0000-0000-000000000002', 'Termasuk satu pasang Press On Nails', 5),
    ('10000000-0000-0000-0000-000000000002', 'Press On Nails dikembalikan setelah acara', 6)
ON CONFLICT DO NOTHING;

-- Package 03 Features
INSERT INTO public.package_features (package_id, feature_text, sort_order)
VALUES
    ('10000000-0000-0000-0000-000000000003', 'Henna tangan (kedua tangan)', 1),
    ('10000000-0000-0000-0000-000000000003', 'Henna kaki (kedua kaki)', 2),
    ('10000000-0000-0000-0000-000000000003', 'Desain eksklusif sesuai keinginan client', 3),
    ('10000000-0000-0000-0000-000000000003', 'Client bebas mengirimkan referensi desain', 4),
    ('10000000-0000-0000-0000-000000000003', 'Tidak ada batas kompleksitas desain berdasarkan referensi', 5),
    ('10000000-0000-0000-0000-000000000003', 'Pilihan warna: Maroon, White, Gold, dan Latte', 6),
    ('10000000-0000-0000-0000-000000000003', 'Menggunakan henna berkualitas', 7),
    ('10000000-0000-0000-0000-000000000003', 'Termasuk satu pasang Press On Nails (dikembalikan setelah acara)', 8),
    ('10000000-0000-0000-0000-000000000003', 'Konsultasi desain gratis sebelum pemesanan', 9)
ON CONFLICT DO NOTHING;

-- Package 04 Features
INSERT INTO public.package_features (package_id, feature_text, sort_order)
VALUES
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

-- 6. Insert Additional Services
INSERT INTO public.additional_services (id, code, name, unit, price_per_unit, description, is_active, sort_order)
VALUES
    (
        '20000000-0000-0000-0000-000000000001',
        'BRIDESMAID',
        'Henna Bridesmaid / Keluarga',
        'tangan',
        35000.00,
        'Henna simpel dan cantik untuk sahabat atau anggota keluarga terdekat.',
        true,
        1
    ),
    (
        '20000000-0000-0000-0000-000000000002',
        'PALM_HENNA',
        'Henna Telapak Tangan',
        'tangan',
        35000.00,
        'Ukiran henna halus pada sisi telapak tangan untuk melengkapi keindahan foto bridal.',
        true,
        2
    ),
    (
        '20000000-0000-0000-0000-000000000003',
        'TRANSPORT',
        'Biaya Transportasi',
        'lokasi',
        0.00,
        'Biaya menyesuaikan lokasi acara di Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (ditentukan admin).',
        true,
        3
    )
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    unit = EXCLUDED.unit,
    price_per_unit = EXCLUDED.price_per_unit,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active,
    sort_order = EXCLUDED.sort_order;

-- 7. Insert Portfolio Seed Items
INSERT INTO public.portfolio_items (title, category, image_url, description, is_published, sort_order)
VALUES
    (
        'Bridal Henna Maroon Classic',
        'Bridal Henna',
        'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=1000&q=80',
        'Desain pengantin penuh dengan aksen mandala bunga mawar dan grid jari yang presisi.',
        true,
        1
    ),
    (
        'White Henna Glamour with Swarovski & Glitter',
        'White Henna',
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1000&q=80',
        'White henna tahan air dengan taburan glitter mutiara dan permata swarovski untuk akad bernuansa putih.',
        true,
        2
    ),
    (
        'Floral Mandala Engagement Hand',
        'Engagement Henna',
        'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=1000&q=80',
        'Pilihan manis untuk acara pertunangan dan lamaran dengan motif floral anggun sampai pergelangan.',
        true,
        3
    ),
    (
        'Half-Arm Royal Bride Henna & Feet Set',
        'Custom Design',
        'https://images.unsplash.com/photo-1582738411706-bfc8e691d1c2?auto=format&fit=crop&w=1000&q=80',
        'Paket Royal Bride mencapai setengah lengan dipadukan ukiran kaki mewah bertema bridal pengantin elegan.',
        true,
        4
    )
ON CONFLICT DO NOTHING;

-- 8. Insert Default System Settings
INSERT INTO public.system_settings (setting_key, setting_value, description)
VALUES
    ('whatsapp_number', '6285796603940', 'Nomor WhatsApp admin utama untuk penerimaan order dan konfirmasi'),
    ('bank_name', 'BCA (Bank Central Asia)', 'Nama bank tujuan transfer Down Payment (DP)'),
    ('bank_account_number', '1234-5678-90', 'Nomor rekening bank tujuan transfer DP'),
    ('bank_account_holder', 'Dita Henna Art', 'Nama pemilik rekening bank resmi'),
    ('operational_area', 'Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (Sulawesi Tengah)', 'Cakupan wilayah operasional layanan'),
    ('press_on_nails_penalty', '50000', 'Denda kehilangan atau kerusakan 1 set / sebagian Press On Nails'),
    ('min_booking_days_notice', '7', 'Batas minimal hari pengajuan booking sebelum tanggal acara (H-7)'),
    ('max_reschedule_days_notice', '4', 'Batas maksimal pengajuan perubahan jadwal sebelum acara (H-4)')
ON CONFLICT (setting_key) DO UPDATE SET
    setting_value = EXCLUDED.setting_value,
    description = EXCLUDED.description;
