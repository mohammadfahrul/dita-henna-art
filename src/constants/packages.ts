import { Package, AdditionalService } from '@/types/database.types';
import { formatRupiah } from '@/utils/formatters';

export const INITIAL_PACKAGES: Package[] = [
  {
    id: 'pkg-basic-01',
    slug: 'basic',
    name: 'PACKAGE 01 — BASIC',
    tagline: 'Simpel & Elegan untuk Momen Spesial',
    price: 320000,
    description: 'Pilihan tepat untuk tampilan henna yang anggun, minimalis, dan elegan dengan kenyamanan maksimal.',
    image_url: 'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=800&q=80',
    is_active: true,
    sort_order: 1,
    features: [
      'Henna untuk kedua tangan',
      'Area desain sampai pergelangan tangan',
      'Desain simpel dan elegan',
      'Termasuk satu pasang Press On Nails',
      'Press On Nails dipinjamkan & dikembalikan setelah acara',
    ],
  },
  {
    id: 'pkg-luxury-02',
    slug: 'luxury',
    name: 'PACKAGE 02 — LUXURY',
    tagline: 'Detail Mewah untuk Penampilan Paripurna',
    price: 500000,
    description: 'Sentuhan detail henna tangan dan kaki yang lebih padat dan mewah untuk memancarkan aura pengantin.',
    image_url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
    is_active: true,
    sort_order: 2,
    features: [
      'Henna tangan (kedua tangan)',
      'Henna kaki (kedua kaki)',
      'Desain lebih detail dan mewah',
      'Menggunakan henna berkualitas tinggi',
      'Termasuk satu pasang Press On Nails',
      'Press On Nails dipinjamkan & dikembalikan setelah acara',
    ],
  },
  {
    id: 'pkg-elegant-03',
    slug: 'elegant',
    name: 'PACKAGE 03 — ELEGANT',
    tagline: 'Eksklusif Custom Sesuai Referensi Impian',
    price: 750000,
    description: 'Bebas konsultasi dan custom desain tanpa batas kerumitan berdasarkan referensi impian calon pengantin.',
    image_url: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80',
    is_active: true,
    sort_order: 3,
    features: [
      'Henna tangan (kedua tangan)',
      'Henna kaki (kedua kaki)',
      'Desain eksklusif sesuai keinginan client',
      'Client bebas mengirimkan referensi desain',
      'Tidak ada batas kompleksitas desain berdasarkan referensi',
      'Pilihan warna: Maroon, White, Gold, dan Latte',
      'Menggunakan henna berkualitas premium',
      'Termasuk satu pasang Press On Nails (dikembalikan setelah acara)',
      'Konsultasi desain gratis sebelum pemesanan',
    ],
  },
  {
    id: 'pkg-royal-04',
    slug: 'royal-bride',
    name: 'PACKAGE 04 — ROYAL BRIDE',
    tagline: 'Kemewahan Tertinggi & Free Sesi Tambahan',
    price: 1000000,
    description: 'Paket terlengkap dengan jangkauan setengah lengan, formula premium, dan hak istimewa 1 sesi gratis untuk Lamaran atau After Wedding.',
    image_url: 'https://images.unsplash.com/photo-1582738411706-bfc8e691d1c2?auto=format&fit=crop&w=800&q=80',
    is_active: true,
    sort_order: 4,
    features: [
      'Henna kedua tangan sampai setengah lengan',
      'Henna kaki (kedua kaki)',
      'Desain mewah, glamor, dan elegan',
      'Request desain berdasarkan referensi client tanpa batas',
      'Pilihan warna: Maroon, White, Gold, dan Latte',
      'Menggunakan henna kualitas premium',
      'Free satu sesi henna untuk Lamaran ATAU After Wedding',
      'Sesi gratis mencakup kedua tangan tanpa batas kedaluwarsa (1x pakai)',
      'Free satu pasang Press On Nails',
    ],
  },
];

export const INITIAL_ADDITIONAL_SERVICES: AdditionalService[] = [
  {
    id: 'addon-bridesmaid',
    name: 'Henna Bridesmaid / Keluarga',
    code: 'BRIDESMAID',
    unit: 'tangan',
    price_per_unit: 35000,
    description: 'Henna simpel dan cantik untuk sahabat atau anggota keluarga terdekat.',
    is_active: true,
  },
  {
    id: 'addon-palm',
    name: 'Henna Telapak Tangan',
    code: 'PALM_HENNA',
    unit: 'tangan',
    price_per_unit: 35000,
    description: 'Ukiran henna halus pada sisi telapak tangan untuk melengkapi keindahan foto bridal.',
    is_active: true,
  },
  {
    id: 'addon-transport',
    name: 'Biaya Transportasi',
    code: 'TRANSPORT',
    unit: 'lokasi',
    price_per_unit: 0,
    description: 'Biaya menyesuaikan lokasi acara dan akan dihitung oleh admin setelah verifikasi alamat.',
    is_active: true,
  },
];

export interface BookingTermsSettings {
  min_booking_days_notice?: number;
  max_reschedule_days_notice?: number;
  press_on_nails_penalty?: number;
}

export function getBookingTerms(settings?: BookingTermsSettings) {
  const minDays = settings?.min_booking_days_notice ?? 7;
  const maxRescheduleDays = settings?.max_reschedule_days_notice ?? 4;
  const penaltyAmount = settings?.press_on_nails_penalty ?? 50000;

  return [
    {
      id: 1,
      title: 'Waktu Pemesanan',
      text: `Booking wajib diajukan minimal ${minDays} hari (H-${minDays}) sebelum tanggal acara.`,
    },
    {
      id: 2,
      title: 'Persetujuan Admin (Manual Approval)',
      text: 'Pengajuan booking berstatus "Request" dan menunggu peninjauan jadwal serta konfirmasi admin sebelum resmi diterima.',
    },
    {
      id: 3,
      title: 'Down Payment (DP)',
      text: 'DP sebesar 50% HANYA dihitung dari harga paket utama. Biaya tambahan & transport dihitung terpisah dan dilunasi kemudian.',
    },
    {
      id: 4,
      title: 'Kebijakan Pembatalan',
      text: 'DP yang telah dibayarkan bersifat non-refundable (tidak dapat dikembalikan). Jika acara dibayarkan lalu dibatalkan oleh pihak client, DP dinyatakan hangus.',
    },
    {
      id: 5,
      title: 'Perubahan Jadwal (Reschedule)',
      text: `Pengajuan reschedule maksimal H-${maxRescheduleDays} sebelum acara dan bergantung pada ketersediaan jadwal tim Dita Henna Art serta persetujuan admin.`,
    },
    {
      id: 6,
      title: 'Press On Nails & Jaminan',
      text: `Press On Nails wajib dikembalikan setelah acara selesai. Denda kehilangan atau kerusakan sebesar ${formatRupiah(penaltyAmount)} (baik sebagian maupun satu set).`,
    },
    {
      id: 7,
      title: 'Fasilitas Free Sesi Royal Bride',
      text: 'Khusus paket Royal Bride, client berhak memilih 1 sesi gratis (Lamaran ATAU After Wedding) yang berlaku 1x seumur hidup tanpa masa kedaluwarsa.',
    },
  ];
}

export const BOOKING_TERMS = getBookingTerms();
