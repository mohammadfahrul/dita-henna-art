import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import { motion, AnimatePresence } from 'motion/react';
import {
  CalendarCheck,
  Search,
  Filter,
  Eye,
  MessageCircle,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  ChevronRight,
  Sparkles,
  ArrowUpDown,
  Download,
  Receipt,
  ZoomIn,
} from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Booking, BookingStatus, Payment } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate, createWhatsAppLink } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const BookingListPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Quick Action Modal State
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<BookingStatus | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick Receipt Preview Modal State
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState<Booking | null>(null);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<Payment | null>(null);
  const [resolvedProofImgUrl, setResolvedProofImgUrl] = useState<string | null>(null);
  const [proofZoomOpen, setProofZoomOpen] = useState(false);
  const [isVerifyingReceipt, setIsVerifyingReceipt] = useState(false);

  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const initialTab = searchParams.get('tab');
    if (initialTab && ['ALL', 'PENDING', 'APPROVED', 'DP_VERIFICATION', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(initialTab)) {
      setActiveTab(initialTab);
      loadBookings(initialTab);
    } else {
      loadBookings();
    }
  }, []);

  const loadBookings = async (overrideTab?: string) => {
    setIsLoading(true);
    try {
      const [data, paymentData] = await Promise.all([
        bookingService.getBookings(),
        paymentService.getPayments().catch(() => [] as Payment[]),
      ]);
      setBookings(data);
      setPayments(paymentData);
      applyFilters(data, overrideTab ?? activeTab, searchQuery, dateFilter, paymentData);
    } catch (err) {
      console.error('Error fetching bookings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getLatestPaymentForBooking = (
    booking: Booking,
    paymentSource: Payment[] = payments
  ): Payment | undefined => {
    const matches = paymentSource.filter((p) => {
      const pCode = (p as any).bookings?.booking_code || (p as any).booking_code;
      return (
        (booking.id && p.booking_id === booking.id) ||
        (pCode && pCode.toUpperCase() === booking.booking_code.toUpperCase())
      );
    });
    if (matches.length === 0) return undefined;
    return [...matches].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    )[0];
  };

  const formatReceiptCode = (payment: Payment): string => {
    return `RESI-${payment.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()}`;
  };

  const applyFilters = (
    data: Booking[],
    tab: string,
    query: string,
    date: string,
    paymentSource: Payment[] = payments
  ) => {
    let result = [...data];

    // Status Filter
    if (tab === 'PENDING') {
      result = result.filter(
        (b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW'
      );
    } else if (tab === 'APPROVED') {
      result = result.filter((b) => b.status === 'APPROVED');
    } else if (tab === 'DP_VERIFICATION') {
      result = result.filter((b) => b.status === 'DP_VERIFICATION');
    } else if (tab === 'CONFIRMED') {
      result = result.filter((b) => b.status === 'CONFIRMED');
    } else if (tab === 'COMPLETED') {
      result = result.filter((b) => b.status === 'COMPLETED');
    } else if (tab === 'CANCELLED') {
      result = result.filter(
        (b) => b.status === 'CANCELLED' || b.status === 'REJECTED'
      );
    }

    // Search Query (Code, Name, WhatsApp, Receipt Code)
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter((b) => {
        const dpPayment = getLatestPaymentForBooking(b, paymentSource);
        const receiptCode = dpPayment ? formatReceiptCode(dpPayment).toLowerCase() : '';
        return (
          b.booking_code.toLowerCase().includes(q) ||
          b.customer_name.toLowerCase().includes(q) ||
          b.customer_whatsapp.includes(q) ||
          receiptCode.includes(q)
        );
      });
    }

    // Date Filter
    if (date) {
      result = result.filter((b) => b.event_date === date);
    }

    setFilteredBookings(result);
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'ALL') {
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
    applyFilters(bookings, tab, searchQuery, dateFilter);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    applyFilters(bookings, activeTab, q, dateFilter);
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const d = e.target.value;
    setDateFilter(d);
    applyFilters(bookings, activeTab, searchQuery, d);
  };

  const clearFilters = () => {
    setActiveTab('ALL');
    setSearchQuery('');
    setDateFilter('');
    searchParams.delete('tab');
    setSearchParams(searchParams, { replace: true });
    setFilteredBookings(bookings);
  };

  const openActionModal = (booking: Booking, status: BookingStatus) => {
    setSelectedBooking(booking);
    setTargetStatus(status);
    setAdminNotes(
      status === 'APPROVED'
        ? 'Permintaan booking disetujui. Silakan lakukan pembayaran DP sesuai kesepakatan untuk mengunci jadwal.'
        : status === 'REJECTED'
        ? 'Mohon maaf jadwal pada tanggal tersebut sudah penuh terisi.'
        : ''
    );
    setActionModalOpen(true);
  };

  const executeStatusUpdate = async () => {
    if (!selectedBooking || !targetStatus) return;
    setIsSubmitting(true);

    try {
      const ok = await bookingService.updateStatus(
        selectedBooking.booking_code,
        targetStatus,
        adminNotes
      );
      if (ok) {
        success(`Status booking ${selectedBooking.booking_code} berhasil diubah ke ${targetStatus}`);
        setActionModalOpen(false);
        loadBookings();
      } else {
        toastError('Gagal mengubah status booking.');
      }
    } catch {
      toastError('Terjadi kesalahan saat memproses status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openReceiptModal = (booking: Booking, payment: Payment) => {
    setSelectedReceiptBooking(booking);
    setSelectedReceiptPayment(payment);
    setResolvedProofImgUrl(payment.proof_file_url || null);
    setProofZoomOpen(false);
    setReceiptModalOpen(true);

    if (
      isSupabaseConfigured &&
      payment.proof_file_url &&
      payment.proof_file_url.includes('/payment-proofs/')
    ) {
      const marker = '/payment-proofs/';
      const idx = payment.proof_file_url.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(
          payment.proof_file_url.slice(idx + marker.length).split('?')[0]
        );
        supabase.storage
          .from('payment-proofs')
          .createSignedUrl(storagePath, 3600)
          .then(({ data }) => {
            if (data?.signedUrl) setResolvedProofImgUrl(data.signedUrl);
          })
          .catch(() => {});
      }
    }
  };

  const handleQuickVerifyReceipt = async () => {
    if (!selectedReceiptPayment || !selectedReceiptBooking) return;
    setIsVerifyingReceipt(true);
    try {
      const ok = await paymentService.verifyPayment(
        selectedReceiptPayment.id,
        'VERIFIED',
        'Pembayaran DP telah diverifikasi melalui Daftar Booking.'
      );
      if (ok) {
        await bookingService.updateStatus(
          selectedReceiptBooking.booking_code,
          'CONFIRMED',
          `Pembayaran DP sebesar ${formatRupiah(selectedReceiptPayment.amount)} telah diverifikasi. Jadwal resmi dikunci!`
        );
        success(
          `Resi ${formatReceiptCode(selectedReceiptPayment)} terverifikasi & jadwal ${selectedReceiptBooking.booking_code} dikunci.`
        );
        setReceiptModalOpen(false);
        loadBookings();
      } else {
        toastError('Gagal memverifikasi bukti resi.');
      }
    } catch {
      toastError('Terjadi kesalahan saat memverifikasi resi.');
    } finally {
      setIsVerifyingReceipt(false);
    }
  };

  const getStatusBadge = (status: BookingStatus) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Permintaan Baru</span>
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Sedang Ditinjau</span>
          </span>
        );
      case 'APPROVED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Menunggu DP</span>
          </span>
        );
      case 'DP_VERIFICATION':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Verifikasi DP</span>
          </span>
        );
      case 'CONFIRMED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Terkonfirmasi</span>
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-taupe-200 text-taupe-800 border border-taupe-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Selesai</span>
          </span>
        );
      case 'REJECTED':
      case 'CANCELLED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            <span>{status === 'REJECTED' ? 'Ditolak' : 'Dibatalkan'}</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-taupe-100 text-taupe-700">
            {status}
          </span>
        );
    }
  };

  // Counts for tabs
  const countAll = bookings.length;
  const countPending = bookings.filter(
    (b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW'
  ).length;
  const countWaitingDp = bookings.filter((b) => b.status === 'APPROVED').length;
  const countDpVerify = bookings.filter(
    (b) => b.status === 'DP_VERIFICATION'
  ).length;
  const countConfirmed = bookings.filter((b) => b.status === 'CONFIRMED').length;

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Manajemen Permintaan Booking
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Tinjau pengajuan calon pengantin, setujui reservasi, dan kelola status acara secara real-time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/calendar"
            className="btn-secondary text-xs px-4 py-2.5 flex items-center gap-2"
          >
            <Calendar className="w-4 h-4 text-gold-600" />
            <span>Buka Kalender</span>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-champagne-300">
        {[
          { key: 'ALL', label: 'Semua Booking', count: countAll },
          { key: 'PENDING', label: 'Menunggu Review', count: countPending, alert: countPending > 0 },
          { key: 'APPROVED', label: 'Menunggu DP', count: countWaitingDp },
          { key: 'DP_VERIFICATION', label: 'Verifikasi DP', count: countDpVerify, alert: countDpVerify > 0 },
          { key: 'CONFIRMED', label: 'Terkonfirmasi', count: countConfirmed },
          { key: 'COMPLETED', label: 'Selesai' },
          { key: 'CANCELLED', label: 'Batal / Tolak' },
        ].map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                isSelected
                  ? 'text-ivory-50'
                  : 'text-taupe-600 hover:bg-champagne-100 hover:text-taupe-900'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="admin-booking-tab"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-taupe-900 shadow-soft -z-10"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`relative z-10 px-1.5 py-0.2 rounded-full text-[10px] ${
                    tab.alert
                      ? 'bg-amber-500 text-white font-bold animate-pulse'
                      : isSelected
                      ? 'bg-taupe-800 text-gold-300'
                      : 'bg-champagne-200 text-taupe-700'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search and Date Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari kode booking (e.g. DHA-...), kode resi, nama pelanggan, atau nomor WA..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 placeholder-taupe-400"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-48">
            <input
              type="date"
              value={dateFilter}
              onChange={handleDateChange}
              className="w-full px-3 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
            />
          </div>

          {(searchQuery || dateFilter || activeTab !== 'ALL') && (
            <button
              onClick={clearFilters}
              className="px-3 py-2.5 text-xs text-taupe-500 hover:text-taupe-900 hover:bg-champagne-100 rounded-xl transition-colors whitespace-nowrap"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Bookings Table / List */}
      <div className="bg-white rounded-2xl border border-champagne-200 shadow-soft overflow-hidden">
        {isLoading ? (
          <LuxuryLoader label="Memuat data permintaan booking..." />
        ) : filteredBookings.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <CalendarCheck className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada data booking</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Tidak ditemukan data yang sesuai dengan filter yang dipilih. Coba reset pencarian atau status filter.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-champagne-100">
              {filteredBookings.map((b) => {
                const dpPayment = getLatestPaymentForBooking(b);
                const receiptCode = dpPayment ? formatReceiptCode(dpPayment) : null;
                const waCustomerLink = createWhatsAppLink(
                  b.customer_whatsapp,
                  `Halo Kak ${b.customer_name}, terima kasih telah mengajukan booking di Dita Henna Art (Kode: ${b.booking_code}). Kami ingin mengonfirmasi detail acara Anda.`
                );

                return (
                  <div key={`m-${b.booking_code}`} className="p-4 space-y-3 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/admin/bookings/${b.booking_code}`}
                          className="font-mono text-xs font-bold text-taupe-900 hover:text-gold-700 inline-flex items-center gap-1"
                        >
                          <span>{b.booking_code}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-taupe-400" />
                        </Link>
                        <p className="text-[10px] text-taupe-400">
                          Diajukan: {formatIndonesianDate(b.created_at?.split('T')[0] || '')}
                        </p>
                      </div>
                      <div className="shrink-0">{getStatusBadge(b.status)}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-champagne-50/70 p-3 rounded-xl border border-champagne-200/80">
                      <div className="min-w-0">
                        <span className="text-[10px] text-taupe-400 block">Pelanggan</span>
                        <p className="font-semibold text-taupe-900 truncate">{b.customer_name}</p>
                        <a
                          href={waCustomerLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-emerald-600 font-mono inline-flex items-center gap-1 mt-0.5"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{b.customer_whatsapp}</span>
                        </a>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-taupe-400 block">Acara</span>
                        <p className="font-semibold text-taupe-900 truncate">
                          {formatIndonesianDate(b.event_date)}
                        </p>
                        <p className="text-[10px] text-taupe-500 truncate">
                          {b.event_time} WITA • {b.event_city}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-[10px] text-taupe-400 block">
                          {b.package_name_snapshot || 'Paket Henna'}
                        </span>
                        <span className="font-bold text-gold-700">{formatRupiah(b.total_amount)}</span>
                        <span className="text-[10px] text-taupe-500 block">
                          {['CONFIRMED', 'COMPLETED'].includes(b.status)
                            ? `DP Terbayar: ${formatRupiah(b.deposit_amount)}`
                            : dpPayment
                              ? `Nominal Resi: ${formatRupiah(dpPayment.amount)}`
                              : 'DP: Sesuai Kesepakatan'}
                        </span>
                      </div>

                      <div className="text-right">
                        {dpPayment && receiptCode ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-champagne-100 border border-champagne-300 font-mono text-[10px] font-semibold text-taupe-800">
                              <Receipt className="w-2.5 h-2.5 text-gold-700" />
                              <span>{receiptCode}</span>
                            </span>
                            {dpPayment.proof_file_url && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => openReceiptModal(b, dpPayment)}
                                  className="inline-flex items-center gap-1 text-[11px] text-gold-700 font-semibold underline"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Lihat Resi</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-taupe-400">Belum ada resi DP</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        to={`/admin/bookings/${b.booking_code}`}
                        className="flex-1 text-center py-2 px-3 rounded-xl bg-champagne-100 hover:bg-champagne-200 text-taupe-800 text-xs font-medium transition-colors"
                      >
                        Detail Booking
                      </Link>
                      {(b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW') && (
                        <>
                          <button
                            onClick={() => openActionModal(b, 'APPROVED')}
                            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                          >
                            Terima
                          </button>
                          <button
                            onClick={() => openActionModal(b, 'REJECTED')}
                            className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium border border-rose-200 transition-colors"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      {b.status === 'APPROVED' && (
                        <Link
                          to={`/admin/bookings/${b.booking_code}`}
                          className="py-2 px-3 rounded-xl bg-gold-500 hover:bg-gold-600 text-taupe-950 text-xs font-semibold transition-colors"
                        >
                          Verifikasi DP
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-3.5 px-4">Kode Booking</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Tanggal & Waktu Acara</th>
                  <th className="py-3.5 px-4">Paket & Total</th>
                  <th className="py-3.5 px-4">Down Payment (DP)</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {filteredBookings.map((b) => {
                  const waCustomerLink = createWhatsAppLink(
                    b.customer_whatsapp,
                    `Halo Kak ${b.customer_name}, terima kasih telah mengajukan booking di Dita Henna Art (Kode: ${b.booking_code}). Kami ingin mengonfirmasi detail acara Anda.`
                  );

                  return (
                    <tr
                      key={b.booking_code}
                      className="hover:bg-champagne-50/40 transition-colors group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-taupe-900">
                        <Link
                          to={`/admin/bookings/${b.booking_code}`}
                          className="hover:text-gold-600 transition-colors flex items-center gap-1.5"
                        >
                          <span>{b.booking_code}</span>
                          <ChevronRight className="w-3 h-3 text-taupe-400 group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                        <span className="text-[10px] text-taupe-400 block font-sans font-light">
                          Diajukan: {formatIndonesianDate(b.created_at?.split('T')[0] || '')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-medium text-taupe-900">{b.customer_name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <a
                            href={waCustomerLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-emerald-600 hover:text-emerald-700 font-mono flex items-center gap-1"
                            title="Chat WhatsApp Pelanggan"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>{b.customer_whatsapp}</span>
                          </a>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-medium text-taupe-900">
                          {formatIndonesianDate(b.event_date)}
                        </p>
                        <span className="text-[11px] text-taupe-500 block">
                          Pukul {b.event_time} WITA ({b.event_type})
                        </span>
                        <span className="text-[10px] text-taupe-400 block truncate max-w-[180px]">
                          {b.event_city}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-medium text-taupe-900 block">
                          {b.package_name_snapshot || 'Paket Henna'}
                        </span>
                        <span className="text-gold-700 font-semibold block">
                          {formatRupiah(b.total_amount)}
                        </span>
                        <span
                          className={`text-[10px] block ${
                            Number(b.transport_cost || 0) > 0
                              ? 'text-emerald-700 font-medium'
                              : 'text-taupe-400'
                          }`}
                        >
                          {Number(b.transport_cost || 0) > 0
                            ? `+ Transport ${formatRupiah(b.transport_cost)}`
                            : 'Transport belum diatur'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-taupe-900 block">
                          {formatRupiah(b.deposit_amount)}
                        </span>
                        {(() => {
                          const dpPayment = getLatestPaymentForBooking(b);
                          if (!dpPayment) {
                            return (
                              <span className="text-[10px] text-taupe-400 block mt-0.5">
                                Belum ada resi DP
                              </span>
                            );
                          }
                          const receiptCode = formatReceiptCode(dpPayment);
                          return (
                            <div className="mt-1 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-champagne-100 border border-champagne-300 font-mono text-[10px] font-semibold text-taupe-800">
                                  <Receipt className="w-2.5 h-2.5 text-gold-700" />
                                  <span>{receiptCode}</span>
                                </span>
                                {dpPayment.status === 'VERIFIED' ? (
                                  <span className="text-[10px] font-medium text-emerald-700">
                                    • Terverifikasi
                                  </span>
                                ) : dpPayment.status === 'PENDING' ? (
                                  <span className="text-[10px] font-medium text-amber-700">
                                    • Perlu Cek
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium text-rose-700">
                                    • Ditolak
                                  </span>
                                )}
                              </div>
                              {dpPayment.proof_file_url && (
                                <button
                                  type="button"
                                  onClick={() => openReceiptModal(b, dpPayment)}
                                  className="inline-flex items-center gap-1 text-[11px] text-gold-700 hover:text-gold-900 font-medium underline"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Lihat Resi</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-3.5 px-4">
                        {getStatusBadge(b.status)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/admin/bookings/${b.booking_code}`}
                            className="p-1.5 rounded-lg text-taupe-600 hover:text-taupe-900 hover:bg-champagne-200 transition-colors"
                            title="Lihat Detail Lengkap"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>

                          {/* Quick Approval / Rejection buttons if pending */}
                          {(b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW') && (
                            <>
                              <button
                                onClick={() => openActionModal(b, 'APPROVED')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium transition-colors"
                                title="Setujui Permintaan"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => openActionModal(b, 'REJECTED')}
                                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-medium transition-colors border border-rose-200"
                                title="Tolak Permintaan"
                              >
                                Tolak
                              </button>
                            </>
                          )}

                          {b.status === 'APPROVED' && (
                            <Link
                              to={`/admin/bookings/${b.booking_code}`}
                              className="px-2.5 py-1 rounded-lg bg-gold-500 hover:bg-gold-600 text-taupe-950 text-[11px] font-semibold transition-colors"
                            >
                              Verifikasi DP
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Quick Action Modal */}
      {actionModalOpen && selectedBooking && targetStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-champagne-300 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="badge-gold text-[10px]">Konfirmasi Status</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  {targetStatus === 'APPROVED' ? 'Setujui Permintaan Booking' : 'Tolak Permintaan Booking'}
                </h3>
              </div>
              <button
                onClick={() => setActionModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                ✕
              </button>
            </div>

            <div className="bg-champagne-50 p-4 rounded-2xl border border-champagne-200 text-xs space-y-1.5">
              <p>
                <strong>Kode Booking:</strong> {selectedBooking.booking_code}
              </p>
              <p>
                <strong>Client:</strong> {selectedBooking.customer_name} ({selectedBooking.customer_whatsapp})
              </p>
              <p>
                <strong>Tanggal Acara:</strong> {formatIndonesianDate(selectedBooking.event_date)}
              </p>
              <p>
                <strong>Paket:</strong> {selectedBooking.package_name_snapshot}
              </p>
              <p>
                <strong>Wajib DP:</strong> {formatRupiah(selectedBooking.deposit_amount)}
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-taupe-700 block mb-1">
                Catatan / Alasan untuk Client & Internal:
              </label>
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full p-3 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
                placeholder="Tuliskan catatan persetujuan atau alasan penolakan..."
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActionModalOpen(false)}
                className="px-4 py-2 text-xs text-taupe-600 hover:bg-champagne-100 rounded-xl transition-colors"
              >
                Batal
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={executeStatusUpdate}
                className={`px-5 py-2.5 rounded-xl text-xs font-medium text-white transition-all disabled:opacity-50 ${
                  targetStatus === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {isSubmitting ? 'Menyimpan...' : targetStatus === 'APPROVED' ? 'Ya, Setujui' : 'Ya, Tolak Permintaan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Receipt Preview Modal */}
      <AnimatePresence>
        {receiptModalOpen && selectedReceiptPayment && selectedReceiptBooking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setReceiptModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm"
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="badge-gold text-[10px]">Bukti Resi DP</span>
                    <span className="font-mono text-[11px] font-semibold text-taupe-700 bg-champagne-100 px-2 py-0.5 rounded">
                      {formatReceiptCode(selectedReceiptPayment)}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-medium text-taupe-900 mt-1">
                    {selectedReceiptBooking.booking_code} — {selectedReceiptBooking.customer_name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptModalOpen(false)}
                  className="text-taupe-400 hover:text-taupe-800 p-1"
                >
                  ✕
                </button>
              </div>

              {resolvedProofImgUrl ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase font-semibold text-taupe-400">
                      Foto Bukti Resi Transfer:
                    </span>
                    <button
                      type="button"
                      onClick={() => setProofZoomOpen(true)}
                      className="text-[11px] font-semibold text-gold-700 hover:text-gold-800 inline-flex items-center gap-1"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Perbesar Penuh</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProofZoomOpen(true)}
                    className="group relative w-full rounded-2xl overflow-hidden border border-champagne-300 bg-taupe-950/5 p-2 hover:border-gold-400 transition-colors cursor-zoom-in"
                  >
                    <img
                      src={resolvedProofImgUrl}
                      alt="Bukti Resi Transfer"
                      className="max-h-72 w-full object-contain mx-auto rounded-xl"
                    />
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-taupe-900/80 text-white text-[10px] font-medium opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" />
                      <span>Zoom Resi</span>
                    </span>
                  </button>
                </div>
              ) : (
                <p className="text-xs text-taupe-400 italic">Tidak ada foto bukti transfer.</p>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs bg-champagne-50 p-3.5 rounded-2xl border border-champagne-200">
                <div>
                  <span className="text-taupe-400 block text-[10px]">Nominal Transfer</span>
                  <p className="font-mono font-bold text-sm text-gold-700">
                    {formatRupiah(selectedReceiptPayment.amount)}
                  </p>
                </div>
                <div>
                  <span className="text-taupe-400 block text-[10px]">Status Resi</span>
                  <p className="font-semibold text-taupe-900">
                    {selectedReceiptPayment.status === 'VERIFIED'
                      ? 'Terverifikasi'
                      : selectedReceiptPayment.status === 'PENDING'
                      ? 'Menunggu Verifikasi'
                      : 'Ditolak'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-champagne-100">
                <Link
                  to={`/admin/bookings/${selectedReceiptBooking.booking_code}`}
                  className="text-xs text-taupe-600 hover:text-taupe-900 underline"
                >
                  Buka Detail Lengkap Booking
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReceiptModalOpen(false)}
                    className="px-4 py-2 text-xs text-taupe-600 hover:bg-champagne-100 rounded-xl transition-colors"
                  >
                    Tutup
                  </button>
                  {selectedReceiptPayment.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={isVerifyingReceipt}
                      onClick={handleQuickVerifyReceipt}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isVerifyingReceipt ? 'Memproses...' : 'Verifikasi & Kunci Jadwal'}</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Zoom Modal for Proof Image */}
      <AnimatePresence>
        {proofZoomOpen && resolvedProofImgUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setProofZoomOpen(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setProofZoomOpen(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-lg"
              aria-label="Tutup zoom resi"
            >
              ✕
            </button>
            <img
              src={resolvedProofImgUrl}
              alt="Bukti Transfer Penuh"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[92vh] object-contain rounded-xl shadow-2xl cursor-default"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
