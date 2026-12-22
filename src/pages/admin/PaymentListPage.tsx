import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import { motion, AnimatePresence } from 'motion/react';
import {
  CreditCard,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  AlertCircle,
  FileText,
  DollarSign,
  Sparkles,
  ExternalLink,
  MessageCircle,
  ZoomIn,
} from 'lucide-react';
import { paymentService } from '@/services/paymentService';
import { bookingService } from '@/services/bookingService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Payment, PaymentStatus } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate, createWhatsAppLink, buildBookingWhatsAppMessage, formatThousandInput } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const PaymentListPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filteredPayments, setFilteredPayments] = useState<Payment[]>([]);
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Verification modal state
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [resolvedProofImgUrl, setResolvedProofImgUrl] = useState<string | null>(null);
  const [linkedBooking, setLinkedBooking] = useState<any | null>(null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [verifiedAmountInput, setVerifiedAmountInput] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [confirmRejectMode, setConfirmRejectMode] = useState(false);
  const [proofZoomOpen, setProofZoomOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadPayments();
    settingsService.getSettings().then(setSettings).catch(() => {});
  }, []);

  const loadPayments = async () => {
    setIsLoading(true);
    try {
      const data = await paymentService.getPayments();
      setPayments(data);
      applyFilter(data, activeTab, searchQuery);
    } catch (err) {
      console.error('Error fetching payments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getPaymentBookingCode = (p: Payment): string => {
    return (p as any).bookings?.booking_code || (p as any).booking_code || p.booking_id;
  };

  const applyFilter = (data: Payment[], tab: string, query: string) => {
    let result = [...data];

    if (tab === 'PENDING') {
      result = result.filter((p) => p.status === 'PENDING');
    } else if (tab === 'VERIFIED') {
      result = result.filter((p) => p.status === 'VERIFIED');
    } else if (tab === 'REJECTED') {
      result = result.filter((p) => p.status === 'REJECTED');
    }

    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(
        (p) =>
          getPaymentBookingCode(p).toLowerCase().includes(q) ||
          (p as any).bookings?.customer_name?.toLowerCase().includes(q) ||
          p.payment_method?.toLowerCase().includes(q)
      );
    }

    setFilteredPayments(result);
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    applyFilter(payments, tab, searchQuery);
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    applyFilter(payments, activeTab, q);
  };

  const openVerifyModal = async (payment: Payment) => {
    const code = getPaymentBookingCode(payment);
    setSelectedPayment(payment);
    setResolvedProofImgUrl(payment.proof_file_url || null);
    setVerifiedAmountInput(String(payment.amount || ''));
    setAdminNotes(payment.notes || 'Pembayaran DP telah diverifikasi dan masuk ke rekening bank.');
    setRejectionReason('');
    setConfirmRejectMode(false);
    setProofZoomOpen(false);
    setVerifyModalOpen(true);

    // Resolve signed URL if proof is stored in the private payment-proofs bucket
    if (
      isSupabaseConfigured &&
      payment.proof_file_url &&
      payment.proof_file_url.includes('/payment-proofs/')
    ) {
      const marker = '/payment-proofs/';
      const idx = payment.proof_file_url.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(payment.proof_file_url.slice(idx + marker.length).split('?')[0]);
        supabase.storage
          .from('payment-proofs')
          .createSignedUrl(storagePath, 3600)
          .then(({ data }) => {
            if (data?.signedUrl) setResolvedProofImgUrl(data.signedUrl);
          })
          .catch(() => {});
      }
    }

    try {
      const b = await bookingService.getBookingByCode(code);
      setLinkedBooking(b);
    } catch {
      setLinkedBooking(null);
    }
  };

  const handleProcessPayment = async (status: PaymentStatus) => {
    if (!selectedPayment) return;
    if (status === 'REJECTED' && !rejectionReason.trim()) {
      toastError('Mohon isi alasan penolakan bukti transfer terlebih dahulu.');
      return;
    }
    setIsProcessing(true);
    const code = getPaymentBookingCode(selectedPayment);

    const finalVerifiedAmount = Number(String(verifiedAmountInput || '').replace(/\D/g, '')) || selectedPayment.amount;

    try {
      const ok = await paymentService.verifyPayment(
        selectedPayment.id,
        status,
        adminNotes,
        rejectionReason,
        status === 'VERIFIED' ? finalVerifiedAmount : undefined
      );

      if (ok) {
        // If payment is verified, automatically confirm the booking!
        if (status === 'VERIFIED') {
          await bookingService.updateStatus(
            code,
            'CONFIRMED',
            `DP sebesar ${formatRupiah(finalVerifiedAmount)} terverifikasi. Booking resmi terkonfirmasi.`
          );
          success(`Pembayaran diverifikasi! Booking ${code} otomatis CONFIRMED.`);
        } else {
          success(`Pembayaran ditandai sebagai REJECTED.`);
        }

        setVerifyModalOpen(false);
        loadPayments();
      } else {
        toastError('Gagal memproses verifikasi pembayaran.');
      }
    } catch {
      toastError('Terjadi kesalahan saat memproses pembayaran.');
    } finally {
      setIsProcessing(false);
    }
  };

  const countPending = payments.filter((p) => p.status === 'PENDING').length;
  const totalVerifiedSum = payments
    .filter((p) => p.status === 'VERIFIED')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Pembayaran & Verifikasi DP
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Verifikasi bukti transfer Down Payment (50%) dan pelunasan dari calon pengantin secara akurat.
          </p>
        </div>

        {/* Quick KPI stats */}
        <div className="flex items-center gap-3">
          <div className="bg-white px-4 py-2 rounded-2xl border border-champagne-300 shadow-soft text-right">
            <span className="text-[10px] uppercase font-semibold text-amber-600 block">
              Perlu Verifikasi
            </span>
            <span className="font-serif text-lg font-bold text-amber-700">
              {countPending} Transaksi
            </span>
          </div>

          <div className="bg-white px-4 py-2 rounded-2xl border border-champagne-300 shadow-soft text-right">
            <span className="text-[10px] uppercase font-semibold text-emerald-600 block">
              DP Terverifikasi
            </span>
            <span className="font-serif text-lg font-bold text-emerald-700">
              {formatRupiah(totalVerifiedSum)}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-champagne-300 pb-2">
        {[
          { key: 'ALL', label: 'Semua Transaksi', count: payments.length },
          { key: 'PENDING', label: 'Menunggu Verifikasi', count: countPending, alert: countPending > 0 },
          { key: 'VERIFIED', label: 'Telah Diverifikasi' },
          { key: 'REJECTED', label: 'Ditolak' },
        ].map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-medium transition-colors flex items-center gap-2 ${
                isSelected
                  ? 'text-ivory-50'
                  : 'text-taupe-600 hover:bg-champagne-100 hover:text-taupe-900'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="admin-payment-tab"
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

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft">
        <div className="relative">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari kode booking (DHA-...) atau metode pembayaran..."
            value={searchQuery}
            onChange={handleSearch}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 placeholder-taupe-400"
          />
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-2xl border border-champagne-200 shadow-soft overflow-hidden">
        {isLoading ? (
          <LuxuryLoader label="Memuat data pembayaran..." />
        ) : filteredPayments.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <CreditCard className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada riwayat pembayaran</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Belum ada transaksi pembayaran yang sesuai dengan kriteria filter saat ini.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-champagne-100">
              {filteredPayments.map((p) => {
                const code = getPaymentBookingCode(p);
                return (
                  <div key={`mp-${p.id}`} className="p-4 space-y-3 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/admin/bookings/${code}`}
                          className="font-mono text-xs font-bold text-taupe-900 hover:text-gold-700 underline"
                        >
                          {code}
                        </Link>
                        {(p as any).bookings?.customer_name && (
                          <p className="text-xs font-medium text-taupe-800 mt-0.5">
                            {(p as any).bookings.customer_name}
                          </p>
                        )}
                        <p className="text-[10px] text-taupe-400">
                          {formatIndonesianDate(p.created_at?.split('T')[0] || '')}
                        </p>
                      </div>

                      {p.status === 'VERIFIED' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : p.status === 'PENDING' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>Perlu Verifikasi</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1 shrink-0">
                          <XCircle className="w-3 h-3" />
                          <span>Ditolak</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-champagne-50/70 p-3 rounded-xl border border-champagne-200/80 text-xs">
                      <div>
                        <span className="text-[10px] text-taupe-400 block">
                          {p.payment_type === 'DP' ? 'Down Payment (50%)' : p.payment_type} •{' '}
                          {p.payment_method === 'BANK_TRANSFER' ? 'Transfer Bank' : p.payment_method}
                        </span>
                        <p className="font-mono font-bold text-sm text-taupe-900">
                          {formatRupiah(p.amount)}
                        </p>
                      </div>
                      {p.proof_file_url ? (
                        <button
                          type="button"
                          onClick={() => openVerifyModal(p)}
                          className="inline-flex items-center gap-1.5 text-xs text-gold-700 font-semibold underline shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Resi</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-taupe-400 italic">Tanpa lampiran</span>
                      )}
                    </div>

                    <div className="flex items-center justify-end">
                      {p.status === 'PENDING' ? (
                        <button
                          onClick={() => openVerifyModal(p)}
                          className="w-full btn-gold text-xs py-2 flex items-center justify-center gap-1"
                        >
                          Verifikasi Pembayaran
                        </button>
                      ) : (
                        <button
                          onClick={() => openVerifyModal(p)}
                          className="w-full py-2 rounded-xl bg-champagne-100 hover:bg-champagne-200 text-taupe-700 text-xs font-medium transition-colors"
                        >
                          Lihat Detail
                        </button>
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
                  <th className="py-3.5 px-4">Tipe Pembayaran</th>
                  <th className="py-3.5 px-4">Metode</th>
                  <th className="py-3.5 px-4">Nominal</th>
                  <th className="py-3.5 px-4">Bukti Transfer</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-champagne-50/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-taupe-900">
                      <Link
                        to={`/admin/bookings/${getPaymentBookingCode(p)}`}
                        className="hover:text-gold-700 underline"
                      >
                        {getPaymentBookingCode(p)}
                      </Link>
                      {(p as any).bookings?.customer_name && (
                        <span className="text-[11px] text-taupe-700 block font-sans font-medium">
                          {(p as any).bookings.customer_name}
                        </span>
                      )}
                      <span className="text-[10px] text-taupe-400 block font-sans font-light">
                        {formatIndonesianDate(p.created_at?.split('T')[0] || '')}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-champagne-100 text-taupe-800">
                        {p.payment_type === 'DP' ? 'Down Payment (50%)' : p.payment_type}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-taupe-700 font-medium">
                      {p.payment_method === 'BANK_TRANSFER'
                        ? 'Transfer Bank (BCA)'
                        : p.payment_method}
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-taupe-900 text-sm">
                      {formatRupiah(p.amount)}
                    </td>

                    <td className="py-3.5 px-4">
                      {p.proof_file_url ? (
                        <button
                          type="button"
                          onClick={() => openVerifyModal(p)}
                          className="flex items-center gap-1.5 text-xs text-gold-700 hover:text-gold-900 font-medium underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Resi</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-taupe-400 italic">Tanpa lampiran</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {p.status === 'VERIFIED' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : p.status === 'PENDING' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 w-fit">
                          <Clock className="w-3 h-3" />
                          <span>Perlu Verifikasi</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1 w-fit">
                          <XCircle className="w-3 h-3" />
                          <span>Ditolak</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {p.status === 'PENDING' ? (
                        <button
                          onClick={() => openVerifyModal(p)}
                          className="btn-gold text-[11px] px-3 py-1.5 inline-flex items-center gap-1"
                        >
                          Verifikasi
                        </button>
                      ) : (
                        <button
                          onClick={() => openVerifyModal(p)}
                          className="text-taupe-500 hover:text-taupe-900 text-xs px-2 py-1 rounded-lg hover:bg-champagne-100 transition-colors"
                        >
                          Detail
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Verification & Proof Modal */}
      <AnimatePresence>
        {verifyModalOpen && selectedPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setVerifyModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm"
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-5 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Pemeriksaan Bukti Transfer</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  Verifikasi Pembayaran {getPaymentBookingCode(selectedPayment)}
                </h3>
              </div>
              <button
                onClick={() => setVerifyModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                ✕
              </button>
            </div>

            {/* Proof Image Box */}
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
                    alt="Bukti Transfer"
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

            {/* Transaction Data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-champagne-50 p-4 rounded-2xl border border-champagne-200">
              <div>
                <span className="text-taupe-500 block text-[10px] font-semibold uppercase mb-1">
                  Nominal DP Diterima (Rp)
                </span>
                {selectedPayment.status === 'PENDING' ? (
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-taupe-500">
                      Rp.
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandInput(verifiedAmountInput)}
                      onChange={(e) => setVerifiedAmountInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="300.000"
                      className="w-full pl-10 pr-3 py-1.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none font-mono font-bold text-sm text-gold-700"
                    />
                  </div>
                ) : (
                  <p className="font-mono font-bold text-base text-gold-700">
                    {formatRupiah(selectedPayment.amount)}
                  </p>
                )}
              </div>
              <div>
                <span className="text-taupe-400 block text-[10px]">Metode Pembayaran</span>
                <p className="font-semibold text-taupe-900 mt-1">
                  {selectedPayment.payment_method === 'BANK_TRANSFER' ? 'Transfer Bank' : selectedPayment.payment_method}
                </p>
              </div>
            </div>

            {/* Notes Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-taupe-700 block">
                Catatan Verifikasi Admin:
              </label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
                placeholder="Catatan verifikasi atau konfirmasi bank..."
              />
            </div>

            {/* WhatsApp Client Notification */}
            {linkedBooking?.customer_whatsapp && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs">
                <span className="text-emerald-900 font-medium">
                  Kabari klien ({linkedBooking.customer_name}) via WhatsApp:
                </span>
                <a
                  href={createWhatsAppLink(
                    linkedBooking.customer_whatsapp,
                    buildBookingWhatsAppMessage(
                      {
                        ...linkedBooking,
                        status: selectedPayment.status === 'VERIFIED' ? 'CONFIRMED' : linkedBooking.status,
                      },
                      settings
                    )
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat WhatsApp</span>
                </a>
              </div>
            )}

            {/* Rejection Confirmation Box */}
            {confirmRejectMode && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-rose-900 block">
                    Konfirmasi Penolakan Bukti Transfer
                  </span>
                  <p className="text-[11px] text-rose-700">
                    Tuliskan alasan yang jelas agar dapat dicatat pada riwayat verifikasi.
                  </p>
                </div>
                <textarea
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Contoh: Nominal transfer tidak sesuai atau foto resi buram/terpotong."
                  className="w-full p-2.5 rounded-xl bg-white border border-rose-300 text-xs text-taupe-900 focus:border-rose-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setConfirmRejectMode(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-taupe-600 hover:bg-white transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing || !rejectionReason.trim()}
                    onClick={() => handleProcessPayment('REJECTED')}
                    className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {isProcessing ? 'Memproses...' : 'Konfirmasi Tolak Bukti'}
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-champagne-200">
              {!confirmRejectMode ? (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setConfirmRejectMode(true)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors border border-rose-200 disabled:opacity-50"
                >
                  Tolak Bukti
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVerifyModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
                >
                  Tutup
                </button>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleProcessPayment('VERIFIED')}
                  className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isProcessing ? 'Memproses...' : 'Verifikasi & Kunci Booking'}</span>
                </button>
              </div>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Zoom Lightbox for Payment Proof */}
      <AnimatePresence>
        {proofZoomOpen && resolvedProofImgUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setProofZoomOpen(false)}
            className="fixed inset-0 z-[60] bg-taupe-950/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setProofZoomOpen(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="Tutup zoom resi"
            >
              ✕
            </button>
            <motion.img
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              src={resolvedProofImgUrl}
              alt="Zoom Bukti Transfer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[95vw] object-contain rounded-2xl shadow-2xl cursor-default"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
