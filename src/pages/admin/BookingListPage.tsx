import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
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
} from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { Booking, BookingStatus } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate, createWhatsAppLink } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const BookingListPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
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

  const { success, error: toastError } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadBookings();
  }, []);

  const loadBookings = async () => {
    setIsLoading(true);
    try {
      const data = await bookingService.getBookings();
      setBookings(data);
      applyFilters(data, activeTab, searchQuery, dateFilter);
    } catch (err) {
      console.error('Error fetching bookings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const applyFilters = (
    data: Booking[],
    tab: string,
    query: string,
    date: string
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

    // Search Query (Code, Name, WhatsApp)
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(
        (b) =>
          b.booking_code.toLowerCase().includes(q) ||
          b.customer_name.toLowerCase().includes(q) ||
          b.customer_whatsapp.includes(q)
      );
    }

    // Date Filter
    if (date) {
      result = result.filter((b) => b.event_date === date);
    }

    setFilteredBookings(result);
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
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
    setFilteredBookings(bookings);
  };

  const openActionModal = (booking: Booking, status: BookingStatus) => {
    setSelectedBooking(booking);
    setTargetStatus(status);
    setAdminNotes(
      status === 'APPROVED'
        ? 'Permintaan booking disetujui. Silakan lakukan pembayaran DP 50% untuk mengunci jadwal.'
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
            placeholder="Cari kode booking (e.g. DHA-...), nama pelanggan, atau nomor WA..."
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
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat data permintaan booking...</p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <CalendarCheck className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada data booking</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Tidak ditemukan data yang sesuai dengan filter yang dipilih. Coba reset pencarian atau status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-3.5 px-4">Kode Booking</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Tanggal & Waktu Acara</th>
                  <th className="py-3.5 px-4">Paket & Total</th>
                  <th className="py-3.5 px-4">Wajib DP (50%)</th>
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
                        <span className="text-[10px] text-taupe-400">
                          (50% harga paket)
                        </span>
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
    </div>
  );
};
