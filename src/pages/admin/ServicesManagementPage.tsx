import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  Save,
  X,
  Sparkles,
} from 'lucide-react';
import { packageService } from '@/services/packageService';
import { AdditionalService } from '@/types/database.types';
import { formatRupiah } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const ServicesManagementPage: React.FC = () => {
  const [services, setServices] = useState<AdditionalService[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<AdditionalService | null>(null);
  const [formData, setFormData] = useState<{
    code: string;
    name: string;
    unit: string;
    price_per_unit: number;
    description: string;
    is_active: boolean;
  }>({
    code: '',
    name: '',
    unit: 'tangan',
    price_per_unit: 35000,
    description: '',
    is_active: true,
  });

  const [isSaving, setIsSaving] = useState(false);
  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    setIsLoading(true);
    try {
      const data = await packageService.getAdditionalServices(true);
      setServices(data);
    } catch (err) {
      console.error('Error fetching services:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingService(null);
    setFormData({
      code: `EXTRA_${Date.now().toString().slice(-4)}`,
      name: '',
      unit: 'tangan',
      price_per_unit: 35000,
      description: 'Layanan henna ekstra sesuai kebutuhan.',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (service: AdditionalService) => {
    setEditingService(service);
    setFormData({
      code: service.code,
      name: service.name,
      unit: service.unit,
      price_per_unit: service.price_per_unit,
      description: service.description || '',
      is_active: service.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      if (editingService) {
        await packageService.updateAdditionalService(editingService.id, formData);
        success(`Layanan ${formData.name} berhasil diperbarui.`);
      } else {
        await packageService.createAdditionalService(formData);
        success(`Layanan tambahan baru berhasil dibuat.`);
      }

      setModalOpen(false);
      loadServices();
    } catch {
      toastError('Gagal menyimpan layanan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (service: AdditionalService) => {
    if (!window.confirm(`Hapus layanan ${service.name}?`)) return;

    try {
      await packageService.deleteAdditionalService(service.id);
      success(`Layanan ${service.name} berhasil dihapus.`);
      loadServices();
    } catch {
      toastError('Gagal menghapus layanan.');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Manajemen Layanan Tambahan (Add-ons)
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Kelola tarif bridesmaid, henna telapak tangan, biaya transportasi, dan opsi layanan ekstra lainnya.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Layanan Baru</span>
        </button>
      </div>

      {/* Services Table */}
      <div className="bg-white rounded-3xl border border-champagne-300 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat layanan tambahan...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-4 px-5">Kode</th>
                  <th className="py-4 px-5">Nama Layanan</th>
                  <th className="py-4 px-5">Satuan</th>
                  <th className="py-4 px-5">Tarif per Satuan</th>
                  <th className="py-4 px-5">Deskripsi</th>
                  <th className="py-4 px-5">Status</th>
                  <th className="py-4 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-champagne-50/40 transition-colors">
                    <td className="py-4 px-5 font-mono font-bold text-taupe-900">
                      {s.code}
                    </td>

                    <td className="py-4 px-5 font-medium text-taupe-900 text-sm">
                      {s.name}
                    </td>

                    <td className="py-4 px-5 text-taupe-600">
                      per {s.unit}
                    </td>

                    <td className="py-4 px-5 font-mono font-bold text-taupe-900 text-sm">
                      {s.price_per_unit > 0 ? formatRupiah(s.price_per_unit) : 'Menyesuaikan Lokasi'}
                    </td>

                    <td className="py-4 px-5 text-taupe-600 max-w-xs">
                      {s.description || '-'}
                    </td>

                    <td className="py-4 px-5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          s.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-taupe-200 text-taupe-700'
                        }`}
                      >
                        {s.is_active ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </td>

                    <td className="py-4 px-5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(s)}
                          className="px-3 py-1.5 rounded-xl border border-champagne-300 hover:border-gold-500 text-taupe-800 text-xs font-medium flex items-center gap-1 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5 text-gold-600" />
                          <span>Ubah Tarif</span>
                        </button>
                        <button
                          onClick={() => handleDelete(s)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Edit / Add Service */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-champagne-300 shadow-2xl">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">
                  {editingService ? 'Ubah Layanan' : 'Layanan Baru'}
                </span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  {editingService ? editingService.name : 'Tambah Layanan Tambahan'}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Nama Layanan:</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Henna Bridesmaid / Keluarga"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">Tarif Harga (Rp):</label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={formData.price_per_unit}
                    onChange={(e) => setFormData({ ...formData, price_per_unit: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono font-bold"
                  />
                  <span className="text-[10px] text-taupe-400">Isi 0 jika tarif kustom</span>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">Satuan:</label>
                  <input
                    type="text"
                    required
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="e.g. tangan, orang, set"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Deskripsi Singkat:</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Keterangan layanan tambahan ini..."
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="serviceActive"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded text-gold-600 focus:ring-gold-500 w-4 h-4"
                />
                <label htmlFor="serviceActive" className="text-xs font-medium text-taupe-800 cursor-pointer">
                  Aktifkan pilihan layanan ini dalam formulir booking publik
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-champagne-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Layanan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
