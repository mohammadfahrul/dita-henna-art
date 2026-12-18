import React, { useState, useEffect } from 'react';
import { Sparkles, X, Eye, Calendar, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { portfolioService } from '@/services/portfolioService';
import { categoryService, DEFAULT_HENNA_CATEGORIES } from '@/services/packageService';
import { PortfolioItem } from '@/types/database.types';
import { getImageFrameStyle } from '@/utils/formatters';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { SkeletonCard } from '@/components/common/SkeletonCard';

const PORTFOLIO_PAGE_SIZE = 12;

export const PortfolioPage: React.FC = () => {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [categories, setCategories] = useState<string[]>(['All', ...DEFAULT_HENNA_CATEGORIES]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState<number>(PORTFOLIO_PAGE_SIZE);
  const [activeItem, setActiveItem] = useState<PortfolioItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadPortfolio = async () => {
      try {
        const [data, catData] = await Promise.all([
          portfolioService.getPublishedPortfolio(),
          categoryService.getCategories(),
        ]);
        setItems(data);
        setCategories(['All', ...catData]);
      } catch (err) {
        console.error('Error loading portfolio:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadPortfolio();
  }, []);

  const filteredItems = selectedCategory === 'All'
    ? items
    : items.filter((item) =>
        item.category?.toLowerCase().includes(selectedCategory.toLowerCase())
      );

  const visibleItems = filteredItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredItems.length - visibleItems.length);

  return (
    <div className="space-y-16 pb-20">
      {/* Header Banner */}
      <section className="bg-champagne-100/60 py-16 sm:py-20 border-b border-champagne-200 text-center">
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Masterpieces & Gallery</span>
          </div>
          <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-4xl sm:text-5xl lg:text-6xl text-taupe-900 font-normal">
            Galeri Portofolio Henna
          </ScrollWordHeading>
          <p className="text-base sm:text-lg text-taupe-600 font-light max-w-2xl mx-auto">
            Jelajahi koleksi dokumentasi karya ukir henna asli Dita Henna Art untuk pernikahan, pertunangan, dan momen berharga lainnya.
          </p>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleCount(PORTFOLIO_PAGE_SIZE);
                }}
                className={`relative px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors duration-200 ${
                  isSelected
                    ? 'text-ivory-50'
                    : 'bg-white border border-champagne-300 text-taupe-700 hover:bg-champagne-100 hover:text-gold-600'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="portfolio-category-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-taupe-800 shadow-soft -z-10"
                  />
                )}
                <span className="relative z-10">{cat === 'All' ? 'Semua Karya' : cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid Gallery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <SkeletonCard key={i} variant="portfolio" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-white/70 rounded-3xl border border-champagne-200 max-w-xl mx-auto px-6 space-y-2">
            <Sparkles className="w-8 h-8 text-gold-500 mx-auto" />
            <h3 className="font-serif text-xl text-taupe-900">Galeri Portofolio Segera Hadir</h3>
            <p className="text-xs sm:text-sm text-taupe-500 font-light">
              Belum ada foto karya yang dipublikasikan pada kategori ini. Admin dapat mengunggah foto hasil henna melalui menu Galeri Portofolio.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <AnimatePresence mode="popLayout">
                {visibleItems.map((item, idx) => (
                  <MotionCard
                    key={item.id}
                    index={idx}
                    interactive
                    enableLayout
                    onClick={() => setActiveItem(item)}
                    className="group cursor-pointer rounded-2xl overflow-hidden bg-white shadow-soft border border-champagne-200/80 hover:shadow-soft-lg hover:border-gold-300/80 transition-shadow duration-300 flex flex-col justify-between"
                  >
                  <div className="aspect-[4/5] overflow-hidden relative">
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-700"
                      style={getImageFrameStyle(item.image_frame)}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-taupe-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/90 text-taupe-900 flex items-center justify-center transform scale-75 group-hover:scale-100 transition-transform duration-300 shadow-soft">
                        <Eye className="w-5 h-5 text-gold-600" />
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <span className="badge-gold">{item.category}</span>
                    <h3 className="font-serif text-base text-taupe-900 font-medium line-clamp-1 group-hover:text-gold-600 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-taupe-500 line-clamp-2 font-light">
                      {item.description}
                    </p>
                  </div>
                </MotionCard>
                ))}
              </AnimatePresence>
            </div>

            {remainingCount > 0 && (
              <div className="mt-10 text-center space-y-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PORTFOLIO_PAGE_SIZE)}
                  className="btn-outline text-xs sm:text-sm px-7 py-3 inline-flex items-center gap-2"
                >
                  <span>
                    Muat Lebih Banyak ({Math.min(PORTFOLIO_PAGE_SIZE, remainingCount)} dari {remainingCount} foto tersisa)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setActiveItem(null)}
            className="fixed inset-0 z-50 bg-taupe-950/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-champagne-200"
            >
            <button
              onClick={() => setActiveItem(null)}
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/40 text-white hover:bg-black/70 flex items-center justify-center transition-colors"
              aria-label="Tutup preview"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="aspect-[16/10] sm:aspect-[16/11] max-h-[60vh] bg-taupe-950 overflow-hidden">
              <img
                src={activeItem.image_url}
                alt={activeItem.title}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="p-6 sm:p-8 space-y-4 bg-ivory-50">
              <div className="flex items-center justify-between">
                <span className="badge-gold">{activeItem.category} Henna</span>
                <span className="text-xs text-taupe-400 font-light">Dita Henna Art Original Work</span>
              </div>
              <h3 className="font-serif text-2xl text-taupe-900 font-medium">
                {activeItem.title}
              </h3>
              <p className="text-sm text-taupe-600 font-light leading-relaxed">
                {activeItem.description}
              </p>

              <div className="pt-4 border-t border-champagne-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-taupe-500">
                  Suka dengan desain ini? Kirimkan foto ini sebagai referensi saat booking.
                </p>
                <Link
                  to="/booking"
                  state={{
                    referenceDesign: {
                      title: activeItem.title,
                      category: activeItem.category,
                      image_url: activeItem.image_url,
                    },
                  }}
                  className="btn-gold text-xs px-6 py-2.5 flex items-center gap-1.5 shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Gunakan Desain Ini & Booking</span>
                </Link>
              </div>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
