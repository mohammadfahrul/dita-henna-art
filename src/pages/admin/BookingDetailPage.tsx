import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import {
  ArrowLeft,
  CalendarCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MessageCircle,
  Phone,
  Mail,
  MapPin,
  Package,
  Layers,
  Sparkles,
  CreditCard,
  Crown,
  History,
  Send,
  Save,
  Image as ImageIcon,
  Printer,
  Copy,
  CalendarClock,
  ExternalLink,
  Navigation,
  Calculator,
  ImageDown,
  CalendarPlus,
} from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { downloadAdminBookingIcs } from '@/utils/calendarIcs';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Booking, BookingStatus } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate, createWhatsAppLink, buildBookingWhatsAppMessage } from '@/utils/formatters';
import { downloadBookingScheduleCard } from '@/utils/bookingCardImage';
import {
  buildGoogleMapsUrl,
  calculateRecommendedTransport,
  estimateRoadDistanceKm,
  parseCoordPair,
  parseCoordsFromMapUrl,
} from '@/utils/geo';
import { openPrintableBookingInvoice } from '@/utils/bookingInvoice';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

export const BookingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const { success, error: toastError } = useToast();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  // Status Change Form
  const [selectedStatus, setSelectedStatus] = useState<BookingStatus>('SUBMITTED');
  const [adminNotes, setAdminNotes] = useState('');
  const [showManualStatus, setShowManualStatus] = useState(false);
  const [confirmRejectMode, setConfirmRejectMode] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [transportCostInput, setTransportCostInput] = useState<number>(0);
  const [selectedBaseKey, setSelectedBaseKey] = useState<'1' | '2' | ''>('');
  const [isSavingTransport, setIsSavingTransport] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Lightbox Modal for Design References
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [resolvedAttachments, setResolvedAttachments] = useState<Array<{ file_url: string; file_name?: string }>>([]);

  useEffect(() => {
    settingsService
      .getSettings()
      .then((s) => {
        setSettings(s);
        if (s.active_base_location === '1' || s.active_base_location === '2') {
          setSelectedBaseKey(s.active_base_location);
        }
      })
      .catch(() => {});
    if (id) {
      loadBookingDetail(id);
    }
  }, [id]);

  const loadBookingDetail = async (code: string) => {
    setIsLoading(true);
    try {
      const data = await bookingService.getBookingByCode(code);
      if (data) {
        setBooking(data);
        setSelectedStatus(data.status);
        setAdminNotes(data.admin_notes || '');
        setTransportCostInput(data.transport_cost || 0);

        const rawList: any[] =
          data.booking_attachments && data.booking_attachments.length > 0
            ? data.booking_attachments
            : (data as any).attachments || [];
        const normalized = await Promise.all(
          rawList
            .filter((att) => att?.file_url || att?.url)
            .map(async (att) => {
              const rawUrl: string = att.file_url || att.url;
              let finalUrl = rawUrl;
              if (isSupabaseConfigured && rawUrl.includes('/design-references/')) {
                const marker = '/design-references/';
                const idx = rawUrl.indexOf(marker);
                if (idx !== -1) {
                  const storagePath = decodeURIComponent(
                    rawUrl.slice(idx + marker.length).split('?')[0]
                  );
                  try {
                    const { data: signed } = await supabase.storage
                      .from('design-references')
                      .createSignedUrl(storagePath, 3600);
                    if (signed?.signedUrl) finalUrl = signed.signedUrl;
                  } catch {
                    // keep fallback url
                  }
                }
              }
              return {
                file_url: finalUrl,
                file_name: att.file_name || att.name || 'Referensi Desain',
              };
            })
        );
        setResolvedAttachments(normalized);
      } else {
        toastError('Data booking tidak ditemukan.');
      }
    } catch (err) {
      console.error('Error loading booking detail:', err);
      toastError('Gagal memuat rincian booking.');
    } finally {
      setIsLoading(false);
    }
  };

  const STATUS_LABELS_ID: Record<string, string> = {
    SUBMITTED: 'Permintaan Baru (Diajukan)',
    UNDER_REVIEW: 'Sedang Ditinjau Admin',
    APPROVED: 'Disetujui — Menunggu Pembayaran DP',
    DP_VERIFICATION: 'Verifikasi Bukti DP',
    CONFIRMED: 'Terkonfirmasi Resmi (Jadwal Dikunci)',
    COMPLETED: 'Acara Selesai',
    REJECTED: 'Permintaan Ditolak',
    CANCELLED: 'Dibatalkan',
    RESCHEDULE_REQUESTED: 'Pengajuan Ubah Jadwal',
    RESCHEDULE_APPROVED: 'Jadwal Baru Disetujui',
    RESCHEDULE_REJECTED: 'Jadwal Baru Ditolak',
  };

  const handleQuickStatus = async (nextStatus: BookingStatus, defaultNote: string) => {
    if (!booking) return;
    setIsUpdating(true);
    try {
      const noteToSave = adminNotes.trim() || defaultNote;
      const ok = await bookingService.updateStatus(booking.booking_code, nextStatus, noteToSave);
      if (ok) {
        success(`Status booking otomatis diperbarui menjadi: ${STATUS_LABELS_ID[nextStatus] || nextStatus}`);
        setConfirmRejectMode(false);
        setRejectReasonInput('');
        await loadBookingDetail(booking.booking_code);
      } else {
        toastError('Gagal memperbarui status booking ke server.');
      }
    } catch {
      toastError('Terjadi kesalahan saat menyimpan perubahan status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStatusChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;

    setIsUpdating(true);
    try {
      const ok = await bookingService.updateStatus(
        booking.booking_code,
        selectedStatus,
        adminNotes
      );

      if (ok) {
        success(`Status booking berhasil diubah ke ${STATUS_LABELS_ID[selectedStatus] || selectedStatus}`);
        setShowManualStatus(false);
        await loadBookingDetail(booking.booking_code);
      } else {
        toastError('Gagal memperbarui status booking ke server.');
      }
    } catch {
      toastError('Terjadi kesalahan saat menyimpan perubahan status.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <LuxuryLoader label="Memuat rincian booking..." className="py-24" />;
  }

  if (!booking) {
    return (
      <div className="card-luxury p-10 text-center space-y-4 max-w-lg mx-auto my-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="font-serif text-xl font-medium text-taupe-900">
          Booking Tidak Ditemukan
        </h2>
        <p className="text-xs text-taupe-500">
          Kode booking yang Anda cari tidak tersedia di sistem.
        </p>
        <Link to="/admin/bookings" className="btn-gold text-xs px-5 py-2.5 inline-block">
          Kembali ke Daftar Booking
        </Link>
      </div>
    );
  }

  // Generate status-specific WA chat link with prefilled context & bank details
  const waChatText = buildBookingWhatsAppMessage(booking, settings);
  const waChatLink = createWhatsAppLink(booking.customer_whatsapp, waChatText);

  const handleResolveReschedule = async (approved: boolean) => {
    if (!booking) return;
    setIsUpdating(true);
    try {
      const dateMatch = booking.reschedule_notes?.match(/(\d{4}-\d{2}-\d{2})/);
      const timeMatch = booking.reschedule_notes?.match(/(\d{2}:\d{2})/);
      const newDate = dateMatch ? dateMatch[1] : undefined;
      const newTime = timeMatch ? timeMatch[1] : undefined;

      await bookingService.resolveReschedule(
        booking.booking_code,
        approved,
        newDate,
        newTime,
        adminNotes || (approved ? 'Pengajuan perubahan jadwal disetujui.' : 'Pengajuan perubahan jadwal ditolak.')
      );
      success(approved ? 'Perubahan jadwal disetujui.' : 'Perubahan jadwal ditolak.');
      await loadBookingDetail(booking.booking_code);
    } catch {
      toastError('Gagal memproses pengajuan perubahan jadwal.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Status Badge Helper
  const renderStatusBadge = (status: BookingStatus) => {
    const map: Record<BookingStatus, { label: string; color: string; icon: any }> = {
      SUBMITTED: { label: 'Permintaan Baru', color: 'bg-amber-100 text-amber-800 border-amber-200', icon: Clock },
      UNDER_REVIEW: { label: 'Sedang Ditinjau', color: 'bg-blue-100 text-blue-800 border-blue-200', icon: Clock },
      APPROVED: { label: 'Disetujui — Menunggu DP', color: 'bg-purple-100 text-purple-800 border-purple-200', icon: Sparkles },
      DP_VERIFICATION: { label: 'Verifikasi Bukti DP', color: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: CreditCard },
      CONFIRMED: { label: 'Terkonfirmasi Resmi', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
      COMPLETED: { label: 'Selesai', color: 'bg-taupe-200 text-taupe-800 border-taupe-300', icon: CheckCircle2 },
      REJECTED: { label: 'Ditolak', color: 'bg-rose-100 text-rose-800 border-rose-200', icon: XCircle },
      CANCELLED: { label: 'Dibatalkan', color: 'bg-rose-100 text-rose-800 border-rose-200', icon: XCircle },
      RESCHEDULE_REQUESTED: { label: 'Pengajuan Reschedule', color: 'bg-amber-100 text-amber-800 border-amber-200', icon: Clock },
      RESCHEDULE_APPROVED: { label: 'Reschedule Disetujui', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
      RESCHEDULE_REJECTED: { label: 'Reschedule Ditolak', color: 'bg-rose-100 text-rose-800 border-rose-200', icon: XCircle },
    };

    const s = map[status] || { label: status, color: 'bg-taupe-100 text-taupe-700', icon: Clock };
    const Icon = s.icon;
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${s.color}`}>
        <Icon className="w-3.5 h-3.5" />
        <span>{s.label}</span>
      </span>
    );
  };

  const isRoyalBride =
    booking.package_name_snapshot?.toUpperCase().includes('ROYAL BRIDE') ||
    booking.package_id === '10000000-0000-0000-0000-000000000004';

  return (
    <div className="space-y-6 pb-20">
      {/* Navigation Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          to="/admin/bookings"
          className="inline-flex items-center gap-2 text-xs font-medium text-taupe-600 hover:text-taupe-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Booking</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const ok = await downloadBookingScheduleCard(booking, settings);
              if (ok) success('Kartu jadwal berhasil diunduh sebagai gambar PNG.');
            }}
            className="px-4 py-2 rounded-xl bg-gold-50 border border-gold-400/70 hover:bg-gold-100 text-taupe-900 text-xs font-semibold flex items-center gap-1.5 shadow-soft transition-all"
          >
            <ImageDown className="w-3.5 h-3.5 text-gold-700" />
            <span>Unduh Kartu (Gambar)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = downloadAdminBookingIcs(booking);
              if (ok) success('File jadwal (.ics) siap — tap "Buka" pada notifikasi unduhan untuk menyimpan pengingat H-1 ke Kalender HP.');
            }}
            className="px-4 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 text-taupe-800 text-xs font-medium flex items-center gap-1.5 shadow-soft transition-all"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-gold-600" />
            <span>Simpan ke Kalender HP</span>
          </button>
          <button
            type="button"
            onClick={() => openPrintableBookingInvoice(booking, settings)}
            className="px-4 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 text-taupe-800 text-xs font-medium flex items-center gap-1.5 shadow-soft transition-all"
          >
            <Printer className="w-3.5 h-3.5 text-gold-600" />
            <span>Cetak Bukti PDF</span>
          </button>
          <a
            href={waChatLink}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-2 shadow-soft transition-all"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Chat WhatsApp Klien</span>
          </a>
        </div>
      </div>

      {/* Booking Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-taupe-900">
              {booking.booking_code}
            </span>
            {renderStatusBadge(booking.status)}
          </div>
          <p className="text-xs text-taupe-500">
            Didaftarkan pada: <strong>{formatIndonesianDate(booking.created_at?.split('T')[0] || '')}</strong>
          </p>
        </div>

        {/* DP Notice Box */}
        <div className="bg-champagne-100/70 p-4 rounded-2xl border border-champagne-300 text-right space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-gold-700 tracking-wider block">
            {['CONFIRMED', 'COMPLETED'].includes(booking.status) ? 'DP Terbayar' : 'Down Payment (DP)'}
          </span>
          <p className="font-serif text-2xl font-bold text-taupe-900">
            {['CONFIRMED', 'COMPLETED'].includes(booking.status)
              ? formatRupiah(booking.deposit_amount)
              : 'Sesuai Kesepakatan'}
          </p>
          <span className="text-[11px] text-taupe-500 block">
            Total: {formatRupiah(booking.total_amount)}
            {['CONFIRMED', 'COMPLETED'].includes(booking.status) &&
              ` • Sisa: ${formatRupiah(booking.remaining_amount ?? Math.max(0, Number(booking.total_amount || 0) - Number(booking.deposit_amount || 0)))}`}
          </span>
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Detail Cards */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Customer Information Card */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-4">
            <h3 className="font-serif text-base font-semibold text-taupe-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold-500" />
              <span>Data Calon Pengantin</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-taupe-400">Nama Lengkap</span>
                <p className="font-medium text-taupe-900 text-sm">{booking.customer_name}</p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Nomor WhatsApp</span>
                <p className="font-mono font-medium text-emerald-700 text-sm flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{booking.customer_whatsapp}</span>
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Alamat Email</span>
                <p className="text-taupe-700">{booking.customer_email || 'Tidak dicantumkan'}</p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Wilayah / Kota</span>
                <p className="text-taupe-700 font-medium">{booking.event_city}</p>
              </div>
            </div>
          </div>

          {/* 2. Event & Location Card */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-4">
            <h3 className="font-serif text-base font-semibold text-taupe-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold-500" />
              <span>Detail Waktu & Lokasi Acara</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-taupe-400">Tanggal Acara</span>
                <p className="font-medium text-taupe-900 text-sm">
                  {formatIndonesianDate(booking.event_date)}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Jam Acara</span>
                <p className="font-medium text-taupe-900 text-sm">
                  Pukul {booking.event_time} WITA
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Jenis Acara</span>
                <p className="font-medium text-taupe-900">{booking.event_type}</p>
              </div>

              <div className="space-y-1">
                <span className="text-taupe-400">Alamat Lengkap Acara</span>
                <p className="text-taupe-700 leading-relaxed flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-gold-600 shrink-0 mt-0.5" />
                  <span>
                    {booking.event_address}
                    {booking.event_city ? ` (${booking.event_city})` : ''}
                  </span>
                </p>
                {(() => {
                  const clientCoords =
                    parseCoordPair(booking.event_lat, booking.event_lng) ||
                    (booking.location_map_url ? parseCoordsFromMapUrl(booking.location_map_url) : null);
                  const mapHref =
                    booking.location_map_url ||
                    buildGoogleMapsUrl(
                      clientCoords?.lat ?? booking.event_lat,
                      clientCoords?.lng ?? booking.event_lng,
                      `${booking.event_address}, ${booking.event_city}`
                    );
                  return (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <a
                        href={mapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-50 hover:bg-gold-100 border border-gold-300 text-gold-800 text-[11px] font-semibold transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{clientCoords ? 'Buka Titik Pin di Maps' : 'Cari Alamat di Maps'}</span>
                      </a>
                      {clientCoords && (
                        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Pin: {clientCoords.lat.toFixed(5)}, {clientCoords.lng.toFixed(5)}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {(booking.event_notes || booking.notes) && (
              <div className="pt-3 border-t border-champagne-200">
                <span className="text-taupe-400 text-xs block mb-1">Catatan Tambahan Acara:</span>
                <p className="text-xs text-taupe-700 bg-champagne-50 p-3 rounded-xl border border-champagne-200 italic">
                  "{booking.event_notes || booking.notes}"
                </p>
              </div>
            )}
          </div>

          {/* 3. Package & Add-ons Breakdown */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-semibold text-taupe-900 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gold-500" />
                <span>Rincian Paket & Layanan Tambahan</span>
              </h3>
              <span className="badge-gold text-[10px]">{booking.package_name_snapshot}</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-champagne-100">
                <span className="font-medium text-taupe-800">
                  {booking.package_name_snapshot} (Harga Paket Utama)
                </span>
                <span className="font-mono font-semibold text-taupe-900">
                  {formatRupiah(booking.package_price_snapshot)}
                </span>
              </div>

              {/* Add-ons list if any */}
              {booking.booking_addons && booking.booking_addons.length > 0 ? (
                <div className="space-y-1.5 pl-2">
                  <span className="text-[11px] text-taupe-400 uppercase tracking-wider block font-semibold">
                    Layanan Tambahan Terpilih:
                  </span>
                  {(booking.booking_addons || booking.addons)?.map((addon: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-taupe-600">
                      <span>
                        • {addon.service_name_snapshot || addon.service_name} ({addon.quantity} tangan/orang)
                      </span>
                      <span className="font-mono">{formatRupiah(addon.subtotal || addon.total_price || 0)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-taupe-400 italic">
                  Tidak memilih layanan tambahan (bridesmaid / telapak tangan).
                </p>
              )}

              {/* Transport cost */}
              <div className="py-3 border-t border-champagne-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-taupe-700">Biaya Transportasi Lokasi Acara</span>
                  <span className="font-mono font-medium text-taupe-900">
                    {booking.transport_cost ? formatRupiah(booking.transport_cost) : 'Belum ditentukan'}
                  </span>
                </div>

                {/* Kalkulator Jarak Dual-Base & Input Biaya Transport */}
                {(() => {
                  const clientCoords =
                    parseCoordPair(booking.event_lat, booking.event_lng) ||
                    (booking.location_map_url ? parseCoordsFromMapUrl(booking.location_map_url) : null);
                  const base1Coords = parseCoordPair(settings.base_location_1_lat, settings.base_location_1_lng);
                  const base2Coords = parseCoordPair(settings.base_location_2_lat, settings.base_location_2_lng);
                  const freeRadius = Number(settings.transport_free_radius_km ?? 5);
                  const ratePerKm = Number(settings.transport_rate_per_km ?? 4000);

                  const bases = [
                    {
                      key: '1' as const,
                      label: settings.base_location_1_label || 'Kediaman 1',
                      coords: base1Coords,
                    },
                    {
                      key: '2' as const,
                      label: settings.base_location_2_label || 'Kediaman 2',
                      coords: base2Coords,
                    },
                  ].filter((b) => b.coords !== null);

                  const activeKey = selectedBaseKey || settings.active_base_location || (bases[0]?.key ?? '');

                  const handleSaveTransport = async () => {
                    setIsSavingTransport(true);
                    try {
                      const cleanCost = Math.max(0, Math.round(Number(transportCostInput) || 0));
                      const res = await bookingService.updateTransportCost(booking.booking_code, cleanCost);
                      if (res.success) {
                        setBooking((prev) =>
                          prev
                            ? {
                                ...prev,
                                transport_cost: cleanCost,
                                total_amount:
                                  res.totalAmount ??
                                  Number(prev.package_price_snapshot) + Number(prev.addons_total || 0) + cleanCost,
                                remaining_amount:
                                  res.remainingAmount ??
                                  Math.max(
                                    0,
                                    Number(prev.package_price_snapshot) +
                                      Number(prev.addons_total || 0) +
                                      cleanCost -
                                      Number(prev.deposit_amount || 0)
                                  ),
                              }
                            : prev
                        );
                        success(`Biaya transport disimpan: ${formatRupiah(cleanCost)}`);
                      }
                    } catch {
                      toastError('Gagal menyimpan biaya transportasi.');
                    } finally {
                      setIsSavingTransport(false);
                    }
                  };

                  return (
                    <div className="p-3.5 rounded-2xl bg-ivory-50 border border-champagne-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-taupe-700 flex items-center gap-1.5">
                          <Calculator className="w-3.5 h-3.5 text-gold-600" />
                          <span>Estimasi Jarak &amp; Biaya Transport</span>
                        </span>
                        {settings.active_base_location && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-gold-100 text-gold-800 font-semibold">
                            Stay Aktif: Kediaman {settings.active_base_location}
                          </span>
                        )}
                      </div>

                      {clientCoords && bases.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {bases.map((b) => {
                            const distKm = estimateRoadDistanceKm(b.coords!, clientCoords);
                            const recommended = calculateRecommendedTransport(distKm, freeRadius, ratePerKm);
                            const isSelected = activeKey === b.key;
                            const isCurrentStay = settings.active_base_location === b.key;
                            return (
                              <button
                                key={b.key}
                                type="button"
                                onClick={() => {
                                  setSelectedBaseKey(b.key);
                                  setTransportCostInput(recommended);
                                }}
                                className={`text-left p-2.5 rounded-xl border transition-all text-[11px] space-y-1 ${
                                  isSelected
                                    ? 'bg-gold-50 border-gold-400 ring-1 ring-gold-300'
                                    : 'bg-white border-champagne-200 hover:border-champagne-300'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-semibold text-taupe-900 flex items-center gap-1">
                                    <Navigation className="w-3 h-3 text-gold-600" />
                                    {b.label}
                                  </span>
                                  {isCurrentStay && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                      Aktif
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center justify-between text-taupe-600">
                                  <span>Estimasi ± {distKm} km</span>
                                  <span className="font-mono font-bold text-gold-700">
                                    {recommended === 0 ? 'Gratis' : formatRupiah(recommended)}
                                  </span>
                                </div>
                                <span className="block text-[10px] text-taupe-400">
                                  Klik untuk terapkan ke input
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-taupe-500 leading-relaxed">
                          {!clientCoords
                            ? 'Klien belum menandai titik pin peta/GPS. Gunakan tautan alamat di atas untuk cek jarak manual, lalu isi nominal transport di bawah.'
                            : 'Titik koordinat kediaman admin belum diatur di Pengaturan Sistem → Lokasi & Transport.'}
                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-taupe-400 font-mono">
                            Rp
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={transportCostInput}
                            onChange={(e) => setTransportCostInput(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs font-mono text-taupe-900"
                            placeholder="0"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveTransport}
                          disabled={isSavingTransport}
                          className="btn-gold text-xs px-4 py-2 flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingTransport ? 'Menyimpan...' : 'Simpan Transport'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Grand Total Breakdown */}
              <div className="bg-champagne-50 p-4 rounded-2xl border border-champagne-200 space-y-2 mt-2">
                <div className="flex items-center justify-between font-semibold text-taupe-900 text-sm">
                  <span>Total Keseluruhan</span>
                  <span className="font-mono text-gold-700 text-base">
                    {formatRupiah(booking.total_amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-taupe-600">
                  <span>Down Payment (DP) 50% Paket</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {formatRupiah(booking.deposit_amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-taupe-500 text-[11px]">
                  <span>Sisa Pelunasan di Hari H</span>
                  <span className="font-mono">
                    {formatRupiah(booking.remaining_amount || booking.total_amount - booking.deposit_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Special Royal Bride Entitlement Banner */}
          {isRoyalBride && (
            <div className="p-5 rounded-2xl bg-gradient-to-r from-gold-500/15 via-gold-500/10 to-transparent border border-gold-400/50 flex items-start gap-3">
              <Crown className="w-5 h-5 text-gold-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <strong className="block text-taupe-900 font-semibold">
                  Klien Memiliki Hak Istimewa Royal Bride ✨
                </strong>
                <p className="text-taupe-600 font-light leading-relaxed">
                  Paket Royal Bride mencakup <strong>1 sesi gratis</strong> untuk Lamaran atau After Wedding (kedua tangan). Sesi ini tidak memiliki kedaluwarsa dan dapat dicatat serta ditandai pada tab <strong>Hak Royal Bride</strong>.
                </p>
                <Link
                  to="/admin/entitlements"
                  className="text-gold-700 hover:text-gold-800 underline font-medium inline-block pt-1"
                >
                  Kelola Hak Royal Bride Klien Ini →
                </Link>
              </div>
            </div>
          )}

          {/* 5. Design Reference Images */}
          {(resolvedAttachments.length > 0 || (booking as any).design_notes) && (
            <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-4">
              <h3 className="font-serif text-base font-semibold text-taupe-900 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-gold-600" />
                <span>Referensi Desain yang Diunggah Client</span>
              </h3>

              {(booking as any).design_notes && (
                <div className="p-3 rounded-xl bg-champagne-50 border border-champagne-200 text-xs text-taupe-700">
                  <span className="font-semibold text-taupe-900 block mb-0.5">Catatan Desain Client:</span>
                  <p className="italic">"{(booking as any).design_notes}"</p>
                </div>
              )}

              {resolvedAttachments.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {resolvedAttachments.map((att, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPreviewImage(att.file_url)}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-champagne-300 hover:border-gold-500 transition-all shadow-soft"
                    >
                      <img
                        src={att.file_url}
                        alt={att.file_name || `Reference ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-taupe-950/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium">
                        Perbesar
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (1 span): Status Manager & History */}
        <div className="space-y-6">
          {/* Status Update Form */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-semibold text-taupe-900 flex items-center gap-2">
                <Save className="w-4 h-4 text-gold-600" />
                <span>Kelola Status Booking</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowManualStatus(!showManualStatus)}
                className="text-[11px] font-semibold text-gold-700 hover:text-taupe-900 underline"
              >
                {showManualStatus ? 'Tutup Mode Manual' : 'Ubah Status Manual'}
              </button>
            </div>

            {/* 5-Step Linear Progress Stepper */}
            {(() => {
              const flowSteps = [
                { key: 'SUBMITTED', label: 'Pengajuan' },
                { key: 'APPROVED', label: 'Disetujui' },
                { key: 'DP_VERIFICATION', label: 'Cek DP' },
                { key: 'CONFIRMED', label: 'Terkunci' },
                { key: 'COMPLETED', label: 'Selesai' },
              ];
              const stepIdxMap: Record<string, number> = {
                SUBMITTED: 0,
                UNDER_REVIEW: 0,
                APPROVED: 1,
                DP_VERIFICATION: 2,
                CONFIRMED: 3,
                RESCHEDULE_REQUESTED: 3,
                RESCHEDULE_APPROVED: 3,
                COMPLETED: 4,
              };
              const activeIdx = stepIdxMap[booking.status] ?? -1;
              return (
                <div className="grid grid-cols-5 gap-1 pt-1 pb-2 border-b border-champagne-100 text-center">
                  {flowSteps.map((st, idx) => {
                    const done = activeIdx > idx;
                    const current = activeIdx === idx;
                    return (
                      <div key={st.key} className="flex flex-col items-center gap-1">
                        <div
                          className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${
                            done
                              ? 'bg-emerald-500 text-white'
                              : current
                              ? 'bg-taupe-900 text-gold-300 ring-2 ring-gold-300'
                              : 'bg-champagne-100 text-taupe-400'
                          }`}
                        >
                          {done ? '✓' : idx + 1}
                        </div>
                        <span
                          className={`text-[9px] leading-tight ${
                            current ? 'font-bold text-taupe-900' : 'text-taupe-500'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Smart Next-Step 1-Click Actions */}
            <div className="space-y-3 text-xs">
              {(booking.status === 'SUBMITTED' || booking.status === 'UNDER_REVIEW') && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-taupe-600 leading-relaxed">
                    Tinjau jadwal &amp; lokasi acara. Jika slot tersedia, klik tombol di bawah untuk langsung menyetujui dan membuka menu upload DP bagi klien.
                  </p>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleQuickStatus(
                        'APPROVED',
                        'Jadwal disetujui oleh admin. Silakan lakukan transfer DP sesuai kesepakatan dan unggah bukti pembayarannya.'
                      )
                    }
                    className="w-full btn-gold py-3 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isUpdating ? 'Memproses...' : 'Terima & Minta DP'}</span>
                  </button>

                  {!confirmRejectMode ? (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setConfirmRejectMode(true)}
                      className="w-full py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold transition-colors"
                    >
                      Tolak Permintaan
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                      <textarea
                        rows={2}
                        value={rejectReasonInput}
                        onChange={(e) => setRejectReasonInput(e.target.value)}
                        placeholder="Tuliskan alasan penolakan (mis. jadwal sudah penuh)..."
                        className="w-full p-2.5 rounded-xl bg-white border border-rose-300 text-xs text-taupe-900 focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmRejectMode(false)}
                          className="px-3 py-1.5 text-taupe-600 hover:bg-white rounded-lg"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating || !rejectReasonInput.trim()}
                          onClick={() =>
                            handleQuickStatus('REJECTED', rejectReasonInput.trim())
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
                        >
                          Konfirmasi Tolak
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {booking.status === 'APPROVED' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                    Booking sudah <strong>Disetujui</strong>. Menunggu klien mengunggah bukti transfer DP sesuai kesepakatan.
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleQuickStatus(
                        'CONFIRMED',
                        'DP telah diterima dan diverifikasi. Jadwal acara resmi dikunci.'
                      )
                    }
                    className="w-full btn-gold py-2.5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isUpdating ? 'Memproses...' : 'Konfirmasi DP & Kunci Jadwal'}</span>
                  </button>
                </div>
              )}

              {booking.status === 'DP_VERIFICATION' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-[11px] text-purple-900">
                    Klien sudah mengirim bukti transfer DP. Periksa di menu{' '}
                    <Link to="/admin/payments" className="underline font-semibold">
                      Pembayaran &amp; DP
                    </Link>{' '}
                    atau langsung konfirmasi di bawah jika dana sudah masuk.
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleQuickStatus(
                        'CONFIRMED',
                        'Bukti transfer DP valid dan dana telah masuk. Jadwal resmi dikunci.'
                      )
                    }
                    className="w-full btn-gold py-3 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isUpdating ? 'Memproses...' : 'Verifikasi & Kunci Jadwal'}</span>
                  </button>
                </div>
              )}

              {booking.status === 'CONFIRMED' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                    Jadwal sudah <strong>Terkonfirmasi Resmi</strong>. Jika acara telah selesai dilaksanakan, klik tombol di bawah.
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleQuickStatus(
                        'COMPLETED',
                        'Pengerjaan henna & pelunasan acara telah selesai dilaksanakan.'
                      )
                    }
                    className="w-full btn-primary py-2.5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isUpdating ? 'Memproses...' : 'Tandai Acara Selesai'}</span>
                  </button>
                </div>
              )}

              {(booking.status === 'COMPLETED' || booking.status === 'REJECTED' || booking.status === 'CANCELLED') && (
                <div className="p-3 rounded-xl bg-champagne-50 border border-champagne-200 text-[11px] text-taupe-700">
                  Status saat ini: <strong>{STATUS_LABELS_ID[booking.status] || booking.status}</strong>. Gunakan <em>Ubah Status Manual</em> di kanan atas jika perlu penyesuaian.
                </div>
              )}
            </div>

            {/* Manual Status Override Form (Indonesian Dropdown) */}
            {showManualStatus && (
              <form onSubmit={handleStatusChangeSubmit} className="space-y-4 text-xs pt-4 border-t border-champagne-200">
                <div>
                  <label className="font-semibold text-taupe-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Ubah Status Menjadi:
                  </label>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value as BookingStatus)}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none bg-white text-taupe-900 font-medium"
                  >
                    <option value="SUBMITTED">Permintaan Baru (Diajukan)</option>
                    <option value="UNDER_REVIEW">Sedang Ditinjau Admin</option>
                    <option value="APPROVED">Disetujui — Menunggu Pembayaran DP</option>
                    <option value="DP_VERIFICATION">Verifikasi Bukti DP</option>
                    <option value="CONFIRMED">Terkonfirmasi Resmi (Jadwal Dikunci)</option>
                    <option value="COMPLETED">Acara Selesai</option>
                    <option value="REJECTED">Permintaan Ditolak</option>
                    <option value="CANCELLED">Dibatalkan</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-taupe-700 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Catatan Admin / Alasan Perubahan:
                  </label>
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Contoh: Jadwal telah disetujui, menunggu bukti transfer DP 50%..."
                    className="w-full p-3 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUpdating}
                  className="w-full btn-gold text-xs py-3 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isUpdating ? (
                    <span>Menyimpan Perubahan...</span>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Status Manual</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Reschedule Request Approval Card */}
          {booking.status === 'RESCHEDULE_REQUESTED' && (
            <div className="bg-amber-50 p-5 rounded-3xl border border-amber-300 shadow-soft space-y-3">
              <h4 className="font-serif text-sm font-semibold text-amber-950 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-700" />
                <span>Permintaan Ubah Jadwal</span>
              </h4>
              <p className="text-xs text-amber-900 leading-relaxed">
                {booking.reschedule_notes || 'Klien mengajukan perubahan jadwal acara.'}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => handleResolveReschedule(true)}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Setujui Jadwal Baru
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => handleResolveReschedule(false)}
                  className="py-2 px-3 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          )}

          {/* Quick WhatsApp Action Card */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-3">
            <h4 className="font-serif text-sm font-semibold text-taupe-900 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>Komunikasi Cepat WhatsApp</span>
            </h4>
            <p className="text-xs text-taupe-500 leading-relaxed font-light">
              Pesan otomatis menyesuaikan status saat ini ({booking.status}), termasuk rincian rekening DP dan tautan cek status.
            </p>
            <div className="bg-champagne-50 p-3 rounded-xl border border-champagne-200 text-[11px] text-taupe-700 whitespace-pre-line max-h-36 overflow-y-auto font-light">
              {waChatText}
            </div>
            <div className="flex items-center gap-2">
              <a
                href={waChatLink}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center justify-center gap-2 transition-all shadow-soft"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim ke WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(waChatText);
                  success('Teks pesan WhatsApp disalin.');
                }}
                className="py-2.5 px-3 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-taupe-700 text-xs flex items-center gap-1"
                title="Salin isi pesan"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Status Change History Timeline */}
          <div className="bg-white p-6 rounded-3xl border border-champagne-200 shadow-soft space-y-4">
            <h4 className="font-serif text-sm font-semibold text-taupe-900 flex items-center gap-2">
              <History className="w-4 h-4 text-gold-600" />
              <span>Riwayat Perubahan Status</span>
            </h4>

            {booking.booking_status_history && booking.booking_status_history.length > 0 ? (
              <div className="space-y-4 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-champagne-200 text-xs">
                {(booking.booking_status_history || booking.status_history)?.map((hist: any, idx: number) => (
                  <div key={idx} className="relative pl-7 space-y-0.5">
                    <span className="absolute left-1.5 top-1.5 w-3 h-3 rounded-full bg-gold-400 border-2 border-white -translate-x-1/2" />
                    <p className="font-semibold text-taupe-900">{hist.new_status}</p>
                    <span className="text-[10px] text-taupe-400 block">
                      Oleh: {hist.changed_by_name || 'Admin'} • {formatIndonesianDate(hist.created_at?.split('T')[0] || '')}
                    </span>
                    {hist.notes && (
                      <p className="text-taupe-600 text-[11px] bg-champagne-50 p-2 rounded-lg border border-champagne-200 mt-1">
                        {hist.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-taupe-400 italic">Belum ada riwayat perubahan status.</p>
            )}
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-taupe-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="relative max-w-2xl w-full max-h-[90vh] flex flex-col items-center">
            <img
              src={previewImage}
              alt="Design Reference Preview"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <button
              onClick={() => setPreviewImage(null)}
              className="mt-3 px-4 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-medium"
            >
              Tutup Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
