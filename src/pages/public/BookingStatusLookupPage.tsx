import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Search, ShieldCheck, CheckCircle2, Clock, AlertCircle, Calendar, CalendarPlus, Upload, MessageCircle, Loader2, Star, PenLine, Printer, CalendarClock, X, History, Copy, Check, CreditCard, ImageDown } from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { reviewService } from '@/services/reviewService';
import { ReviewFormModal } from '@/components/common/ReviewFormModal';
import { formatRupiah, createWhatsAppLink, getDaysDifference, formatIndonesianDate, formatThousandInput, parseCurrencyDigits } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';
import { processImageFile, isSupportedImageFile } from '@/utils/imageUpload';
import { openPrintableBookingInvoice } from '@/utils/bookingInvoice';
import { downloadBookingScheduleCard } from '@/utils/bookingCardImage';
import { downloadClientBookingIcs } from '@/utils/calendarIcs';
import { PublicAvailabilityCalendar } from '@/components/common/PublicAvailabilityCalendar';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';

const RECENT_CODES_KEY = 'dita_recent_booking_codes';

export const BookingStatusLookupPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [lookupMode, setLookupMode] = useState<'code' | 'recovery'>('code');
  const [searchCode, setSearchCode] = useState(searchParams.get('code') || '');
  const [recoveryWa, setRecoveryWa] = useState('');
  const [recoveryDate, setRecoveryDate] = useState('');
  const [recentCodes, setRecentCodes] = useState<Array<{ booking_code: string; customer_name?: string; event_date?: string }>>([]);
  const [booking, setBooking] = useState<any | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('08:00');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleWhatsappLast4, setRescheduleWhatsappLast4] = useState('');
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);
  const [pendingProofPreview, setPendingProofPreview] = useState<string | null>(null);
  const [pendingProofFileName, setPendingProofFileName] = useState<string>('');
  const [pendingProofNotes, setPendingProofNotes] = useState<string>('');
  const [dpAmountInput, setDpAmountInput] = useState<string>('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [isPreparingProof, setIsPreparingProof] = useState(false);
  const [isSubmittingProof, setIsSubmittingProof] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const { success, error } = useToast();

  useEffect(() => {
    settingsService.getSettings().then(setSettings);

    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_CODES_KEY) || '[]');
      if (Array.isArray(saved)) setRecentCodes(saved);
    } catch {
      // ignore
    }

    const queryCode = searchParams.get('code');
    if (queryCode) {
      setSearchCode(queryCode);
      lookupBooking(queryCode);
    }
  }, [searchParams]);

  // Auto-refresh booking status when client returns to the tab
  useEffect(() => {
    const code = booking?.booking_code;
    if (!code) return;
    const onFocus = () => {
      bookingService.getBookingByCode(code).then((fresh) => {
        if (fresh) setBooking(fresh);
      }).catch(() => { });
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [booking?.booking_code]);

  const rememberRecentBooking = (found: any) => {
    if (!found?.booking_code) return;
    try {
      const existing = JSON.parse(localStorage.getItem(RECENT_CODES_KEY) || '[]');
      const list = Array.isArray(existing) ? existing : [];
      const entry = {
        booking_code: found.booking_code,
        customer_name: found.customer_name || '',
        event_date: found.event_date || '',
      };
      const next = [entry, ...list.filter((item: any) => item.booking_code !== found.booking_code)].slice(0, 5);
      localStorage.setItem(RECENT_CODES_KEY, JSON.stringify(next));
      setRecentCodes(next);
    } catch {
      // ignore
    }
  };

  const lookupBooking = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;

    setIsSearching(true);
    setNotFound(false);
    try {
      const found = await bookingService.getBookingByCode(clean);
      if (found) {
        setBooking(found);
        setNotFound(false);
        rememberRecentBooking(found);
        const reviewed = await reviewService.hasReviewedBooking(found.booking_code);
        setHasReviewed(reviewed);
      } else {
        setBooking(null);
        setNotFound(true);
      }
    } catch {
      setBooking(null);
      setNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    lookupBooking(searchCode);
  };

  const handleRecoverySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryWa.trim() || !recoveryDate) {
      error('Masukkan nomor WhatsApp dan tanggal acara Anda.');
      return;
    }

    setIsSearching(true);
    setNotFound(false);
    try {
      const found = await bookingService.findBookingByWhatsAppAndDate(recoveryWa, recoveryDate);
      if (found) {
        setBooking(found);
        setSearchCode(found.booking_code);
        setNotFound(false);
        rememberRecentBooking(found);
        const reviewed = await reviewService.hasReviewedBooking(found.booking_code);
        setHasReviewed(reviewed);
        success(`Kode booking ditemukan: ${found.booking_code}`);
      } else {
        setBooking(null);
        setNotFound(true);
      }
    } catch {
      setBooking(null);
      setNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSupportedImageFile(file)) {
      error('Mohon pilih file gambar bukti transfer (JPG, PNG, WEBP, atau HEIC).');
      e.target.value = '';
      return;
    }

    setIsPreparingProof(true);
    try {
      const proofUrl = await processImageFile(file, { maxBytes: 300 * 1024 });
      setPendingProofPreview(proofUrl);
      setPendingProofFileName(file.name);
    } catch (err: any) {
      error(err.message || 'Gagal memproses foto bukti transfer.');
    } finally {
      setIsPreparingProof(false);
      e.target.value = '';
    }
  };

  const handleCancelPendingProof = () => {
    setPendingProofPreview(null);
    setPendingProofFileName('');
    setPendingProofNotes('');
  };

  const handleCopyBankAccount = async () => {
    const accNum = (settings.bank_account_number || '').trim();
    if (!accNum) return;
    try {
      await navigator.clipboard.writeText(accNum);
      setCopiedAccount(true);
      success('Nomor rekening berhasil disalin.');
      window.setTimeout(() => setCopiedAccount(false), 2500);
    } catch {
      error('Gagal menyalin nomor rekening. Silakan salin manual.');
    }
  };

  const handleConfirmUploadProof = async () => {
    if (!booking || !pendingProofPreview) return;
    const numericAmount = Number(String(dpAmountInput || '').replace(/\D/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount < 10000) {
      error('Masukkan nominal DP yang ditransfer (minimal Rp 10.000).');
      return;
    }

    setIsSubmittingProof(true);
    try {
      await paymentService.recordPayment({
        booking_id: booking.id || booking.booking_code,
        booking_code: booking.booking_code,
        amount: numericAmount,
        payment_method: 'BANK_TRANSFER',
        proof_file_url: pendingProofPreview,
        notes: pendingProofNotes.trim()
          ? `Transfer DP ${formatRupiah(numericAmount)} via Website (${pendingProofNotes.trim()})`
          : `Transfer DP ${formatRupiah(numericAmount)} via Website`,
      });

      await bookingService.updateStatus(
        booking.id || booking.booking_code,
        'DP_VERIFICATION',
        `Client telah mengunggah bukti transfer DP sebesar ${formatRupiah(numericAmount)}.`
      );

      setBooking((prev: any) => ({
        ...prev,
        status: 'DP_VERIFICATION',
        payment_proof_url: pendingProofPreview,
      }));

      setPendingProofPreview(null);
      setPendingProofFileName('');
      setPendingProofNotes('');
      setDpAmountInput('');
      success('Bukti transfer DP berhasil dikirim! Tim admin akan segera memverifikasi pembayaran Anda.');
    } catch (err: any) {
      error(err.message || 'Gagal mengunggah bukti transfer.');
    } finally {
      setIsSubmittingProof(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SUBMITTED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">Menunggu Peninjauan Admin (SUBMITTED)</span>;
      case 'UNDER_REVIEW':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300">Sedang Ditinjau Admin (UNDER REVIEW)</span>;
      case 'APPROVED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">Disetujui — Silakan Bayar DP (APPROVED)</span>;
      case 'DP_VERIFICATION':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-300">Verifikasi Bukti DP Masuk</span>;
      case 'CONFIRMED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow-soft">Booking Resmi Dikonfirmasi (CONFIRMED)</span>;
      case 'COMPLETED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-taupe-800 text-white">Acara Selesai (COMPLETED)</span>;
      case 'REJECTED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">Permintaan Ditolak (REJECTED)</span>;
      case 'CANCELLED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800 border border-gray-300">Dibatalkan (CANCELLED)</span>;
      case 'RESCHEDULE_REQUESTED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">Menunggu Persetujuan Ubah Jadwal</span>;
      case 'RESCHEDULE_APPROVED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">Perubahan Jadwal Disetujui</span>;
      case 'RESCHEDULE_REJECTED':
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">Perubahan Jadwal Ditolak</span>;
      default:
        return <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const maxRescheduleDays = settings.max_reschedule_days_notice || 4;
  const minBookingDays = settings.min_booking_days_notice || 7;
  const canRequestReschedule = Boolean(
    booking &&
    ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DP_VERIFICATION', 'CONFIRMED'].includes(booking.status) &&
    getDaysDifference(booking.event_date) >= maxRescheduleDays
  );

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    if (!rescheduleDate) {
      error('Silakan pilih tanggal acara pengganti.');
      return;
    }
    if (getDaysDifference(rescheduleDate) < minBookingDays) {
      error(`Tanggal pengganti minimal H-${minBookingDays} dari hari ini.`);
      return;
    }
    if (!rescheduleReason.trim()) {
      error('Mohon tuliskan alasan pengajuan perubahan jadwal.');
      return;
    }
    const cleanWaLast4 = rescheduleWhatsappLast4.replace(/\D/g, '');
    if (cleanWaLast4.length !== 4) {
      error('Masukkan 4 digit terakhir nomor WhatsApp pemesan untuk verifikasi.');
      return;
    }

    setIsSubmittingReschedule(true);
    try {
      const conflicts = await bookingService.checkConflicts(rescheduleDate);
      if (conflicts.some((c) => c.conflict_type === 'CALENDAR_BLOCK')) {
        error('Tanggal pengganti yang dipilih sedang ditutup. Silakan pilih tanggal lain.');
        return;
      }

      const res = await bookingService.requestReschedule({
        bookingCode: booking.booking_code,
        newDate: rescheduleDate,
        newTime: rescheduleTime,
        reason: rescheduleReason,
        whatsappLast4: cleanWaLast4,
      });

      if (!res.success) {
        error(res.error || 'Gagal mengajukan perubahan jadwal.');
        return;
      }

      setBooking((prev: any) => ({
        ...prev,
        status: 'RESCHEDULE_REQUESTED',
        reschedule_notes: `Usulan jadwal baru: ${rescheduleDate} pukul ${rescheduleTime} WITA. Alasan: ${rescheduleReason.trim()}`,
      }));
      setRescheduleModalOpen(false);
      setRescheduleReason('');
      setRescheduleWhatsappLast4('');
      success('Pengajuan ubah jadwal berhasil dikirim dan sedang ditinjau oleh admin.');
    } catch {
      error('Terjadi kesalahan saat mengirim pengajuan ubah jadwal.');
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  const waHelp = createWhatsAppLink(
    settings.whatsapp_number,
    `Halo Admin Dita Henna Art, saya ingin menanyakan status pemesanan dengan kode: ${booking?.booking_code || searchCode}`
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 pb-24 space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Tracking Portal</span>
        </div>
        <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-3xl sm:text-4xl text-taupe-900 font-normal">
          Cek Status Permintaan Booking
        </ScrollWordHeading>
        <p className="text-xs sm:text-sm text-taupe-600 font-light max-w-md mx-auto">
          Masukkan kode booking unik yang Anda peroleh saat mengirim formulir pemesanan untuk melihat perkembangan status secara real-time.
        </p>
      </div>

      {/* Lookup Mode Switcher */}
      <div className="max-w-lg mx-auto space-y-4">
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-champagne-100 border border-champagne-200">
          {[
            { key: 'code' as const, label: 'Punya Kode Booking' },
            { key: 'recovery' as const, label: 'Lupa Kode? (WA + Tanggal)' },
          ].map((tab) => {
            const active = lookupMode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setLookupMode(tab.key);
                  setNotFound(false);
                }}
                className={`relative py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${active ? 'text-taupe-900' : 'text-taupe-500 hover:text-taupe-800'
                  }`}
              >
                {active && (
                  <motion.span
                    layoutId="lookup-mode-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-soft -z-10"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Form */}
        {lookupMode === 'code' ? (
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              placeholder="Contoh: DHA-202611-ABCD"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              className="flex-1 px-4 py-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900 uppercase tracking-wider font-mono"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="btn-gold px-6 py-3 text-sm flex items-center gap-1.5"
            >
              {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Cari</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRecoverySearch} className="card-luxury p-4 rounded-2xl border border-champagne-300 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-taupe-600 block mb-1">
                  Nomor WhatsApp Saat Booking
                </label>
                <input
                  type="tel"
                  required
                  placeholder="081234567890"
                  value={recoveryWa}
                  onChange={(e) => setRecoveryWa(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-taupe-600 block mb-1">
                  Tanggal Acara
                </label>
                <input
                  type="date"
                  required
                  value={recoveryDate}
                  onChange={(e) => setRecoveryDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="w-full btn-gold py-2.5 text-xs sm:text-sm flex items-center justify-center gap-1.5"
            >
              {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Temukan Booking Saya</span>
            </button>
          </form>
        )}

        {/* Recent Device Bookings Quick Chips */}
        {recentCodes.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="text-[11px] text-taupe-400 inline-flex items-center gap-1">
              <History className="w-3 h-3" />
              <span>Terakhir di perangkat ini:</span>
            </span>
            {recentCodes.map((item) => (
              <button
                key={item.booking_code}
                type="button"
                onClick={() => {
                  setLookupMode('code');
                  setSearchCode(item.booking_code);
                  lookupBooking(item.booking_code);
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-champagne-300 hover:border-gold-400 text-[11px] font-mono font-semibold text-taupe-700 hover:text-gold-700 transition-colors"
              >
                {item.booking_code}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Not Found state */}
      <AnimatePresence>
        {notFound && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="card-luxury p-8 rounded-2xl text-center space-y-3 border-rose-200"
          >
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h3 className="font-serif text-lg font-medium text-taupe-900">Data Booking Tidak Ditemukan</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light leading-relaxed">
              {lookupMode === 'code'
                ? <>Pastikan kode yang Anda masukkan sudah benar (contoh: <code>DHA-202611-XXXX</code>), atau gunakan tab <strong>Lupa Kode?</strong> dengan nomor WhatsApp dan tanggal acara.</>
                : 'Pastikan nomor WhatsApp dan tanggal acara sesuai dengan yang Anda daftarkan saat pemesanan.'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Booking Found Card */}
      {booking && (
        <div className="card-luxury p-6 sm:p-8 rounded-3xl border border-champagne-300 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-champagne-200 pb-5">
            <div>
              <span className="text-[11px] font-mono text-taupe-400 block tracking-widest uppercase">KODE PEMESANAN</span>
              <span className="font-mono text-2xl font-bold text-taupe-900">{booking.booking_code}</span>
            </div>
            <div>
              {getStatusBadge(booking.status)}
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="space-y-1">
              <span className="text-taupe-400 text-xs block">Nama Pemesan:</span>
              <p className="font-semibold text-taupe-900">{booking.customer_name}</p>
            </div>
            <div className="space-y-1">
              <span className="text-taupe-400 text-xs block">Paket Henna:</span>
              <p className="font-semibold text-taupe-900">{booking.package_name_snapshot}</p>
            </div>
            <div className="space-y-1">
              <span className="text-taupe-400 text-xs block">Tanggal Acara:</span>
              <p className="font-semibold text-taupe-900">{booking.event_date} (Pukul {booking.event_time} WITA)</p>
            </div>
            <div className="space-y-1">
              <span className="text-taupe-400 text-xs block">Lokasi Acara:</span>
              <p className="font-semibold text-taupe-900">{booking.event_address}, {booking.event_city}</p>
            </div>
          </div>

          {/* Financials & DP */}
          <div className="bg-ivory-100 p-5 rounded-2xl border border-champagne-200 space-y-2">
            <div className="flex justify-between text-xs text-taupe-600">
              <span>Harga Paket Utama:</span>
              <span>{formatRupiah(booking.package_price_snapshot)}</span>
            </div>
            {booking.addons_total > 0 && (
              <div className="flex justify-between text-xs text-taupe-600">
                <span>Layanan Tambahan (Bridesmaid/Telapak Tangan):</span>
                <span>{formatRupiah(booking.addons_total)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-champagne-200 flex justify-between font-bold text-taupe-900 text-sm">
              <span>Total Biaya Layanan:</span>
              <span className="font-serif text-base text-taupe-900">{formatRupiah(booking.total_amount)}</span>
            </div>
            {['CONFIRMED', 'COMPLETED'].includes(booking.status) ? (
              <>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>DP Terbayar (Terverifikasi):</span>
                  <span>{formatRupiah(booking.deposit_amount)}</span>
                </div>
                <div className="flex justify-between text-gold-700 font-bold">
                  <span>Sisa Pelunasan:</span>
                  <span>{formatRupiah(booking.remaining_amount ?? Math.max(0, Number(booking.total_amount || 0) - Number(booking.deposit_amount || 0)))}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-gold-700 font-medium">
                <span>Down Payment (DP):</span>
                <span>Sesuai kesepakatan dengan Admin</span>
              </div>
            )}
            <p className="text-[10px] text-taupe-400 pt-1">
              *Nominal DP mengikuti kesepakatan bersama Admin. Sisa biaya layanan &amp; transport dilunasi saat acara.
            </p>
          </div>

          {/* If Approved: Upload DP Proof Section */}
          {booking.status === 'APPROVED' && (
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-ivory-50 via-champagne-100/70 to-white border border-gold-300/80 shadow-soft space-y-5">
              <div className="space-y-1.5">
                <span className="badge-gold text-[10px]">Pembayaran Down Payment</span>
                <h4 className="font-serif text-xl font-medium text-taupe-900">
                  Permintaan Booking Telah Disetujui
                </h4>
                <p className="text-xs text-taupe-600 leading-relaxed font-light">
                  Silakan transfer DP sesuai nominal yang telah disepakati bersama Admin ke rekening resmi studio di bawah ini untuk mengunci jadwal acara Anda:
                </p>
              </div>

              {/* Luxury Bank Account Card with Copy Button */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-taupe-900 via-taupe-800 to-taupe-900 text-ivory-50 p-5 border border-gold-500/40 shadow-soft-lg">
                <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-gold-500/10 blur-2xl pointer-events-none" />
                <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-gold-300 font-semibold">
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{settings.bank_name}</span>
                    </div>
                    <p className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-ivory-50 select-all">
                      {settings.bank_account_number}
                    </p>
                    <p className="text-xs text-taupe-300 font-light">
                      a.n. <strong className="text-ivory-100 font-medium">{settings.bank_account_holder}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyBankAccount}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all shrink-0 ${
                      copiedAccount
                        ? 'bg-emerald-500 text-white shadow-soft'
                        : 'bg-gold-500 hover:bg-gold-400 text-taupe-950 shadow-gold-glow'
                    }`}
                  >
                    {copiedAccount ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin No. Rekening</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick DP Amount Selection & Input */}
              <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-champagne-200/90 shadow-soft space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-semibold text-taupe-900 block">
                      Nominal DP yang Ditransfer
                    </label>
                    <span className="text-[11px] text-taupe-400 font-light">
                      Pilih nominal cepat di bawah atau ketik sesuai kesepakatan
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-champagne-100 border border-champagne-200 text-[11px] font-medium text-taupe-700 shrink-0">
                    Total: {formatRupiah(booking.total_amount)}
                  </span>
                </div>

                {/* Clean Input with Live Thousand-Dot Formatting */}
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-champagne-100 text-[11px] font-bold text-taupe-700">
                    Rp.
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatThousandInput(dpAmountInput)}
                    onChange={(e) => setDpAmountInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="300.000"
                    className="w-full pl-14 pr-4 py-3 rounded-2xl border border-champagne-300 focus:border-gold-500 focus:ring-2 focus:ring-gold-400/20 focus:outline-none text-base font-mono font-bold text-taupe-900 bg-ivory-50/70 transition-all"
                  />
                </div>

                {/* Modern Quick-Tap Nominal Grid with Shared Layout Motion */}
                <div className="space-y-2">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-taupe-400 block">
                    Pilihan Cepat Nominal
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { tag: 'Opsi 1', label: 'Rp 100.000', value: 100000 },
                      { tag: 'Opsi 2', label: 'Rp 200.000', value: 200000 },
                      { tag: 'Opsi 3', label: 'Rp 300.000', value: 300000 },
                      {
                        tag: '50% Paket',
                        label: formatRupiah(Math.round(Number(booking.package_price_snapshot || 0) * 0.5)),
                        value: Math.round(Number(booking.package_price_snapshot || 0) * 0.5),
                      },
                      {
                        tag: 'Bayar Penuh',
                        label: formatRupiah(Number(booking.total_amount || 0)),
                        value: Number(booking.total_amount || 0),
                      },
                    ]
                      .filter((chip) => chip.value > 0)
                      .map((chip) => {
                        const isActiveChip = Number(dpAmountInput) === chip.value;
                        return (
                          <motion.button
                            key={chip.tag}
                            type="button"
                            whileHover={{ y: -1.5 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setDpAmountInput(String(chip.value))}
                            className={`relative text-left px-3.5 py-2.5 rounded-xl border transition-colors overflow-hidden ${
                              isActiveChip
                                ? 'border-taupe-900 text-ivory-50 shadow-soft'
                                : 'bg-ivory-50/80 hover:bg-champagne-100/80 border-champagne-200 text-taupe-800'
                            }`}
                          >
                            {isActiveChip && (
                              <motion.span
                                layoutId="dp-quick-active"
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className="absolute inset-0 bg-gradient-to-br from-taupe-900 to-taupe-800"
                              />
                            )}
                            <div className="relative z-10 flex items-center justify-between gap-1">
                              <span
                                className={`text-[10px] uppercase tracking-wider font-medium ${
                                  isActiveChip ? 'text-gold-300' : 'text-taupe-400'
                                }`}
                              >
                                {chip.tag}
                              </span>
                              {isActiveChip && (
                                <Check className="w-3 h-3 text-gold-300 shrink-0" />
                              )}
                            </div>
                            <span
                              className={`relative z-10 block font-mono text-xs font-bold mt-0.5 ${
                                isActiveChip ? 'text-ivory-50' : 'text-taupe-900'
                              }`}
                            >
                              {chip.label}
                            </span>
                          </motion.button>
                        );
                      })}
                  </div>
                </div>

                {Number(dpAmountInput) > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between text-[11px] px-3 py-2 rounded-xl bg-champagne-50 border border-champagne-200 text-taupe-600"
                  >
                    <span>Estimasi sisa pelunasan saat acara:</span>
                    <strong className="font-mono text-taupe-900">
                      {formatRupiah(Math.max(0, Number(booking.total_amount || 0) - Number(dpAmountInput)))}
                    </strong>
                  </motion.div>
                )}
              </div>

              <div className="space-y-4">
                {!pendingProofPreview ? (
                  <div>
                    <label className="text-xs font-semibold text-taupe-800 block mb-2">
                      Unggah Foto / Screenshot Bukti Transfer DP:
                    </label>
                    <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-gold-300 bg-white/80 hover:bg-white hover:border-gold-500 transition-all cursor-pointer text-center">
                      {isPreparingProof ? (
                        <>
                          <Loader2 className="w-6 h-6 text-gold-600 animate-spin" />
                          <span className="text-xs font-medium text-taupe-800">Memproses gambar...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-6 h-6 text-gold-600" />
                          <span className="text-xs font-semibold text-taupe-900">
                            Klik untuk memilih foto bukti transfer
                          </span>
                          <span className="text-[11px] text-taupe-500">
                            Anda dapat meninjau foto &amp; nominal terlebih dahulu sebelum dikirim ke admin.
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isPreparingProof}
                        onChange={handleSelectProofFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-white border border-gold-300 space-y-4 shadow-soft">
                    <div className="flex items-center justify-between gap-2 border-b border-champagne-200 pb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gold-700 block">
                          Konfirmasi Pengiriman Bukti DP
                        </span>
                        <p className="text-xs font-medium text-taupe-900 truncate max-w-[240px] sm:max-w-sm">
                          {pendingProofFileName || 'Foto Bukti Transfer'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCancelPendingProof}
                        disabled={isSubmittingProof}
                        className="text-xs text-rose-600 hover:text-rose-700 font-medium inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Ganti / Batal</span>
                      </button>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-champagne-200 bg-ivory-50 p-2">
                      <img
                        src={pendingProofPreview}
                        alt="Pratinjau Bukti Transfer DP"
                        className="max-h-64 w-full object-contain mx-auto rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-taupe-700 block mb-1">
                        Nama Pengirim / Catatan Transfer (Opsional):
                      </label>
                      <input
                        type="text"
                        value={pendingProofNotes}
                        onChange={(e) => setPendingProofNotes(e.target.value)}
                        placeholder="Contoh: Transfer dari BCA a.n. Siti Aisyah"
                        disabled={isSubmittingProof}
                        className="w-full px-3 py-2 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                      Pastikan foto bukti transfer terlihat jelas dengan nominal{' '}
                      <strong>
                        {Number(dpAmountInput) > 0
                          ? formatRupiah(Number(dpAmountInput))
                          : '(isi nominal di atas terlebih dahulu)'}
                      </strong>{' '}
                      sebelum menekan tombol kirim.
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleCancelPendingProof}
                        disabled={isSubmittingProof}
                        className="px-4 py-2.5 rounded-xl border border-champagne-300 text-xs font-medium text-taupe-700 hover:bg-champagne-50 disabled:opacity-50"
                      >
                        Pilih Ulang Foto
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmUploadProof}
                        disabled={isSubmittingProof}
                        className="btn-gold px-5 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        {isSubmittingProof ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        <span>{isSubmittingProof ? 'Mengirim Bukti...' : 'Kirim Bukti Pembayaran DP'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {booking.status === 'DP_VERIFICATION' && (
            <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 space-y-1">
              <strong className="block text-purple-950 font-semibold">Bukti Transfer Sedang Diverifikasi Admin Finance:</strong>
              <p className="font-light leading-relaxed">
                Terima kasih telah mengunggah bukti pembayaran DP. Kami sedang mencocokkan mutasi bank. Status akan diperbarui ke <strong>CONFIRMED</strong> setelah dana terverifikasi.
              </p>
            </div>
          )}

          {booking.status === 'CONFIRMED' && (
            <div className="p-4 rounded-xl bg-emerald-100/70 border border-emerald-300 text-xs text-emerald-900 space-y-1">
              <strong className="block text-emerald-950 font-semibold">Booking Resmi Dikonfirmasi:</strong>
              <p className="font-light leading-relaxed">
                Jadwal Anda telah resmi tercatat di kalender operasional Dita Henna Art. Sampai jumpa di hari bahagia Anda!
              </p>
            </div>
          )}

          {/* Post-Service Client Review Prompt */}
          {(booking.status === 'COMPLETED' || booking.status === 'CONFIRMED') && (
            <div className="p-5 rounded-2xl bg-champagne-100/80 border border-gold-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-gold-600 font-semibold text-xs">
                  <Star className="w-4 h-4 fill-gold-400 text-gold-400" />
                  <span>Ulasan Pengalaman Layanan</span>
                </div>
                {hasReviewed ? (
                  <p className="text-xs text-emerald-800 font-medium">
                    Terima kasih! Ulasan Anda untuk booking ini sudah diterima dan ditampilkan di website.
                  </p>
                ) : (
                  <p className="text-xs text-taupe-600 font-light">
                    Acara sudah selesai? Bagikan kesan Anda agar calon pengantin lain semakin yakin!
                  </p>
                )}
              </div>

              {!hasReviewed && (
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5 shrink-0"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Tulis Ulasan</span>
                </button>
              )}
            </div>
          )}

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-champagne-200">
            <a
              href={waHelp}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-taupe-600 hover:text-gold-600 flex items-center gap-1.5 justify-center sm:justify-start"
            >
              <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Ada pertanyaan mengenai booking ini? Chat Admin WhatsApp</span>
            </a>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
              {canRequestReschedule && (
                <button
                  type="button"
                  onClick={() => {
                    setRescheduleDate('');
                    setRescheduleTime(booking.event_time || '08:00');
                    setRescheduleModalOpen(true);
                  }}
                  className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-champagne-300 hover:border-gold-400 bg-white text-[11px] sm:text-xs font-medium text-taupe-800 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                  <span className="truncate">Ubah Jadwal</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  const ok = await downloadBookingScheduleCard(booking, settings);
                  if (ok) success('Kartu jadwal berhasil diunduh sebagai gambar PNG.');
                }}
                className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-gold-300 bg-gold-50/90 hover:bg-gold-100 text-taupe-900 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ImageDown className="w-3.5 h-3.5 text-gold-700 shrink-0" />
                <span className="truncate">Simpan Kartu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const ok = downloadClientBookingIcs(booking, settings);
                  if (ok) success('Jadwal disiapkan untuk disimpan ke Kalender HP Anda.');
                }}
                className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border border-champagne-300 hover:border-gold-400 bg-white text-taupe-800 text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                <span className="truncate">Kalender HP</span>
              </button>

              <button
                type="button"
                onClick={() => openPrintableBookingInvoice(booking, settings)}
                className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl bg-taupe-900 hover:bg-taupe-800 text-ivory-50 text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-gold-300 shrink-0" />
                <span className="truncate">Bukti PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Reschedule Request Modal */}
      {booking && rescheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-taupe-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-ivory-50 rounded-3xl max-w-md w-full p-6 space-y-4 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Maksimal H-{maxRescheduleDays}</span>
                <h3 className="font-serif text-lg font-medium text-taupe-900 mt-1">
                  Pengajuan Ubah Jadwal Acara
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleModalOpen(false)}
                className="p-1 text-taupe-400 hover:text-taupe-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-white border border-champagne-200 text-taupe-600">
                Jadwal saat ini: <strong className="text-taupe-900">{formatIndonesianDate(booking.event_date)} ({booking.event_time} WITA)</strong>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-taupe-700 block">Pilih Tanggal Pengganti:</label>
                <PublicAvailabilityCalendar
                  selectedDate={rescheduleDate}
                  minBookingDays={minBookingDays}
                  onSelectDate={(d) => setRescheduleDate(d)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-taupe-700 block">Jam Acara Baru (WITA):</label>
                <input
                  type="time"
                  required
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-champagne-300 bg-white text-taupe-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-taupe-700 block">Alasan Perubahan Jadwal:</label>
                <textarea
                  rows={2}
                  required
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Contoh: Perubahan jadwal akad dari pihak keluarga"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 bg-white text-taupe-900 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-taupe-700 block">
                  Verifikasi Keamanan — 4 Digit Terakhir Nomor WhatsApp Pemesan:
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={rescheduleWhatsappLast4}
                  onChange={(e) => setRescheduleWhatsappLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Contoh: 3940"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 bg-white text-taupe-900 font-mono tracking-widest"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-champagne-200">
                <button
                  type="button"
                  onClick={() => setRescheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-taupe-600 hover:bg-champagne-200/60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReschedule}
                  className="btn-gold px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>{isSubmittingReschedule ? 'Mengirim...' : 'Kirim Pengajuan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {booking && (
        <ReviewFormModal
          isOpen={reviewModalOpen}
          onClose={() => setReviewModalOpen(false)}
          onSubmitted={() => setHasReviewed(true)}
          prefill={{
            bookingCode: booking.booking_code,
            clientName: booking.customer_name,
            eventInfo: `${booking.event_type} — ${booking.event_city}`,
          }}
        />
      )}
    </div>
  );
};
