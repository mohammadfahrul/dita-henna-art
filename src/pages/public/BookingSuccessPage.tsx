import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { CheckCircle2, MessageCircle, Copy, Home, AlertCircle, Link2, Printer, ImageDown, CalendarPlus } from 'lucide-react';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { createWhatsAppLink } from '@/utils/formatters';
import { openPrintableBookingInvoice } from '@/utils/bookingInvoice';
import { downloadBookingScheduleCard } from '@/utils/bookingCardImage';
import { downloadClientBookingIcs } from '@/utils/calendarIcs';
import { useToast } from '@/context/ToastContext';

const RECENT_CODES_KEY = 'dita_recent_booking_codes';

export const BookingSuccessPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const { success } = useToast();
  const [bookingData, setBookingData] = useState<any>(null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const whatsappNumber = settings.whatsapp_number || DEFAULT_SETTINGS.whatsapp_number;

  useEffect(() => {
    settingsService.getSettings().then(setSettings).catch(() => {});

    let resolved: any = null;
    const saved = sessionStorage.getItem('latest_booking');
    if (saved) {
      try {
        resolved = JSON.parse(saved);
      } catch {
        resolved = null;
      }
    }
    if (!resolved) {
      try {
        const all = JSON.parse(localStorage.getItem('dita_local_bookings') || '[]');
        resolved = all.find((b: any) => b.booking_code === code) || null;
      } catch {
        resolved = null;
      }
    }
    if (resolved) setBookingData(resolved);

    if (code) {
      try {
        const existing = JSON.parse(localStorage.getItem(RECENT_CODES_KEY) || '[]');
        const list = Array.isArray(existing) ? existing : [];
        const entry = {
          booking_code: code,
          customer_name: resolved?.customer_name || '',
          event_date: resolved?.event_date || '',
        };
        const next = [entry, ...list.filter((item: any) => item.booking_code !== code)].slice(0, 5);
        localStorage.setItem(RECENT_CODES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
  }, [code]);

  const copyBookingCode = () => {
    if (code) {
      navigator.clipboard.writeText(code);
      success('Kode booking berhasil disalin!');
    }
  };

  const copyStatusLink = () => {
    if (!code) return;
    const url = `${window.location.origin}/booking/status?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    success('Link halaman status booking berhasil disalin!');
  };

  const customerName = bookingData?.customer_name || 'Pelanggan';
  const packageName = bookingData?.package_name_snapshot || 'Paket Henna';
  const eventDate = bookingData?.event_date || '-';

  const waMessage = `Halo, saya telah mengirim permintaan booking Dita Henna Art.\n\nKode Booking: ${code}\nNama: ${customerName}\nPaket: ${packageName}\nTanggal Acara: ${eventDate}\n\nMohon informasi mengenai status permintaan booking saya.`;
  const waLink = createWhatsAppLink(whatsappNumber, waMessage);

  return (
    <div className="max-w-2xl mx-auto px-3.5 sm:px-4 py-8 sm:py-12 pb-24 space-y-6 sm:space-y-8">
      {/* Success Card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="card-luxury p-5 sm:p-10 rounded-3xl border border-champagne-300 text-center space-y-5 sm:space-y-6"
      >
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-soft">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="badge-gold">Permintaan Terkirim</span>
          <h1 className="font-serif text-3xl font-medium text-taupe-900">
            Terima Kasih, {customerName}!
          </h1>
          <p className="text-sm text-taupe-600 font-light max-w-md mx-auto">
            Permintaan booking Anda telah kami terima dan berstatus <strong className="text-gold-600 font-semibold">SUBMITTED (Menunggu Peninjauan)</strong>.
          </p>
        </div>

        {/* Booking Code Box */}
        <div className="bg-gradient-to-b from-ivory-100 to-champagne-100/50 p-4 sm:p-6 rounded-2xl border border-champagne-300 space-y-3.5">
          <span className="text-[11px] uppercase tracking-widest text-taupe-400 font-semibold block">
            Kode Booking Unik Anda:
          </span>
          <div className="flex items-center justify-center gap-2.5">
            <span className="font-mono text-xl sm:text-3xl font-bold tracking-wider text-taupe-900">
              {code}
            </span>
            <button
              onClick={copyBookingCode}
              className="p-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 hover:bg-champagne-50 text-taupe-700 transition-colors shadow-sm"
              title="Salin Kode Booking"
            >
              <Copy className="w-4 h-4 text-gold-600" />
            </button>
          </div>
          <div className={bookingData ? 'grid grid-cols-2 gap-2.5 pt-1 w-full' : 'flex justify-center pt-1'}>
            <button
              type="button"
              onClick={copyStatusLink}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 hover:bg-champagne-50/60 text-[11px] sm:text-xs font-medium text-taupe-800 inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
            >
              <Link2 className="w-3.5 h-3.5 text-gold-600 shrink-0" />
              <span className="truncate">Salin Link Status</span>
            </button>
            {bookingData && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await downloadBookingScheduleCard(bookingData, settings);
                    if (ok) success('Kartu jadwal berhasil diunduh sebagai gambar PNG.');
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-gold-50/90 border border-gold-300 hover:bg-gold-100 text-[11px] sm:text-xs font-semibold text-taupe-900 inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <ImageDown className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                  <span className="truncate">Simpan Kartu</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPrintableBookingInvoice(bookingData, settings)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 hover:bg-champagne-50/60 text-[11px] sm:text-xs font-medium text-taupe-800 inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                  <span className="truncate">Cetak / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ok = downloadClientBookingIcs(bookingData, settings);
                    if (ok) success('Jadwal disiapkan untuk disimpan ke Kalender HP Anda.');
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 hover:bg-champagne-50/60 text-[11px] sm:text-xs font-medium text-taupe-800 inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                  <span className="truncate">Kalender HP</span>
                </button>
              </>
            )}
          </div>
          <p className="text-[11px] text-taupe-500 leading-relaxed pt-0.5">
            Simpan kode atau link status untuk memantau persetujuan admin sewaktu-waktu.
          </p>
        </div>

        {/* Reminder note */}
        <div className="p-4 rounded-2xl bg-champagne-100/70 border border-gold-300/70 text-left flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-gold-600 shrink-0 mt-0.5" />
          <div className="text-xs text-taupe-700 leading-relaxed font-light">
            <strong className="font-semibold block text-taupe-900 mb-0.5">Penting: Jangan Transfer DP Sekarang</strong>
            Admin kami akan meninjau jadwal dan ketersediaan slot terlebih dahulu. Anda hanya akan diminta mentransfer DP sesuai kesepakatan setelah admin mengubah status booking menjadi <strong className="text-gold-700 font-semibold">APPROVED</strong>.
          </div>
        </div>

        {/* WhatsApp Action Button */}
        <div className="space-y-3 pt-2">
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="w-full btn-gold text-sm py-4 flex items-center justify-center gap-2.5 shadow-gold-glow"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Konfirmasi Permintaan via WhatsApp</span>
          </a>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to={`/booking/status?code=${code}`}
              className="btn-secondary w-full sm:w-auto text-xs py-2.5 px-5"
            >
              Cek Status Booking
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto text-xs py-2.5 px-5 text-taupe-600 hover:text-gold-600 flex items-center justify-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
