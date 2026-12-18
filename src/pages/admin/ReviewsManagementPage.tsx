import React, { useState, useEffect } from 'react';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import { Star, Eye, EyeOff, Trash2, Sparkles, Search, CheckCircle2 } from 'lucide-react';
import { reviewService, ClientReview } from '@/services/reviewService';
import { formatIndonesianDate } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

export const ReviewsManagementPage: React.FC = () => {
  const { success, error: toastError } = useToast();
  const [reviews, setReviews] = useState<ClientReview[]>([]);
  const [filterTab, setFilterTab] = useState<'ALL' | 'PUBLISHED' | 'HIDDEN' | 'FEATURED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    setIsLoading(true);
    try {
      const data = await reviewService.getAllReviews();
      setReviews(data);
    } catch {
      toastError('Gagal memuat daftar ulasan.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePublish = async (rev: ClientReview) => {
    const nextState = rev.is_published === false;
    const ok = await reviewService.updateReviewModeration(rev.id, { is_published: nextState });
    if (ok) {
      setReviews((prev) =>
        prev.map((r) => (r.id === rev.id ? { ...r, is_published: nextState } : r))
      );
      success(
        nextState
          ? `Ulasan dari ${rev.client_name} ditampilkan di website.`
          : `Ulasan dari ${rev.client_name} disembunyikan.`
      );
    }
  };

  const handleToggleFeatured = async (rev: ClientReview) => {
    const nextState = !rev.is_featured;
    const ok = await reviewService.updateReviewModeration(rev.id, { is_featured: nextState });
    if (ok) {
      setReviews((prev) =>
        prev.map((r) => (r.id === rev.id ? { ...r, is_featured: nextState } : r))
      );
      success(
        nextState
          ? `Ulasan dari ${rev.client_name} disematkan di urutan teratas Beranda.`
          : `Sematkan pada ulasan ${rev.client_name} dilepas.`
      );
    }
  };

  const handleDelete = async (rev: ClientReview) => {
    if (!window.confirm(`Hapus ulasan dari ${rev.client_name}?`)) return;
    const ok = await reviewService.deleteReview(rev.id);
    if (ok) {
      setReviews((prev) => prev.filter((r) => r.id !== rev.id));
      success('Ulasan berhasil dihapus.');
    }
  };

  const filtered = reviews.filter((r) => {
    if (filterTab === 'PUBLISHED' && r.is_published === false) return false;
    if (filterTab === 'HIDDEN' && r.is_published !== false) return false;
    if (filterTab === 'FEATURED' && !r.is_featured) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.client_name.toLowerCase().includes(q) ||
        r.event_info.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.booking_code || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const publishedCount = reviews.filter((r) => r.is_published !== false).length;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Star className="w-3.5 h-3.5" />
            <span>Testimoni Website</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Ulasan &amp; Testimoni Klien
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Semua ulasan klien tersimpan tanpa batas. Ulasan baru otomatis tampil paling atas setelah ulasan yang Disematkan, dan Anda dapat memilih ulasan mana yang ditayangkan.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-2xl border border-champagne-300 shadow-soft text-xs">
          <div>
            <span className="text-taupe-400 block text-[10px] uppercase">Rata-rata</span>
            <strong className="font-serif text-lg text-gold-700">{avgRating} ★</strong>
          </div>
          <div className="h-7 w-px bg-champagne-200" />
          <div>
            <span className="text-taupe-400 block text-[10px] uppercase">Tayang</span>
            <strong className="font-serif text-lg text-taupe-900">
              {publishedCount}/{reviews.length}
            </strong>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { key: 'ALL', label: `Semua (${reviews.length})` },
            { key: 'PUBLISHED', label: `Tayang (${publishedCount})` },
            { key: 'HIDDEN', label: `Disembunyikan (${reviews.length - publishedCount})` },
            { key: 'FEATURED', label: 'Disematkan' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key as any)}
              className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                filterTab === tab.key
                  ? 'bg-taupe-900 text-ivory-50 shadow-soft'
                  : 'bg-white border border-champagne-200 text-taupe-600 hover:bg-champagne-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama klien atau isi ulasan..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
          />
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="bg-white rounded-3xl border border-champagne-200">
            <LuxuryLoader label="Memuat ulasan klien..." />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-3 bg-white rounded-3xl border border-champagne-200">
            <Sparkles className="w-10 h-10 text-gold-400 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Belum ada ulasan pada filter ini</h3>
          </div>
        ) : (
          filtered.map((rev) => {
            const isPublished = rev.is_published !== false;
            return (
              <div
                key={rev.id}
                className={`p-5 rounded-2xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isPublished
                    ? 'bg-white border-champagne-300 shadow-soft'
                    : 'bg-taupe-50/70 border-champagne-200 opacity-75'
                }`}
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-0.5 text-gold-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-gold-400 text-gold-400' : 'text-taupe-200'
                          }`}
                        />
                      ))}
                    </div>
                    <h4 className="font-serif text-base font-semibold text-taupe-900">
                      {rev.client_name}
                    </h4>
                    <span className="text-xs text-taupe-500">• {rev.event_info}</span>
                    {rev.is_verified_client && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Klien Terverifikasi
                      </span>
                    )}
                    {rev.is_featured && (
                      <span className="badge-gold text-[10px]">Disematkan di Beranda</span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-taupe-700 leading-relaxed font-light italic">
                    &ldquo;{rev.comment}&rdquo;
                  </p>

                  <p className="text-[11px] text-taupe-400">
                    {formatIndonesianDate(rev.created_at?.split('T')[0] || '')}
                    {rev.booking_code ? ` • Kode: ${rev.booking_code}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(rev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      rev.is_featured
                        ? 'bg-gold-500 text-taupe-950 border-gold-500'
                        : 'bg-white border-champagne-300 text-taupe-700 hover:bg-champagne-100'
                    }`}
                  >
                    {rev.is_featured ? '★ Disematkan' : 'Sematkan'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePublish(rev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-colors ${
                      isPublished
                        ? 'bg-white border-champagne-300 text-taupe-700 hover:bg-champagne-100'
                        : 'bg-taupe-900 border-taupe-900 text-ivory-50'
                    }`}
                  >
                    {isPublished ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Sembunyikan</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Tampilkan</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(rev)}
                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors"
                    title="Hapus ulasan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
