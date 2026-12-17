import React, { useState, useEffect } from 'react';
import {
  Image as ImageIcon,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  CheckCircle2,
  X,
  Sparkles,
  Save,
  Filter,
  Tag,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { portfolioService } from '@/services/portfolioService';
import { categoryService, DEFAULT_HENNA_CATEGORIES } from '@/services/packageService';
import { PortfolioItem, ImageFrameConfig } from '@/types/database.types';
import { HoverEditableImage } from '@/components/admin/HoverEditableImage';
import { ImagePreviewModal } from '@/components/admin/ImagePreviewModal';
import { getImageFrameStyle } from '@/utils/formatters';
import { processImageFileWithStats, formatFileSize, isSupportedImageFile } from '@/utils/imageUpload';
import { useToast } from '@/context/ToastContext';

export const PortfolioManagementPage: React.FC = () => {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<PortfolioItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioItem | null>(null);
  const [formData, setFormData] = useState<{
    title: string;
    category: PortfolioItem['category'];
    image_url: string;
    image_frame: ImageFrameConfig;
    description: string;
    is_published: boolean;
    sort_order: number;
  }>({
    title: '',
    category: 'Bridal',
    image_url: '',
    image_frame: { zoom: 100, posX: 50, posY: 50 },
    description: '',
    is_published: true,
    sort_order: 1,
  });

  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [editingCatIndex, setEditingCatIndex] = useState<number | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [compressionNote, setCompressionNote] = useState('');
  const { success, error: toastError } = useToast();

  const [categories, setCategories] = useState<string[]>(DEFAULT_HENNA_CATEGORIES);

  useEffect(() => {
    loadPortfolio();
  }, []);

  const loadPortfolio = async () => {
    setIsLoading(true);
    try {
      const [data, catData] = await Promise.all([
        portfolioService.getAllPortfolio(),
        categoryService.getCategories(),
      ]);
      setItems(data);
      setCategories(catData);
      applyCategoryFilter(data, activeCategory);
    } catch (err) {
      console.error('Error fetching portfolio:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const applyCategoryFilter = (data: PortfolioItem[], cat: string) => {
    if (cat === 'ALL') {
      setFilteredItems(data);
    } else {
      setFilteredItems(data.filter((item) => item.category === cat));
    }
  };

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    applyCategoryFilter(items, cat);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      title: '',
      category: categories[0] || 'Bridal',
      image_url: '',
      image_frame: { zoom: 100, posX: 50, posY: 50 },
      description: '',
      is_published: true,
      sort_order: items.length + 1,
    });
    setCompressionNote('');
    setModalOpen(true);
  };

  const openEditModal = (item: PortfolioItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      category: item.category,
      image_url: item.image_url,
      image_frame: item.image_frame || { zoom: 100, posX: 50, posY: 50 },
      description: item.description || '',
      is_published: item.is_published,
      sort_order: item.sort_order,
    });
    setCompressionNote('');
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSupportedImageFile(file)) {
      toastError('Mohon pilih file gambar (JPG, PNG, WEBP, atau HEIC).');
      e.target.value = '';
      return;
    }

    setIsProcessingFile(true);
    setCompressionNote('');
    try {
      const result = await processImageFileWithStats(file, { maxBytes: 300 * 1024 });
      setFormData((prev) => ({
        ...prev,
        image_url: result.dataUrl,
        image_frame: { zoom: 100, posX: 50, posY: 50 },
      }));
      const note = result.wasCompressed
        ? `Gambar dioptimalkan (${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)}).`
        : `Gambar siap digunakan (${formatFileSize(result.originalBytes)}).`;
      setCompressionNote(note);
      success(note);
    } catch (err: any) {
      toastError(err?.message || 'Gagal memproses file foto.');
    } finally {
      setIsProcessingFile(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.image_url) {
      toastError('Mohon sediakan URL gambar atau unggah foto portofolio.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingItem) {
        await portfolioService.updatePortfolioItem(editingItem.id, formData);
        success(`Karya "${formData.title}" berhasil diperbarui.`);
      } else {
        await portfolioService.addPortfolioItem(formData);
        success(`Karya "${formData.title}" berhasil ditambahkan ke galeri.`);
      }
      setModalOpen(false);
      loadPortfolio();
    } catch {
      toastError('Gagal menyimpan karya portofolio. Pastikan ukuran gambar tidak melebihi batas penyimpanan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublish = async (item: PortfolioItem) => {
    try {
      await portfolioService.updatePortfolioItem(item.id, {
        is_published: !item.is_published,
      });
      success(
        `Karya "${item.title}" sekarang ${!item.is_published ? 'DIPUBLIKASIKAN' : 'DIBUAT DRAFT'}.`
      );
      loadPortfolio();
    } catch {
      toastError('Gagal memperbarui status publikasi.');
    }
  };

  const handleDelete = async (item: PortfolioItem) => {
    if (!window.confirm(`Hapus foto portofolio "${item.title}"?`)) return;

    try {
      await portfolioService.deletePortfolioItem(item.id);
      success('Foto portofolio berhasil dihapus.');
      loadPortfolio();
    } catch {
      toastError('Gagal menghapus portofolio.');
    }
  };

  // --- Category Management Handlers ---
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newCategoryInput.trim();
    if (!val) return;
    if (categories.some((c) => c.toLowerCase() === val.toLowerCase())) {
      toastError('Kategori tersebut sudah ada.');
      return;
    }
    const next = [...categories, val];
    await categoryService.saveCategories(next);
    setCategories(next);
    setNewCategoryInput('');
    success(`Kategori "${val}" berhasil ditambahkan.`);
  };

  const handleSaveRenameCategory = async (index: number) => {
    const oldName = categories[index];
    const newName = editingCatValue.trim();
    if (!newName || !oldName) return;
    const next = categories.map((c, i) => (i === index ? newName : c));
    await categoryService.saveCategories(next);
    setCategories(next);

    // Sync any portfolio items using the old category name
    if (oldName !== newName) {
      const affected = items.filter((item) => item.category === oldName);
      for (const item of affected) {
        await portfolioService.updatePortfolioItem(item.id, { category: newName });
      }
      if (activeCategory === oldName) {
        setActiveCategory(newName);
      }
      await loadPortfolio();
    }

    setEditingCatIndex(null);
    success(`Kategori "${oldName}" diubah menjadi "${newName}".`);
  };

  const handleDeleteCategory = async (index: number) => {
    const target = categories[index];
    if (categories.length <= 1) {
      toastError('Minimal harus tersisa satu kategori henna.');
      return;
    }
    if (!window.confirm(`Hapus kategori "${target}"?`)) return;
    const next = categories.filter((_, i) => i !== index);
    await categoryService.saveCategories(next);
    setCategories(next);
    if (activeCategory === target) {
      handleCategoryChange('ALL');
    }
    success(`Kategori "${target}" dihapus.`);
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const next = [...categories];
    const temp = next[index]!;
    next[index] = next[targetIdx]!;
    next[targetIdx] = temp;
    await categoryService.saveCategories(next);
    setCategories(next);
  };

  const handleResetCategories = async () => {
    await categoryService.saveCategories(DEFAULT_HENNA_CATEGORIES);
    setCategories(DEFAULT_HENNA_CATEGORIES);
    success('Kategori hasil henna dikembalikan ke daftar bawaan.');
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Galeri Portofolio Hasil Karya
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Unggah dokumentasi hasil ukir henna, atur kategori, dan kelola status tayang di galeri publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="btn-secondary text-xs px-4 py-2.5 flex items-center gap-1.5"
          >
            <Tag className="w-4 h-4 text-gold-600" />
            <span>Atur Kategori</span>
          </button>

          <button
            onClick={openAddModal}
            className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Unggah Foto Portofolio Baru</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-champagne-300">
        <button
          onClick={() => handleCategoryChange('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
            activeCategory === 'ALL'
              ? 'bg-taupe-900 text-ivory-50 shadow-soft'
              : 'text-taupe-600 hover:bg-champagne-100 hover:text-taupe-900'
          }`}
        >
          Semua Kategori ({items.length})
        </button>

        {categories.map((cat) => {
          const count = items.filter((i) => i.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                activeCategory === cat
                  ? 'bg-taupe-900 text-ivory-50 shadow-soft'
                  : 'text-taupe-600 hover:bg-champagne-100 hover:text-taupe-900'
              }`}
            >
              <span>{cat}</span>
              <span className="text-[10px] text-taupe-400">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Portfolio Grid */}
      {isLoading ? (
        <div className="py-24 text-center text-taupe-400 space-y-3">
          <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs">Memuat galeri portofolio...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-20 text-center space-y-3">
          <ImageIcon className="w-10 h-10 text-taupe-300 mx-auto" />
          <h3 className="font-serif text-base text-taupe-800">Tidak ada karya dalam kategori ini</h3>
          <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
            Silakan unggah foto karya baru untuk kategori {activeCategory}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`bg-white rounded-3xl border shadow-soft overflow-hidden flex flex-col justify-between transition-all group ${
                item.is_published ? 'border-champagne-300' : 'border-taupe-300 opacity-60'
              }`}
            >
              <div>
                {/* Image Showcase */}
                <div className="relative aspect-[4/5] bg-champagne-100 overflow-hidden">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500"
                    style={getImageFrameStyle(item.image_frame)}
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-taupe-900/80 text-gold-300 backdrop-blur-md">
                      {item.category}
                    </span>
                  </div>

                  <div className="absolute top-3 right-3">
                    <button
                      onClick={() => handleTogglePublish(item)}
                      className={`p-1.5 rounded-full shadow-soft backdrop-blur-md transition-colors ${
                        item.is_published
                          ? 'bg-emerald-600 text-white'
                          : 'bg-taupe-800 text-taupe-300'
                      }`}
                      title={item.is_published ? 'Karya Ditayangkan (Klik untuk sembunyikan)' : 'Karya Disembunyikan (Klik untuk tayang)'}
                    >
                      {item.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Details */}
                <div className="p-4 space-y-1.5">
                  <h4 className="font-serif font-semibold text-sm text-taupe-900 leading-snug line-clamp-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-taupe-500 font-light line-clamp-2">
                    {item.description || 'Karya henna elegan Dita Henna Art.'}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="p-3 bg-champagne-50/60 border-t border-champagne-200 flex items-center justify-between text-xs">
                <span className={`text-[10px] font-semibold ${item.is_published ? 'text-emerald-700' : 'text-taupe-400'}`}>
                  {item.is_published ? 'Tayang di Galeri' : 'Draft (Tersimpan)'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-champagne-300 hover:border-gold-500 text-taupe-800 text-[11px] font-medium flex items-center gap-1 transition-colors"
                    title="Edit Karya & Foto"
                  >
                    <Edit className="w-3 h-3 text-gold-600" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Hapus Karya"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload New Portfolio Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">
                  {editingItem ? 'Edit Karya' : 'Dokumentasi Baru'}
                </span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  {editingItem ? 'Edit Foto & Caption Portofolio' : 'Unggah Foto Portofolio'}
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
                <label className="font-semibold text-taupe-700 block">Judul Foto Karya:</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Contoh: Arabic Maroon Henna with Delicate Mandala"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none font-medium text-taupe-900"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Kategori Hasil Henna:</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as PortfolioItem['category'] })}
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none bg-white text-taupe-900 font-medium"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Image Input & Preview */}
              <div className="space-y-2">
                <label className="font-semibold text-taupe-700 block">File Foto atau URL Gambar:</label>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-champagne-100 hover:bg-champagne-200 border border-champagne-300 text-taupe-800 font-medium flex items-center gap-1.5 transition-colors shrink-0">
                    {isProcessingFile ? (
                      <Loader2 className="w-3.5 h-3.5 text-gold-600 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-gold-600" />
                    )}
                    <span>{isProcessingFile ? 'Memproses...' : 'Pilih Berkas'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      disabled={isProcessingFile}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    placeholder="https://... URL gambar"
                    className="flex-1 p-2 rounded-xl border border-champagne-300 text-xs text-taupe-900 focus:border-gold-500 focus:outline-none font-mono"
                  />
                </div>
                {compressionNote && (
                  <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                    ✓ {compressionNote}
                  </p>
                )}

                {formData.image_url && (
                  <div className="w-36 pt-1">
                    <HoverEditableImage
                      src={formData.image_url}
                      alt="Preview"
                      frame={formData.image_frame}
                      aspectClass="aspect-[4/5]"
                      onEditClick={() => setImageModalOpen(true)}
                    />
                  </div>
                )}

                <ImagePreviewModal
                  isOpen={imageModalOpen}
                  onClose={() => setImageModalOpen(false)}
                  title="Atur Foto Portofolio"
                  sizeLabel="Rasio 4:5 • Galeri Portofolio"
                  initialImageUrl={formData.image_url}
                  initialFrame={formData.image_frame}
                  aspectClass="aspect-[4/5]"
                  onApply={(url, frame) => setFormData({ ...formData, image_url: url, image_frame: frame })}
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Deskripsi Detail Karya:</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Ceritakan bahan henna, inspirasi motif, atau keunggulan desain..."
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="publishDirectly"
                  checked={formData.is_published}
                  onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                  className="rounded text-gold-600 focus:ring-gold-500 w-4 h-4"
                />
                <label htmlFor="publishDirectly" className="text-xs font-medium text-taupe-800 cursor-pointer">
                  Langsung publikasikan foto ini di halaman portofolio publik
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
                  disabled={isSaving || isProcessingFile}
                  className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Foto Portofolio'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Settings Modal */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-5 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Kustomisasi Kategori</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  Atur Kategori Hasil Henna
                </h3>
                <p className="text-xs text-taupe-500 font-light mt-0.5">
                  Tambah, ubah nama, urutkan, atau hapus kategori pada Galeri Portofolio.
                </p>
              </div>
              <button
                onClick={() => setCategoryModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                placeholder="Nama kategori baru (misal: Henna Pengantin Adat)..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
              />
              <button
                type="submit"
                className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </form>

            <div className="divide-y divide-champagne-200 border border-champagne-200 rounded-2xl overflow-hidden max-h-72 overflow-y-auto">
              {categories.map((cat, idx) => (
                <div
                  key={`${cat}-${idx}`}
                  className="p-3 bg-white hover:bg-champagne-50/40 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-champagne-200 text-taupe-800 text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    {editingCatIndex === idx ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingCatValue}
                          onChange={(e) => setEditingCatValue(e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg border border-gold-400 focus:outline-none text-xs text-taupe-900 font-medium"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRenameCategory(idx)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatIndex(null)}
                          className="px-2 py-1 rounded-lg bg-champagne-200 text-taupe-700 text-[11px]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-taupe-900 truncate">{cat}</span>
                    )}
                  </div>

                  {editingCatIndex !== idx && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveCategory(idx, -1)}
                        className="p-1 rounded-lg text-taupe-500 hover:bg-champagne-100 disabled:opacity-30"
                        title="Geser naik"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === categories.length - 1}
                        onClick={() => handleMoveCategory(idx, 1)}
                        className="p-1 rounded-lg text-taupe-500 hover:bg-champagne-100 disabled:opacity-30"
                        title="Geser turun"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatIndex(idx);
                          setEditingCatValue(cat);
                        }}
                        className="px-2 py-1 rounded-lg border border-champagne-300 hover:border-gold-500 text-[11px] text-taupe-700 font-medium flex items-center gap-1"
                      >
                        <Edit className="w-3 h-3 text-gold-600" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(idx)}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                        title="Hapus kategori"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-champagne-200">
              <button
                type="button"
                onClick={handleResetCategories}
                className="text-xs text-taupe-500 hover:text-taupe-900 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Bawaan</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="btn-secondary text-xs px-5 py-2"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
