import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Crown,
  Search,
  CheckCircle2,
  Clock,
  Sparkles,
  MessageCircle,
  Calendar,
  AlertCircle,
  Save,
} from 'lucide-react';
import { entitlementService } from '@/services/entitlementService';
import { bookingService } from '@/services/bookingService';
import { formatIndonesianDate, createWhatsAppLink } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const EntitlementListPage: React.FC = () => {
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [filteredEntitlements, setFilteredEntitlements] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modal to mark as used
  const [selectedEntitlement, setSelectedEntitlement] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [sessionType, setSessionType] = useState<'LAMARAN' | 'AFTER_WEDDING'>('LAMARAN');
  const [usedEventDate, setUsedEventDate] = useState(new Date().toISOString().split('T')[0]);
  const [adminNotes, setAdminNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadEntitlements();
  }, []);

  const loadEntitlements = async () => {
    setIsLoading(true);
    try {
      let data = await entitlementService.getEntitlements();

      // If empty in local preview, scan bookings for Royal Bride package
      if (data.length === 0) {
        const bookings = await bookingService.getBookings();
        const royalBookings = bookings.filter(
          (b) =>
            b.package_name_snapshot?.toUpperCase().includes('ROYAL BRIDE') ||
            b.package_id === '10000000-0000-0000-0000-000000000004'
        );

        data = royalBookings.map((b) => ({
          id: Math.random().toString(36).substring(2, 9),
          booking_id: b.booking_code,
          session_type: null,
          is_used: false,
          created_at: b.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          bookings: {
            booking_code: b.booking_code,
            customer_name: b.customer_name,
            customer_whatsapp: b.customer_whatsapp,
            event_date: b.event_date,
            package_name_snapshot: b.package_name_snapshot,
          },
        }));

        localStorage.setItem('dita_local_entitlements', JSON.stringify(data));
      }

      setEntitlements(data);
      setFilteredEntitlements(data);
    } catch (err) {
      console.error('Error fetching entitlements:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value.toLowerCase();
    setSearchQuery(q);
    if (!q.trim()) {
      setFilteredEntitlements(entitlements);
      return;
    }
    const result = entitlements.filter(
      (e) =>
        e.booking_id?.toLowerCase().includes(q) ||
        e.bookings?.customer_name?.toLowerCase().includes(q) ||
        e.bookings?.customer_whatsapp?.includes(q)
    );
    setFilteredEntitlements(result);
  };

  const openMarkUsedModal = (ent: any) => {
    setSelectedEntitlement(ent);
    setSessionType(ent.session_type || 'LAMARAN');
    setUsedEventDate(ent.used_event_date || new Date().toISOString().split('T')[0]);
    setAdminNotes(ent.admin_notes || 'Sesi gratis telah dilaksanakan untuk acara client.');
    setModalOpen(true);
  };

  const handleMarkUsed = async () => {
    if (!selectedEntitlement) return;
    setIsSaving(true);
    try {
      const ok = await entitlementService.markUsed(
        selectedEntitlement.id,
        sessionType,
        usedEventDate,
        adminNotes
      );

      if (ok) {
        success('Hak sesi gratis Royal Bride berhasil ditandai sebagai SUDAH DIGUNAKAN.');
        setModalOpen(false);
        loadEntitlements();
      } else {
        toastError('Gagal memperbarui status hak Royal Bride.');
      }
    } catch {
      toastError('Terjadi kesalahan sistem.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Crown className="w-3.5 h-3.5" />
            <span>Fasilitas Eksklusif</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Hak Istimewa Royal Bride
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Pelacakan 1 sesi henna gratis (Lamaran atau After Wedding) khusus pemesan Paket Royal Bride. Tanpa kedaluwarsa, 1x pakai.
          </p>
        </div>
      </div>

      {/* Info Notice Box */}
      <div className="p-4 rounded-2xl bg-champagne-100/70 border border-champagne-300 flex items-start gap-3 text-xs text-taupe-700">
        <Sparkles className="w-4 h-4 text-gold-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="block text-taupe-900 font-medium">Ketentuan Fasilitas Royal Bride:</strong>
          <p className="leading-relaxed font-light">
            1. Client memilih salah satu: Sesi Lamaran ATAU After Wedding.<br />
            2. Satu sesi mencakup kedua tangan tanpa batas kedaluwarsa.<br />
            3. Setiap pemesanan hanya berhak menggunakan 1 kali sesi gratis dan wajib dicatat di sistem saat digunakan.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft">
        <div className="relative">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari kode booking Royal Bride, nama pengantin, atau nomor WhatsApp..."
            value={searchQuery}
            onChange={handleSearch}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 placeholder-taupe-400"
          />
        </div>
      </div>

      {/* Entitlements Table */}
      <div className="bg-white rounded-2xl border border-champagne-200 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat data hak istimewa Royal Bride...</p>
          </div>
        ) : filteredEntitlements.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <Crown className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada data Royal Bride</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Belum ada pemesanan dengan Paket Royal Bride saat ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-3.5 px-4">Kode Booking</th>
                  <th className="py-3.5 px-4">Nama Pengantin</th>
                  <th className="py-3.5 px-4">Kontak WhatsApp</th>
                  <th className="py-3.5 px-4">Tanggal Pernikahan</th>
                  <th className="py-3.5 px-4">Pilihan Sesi Gratis</th>
                  <th className="py-3.5 px-4">Status Pemakaian</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {filteredEntitlements.map((e) => {
                  const b = e.bookings || {};
                  const waLink = createWhatsAppLink(
                    b.customer_whatsapp,
                    `Halo Kak ${b.customer_name}, kami dari Dita Henna Art ingin menanyakan mengenai penukaran hak Free 1 Sesi Henna (Lamaran/After Wedding) untuk Paket Royal Bride Anda.`
                  );

                  return (
                    <tr key={e.id} className="hover:bg-champagne-50/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-taupe-900">
                        <Link
                          to={`/admin/bookings/${e.booking_id}`}
                          className="hover:text-gold-700 underline"
                        >
                          {e.booking_id}
                        </Link>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-taupe-900">
                        {b.customer_name}
                      </td>

                      <td className="py-3.5 px-4">
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{b.customer_whatsapp}</span>
                        </a>
                      </td>

                      <td className="py-3.5 px-4 text-taupe-700">
                        {b.event_date ? formatIndonesianDate(b.event_date) : '-'}
                      </td>

                      <td className="py-3.5 px-4">
                        {e.session_type ? (
                          <span className="font-semibold text-gold-700">
                            {e.session_type === 'LAMARAN' ? 'Sesi Lamaran' : 'Sesi After Wedding'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-taupe-400 italic">
                            Belum ditentukan klien
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {e.is_used ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Sudah Digunakan</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1 w-fit">
                            <Sparkles className="w-3 h-3" />
                            <span>Belum Digunakan (Aktif)</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => openMarkUsedModal(e)}
                          className="btn-gold text-[11px] px-3 py-1.5"
                        >
                          {e.is_used ? 'Ubah Catatan' : 'Tandai Digunakan'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark Used Modal */}
      {modalOpen && selectedEntitlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-champagne-300 shadow-2xl">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Verifikasi Hak Royal Bride</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  Pencatatan Sesi Gratis
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-taupe-700 block mb-1">
                  Pilihan Sesi Gratis yang Digunakan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSessionType('LAMARAN')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      sessionType === 'LAMARAN'
                        ? 'border-gold-500 bg-gold-500/20 text-taupe-900 font-bold'
                        : 'border-champagne-300 text-taupe-600 hover:bg-champagne-100'
                    }`}
                  >
                    Sesi Lamaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionType('AFTER_WEDDING')}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      sessionType === 'AFTER_WEDDING'
                        ? 'border-gold-500 bg-gold-500/20 text-taupe-900 font-bold'
                        : 'border-champagne-300 text-taupe-600 hover:bg-champagne-100'
                    }`}
                  >
                    After Wedding
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold text-taupe-700 block mb-1">
                  Tanggal Pelaksanaan Sesi:
                </label>
                <input
                  type="date"
                  value={usedEventDate}
                  onChange={(e) => setUsedEventDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-taupe-700 block mb-1">
                  Catatan Sesi Gratis:
                </label>
                <textarea
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
                  placeholder="Contoh: Sesi henna lamaran telah dikerjakan di kediaman mempelai wanita..."
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-champagne-200">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleMarkUsed}
                className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSaving ? 'Menyimpan...' : 'Tandai Sesi Digunakan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
