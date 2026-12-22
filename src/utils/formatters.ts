/**
 * Formatter and utility functions for Dita Henna Art
 * Timezone: Asia/Makassar (WITA, UTC+8)
 */

export const TIMEZONE = 'Asia/Makassar';

/**
 * Format number to Indonesian Rupiah standard (e.g., Rp320.000, Rp1.000.000)
 */
export function formatRupiah(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return 'Rp0';
  }
  const formatted = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp${formatted}`;
}

/**
 * Format numeric string/number with thousand dots for currency inputs (e.g., 300000 -> "300.000")
 */
export function formatThousandInput(value: string | number | null | undefined): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.replace(/^0+(?=\d)/, '');
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Extract numeric value from formatted currency input (e.g., "300.000" -> 300000)
 */
export function parseCurrencyDigits(value: string | number | null | undefined): number {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

/**
 * Format date to Indonesian localized standard
 * e.g., "Sabtu, 25 November 2026"
 */
export function formatIndonesianDate(
  dateInput: string | Date | null | undefined,
  options?: { includeDay?: boolean; includeTime?: boolean }
): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '-';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(options?.includeDay ? { weekday: 'long' } : {}),
    ...(options?.includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  };

  return new Intl.DateTimeFormat('id-ID', defaultOptions).format(date);
}

/**
 * Calculate deposit (DP) = 50% of main package price only
 * Important rule: Additional services & transport are NEVER included in deposit calculation
 */
export function calculateDeposit(packagePrice: number): number {
  return Math.round(packagePrice * 0.5);
}

/**
 * Calculate difference in days between two dates
 */
export function getDaysDifference(targetDate: string | Date, baseDate: Date = new Date()): number {
  const target = new Date(targetDate);
  const base = new Date(baseDate);
  // Reset hours to compare calendar days
  target.setHours(0, 0, 0, 0);
  base.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - base.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Clean phone number to WhatsApp international format (e.g. 08123... -> 628123...)
 */
export function formatWhatsAppNumber(phone: string): string {
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  } else if (!cleaned.startsWith('62')) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

/**
 * Build WhatsApp click-to-chat URL with prefilled text
 */
export function createWhatsAppLink(phoneNumber: string, message: string): string {
  const targetNumber = formatWhatsAppNumber(phoneNumber);
  return `https://wa.me/${targetNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Build status-specific professional WhatsApp confirmation/follow-up message for a client booking.
 */
export function buildBookingWhatsAppMessage(
  booking: {
    booking_code: string;
    customer_name: string;
    package_name_snapshot: string;
    event_date: string;
    event_time?: string;
    deposit_amount: number;
    remaining_amount?: number;
    status: string;
  },
  settings: {
    bank_name: string;
    bank_account_number: string;
    bank_account_holder: string;
  },
  originUrl?: string
): string {
  const baseUrl = originUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const statusUrl = baseUrl ? `${baseUrl}/booking/status?code=${booking.booking_code}` : '';
  const formattedDate = formatIndonesianDate(booking.event_date);

  switch (booking.status) {
    case 'APPROVED':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Kabar baik! Permintaan booking Anda di *Dita Henna Art* telah *DISETUJUI*:\n` +
        `• Kode Booking: ${booking.booking_code}\n` +
        `• Paket: ${booking.package_name_snapshot}\n` +
        `• Tanggal Acara: ${formattedDate}${booking.event_time ? ` (${booking.event_time} WITA)` : ''}\n\n` +
        `Untuk mengunci jadwal resmi, silakan lakukan pembayaran *Down Payment (DP)* sesuai kesepakatan ke rekening:\n` +
        `• Bank: ${settings.bank_name}\n` +
        `• No. Rekening: ${settings.bank_account_number}\n` +
        `• Atas Nama: ${settings.bank_account_holder}\n\n` +
        (statusUrl ? `Setelah transfer, silakan unggah bukti pembayarannya melalui link berikut:\n${statusUrl}\n\n` : '') +
        `Terima kasih Kak!`
      );
    case 'DP_VERIFICATION':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Bukti transfer DP untuk kode booking *${booking.booking_code}* sudah kami terima dan sedang dalam proses verifikasi mutasi bank.\n` +
        `Kami akan segera mengabarkan kembali setelah status resmi terkonfirmasi. Terima kasih Kak!`
      );
    case 'CONFIRMED':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Pembayaran DP Anda telah *TERVERIFIKASI*. Jadwal acara Anda bersama *Dita Henna Art* kini resmi *TERKONFIRMASI*:\n` +
        `• Kode Booking: ${booking.booking_code}\n` +
        `• Paket: ${booking.package_name_snapshot}\n` +
        `• Tanggal: ${formattedDate}${booking.event_time ? ` (${booking.event_time} WITA)` : ''}\n` +
        (booking.remaining_amount !== undefined
          ? `• Sisa Pelunasan saat Acara: ${formatRupiah(booking.remaining_amount)}\n`
          : '') +
        (statusUrl ? `\nSimpan bukti reservasi Anda di:\n${statusUrl}\n` : '') +
        `\nSampai jumpa di hari bahagia Anda Kak!`
      );
    case 'RESCHEDULE_REQUESTED':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Pengajuan perubahan jadwal untuk booking *${booking.booking_code}* telah kami terima dan sedang kami cek ketersediaannya. Kami akan segera memberi kabar kembali.`
      );
    case 'COMPLETED':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Terima kasih telah mempercayakan momen spesial Anda kepada *Dita Henna Art* (${booking.booking_code}).\n` +
        (statusUrl ? `Jika berkenan, Kakak dapat menuliskan ulasan singkat melalui link berikut:\n${statusUrl}\n\n` : '') +
        `Semoga selalu berbahagia!`
      );
    case 'REJECTED':
    case 'CANCELLED':
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Kami menginformasikan pembaruan status untuk kode booking *${booking.booking_code}* (${booking.status}). ` +
        `Jika ada hal yang ingin didiskusikan lebih lanjut, silakan balas pesan ini ya Kak.`
      );
    default:
      return (
        `Halo Kak ${booking.customer_name},\n\n` +
        `Kami dari *Dita Henna Art* mengonfirmasi pesanan Anda:\n` +
        `• Kode Booking: ${booking.booking_code}\n` +
        `• Paket: ${booking.package_name_snapshot}\n` +
        `• Tanggal Acara: ${formattedDate}\n` +
        (statusUrl ? `\nCek status terbaru di: ${statusUrl}` : '')
      );
  }
}

