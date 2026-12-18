import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Shield,
  Palette,
  HeartHandshake,
  MessageCircle,
  Star,
  Instagram,
  Facebook,
  Loader2,
  PenLine,
  ShieldCheck,
  Eye,
  X,
} from 'lucide-react';
import { packageService } from '@/services/packageService';
import { portfolioService } from '@/services/portfolioService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { reviewService, ClientReview } from '@/services/reviewService';
import { ReviewFormModal } from '@/components/common/ReviewFormModal';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import { LuxuryPhotoCard } from '@/components/common/LuxuryPhotoCard';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Package, PortfolioItem } from '@/types/database.types';
import { formatRupiah, createWhatsAppLink, parseSocialLink, getImageFrameStyle } from '@/utils/formatters';

export const HomePage: React.FC = () => {
  const [packages, setPackages] = useState<Package[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [activePortfolioItem, setActivePortfolioItem] = useState<PortfolioItem | null>(null);
  const [reviews, setReviews] = useState<ClientReview[]>([]);
  const [showAllReviews, setShowAllReviews] = useState<boolean>(false);
  const [reviewModalOpen, setReviewModalOpen] = useState<boolean>(false);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [pkgData, portData, settsData, reviewData] = await Promise.all([
          packageService.getPackages(),
          portfolioService.getPublishedPortfolio(),
          settingsService.getSettings(),
          reviewService.getLatestReviews(),
        ]);
        setPackages(pkgData);
        setPortfolio(portData.slice(0, 4));
        setSettings(settsData);
        setReviews(reviewData);
      } catch (err) {
        console.error('Error loading homepage data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadHomeData();

    const reloadSettings = async () => {
      try {
        const settsData = await settingsService.getSettings();
        setSettings(settsData);
      } catch {
        // ignore
      }
    };

    window.addEventListener('dita-settings-updated', reloadSettings);
    window.addEventListener('storage', reloadSettings);
    return () => {
      window.removeEventListener('dita-settings-updated', reloadSettings);
      window.removeEventListener('storage', reloadSettings);
    };
  }, []);

  useEffect(() => {
    if (!isLoading) {
      const id = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [isLoading]);

  const handleReviewSubmitted = async () => {
    const latest = await reviewService.getLatestReviews();
    setReviews(latest);
  };

  const waConsultationLink = createWhatsAppLink(
    settings.whatsapp_number,
    'Halo Dita Henna Art, saya ingin berkonsultasi mengenai layanan henna bridal untuk acara saya di wilayah Palu / Donggala / Balaesang.'
  );

  return (
    <div className="space-y-24 sm:space-y-32 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden px-4 sm:px-6 lg:px-8">
        {/* Soft Background Ornaments */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-champagne-200/50 via-blush-200/40 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="max-w-5xl mx-auto text-center space-y-8 pt-8 sm:pt-12">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-champagne-200/60 border border-gold-300/50 text-taupe-800 text-xs tracking-widest uppercase font-medium shadow-soft">
            <Sparkles className="w-3.5 h-3.5 text-gold-500" />
            <span>Professional Henna Art • Est. 2023</span>
          </div>

          {/* Headline */}
          <ScrollWordHeading
            as="h1"
            start="top 95%"
            stagger={0.07}
            className="font-serif text-4xl sm:text-6xl lg:text-7xl font-normal text-taupe-900 tracking-tight leading-[1.15]"
          >
            Sentuhan Keindahan Abadi <br className="hidden sm:inline" />
            <span className="italic font-serif font-light text-gold-600">di Hari Bahagia Anda</span>
          </ScrollWordHeading>

          {/* Description */}
          <p className="max-w-2xl mx-auto text-base sm:text-lg text-taupe-600 leading-relaxed font-light">
            Menghadirkan seni ukir henna bridal dan momen istimewa di <strong>{settings.operational_area}</strong> dengan ketelitian tinggi, formula henna berkualitas premium, dan desain yang dipersonalisasi sesuai impian Anda.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              to="/booking"
              className="btn-gold w-full sm:w-auto text-sm sm:text-base px-8 py-3.5 flex items-center justify-center gap-2.5 shadow-gold-glow"
            >
              <Calendar className="w-4 h-4" />
              <span>Book Your Session</span>
            </Link>

            <Link
              to="/packages"
              className="btn-secondary w-full sm:w-auto text-sm sm:text-base px-7 py-3.5 flex items-center justify-center gap-2"
            >
              <span>Explore Packages</span>
              <ArrowRight className="w-4 h-4 text-gold-600" />
            </Link>
          </div>

          {/* Key Assurance Badges */}
          <div className="pt-10 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs sm:text-sm text-taupe-600 font-light">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-gold-500" />
              <span>Bahan Henna Berkualitas & Aman</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-gold-500" />
              <span>Free Press On Nails Tiap Paket</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-gold-500" />
              <span>Sistem Reservasi Terjadwal</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Visual Showcase */}
          <div className="space-y-4">
            <div className="relative mx-auto max-w-md lg:max-w-none rounded-3xl overflow-hidden shadow-soft-lg border-4 border-white bg-champagne-100">
              <LuxuryPhotoCard
                src={settings.home_showcase_image}
                isLoading={isLoading}
                alt="Dita Henna Art Craftsmanship"
                className="w-full h-[420px] sm:h-[460px]"
                style={getImageFrameStyle(settings.home_showcase_image_frame)}
                emptyLabel="Foto showcase belum ditetapkan"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-taupe-950/35 via-transparent to-transparent pointer-events-none" />
            </div>

            {/* Experience Card (Neatly positioned below the image, no overlapping collision) */}
            <div className="bg-white/95 backdrop-blur-md p-5 rounded-2xl border border-champagne-300 shadow-soft text-taupe-900 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-champagne-200/90 border border-gold-300/50 flex items-center justify-center font-serif text-2xl font-bold text-gold-600 shrink-0">
                  23
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-taupe-900">Established 2023</h4>
                  <p className="text-xs text-taupe-500 font-light">
                    Dipercaya calon pengantin di Balaesang, Donggala, Palu & sekitarnya.
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-gold-600 bg-champagne-100 px-3 py-1.5 rounded-full border border-champagne-300 shrink-0">
                <Sparkles className="w-3 h-3" />
                <span>Professional</span>
              </span>
            </div>
          </div>

          {/* Story & Philosophy */}
          <div className="space-y-6">
            <div className="space-y-2">
              <span className="section-tag">About Dita Henna Art</span>
              <ScrollWordHeading as="h2" className="section-heading">
                Keanggunan Tradisi Bertemu Sentuhan Estetika Modern
              </ScrollWordHeading>
            </div>

            <p className="text-base text-taupe-600 leading-relaxed font-light">
              Dimulai pada tahun 2023, <strong>Dita Henna Art</strong> hadir untuk memberikan pengalaman
              seni henna bridal yang tidak hanya indah dipandang, namun juga memberikan ketenangan dan
              kepercayaan diri penuh bagi calon pengantin wanita di hari bersejarah mereka.
            </p>

            <p className="text-base text-taupe-600 leading-relaxed font-light">
              Kami percaya bahwa henna adalah mahkota tangan bagi seorang mempelai wanita. Oleh karena itu,
              kami hanya menggunakan racikan bahan henna premium yang pekat, harum, dan aman bagi kulit,
              didukung dengan pilihan warna beragam seperti Maroon, White, Gold, hingga Latte.
            </p>

            <div className="pt-4 flex flex-col sm:flex-row gap-4">
              <Link to="/about" className="btn-secondary text-sm">
                Pelajari Perjalanan Kami
              </Link>
              <a
                href={waConsultationLink}
                target="_blank"
                rel="noreferrer"
                className="btn-outline text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-gold-500" />
                <span>Konsultasi Gratis</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED PORTFOLIO */}
      <section className="bg-champagne-100/50 py-20 border-y border-champagne-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <span className="section-tag">Galeri Karya</span>
              <ScrollWordHeading as="h2" className="section-heading">
                Portofolio Pilihan Kami
              </ScrollWordHeading>
              <p className="text-sm text-taupe-600 max-w-xl">
                Setiap karya dirancang dengan perhatian terhadap proporsi tangan dan gaun pengantin Anda.
              </p>
            </div>
            <Link to="/portfolio" className="btn-outline text-sm self-start md:self-auto flex items-center gap-2">
              <span>Lihat Seluruh Portofolio</span>
              <ArrowRight className="w-4 h-4 text-gold-600" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonCard key={i} variant="portfolio" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {portfolio.map((item, idx) => (
                <MotionCard
                  key={item.id}
                  index={idx}
                  interactive
                  onClick={() => setActivePortfolioItem(item)}
                  className="group cursor-pointer relative overflow-hidden rounded-2xl bg-white shadow-soft border border-champagne-200/80 hover:shadow-soft-lg hover:border-gold-300/70 transition-shadow duration-300"
                >
                  <div className="aspect-[4/5] overflow-hidden relative">
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      style={getImageFrameStyle(item.image_frame)}
                    />
                    <div className="absolute inset-0 bg-taupe-950/35 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                      <div className="w-11 h-11 rounded-full bg-white/90 text-taupe-900 flex items-center justify-center transform scale-75 group-hover:scale-100 transition-transform duration-300 shadow-soft">
                        <Eye className="w-5 h-5 text-gold-600" />
                      </div>
                    </div>
                  </div>
                  <div className="p-4 space-y-1 bg-white">
                    <span className="badge-gold">{item.category}</span>
                    <h3 className="font-serif text-base text-taupe-900 font-medium line-clamp-1 group-hover:text-gold-600 transition-colors">
                      {item.title}
                    </h3>
                  </div>
                </MotionCard>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. PACKAGES PREVIEW (DYNAMIC DATABASE INTEGRATION) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <span className="section-tag">Pilihan Layanan</span>
          <ScrollWordHeading as="h2" className="section-heading">
            Pricelist Paket Eksklusif
          </ScrollWordHeading>
          <p className="text-sm text-taupe-600">
            Pilih paket yang paling sesuai dengan kebutuhan perayaan Anda. Seluruh paket sudah termasuk 1 pasang Press On Nails (dipinjamkan).
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonCard key={i} variant="package" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {packages.map((pkg, idx) => {
              const isRoyal = pkg.slug === 'royal-bride';
              const deposit = Math.round(pkg.price * 0.5);

              return (
                <MotionCard
                  key={pkg.id}
                  index={idx}
                  className={`card-luxury flex flex-col justify-between p-6 relative hover:border-gold-400/80 hover:shadow-soft-lg ${isRoyal
                      ? 'border-gold-400 ring-2 ring-gold-400/30 bg-gradient-to-b from-white via-ivory-50 to-champagne-100/30'
                      : ''
                    }`}
                >
                  {isRoyal && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-gold-500 to-gold-600 text-white text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                      Paling Populer & Terlengkap
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="aspect-[16/10] rounded-xl overflow-hidden mb-2">
                      <img
                        src={pkg.image_url}
                        alt={pkg.name}
                        className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    <div>
                      <h3 className="font-serif text-lg font-bold text-taupe-900 leading-tight">
                        {pkg.name}
                      </h3>
                      <p className="text-xs text-taupe-500 mt-1 line-clamp-2">
                        {pkg.tagline}
                      </p>
                    </div>

                    <div className="py-2 border-y border-champagne-200/80">
                      <span className="text-xs text-taupe-500 block">Investasi:</span>
                      <span className="text-2xl font-serif font-bold text-taupe-900">
                        {formatRupiah(pkg.price)}
                      </span>
                      <span className="text-[11px] text-gold-600 block font-medium mt-0.5">
                        DP 50%: {formatRupiah(deposit)}
                      </span>
                    </div>

                    {/* Features list */}
                    <ul className="space-y-2 text-xs text-taupe-600">
                      {pkg.features?.slice(0, 4).map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-gold-500 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                      {pkg.features && pkg.features.length > 4 && (
                        <li className="text-[11px] text-taupe-400 italic">
                          + {pkg.features.length - 4} fasilitas eksklusif lainnya
                        </li>
                      )}
                    </ul>
                  </div>

                  <div className="pt-6 space-y-2">
                    <Link
                      to={`/booking?package=${pkg.slug}`}
                      className={`w-full py-2.5 text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 transition-all ${isRoyal ? 'btn-gold' : 'btn-primary'
                        }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Select & Book Now</span>
                    </Link>
                    <Link
                      to={`/packages/${pkg.slug}`}
                      state={{ packageData: pkg }}
                      className="w-full text-center block text-[11px] text-taupe-500 hover:text-gold-600 py-1"
                    >
                      Lihat Detail Fasilitas
                    </Link>
                  </div>
                </MotionCard>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. WHY CHOOSE US */}
      <section className="bg-ivory-100 py-20 border-y border-champagne-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <span className="section-tag">Keunggulan Layanan</span>
            <ScrollWordHeading as="h2" className="section-heading">
              Mengapa Memilih Dita Henna Art?
            </ScrollWordHeading>
            <p className="text-sm text-taupe-600">
              Komitmen kami adalah menghadirkan ketenangan, rasa percaya diri, dan estetika tanpa kompromi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <MotionCard index={0} className="bg-white p-6 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200/80 flex items-center justify-center text-gold-600">
                <Palette className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-taupe-900">Personalized Design</h3>
              <p className="text-xs text-taupe-600 leading-relaxed">
                Desain disesuaikan dengan proporsi tangan, konsep gaun pengantin, serta referensi favorit Anda.
              </p>
            </MotionCard>

            <MotionCard index={1} className="bg-white p-6 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200/80 flex items-center justify-center text-gold-600">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-taupe-900">Quality Henna</h3>
              <p className="text-xs text-taupe-600 leading-relaxed">
                Hanya menggunakan formula henna teruji, aman di kulit, warna tahan lama, serta tidak meninggalkan bekas noda rusak.
              </p>
            </MotionCard>

            <MotionCard index={2} className="bg-white p-6 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200/80 flex items-center justify-center text-gold-600">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-taupe-900">Professional Service</h3>
              <p className="text-xs text-taupe-600 leading-relaxed">
                Tepat waktu, ramah, teliti, dan mengutamakan kenyamanan mempelai selama proses pengaplikasian.
              </p>
            </MotionCard>

            <MotionCard index={3} className="bg-white p-6 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200/80 flex items-center justify-center text-gold-600">
                <MessageCircle className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-taupe-900">Free Consultation</h3>
              <p className="text-xs text-taupe-600 leading-relaxed">
                Calon pengantin dapat berdiskusi bebas mengenai jadwal, warna, dan kecocokan desain sebelum pemesanan.
              </p>
            </MotionCard>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-2">
          <span className="section-tag">Ulasan Pengantin</span>
          <ScrollWordHeading as="h2" className="section-heading">
            Kesan & Pengalaman Klien
          </ScrollWordHeading>
          <p className="text-sm text-taupe-600">
            Kebahagiaan para calon pengantin yang telah mempercayakan mahkota tangannya kepada Dita Henna Art.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(showAllReviews ? reviews : reviews.slice(0, 5)).map((rev, idx) => (
            <MotionCard
              key={rev.id}
              index={idx}
              className="card-luxury p-6 flex flex-col justify-between space-y-4 hover:border-gold-300/70"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex text-gold-400 gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < rev.rating ? 'fill-gold-400 text-gold-400' : 'text-champagne-300'
                          }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {rev.is_featured && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gold-800 bg-gold-100/80 px-2 py-0.5 rounded-full border border-gold-300">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Pilihan</span>
                      </span>
                    )}
                    {rev.is_verified_client && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Terverifikasi</span>
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-taupe-700 italic leading-relaxed">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t border-champagne-200">
                <p className="text-xs font-semibold text-taupe-900">{rev.client_name}</p>
                <p className="text-[11px] text-taupe-500">{rev.event_info}</p>
              </div>
            </MotionCard>
          ))}
        </div>

        {reviews.length > 5 && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowAllReviews((prev) => !prev)}
              className="text-xs font-medium text-gold-700 hover:text-gold-800 underline"
            >
              {showAllReviews
                ? 'Tampilkan Lebih Sedikit'
                : `Lihat Semua Ulasan (${reviews.length})`}
            </button>
          </div>
        )}

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setReviewModalOpen(true)}
            className="btn-outline text-xs sm:text-sm px-6 py-3 inline-flex items-center gap-2"
          >
            <PenLine className="w-4 h-4 text-gold-600" />
            <span>Pernah Menggunakan Jasa Kami? Tulis Ulasan</span>
          </button>
        </div>
      </section>

      <ReviewFormModal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        onSubmitted={handleReviewSubmitted}
      />

      {/* Portfolio Quick Lightbox */}
      <AnimatePresence>
        {activePortfolioItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setActivePortfolioItem(null)}
            className="fixed inset-0 z-50 bg-taupe-950/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-champagne-200"
            >
              <button
                type="button"
                onClick={() => setActivePortfolioItem(null)}
                className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/40 text-white hover:bg-black/70 flex items-center justify-center transition-colors"
                aria-label="Tutup preview"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="aspect-[16/10] sm:aspect-[16/11] max-h-[60vh] bg-taupe-950 overflow-hidden">
                <img
                  src={activePortfolioItem.image_url}
                  alt={activePortfolioItem.title}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="p-6 sm:p-8 space-y-4 bg-ivory-50">
                <div className="flex items-center justify-between">
                  <span className="badge-gold">{activePortfolioItem.category} Henna</span>
                  <span className="text-xs text-taupe-400 font-light">Dita Henna Art Original Work</span>
                </div>
                <h3 className="font-serif text-2xl text-taupe-900 font-medium">
                  {activePortfolioItem.title}
                </h3>
                {activePortfolioItem.description && (
                  <p className="text-sm text-taupe-600 font-light leading-relaxed">
                    {activePortfolioItem.description}
                  </p>
                )}

                <div className="pt-4 border-t border-champagne-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p className="text-xs text-taupe-500">
                    Suka dengan desain ini? Lampirkan langsung sebagai referensi saat booking.
                  </p>
                  <Link
                    to="/booking"
                    state={{
                      referenceDesign: {
                        title: activePortfolioItem.title,
                        category: activePortfolioItem.category,
                        image_url: activePortfolioItem.image_url,
                      },
                    }}
                    className="btn-gold text-xs px-6 py-2.5 flex items-center gap-1.5 shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Gunakan Desain Ini &amp; Booking</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. CONTACT & CTA SECTION */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-br from-taupe-900 via-taupe-800 to-taupe-900 text-ivory-50 rounded-3xl p-8 sm:p-14 shadow-soft-lg text-center space-y-6 relative overflow-hidden border border-taupe-700">
          <div className="space-y-3">
            <span className="text-xs tracking-[0.25em] text-gold-400 uppercase font-semibold">
              Wujudkan Hari Bahagia Impian Anda
            </span>
            <ScrollWordHeading as="h2" className="font-serif text-3xl sm:text-4xl text-ivory-50 font-normal">
              Siap Mengamankan Tanggal Acara Anda?
            </ScrollWordHeading>
            <p className="text-sm text-taupe-300 max-w-xl mx-auto font-light leading-relaxed">
              Karena kami membatasi jumlah pengerjaan setiap harinya demi menjaga kualitas dan presisi maksimal, segera ajukan permintaan booking Anda.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link
              to="/booking"
              className="btn-gold w-full sm:w-auto text-sm px-8 py-3.5 flex items-center justify-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>Mulai Reservasi Booking</span>
            </Link>

            <a
              href={waConsultationLink}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-taupe-800 text-gold-300 border border-gold-400/40 hover:bg-taupe-700 hover:text-white transition-all text-sm font-medium flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat WhatsApp Admin</span>
            </a>
          </div>

          <div className="pt-6 border-t border-taupe-800 flex items-center justify-center gap-8 text-xs text-taupe-400">
            <a
              href={parseSocialLink(settings.instagram, 'instagram').url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-gold-300 transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-gold-400" />
              <span>{parseSocialLink(settings.instagram, 'instagram').displayName}</span>
            </a>
            <a
              href={parseSocialLink(settings.facebook, 'facebook').url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-gold-300 transition-colors"
            >
              <Facebook className="w-3.5 h-3.5 text-gold-400" />
              <span>{parseSocialLink(settings.facebook, 'facebook').displayName}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
