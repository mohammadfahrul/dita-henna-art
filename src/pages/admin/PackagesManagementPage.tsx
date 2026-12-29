import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import {
  Package as PackageIcon,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Sparkles,
  Save,
  Eye,
  Layers,
  X,
  PlusCircle,
} from 'lucide-react';
import { packageService } from '@/services/packageService';
import { Package, ImageFrameConfig } from '@/types/database.types';
import { HoverEditableImage } from '@/components/admin/HoverEditableImage';
import { ImagePreviewModal } from '@/components/admin/ImagePreviewModal';
import { formatRupiah, getImageFrameStyle } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const PackagesManagementPage: React.FC = () => {
  const [packages, setPackages] = useState<Package[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<Package | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    slug: string;
    tagline: string;
    price: number;
    description: string;
    image_url: string;
    image_frame: ImageFrameConfig;
    is_active: boolean;
    features: string[];
  }>({
    name: '',
    slug: '',
    tagline: '',
    price: 320000,
    description: '',
    image_url: '',
    image_frame: { zoom: 100, posX: 50, posY: 50 },
    is_active: true,
    features: [''],
  });

  const [newFeatureInput, setNewFeatureInput] = useState('');
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadPackages();
  }, []);

  const loadPackages = async () => {
    setIsLoading(true);
    try {
      const data = await packageService.getPackages(true);
      setPackages(data);
    } catch (err) {
      console.error('Error fetching packages:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingPackage(null);
    setFormData({
      name: '',
      slug: '',
      tagline: 'Desain Eksklusif Henna Pengantin',
      price: 350000,
      description: 'Layanan henna spesial dengan formula berkualitas tinggi.',
      image_url: 'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?auto=format&fit=crop&w=800&q=80',
      image_frame: { zoom: 100, posX: 50, posY: 50 },
      is_active: true,
      features: [
        'Henna untuk kedua tangan',
        'Desain simpel dan elegan',
        'Termasuk satu pasang Press On Nails (dipinjamkan)',
      ],
    });
    setModalOpen(true);
  };

  const openEditModal = (pkg: Package) => {
    setEditingPackage(pkg);
    setFormData({
      name: pkg.name,
      slug: pkg.slug,
      tagline: pkg.tagline || '',
      price: pkg.price,
      description: pkg.description || '',
      image_url: pkg.image_url || '',
      image_frame: pkg.image_frame || { zoom: 100, posX: 50, posY: 50 },
      is_active: pkg.is_active,
      features: pkg.features && pkg.features.length > 0 ? [...pkg.features] : [''],
    });
    setModalOpen(true);
  };

  const handleAddFeature = () => {
    if (!newFeatureInput.trim()) return;
    setFormData((prev) => ({
      ...prev,
      features: [...prev.features, newFeatureInput.trim()],
    }));
    setNewFeatureInput('');
  };

  const handleRemoveFeature = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    // Auto-include any pending text in newFeatureInput if admin forgot to click "Tambah"
    const mergedFeatures = [
      ...formData.features,
      ...(newFeatureInput.trim() ? [newFeatureInput.trim()] : []),
    ]
      .map((f) => f.trim())
      .filter(Boolean);

    const payloadToSave = {
      ...formData,
      features: mergedFeatures,
    };

    try {
      if (editingPackage) {
        await packageService.updatePackage(editingPackage.id, payloadToSave);
        success(`Paket ${payloadToSave.name} dan fasilitasnya berhasil disimpan.`);
      } else {
        const slug = payloadToSave.slug || payloadToSave.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
        await packageService.createPackage({
          ...payloadToSave,
          slug,
          sort_order: packages.length + 1,
        });
        success(`Paket baru ${payloadToSave.name} berhasil ditambahkan.`);
      }

      setNewFeatureInput('');
      setModalOpen(false);
      loadPackages();
    } catch {
      toastError('Gagal menyimpan data paket.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (pkg: Package) => {
    if (!window.confirm(`Hapus paket ${pkg.name}? Tindakan ini tidak dapat dibatalkan.`)) return;

    try {
      await packageService.deletePackage(pkg.id);
      success(`Paket ${pkg.name} berhasil dihapus.`);
      loadPackages();
    } catch {
      toastError('Gagal menghapus paket.');
    }
  };

  const handleToggleActive = async (pkg: Package) => {
    try {
      await packageService.updatePackage(pkg.id, { is_active: !pkg.is_active });
      success(`Status paket ${pkg.name} diubah menjadi ${!pkg.is_active ? 'AKTIF' : 'NON-AKTIF'}.`);
      loadPackages();
    } catch {
      toastError('Gagal mengubah status aktif.');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Manajemen Paket & Pricelist
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Ubah nama, harga, deskripsi, dan rincian fasilitas paket tanpa mengubah kode program frontend.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Paket Baru</span>
        </button>
      </div>

      {/* Package Cards Grid */}
      {isLoading ? (
        <LuxuryLoader label="Memuat paket henna..." className="py-24" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-white rounded-3xl border shadow-soft overflow-hidden flex flex-col justify-between transition-all ${
                pkg.is_active ? 'border-champagne-300' : 'border-taupe-300 opacity-60'
              }`}
            >
              <div>
                {/* Image */}
                <div className="relative h-44 bg-champagne-100 overflow-hidden">
                  <img
                    src={pkg.image_url}
                    alt={pkg.name}
                    className="w-full h-full object-cover"
                    style={getImageFrameStyle(pkg.image_frame)}
                  />
                  <div className="absolute top-3 right-3 flex items-center gap-1">
                    <button
                      onClick={() => handleToggleActive(pkg)}
                      className={`text-[10px] px-2.5 py-1 rounded-full font-semibold transition-colors shadow-soft ${
                        pkg.is_active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-taupe-600 text-white'
                      }`}
                    >
                      {pkg.is_active ? 'Aktif' : 'Non-Aktif'}
                    </button>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 space-y-3">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-gold-600 tracking-wider block">
                      {pkg.tagline || 'Henna Collection'}
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-taupe-900 leading-snug">
                      {pkg.name}
                    </h3>
                  </div>

                  <div className="py-2 border-y border-champagne-200">
                    <span className="font-serif text-2xl font-bold text-taupe-900">
                      {formatRupiah(pkg.price)}
                    </span>
                    <span className="text-[11px] text-taupe-400 block">
                      DP: <strong>Sesuai Kesepakatan Admin</strong>
                    </span>
                  </div>

                  {/* Facilities snippet */}
                  <div className="space-y-1 text-xs text-taupe-600">
                    <span className="text-[10px] font-semibold uppercase text-taupe-400 tracking-wider block">
                      Fasilitas ({pkg.features?.length || 0}):
                    </span>
                    <ul className="space-y-1">
                      {pkg.features?.slice(0, 3).map((feat, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px] leading-tight">
                          <span className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0 mt-1" />
                          <span>{feat}</span>
                        </li>
                      ))}
                      {(pkg.features?.length || 0) > 3 && (
                        <li className="text-[10px] text-gold-700 italic">
                          +{pkg.features!.length - 3} fasilitas lainnya
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-4 bg-champagne-50/60 border-t border-champagne-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => openEditModal(pkg)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-champagne-300 hover:border-gold-500 text-taupe-800 text-xs font-medium flex items-center gap-1.5 transition-colors shadow-soft"
                >
                  <Edit className="w-3.5 h-3.5 text-gold-600" />
                  <span>Edit Paket</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(pkg)}
                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Hapus Paket"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Package Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-taupe-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-champagne-300 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Fixed Modal Header */}
            <div className="flex items-start justify-between border-b border-champagne-200 px-5 sm:px-8 py-4 sm:py-5 shrink-0 bg-white">
              <div>
                <span className="badge-gold text-[10px]">
                  {editingPackage ? 'Edit Paket Henna' : 'Tambah Paket Baru'}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-medium text-taupe-900 mt-1">
                  {editingPackage ? editingPackage.name : 'Formulir Paket Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1.5 rounded-xl hover:bg-champagne-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
              {/* Scrollable Form Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">Nama Paket:</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. PACKAGE 01 — BASIC"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none font-medium text-taupe-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">Tarif Harga (Rp):</label>
                  <input
                    type="number"
                    required
                    min="10000"
                    step="10000"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none font-mono font-bold text-taupe-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">Tagline Singkat:</label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    placeholder="e.g. Simple & Elegant"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">URL Foto Representatif:</label>
                  <input
                    type="text"
                    required
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Deskripsi Paket:</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Keterangan singkat mengenai paket ini..."
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-taupe-700 block">
                  Foto Paket:
                </label>
                <div className="max-w-xs">
                  <HoverEditableImage
                    src={formData.image_url}
                    alt={formData.name || 'Foto Paket'}
                    frame={formData.image_frame}
                    aspectClass="aspect-[16/9]"
                    onEditClick={() => setImageModalOpen(true)}
                  />
                </div>
              </div>

              <ImagePreviewModal
                isOpen={imageModalOpen}
                onClose={() => setImageModalOpen(false)}
                title="Ubah & Atur Foto Paket"
                sizeLabel="Rasio 16:9 • Banner Kartu Paket"
                initialImageUrl={formData.image_url}
                initialFrame={formData.image_frame}
                aspectClass="aspect-[16/9]"
                onApply={(url, frame) => setFormData({ ...formData, image_url: url, image_frame: frame })}
              />

              {/* Dynamic Feature List Manager */}
              <div className="space-y-2.5 pt-3 border-t border-champagne-200">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-taupe-700 block text-xs">
                    Daftar Fasilitas Paket ({formData.features.filter((f) => f.trim()).length} poin):
                  </label>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gold-50 hover:bg-gold-100 text-gold-700 border border-gold-300 text-[11px] font-semibold transition-colors disabled:opacity-50"
                  >
                    <Save className="w-3 h-3" />
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan Fasilitas'}</span>
                  </button>
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {formData.features.map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-taupe-400 w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={feat}
                        onChange={(e) => {
                          const updated = [...formData.features];
                          updated[idx] = e.target.value;
                          setFormData({ ...formData, features: updated });
                        }}
                        placeholder="Isi poin fasilitas..."
                        className="flex-1 p-2 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveFeature(idx)}
                        className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Hapus fasilitas ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newFeatureInput}
                    onChange={(e) => setNewFeatureInput(e.target.value)}
                    placeholder="Tambah poin fasilitas baru..."
                    className="flex-1 p-2 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddFeature();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddFeature}
                    className="px-3 py-2 bg-champagne-200 hover:bg-champagne-300 text-taupe-800 rounded-xl font-medium flex items-center gap-1 shrink-0"
                  >
                    <PlusCircle className="w-3.5 h-3.5 text-gold-600" />
                    <span>Tambah</span>
                  </button>
                </div>
                <p className="text-[11px] text-taupe-400">
                  Tip: Setelah menambah, mengubah, atau menghapus poin fasilitas, klik <strong>Simpan Fasilitas</strong> atau <strong>Simpan Paket</strong> di bawah agar tersimpan ke server.
                </p>
              </div>

              {/* Active Toggle */}
              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="packageActive"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded text-gold-600 focus:ring-gold-500 w-4 h-4"
                />
                <label htmlFor="packageActive" className="text-xs font-medium text-taupe-800 cursor-pointer">
                  Tampilkan paket ini secara publik di website (Status Aktif)
                </label>
              </div>
              </div>

              {/* Sticky Submit Footer */}
              <div className="flex items-center justify-end gap-3 px-5 sm:px-8 py-3.5 sm:py-4 border-t border-champagne-200 bg-ivory-50/95 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-gold text-xs px-6 py-2.5 flex items-center gap-1.5 disabled:opacity-50 shadow-soft"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Paket'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
