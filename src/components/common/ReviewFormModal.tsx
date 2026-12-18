import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, X, Send, Sparkles, ShieldCheck } from 'lucide-react';
import { reviewService, ClientReview } from '@/services/reviewService';
import { useToast } from '@/context/ToastContext';

interface ReviewFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted: (review: ClientReview) => void;
  prefill?: {
    bookingCode?: string;
    clientName?: string;
    eventInfo?: string;
  };
}

const RATING_LABELS: Record<number, string> = {
  1: 'Kurang Memuaskan',
  2: 'Cukup',
  3: 'Baik',
  4: 'Sangat Baik',
  5: 'Sempurna & Memuaskan ✨',
};

export const ReviewFormModal: React.FC<ReviewFormModalProps> = ({
  isOpen,
  onClose,
  onSubmitted,
  prefill,
}) => {
  const [clientName, setClientName] = useState(prefill?.clientName || '');
  const [eventInfo, setEventInfo] = useState(prefill?.eventInfo || '');
  const [bookingCode, setBookingCode] = useState(prefill?.bookingCode || '');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (isOpen) {
      setClientName(prefill?.clientName || '');
      setEventInfo(prefill?.eventInfo || '');
      setBookingCode(prefill?.bookingCode || '');
    }
  }, [isOpen, prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (websiteTrap.trim()) {
      return;
    }
    const lastSent = Number(localStorage.getItem('dha_last_review_ts') || '0');
    if (Date.now() - lastSent < 30000) {
      toastError('Mohon tunggu 30 detik sebelum mengirim ulasan berikutnya.');
      return;
    }
    if (!clientName.trim() || !eventInfo.trim() || !comment.trim()) {
      toastError('Mohon lengkapi nama, informasi acara, dan ulasan Anda.');
      return;
    }

    if (comment.trim().length < 10) {
      toastError('Ulasan minimal 10 karakter agar bermanfaat bagi calon pengantin lain.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await reviewService.submitReview({
        client_name: clientName,
        event_info: eventInfo,
        rating,
        comment,
        booking_code: bookingCode || undefined,
      });

      if (res.success && res.review) {
        localStorage.setItem('dha_last_review_ts', String(Date.now()));
        success('Terima kasih! Ulasan Anda telah dipublikasikan.');
        setComment('');
        onSubmitted(res.review);
        onClose();
      } else {
        toastError(res.error || 'Gagal mengirim ulasan.');
      }
    } catch {
      toastError('Terjadi kesalahan saat menyimpan ulasan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-900/70 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-ivory-50 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 border border-champagne-300 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-champagne-200 pb-4">
              <div className="space-y-1">
                <span className="badge-gold text-[10px]">
                  <Sparkles className="w-3 h-3" />
                  <span>Testimoni Klien</span>
                </span>
                <h3 className="font-serif text-2xl font-medium text-taupe-900">
                  Bagikan Pengalaman Anda
                </h3>
                <p className="text-xs text-taupe-500 font-light">
                  Ulasan Anda sangat berarti bagi kami dan membantu calon pengantin lainnya.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-taupe-400 hover:text-taupe-800 p-1 rounded-lg transition-colors"
                aria-label="Tutup form ulasan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Anti-bot honeypot field */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={websiteTrap}
                onChange={(e) => setWebsiteTrap(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
              {/* Interactive Star Rating */}
              <div className="bg-white p-4 rounded-2xl border border-champagne-200 text-center space-y-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-taupe-500 block">
                  Penilaian Layanan Kami
                </span>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 transition-transform hover:scale-110 active:scale-95"
                      aria-label={`Beri ${star} bintang`}
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${star <= activeStars
                            ? 'text-gold-400 fill-gold-400'
                            : 'text-champagne-300'
                          }`}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs font-medium text-gold-600">
                  {RATING_LABELS[activeStars]}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Contoh: Fitri Handayani"
                    className="w-full p-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-taupe-700 block">
                    Acara & Lokasi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={eventInfo}
                    onChange={(e) => setEventInfo(e.target.value)}
                    placeholder="Contoh: Akad Nikah — Kota Palu"
                    className="w-full p-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 flex items-center justify-between">
                  <span>Kode Booking (Opsional)</span>
                  <span className="text-[10px] font-normal text-emerald-700 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    Untuk badge Klien Terverifikasi
                  </span>
                </label>
                <input
                  type="text"
                  value={bookingCode}
                  onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                  placeholder="e.g. DHA-202611-0001"
                  className="w-full p-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono uppercase"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">
                  Ulasan & Kesan Anda <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Ceritakan pengalaman Anda menggunakan jasa Dita Henna Art (kerapian motif, ketahanan warna, pelayanan, Press On Nails, dll)..."
                  className="w-full p-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-champagne-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs text-taupe-600 hover:bg-champagne-200/60 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-gold text-xs px-6 py-2.5 flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Mengirim...' : 'Kirim Ulasan'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
