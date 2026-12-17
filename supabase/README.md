# Supabase Database Migrations — Dita Henna Art

Direktori ini memuat seluruh skrip skema basis data PostgreSQL, Row-Level Security (RLS), Trigger otomatis, dan Seed Data resmi untuk sistem **Dita Henna Art**.

## 1. Urutan File Migration

1. [`20261118000001_initial_schema.sql`](./migrations/20261118000001_initial_schema.sql)
   - Ekstensi: `uuid-ossp`, `pgcrypto`
   - ENUM: `booking_status`, `payment_type`, `payment_status`, `payment_method`, `entitlement_session_type`, `notification_type`
   - Tabel: `roles`, `permissions`, `role_permissions`, `profiles`, `customers`, `packages`, `package_features`, `additional_services`, `bookings`, `booking_addons`, `booking_attachments`, `booking_status_history`, `booking_entitlements`, `payments`, `calendar_blocks`, `notifications`, `audit_logs`, `portfolio_items`, `system_settings`
   - Constraints, checks, dan indexes performa tinggi.

2. [`20261118000002_triggers_and_functions.sql`](./migrations/20261118000002_triggers_and_functions.sql)
   - `handle_updated_at()`: Otomatisasi kolom `updated_at` di semua tabel.
   - `log_booking_status_change()`: Pencatatan histori perubahan status booking secara otomatis ke `booking_status_history`.
   - `handle_royal_bride_entitlement()`: Otomatisasi pencatatan 1 hak sesi gratis (Lamaran/After Wedding) khusus pemesan Paket Royal Bride.
   - `sync_booking_customer()`: Sinkronisasi nomor WhatsApp dan data customer ke tabel `customers`.
   - `check_schedule_conflict()`: Deteksi bentrok jadwal booking confirmed dan blok libur.

3. [`20261118000003_rls_policies.sql`](./migrations/20261118000003_rls_policies.sql)
   - Row-Level Security (RLS) aktif pada seluruh 18 tabel.
   - Proteksi akses publik (hanya bisa membaca paket aktif, portfolio published, dan submit booking).
   - Hak akses berjenjang RBAC untuk Admin dan Super Admin.

4. [`20261118000004_storage_setup.sql`](./migrations/20261118000004_storage_setup.sql)
   - Storage Buckets:
     - `portfolio` (Public)
     - `package-images` (Public)
     - `design-references` (Private)
     - `payment-proofs` (Private)
   - Kebijakan RLS storage objects.

5. [`20261118000005_seed_data.sql`](./migrations/20261118000005_seed_data.sql)
   - 4 Role resmi (`SUPER_ADMIN`, `ADMIN_BOOKING`, `ADMIN_FINANCE`, `ADMIN_CONTENT`).
   - 15 Permission & pemetaannya ke role.
   - 4 Paket resmi:
     - Basic: Rp320.000
     - Luxury: Rp500.000
     - Elegant: Rp750.000
     - Royal Bride: Rp1.000.000
   - Layanan Tambahan (Bridesmaid Rp35k, Telapak Tangan Rp35k, Transportasi Kec. Balaesang, Kab. Donggala, Kota Palu).
   - Pengaturan sistem awal (rekening bank BCA, kontak WhatsApp, dll.).

---

## 2. Cara Eksekusi di Supabase

### Opsi A: Melalui Supabase SQL Editor (Paling Praktis)
1. Buka dashboard proyek Supabase Anda: `https://supabase.com/dashboard/project/<your-project-id>/sql`
2. Buka file [`supabase/schema_full.sql`](./schema_full.sql) (berisi gabungan seluruh migration 01 s/d 05).
3. Salin (*copy*) seluruh isinya, tempel (*paste*) ke SQL Editor, lalu klik tombol **Run**.

### Opsi B: Melalui Supabase CLI
Jika Anda menginstal Supabase CLI:
```bash
supabase db push
```
