import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  MessageCircle,
  Phone,
  Mail,
  CalendarCheck,
  Edit,
  Save,
  Clock,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { customerService } from '@/services/customerService';
import { bookingService } from '@/services/bookingService';
import { Customer, Booking } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate, createWhatsAppLink } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const CustomerListPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Selected customer for modal
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerBookings, setCustomerBookings] = useState<Booking[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [notesInput, setNotesInput] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch from service
      let data = await customerService.getCustomers();

      // 2. If empty, sync from existing bookings to ensure rich customer records
      if (data.length === 0) {
        const bookings = await bookingService.getBookings();
        const map: Record<string, Customer> = {};

        bookings.forEach((b) => {
          const key = b.customer_whatsapp;
          if (!map[key]) {
            map[key] = {
              id: Math.random().toString(36).substring(2, 9),
              full_name: b.customer_name,
              whatsapp_number: b.customer_whatsapp,
              email: b.customer_email || undefined,
              total_bookings: 1,
              total_spent: b.total_amount || 0,
              notes: 'Klien dari sistem reservasi online.',
              created_at: b.created_at || new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
          } else {
            const existing = map[key];
            if (existing) {
              existing.total_bookings = (existing.total_bookings || 0) + 1;
              existing.total_spent = (existing.total_spent || 0) + (b.total_amount || 0);
            }
          }
        });

        data = Object.values(map);
        localStorage.setItem('dita_local_customers', JSON.stringify(data));
      }

      setCustomers(data);
      setFilteredCustomers(data);
    } catch (err) {
      console.error('Error fetching customers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (!q.trim()) {
      setFilteredCustomers(customers);
      return;
    }
    const lower = q.toLowerCase();
    const result = customers.filter(
      (c) =>
        c.full_name?.toLowerCase().includes(lower) ||
        c.whatsapp_number?.includes(lower) ||
        c.email?.toLowerCase().includes(lower)
    );
    setFilteredCustomers(result);
  };

  const openCustomerModal = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setNotesInput(customer.notes || '');
    setModalOpen(true);

    // Fetch this customer's booking history
    try {
      const allBookings = await bookingService.getBookings();
      const history = allBookings.filter(
        (b) => b.customer_whatsapp === customer.whatsapp_number
      );
      setCustomerBookings(history);
    } catch (err) {
      console.warn('Could not load history:', err);
    }
  };

  const saveCustomerNotes = async () => {
    if (!selectedCustomer) return;
    setIsSavingNotes(true);
    try {
      await customerService.updateCustomer(selectedCustomer.id, notesInput);
      success('Catatan pelanggan berhasil diperbarui.');
      setSelectedCustomer({ ...selectedCustomer, notes: notesInput });
      loadCustomers();
    } catch {
      toastError('Gagal memperbarui catatan pelanggan.');
    } finally {
      setIsSavingNotes(false);
    }
  };

  // KPI stats
  const totalClients = customers.length;
  const totalVolume = customers.reduce((sum, c) => sum + (c.total_spent || 0), 0);

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Database Pelanggan
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Riwayat kontak calon pengantin, akumulasi pemesanan, dan catatan preferensi desain klien.
          </p>
        </div>

        {/* Quick KPI badges */}
        <div className="flex items-center gap-3">
          <div className="bg-white px-4 py-2 rounded-2xl border border-champagne-300 shadow-soft text-right">
            <span className="text-[10px] uppercase font-semibold text-taupe-400 block">
              Total Klien
            </span>
            <span className="font-serif text-lg font-bold text-taupe-900">
              {totalClients} Orang
            </span>
          </div>

          <div className="bg-white px-4 py-2 rounded-2xl border border-champagne-300 shadow-soft text-right">
            <span className="text-[10px] uppercase font-semibold text-taupe-400 block">
              Akumulasi Nilai
            </span>
            <span className="font-serif text-lg font-bold text-gold-700">
              {formatRupiah(totalVolume)}
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft">
        <div className="relative">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama pelanggan, nomor WhatsApp, atau email..."
            value={searchQuery}
            onChange={handleSearch}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 placeholder-taupe-400"
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl border border-champagne-200 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat database pelanggan...</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <Users className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada pelanggan ditemukan</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Belum ada data pelanggan yang sesuai dengan pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-3.5 px-4">Nama Pelanggan</th>
                  <th className="py-3.5 px-4">Kontak WhatsApp</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4 text-center">Jumlah Booking</th>
                  <th className="py-3.5 px-4">Total Pengeluaran</th>
                  <th className="py-3.5 px-4">Catatan Klien</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {filteredCustomers.map((c) => {
                  const waLink = createWhatsAppLink(
                    c.whatsapp_number,
                    `Halo Kak ${c.full_name}, kami dari Dita Henna Art ingin menyapa dan menanyakan kabar persiapan acara Anda.`
                  );

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-champagne-50/40 transition-colors group cursor-pointer"
                      onClick={() => openCustomerModal(c)}
                    >
                      <td className="py-3.5 px-4 font-semibold text-taupe-900">
                        {c.full_name}
                      </td>

                      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 hover:text-emerald-800 font-mono font-medium flex items-center gap-1.5"
                          title="Chat WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{c.whatsapp_number}</span>
                        </a>
                      </td>

                      <td className="py-3.5 px-4 text-taupe-600">
                        {c.email || '-'}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full bg-champagne-100 text-taupe-800 font-semibold text-[11px]">
                          {c.total_bookings}x
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-gold-700">
                        {formatRupiah(c.total_spent || 0)}
                      </td>

                      <td className="py-3.5 px-4 text-taupe-500 max-w-xs truncate italic">
                        {c.notes || 'Belum ada catatan khusus'}
                      </td>

                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openCustomerModal(c)}
                          className="px-3 py-1.5 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-taupe-700 text-xs transition-colors"
                        >
                          Rincian & Riwayat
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

      {/* Customer Detail Modal */}
      {modalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Profil Pelanggan</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  {selectedCustomer.full_name}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                ✕
              </button>
            </div>

            {/* Quick Contact & Stats */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-champagne-50 border border-champagne-200 space-y-1">
                <span className="text-taupe-400 block text-[10px] uppercase font-semibold">
                  Kontak WhatsApp
                </span>
                <p className="font-mono font-medium text-emerald-700">
                  {selectedCustomer.whatsapp_number}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-champagne-50 border border-champagne-200 space-y-1">
                <span className="text-taupe-400 block text-[10px] uppercase font-semibold">
                  Total Nilai Transaksi
                </span>
                <p className="font-mono font-bold text-gold-700">
                  {formatRupiah(selectedCustomer.total_spent || 0)}
                </p>
              </div>
            </div>

            {/* Internal Admin Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-taupe-700 block">
                Catatan Internal Admin (Preferensi Desain, Karakteristik Klien, dll):
              </label>
              <textarea
                rows={3}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Contoh: Klien menyukai desain henna maroon bold, pergelangan tangan kecil, sangat menyukai press on nails almond shape..."
                className="w-full p-3 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={isSavingNotes}
                onClick={saveCustomerNotes}
                className="btn-gold text-xs px-4 py-2 flex items-center gap-1.5 ml-auto"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingNotes ? 'Menyimpan...' : 'Simpan Catatan'}</span>
              </button>
            </div>

            {/* Booking History List */}
            <div className="space-y-2 pt-2 border-t border-champagne-200">
              <h4 className="font-serif text-sm font-semibold text-taupe-900">
                Riwayat Pemesanan ({customerBookings.length})
              </h4>

              {customerBookings.length === 0 ? (
                <p className="text-xs text-taupe-400 italic">Belum ada riwayat booking.</p>
              ) : (
                <div className="space-y-2">
                  {customerBookings.map((b) => (
                    <div
                      key={b.booking_code}
                      className="p-3 rounded-xl bg-champagne-50/50 border border-champagne-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-taupe-900 block">
                          {b.booking_code}
                        </span>
                        <span className="text-[11px] text-taupe-500">
                          {b.package_name_snapshot} • {formatIndonesianDate(b.event_date)}
                        </span>
                      </div>
                      <span className="font-semibold text-taupe-800">
                        {formatRupiah(b.total_amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
