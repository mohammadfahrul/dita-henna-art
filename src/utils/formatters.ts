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
 * Format an Indonesian WhatsApp number cleanly for public display, e.g.:
 * "0857-9660-3940 (+62 857-9660-3940)"
 */
export function formatDisplayWhatsApp(rawPhone: string | undefined): string {
  const digits = formatWhatsAppNumber(rawPhone || '085796603940');
  if (!digits.startsWith('62')) return rawPhone || digits;

  const localDigits = '0' + digits.slice(2);
  const intlBody = digits.slice(2);

  const chunkNumber = (num: string): string => {
    if (num.length >= 10 && num.length <= 13) {
      const p1 = num.slice(0, 4);
      const p2 = num.slice(4, 8);
      const p3 = num.slice(8);
      return `${p1}-${p2}-${p3}`;
    }
    return num;
  };

  const formattedLocal = chunkNumber(localDigits);
  const formattedIntlBody =
    intlBody.length >= 9 && intlBody.length <= 12
      ? `${intlBody.slice(0, 3)}-${intlBody.slice(3, 7)}-${intlBody.slice(7)}`
      : intlBody;

  return `${formattedLocal} (+62 ${formattedIntlBody})`;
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
 * Format a slug/username segment into a clean human-readable account name.
 * e.g. "dita.henna.art" -> "Dita Henna Art"
 */
function formatReadableSocialName(raw: string): string {
  const cleaned = decodeURIComponent(raw)
    .replace(/^@/, '')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Parse a social media URL or handle into a clickable URL and clean account display name.
 * Supports:
 * - Custom label syntax: "Dita Henna Art | https://www.facebook.com/share/..."
 * - Instagram URLs / handles: "@dita.henna"
 * - Facebook URLs (including /share/, /people/Name/id, profile.php, slug URLs)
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

  // Support optional "Display Name | URL" syntax
  if (input.includes('|')) {
    const [customLabelRaw, customUrlRaw] = input.split('|').map((s) => s.trim());
    if (customUrlRaw) {
      const parsedUrl = /^https?:\/\//i.test(customUrlRaw) ? customUrlRaw : `https://${customUrlRaw}`;
      const displayName =
        platform === 'instagram'
          ? customLabelRaw.startsWith('@')
            ? customLabelRaw
            : `@${customLabelRaw}`
          : customLabelRaw || defaultHandle;
      return { url: parsedUrl, displayName };
    }
  }

  const looksLikeUrl =
    /^https?:\/\//i.test(input) ||
    /^((www|m)\.)?(instagram\.com|instagr\.am|facebook\.com|fb\.com)\//i.test(input);

  if (looksLikeUrl) {
    const fullUrl = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    try {
      const parsed = new URL(fullUrl);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);

      if (platform === 'instagram') {
        let accountName = segments[0] || '';
        if (['share', 'p', 'reel', 'reels', 'stories'].includes(accountName.toLowerCase())) {
          accountName = '';
        }
        const decoded = accountName ? decodeURIComponent(accountName).replace(/^@/, '') : '';
        return {
          url: fullUrl,
          displayName: decoded ? `@${decoded}` : `@${defaultHandle}`,
        };
      }

      // Facebook URL handling
      const firstSeg = (segments[0] || '').toLowerCase();
      let fbDisplayName = defaultHandle;

      if (firstSeg === 'people' && segments[1]) {
        // e.g. /people/Dita-Henna-Art/100083...
        fbDisplayName = formatReadableSocialName(segments[1]) || defaultHandle;
      } else if (['share', 'p', 'profile.php', 'groups', 'photo', 'watch', 'reel'].includes(firstSeg)) {
        // Share links or numeric profile.php links don't contain a clean username slug
        fbDisplayName = defaultHandle;
      } else if (segments[0]) {
        // e.g. /dita.henna.art or /DitaHennaArt
        const candidate = segments[0];
        const isNumericId = /^\d+$/.test(candidate);
        fbDisplayName = isNumericId
          ? defaultHandle
          : formatReadableSocialName(candidate) || defaultHandle;
      }

      return { url: fullUrl, displayName: fbDisplayName };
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