/**
 * Compute CSS style for image framing (zoom, horizontal pan, vertical pan)
 */
export function getImageFrameStyle(frame?: { zoom?: number; posX?: number; posY?: number }): {
  objectPosition: string;
  transform: string;
  transformOrigin: string;
} {
  const zoom = frame?.zoom ?? 100;
  const posX = frame?.posX ?? 50;
  const posY = frame?.posY ?? 50;
  return {
    objectPosition: `${posX}% ${posY}%`,
    transform: `scale(${zoom / 100})`,
    transformOrigin: `${posX}% ${posY}%`,
  };
}

/**
 * Parse a social media URL or handle into a clickable URL and clean account display name.
 * e.g. "https://www.instagram.com/dita.henna/?igsh=..." -> { url: "...", displayName: "@dita.henna" }
 */
export function parseSocialLink(
  rawInput: string | undefined,
  platform: 'instagram' | 'facebook'
): { url: string; displayName: string } {
  const input = (rawInput || '').trim();
  const defaultHandle = platform === 'instagram' ? 'dita.henna' : 'Dita Henna Art';

  if (!input) {
    return platform === 'instagram'
      ? { url: `https://instagram.com/${defaultHandle}`, displayName: `@${defaultHandle}` }
      : { url: `https://facebook.com/${encodeURIComponent(defaultHandle)}`, displayName: defaultHandle };
  }

  const looksLikeUrl =
    /^https?:\/\//i.test(input) ||
    /^(www\.)?(instagram\.com|instagr\.am|facebook\.com|fb\.com)\//i.test(input);

  if (looksLikeUrl) {
    const fullUrl = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    try {
      const parsed = new URL(fullUrl);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);

      let accountName = segments[0] || '';
      if (accountName === 'share' || accountName === 'p' || accountName === 'profile.php') {
        accountName = segments[1] || (platform === 'instagram' ? defaultHandle : 'Facebook');
      }

      const decoded = decodeURIComponent(accountName).replace(/^@/, '');
      const displayName =
        platform === 'instagram'
          ? decoded
            ? `@${decoded}`
            : `@${defaultHandle}`
          : decoded || defaultHandle;

      return { url: fullUrl, displayName };
    } catch {
      // Fallback if malformed URL
    }
  }

  const cleanHandle = input.replace(/^@/, '');
  if (platform === 'instagram') {
    return {
      url: `https://instagram.com/${cleanHandle}`,
      displayName: `@${cleanHandle}`,
    };
  }

  return {
    url: `https://facebook.com/${encodeURIComponent(cleanHandle)}`,
    displayName: cleanHandle,
  };
}
