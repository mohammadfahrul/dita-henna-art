import { SystemSettings } from '@/services/settingsService';
import { formatRupiah, formatWhatsAppNumber } from '@/utils/formatters';
import { buildGoogleMapsUrl } from '@/utils/geo';

function escapeIcsText(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toUtcIcsTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Parse YYYY-MM-DD and HH:mm in WITA (+08:00) into start & end Date objects.
 */
function parseWitaEventDates(
  eventDate?: string,
  eventTime?: string,
  durationHours = 2
): { start: Date; end: Date } | null {
  const cleanDate = (eventDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;

  const timeMatch = (eventTime || '08:00').trim().match(/^(\d{1,2}):(\d{2})/);
  const hh = timeMatch ? String(Math.min(23, Number(timeMatch[1]))).padStart(2, '0') : '08';
  const mm = timeMatch ? String(Math.min(59, Number(timeMatch[2]))).padStart(2, '0') : '00';

  const start = new Date(`${cleanDate}T${hh}:${mm}:00+08:00`);
  if (Number.isNaN(start.getTime())) return null;

  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  return { start, end };
}

function buildGoogleCalendarUrl(params: {
  title: string;
  location: string;
  description: string;
  start: Date;
  end: Date;
}): string {
  const dates = `${toUtcIcsTimestamp(params.start)}/${toUtcIcsTimestamp(params.end)}`;
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', params.title);
  url.searchParams.set('dates', dates);
  url.searchParams.set('location', params.location);
  url.searchParams.set('details', params.description);
  url.searchParams.set('ctz', 'Asia/Makassar');
  return url.toString();
}

function saveToDeviceCalendar(filename: string, params: BuildIcsParams): boolean {
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (typeof navigator !== 'undefined' &&
        navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);

    // 1. Android: buka Google Calendar template langsung agar tidak nyasar ke WPS / error .ics
    if (isAndroid) {
      const gcalUrl = buildGoogleCalendarUrl({
        title: params.title,
        location: params.location,
        description: params.description,
        start: params.start,
        end: params.end,
      });
      const win = window.open(gcalUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        window.location.href = gcalUrl;
      }
      return true;
    }

    const icsContent = buildIcsContent(params);

    // 2. iOS Safari: navigasi ke data:text/calendar langsung membuka popup Apple Calendar
    if (isIos) {
      window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`;
      return true;
    }

    // 3. Desktop: unduh file .ics
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch (err) {
    console.error('Failed to open/download calendar event:', err);
    return false;
  }
}

interface BuildIcsParams {
  uid: string;
  title: string;
  location: string;
  description: string;
  alarmDescription: string;
  start: Date;
  end: Date;
}

function buildIcsContent(params: BuildIcsParams): string {
  const now = toUtcIcsTimestamp(new Date());
  const dtStart = toUtcIcsTimestamp(params.start);
  const dtEnd = toUtcIcsTimestamp(params.end);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dita Henna Art//Booking Calendar//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(params.uid)}`,
    `DTSTAMP:${now}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(params.title)}`,
    `LOCATION:${escapeIcsText(params.location)}`,
    `DESCRIPTION:${escapeIcsText(params.description)}`,
    'STATUS:CONFIRMED',
    // Pengingat H-1 saja sesuai preferensi studio
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    `DESCRIPTION:${escapeIcsText(params.alarmDescription)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

/**
 * Download .ics calendar event for Customer (Android & iOS native calendar).
 */
export function downloadClientBookingIcs(
  booking: any,
  settings?: Partial<SystemSettings>
): boolean {
  const range = parseWitaEventDates(booking?.event_date, booking?.event_time, 2);
  if (!range) return false;

  const code = booking.booking_code || 'BOOKING';
  const pkgName = booking.package_name_snapshot || 'Paket Henna';
  const waAdmin = formatWhatsAppNumber(settings?.whatsapp_number || '085796603940');
  const locationParts = [booking.event_address, booking.event_city].filter(Boolean);
  const location = locationParts.join(', ') || settings?.operational_area || 'Lokasi Acara';

  const descLines = [
    `Kode Booking: ${code}`,
    `Paket: ${pkgName}`,
    `Waktu: ${booking.event_time || '08:00'} WITA`,
    `Jenis Acara: ${booking.event_type || 'Acara Spesial'}`,
    `WhatsApp Admin Dita Henna Art: +${waAdmin}`,
    '',
    'Persiapan: Pastikan tangan dalam keadaan bersih dan bebas lotion sebelum pemasangan henna.',
  ];

  return saveToDeviceCalendar(`Jadwal-Henna-${code}.ics`, {
    uid: `client-${code}@ditahennaart`,
    title: `Sesi Henna — Dita Henna Art (${pkgName})`,
    location,
    description: descLines.join('\n'),
    alarmDescription: `Pengingat H-1: Besok jadwal sesi henna ${pkgName} (${code}) pukul ${booking.event_time || '08:00'} WITA.`,
    start: range.start,
    end: range.end,
  });
}

/**
 * Download .ics calendar event for Admin (Android & iOS native calendar).
 */
export function downloadAdminBookingIcs(booking: any): boolean {
  const range = parseWitaEventDates(booking?.event_date, booking?.event_time, 2);
  if (!range) return false;

  const code = booking.booking_code || 'BOOKING';
  const pkgName = booking.package_name_snapshot || 'Paket Henna';
  const customerName = booking.customer_name || 'Klien';
  const locationParts = [booking.event_address, booking.event_city].filter(Boolean);
  const location = locationParts.join(', ') || 'Lokasi Acara';

  const mapsUrl =
    booking.event_latitude && booking.event_longitude
      ? buildGoogleMapsUrl(Number(booking.event_latitude), Number(booking.event_longitude))
      : '';

  const addons: string[] = Array.isArray(booking.booking_addons)
    ? booking.booking_addons.map((a: any) => `${a.service_name} (${a.quantity}x)`)
    : [];

  const totalAmount = Number(booking.total_amount || 0);
  const depositAmount = Number(booking.deposit_amount || 0);
  const remainingAmount =
    booking.remaining_amount !== undefined && booking.remaining_amount !== null
      ? Number(booking.remaining_amount)
      : Math.max(0, totalAmount - depositAmount);

  const descLines = [
    `Kode Booking: ${code}`,
    `Klien: ${customerName}`,
    `WhatsApp Klien: ${booking.customer_whatsapp || '-'}`,
    `Paket: ${pkgName}`,
    `Waktu: ${booking.event_time || '08:00'} WITA (${booking.event_type || '-'})`,
    addons.length > 0 ? `Layanan Tambahan: ${addons.join(', ')}` : '',
    `Total: ${formatRupiah(totalAmount)} | DP: ${formatRupiah(depositAmount)} | Sisa: ${formatRupiah(remainingAmount)}`,
    booking.design_notes ? `Catatan Desain: ${booking.design_notes}` : '',
    mapsUrl ? `Google Maps Lokasi: ${mapsUrl}` : '',
  ].filter(Boolean);

  return saveToDeviceCalendar(`Admin-Jadwal-${code}.ics`, {
    uid: `admin-${code}@ditahennaart`,
    title: `[Henna] ${customerName} — ${pkgName} (${code})`,
    location,
    description: descLines.join('\n'),
    alarmDescription: `Pengingat H-1 Tugas Henna: ${customerName} (${pkgName}) besok pukul ${booking.event_time || '08:00'} WITA.`,
    start: range.start,
    end: range.end,
  });
}
