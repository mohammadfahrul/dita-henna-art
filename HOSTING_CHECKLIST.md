# Checklist Persiapan Hosting (Dita Henna Art)

Simpan catatan ini untuk dijalankan saat siap menaikkan website ke server produksi (Vercel + Supabase).

## 1. Konfigurasi Supabase Database & RLS
1. Buat project baru di [supabase.com](https://supabase.com) (jika belum ada).
2. Buka **Supabase Dashboard → SQL Editor**, lalu jalankan SQL berikut secara berurutan:
   - Untuk project baru: jalankan isi lengkap `supabase/schema_full.sql` (sudah mencakup seluruh tabel, trigger, storage bucket, dan kebijakan RLS terbaru).
   - Jika database sudah dibuat sebelumnya: jalankan file migrasi berikut di SQL Editor secara berurutan:
     1. `supabase/migrations/20261124000001_public_visual_settings_rls.sql` (agar foto Home, About, Brand Logo, dan kategori henna tampil untuk pengunjung publik).
     2. `supabase/migrations/20261124000002_mobile_notifications_support.sql` (agar notifikasi booking baru, DP, & pertanyaan client tersimpan dan tersiar ke Supabase Realtime).
     3. `supabase/migrations/20261127000001_operational_fixes_rls_rpc.sql` (agar fitur Cek Status Booking dan pembaruan status DP_VERIFICATION otomatis berjalan aman di mode live).
     4. `supabase/migrations/20261128000001_location_map_and_transport.sql` (agar kolom `event_lat`, `event_lng`, `location_map_url` pada tabel `bookings` dan pengaturan lokasi/transport tersedia).
     5. `supabase/migrations/20261217000001_lookup_booking_by_wa_date.sql` (agar fitur *Lupa Kode Booking? (WA + Tanggal)* berfungsi untuk klien publik di mode live).

## 2. Akun Admin di Supabase Auth
1. Buka **Authentication → Users → Add user** di Supabase Dashboard, buat akun admin (mis. `admin@ditahenna.art`).
2. Hubungkan `id` user tersebut ke tabel `public.profiles` dengan `role_id = '00000000-0000-0000-0000-000000000001'` (`SUPER_ADMIN`).

## 3. Deploy Edge Functions (Notifikasi Mobile Saat Browser Ditutup)
Deploy Edge Functions berikut ke project Supabase Anda:
- `supabase/functions/submit-booking`
- `supabase/functions/notify-admin`

Lalu isi konfigurasi push mobile di menu **Pengaturan Sistem → Notifikasi Mobile** (topic `ntfy.sh` atau Telegram Bot Token & Chat ID).

## 4. Environment Variables di Vercel / Hosting
Setel environment variables berikut pada platform hosting (Vercel):
- `VITE_SUPABASE_URL` = Project URL Supabase Anda
- `VITE_SUPABASE_ANON_KEY` = Anon Public Key Supabase Anda

*(Konfigurasi header keamanan, izin GPS `geolocation=(self)`, Service Worker `/sw.js`, dan SPA routing sudah disiapkan di `vercel.json`).*
- Pastikan migrasi `20261128000001_location_map_and_transport.sql` (atau `schema_full.sql`) sudah dijalankan di Supabase SQL Editor agar kolom `event_lat`, `event_lng`, dan `location_map_url` pada tabel `bookings` tersedia.
