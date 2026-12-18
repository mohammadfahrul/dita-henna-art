import React, { useState, useEffect } from 'react';
import { useParams, Link, Navigate, useLocation } from 'react-router-dom';
import { CheckCircle2, Calendar, ArrowLeft, MessageCircle, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import { LuxuryPhotoCard } from '@/components/common/LuxuryPhotoCard';
import { RollingNumber } from '@/components/common/RollingNumber';
import { packageService } from '@/services/packageService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { Package } from '@/types/database.types';
import { formatRupiah, createWhatsAppLink, getImageFrameStyle } from '@/utils/formatters';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';

export const PackageDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const preloadedPkg = (location.state as { packageData?: Package } | null)?.packageData;
  const hasPreloaded = Boolean(preloadedPkg && preloadedPkg.slug === slug);

  const [pkg, setPkg] = useState<Package | null>(hasPreloaded ? preloadedPkg! : null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(!hasPreloaded);
  const [notFound, setNotFound] = useState<boolean>(false);

  useEffect(() => {
    if (preloadedPkg && preloadedPkg.slug === slug) {
      setPkg(preloadedPkg);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    const loadDetail = async () => {
      try {
        const [packages, setts] = await Promise.all([
          packageService.getPackages(),
          settingsService.getSettings(),
        ]);
        const match = packages.find((p) => p.slug === slug);
        if (match) {
          setPkg(match);
        } else {
          setNotFound(true);
        }
        setSettings(setts);
      } catch (err) {
        console.error('Error loading package detail:', err);
        if (!hasPreloaded) setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    };

    loadDetail();
  }, [slug]);

  if (notFound) {
    return <Navigate to="/packages" replace />;
  }

  if (isLoading || !pkg) {
    return (
      <motion.div
        key="pkg-loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="min-h-[50vh] flex items-center justify-center"
      >
        <LuxuryLoader label="Memuat detail paket..." />
      </motion.div>
    );
  }

  const deposit = Math.round(pkg.price * 0.5);
  const waLink = createWhatsAppLink(
    settings.whatsapp_number,
    `Halo Dita Henna Art, saya ingin berkonsultasi mengenai ${pkg.name}.`
  );

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pkg.slug}
        initial={{ opacity: 0, y: 14, scale: 0.988 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12 pb-24"
      >
      {/* Back button */}
      <motion.div
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      >
        <Link
          to="/packages"
          className="inline-flex items-center gap-2 text-sm text-taupe-600 hover:text-gold-600 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>Kembali ke Seluruh Paket</span>
        </Link>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="card-luxury rounded-3xl overflow-hidden border border-champagne-300"
      >
        <div className="relative aspect-[21/9] sm:aspect-[21/8] overflow-hidden">
          <LuxuryPhotoCard
            src={pkg.image_url}
            alt={pkg.name}
            className="w-full h-full"
            style={getImageFrameStyle(pkg.image_frame)}
            emptyLabel="Foto paket belum ditetapkan"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-taupe-950/25 via-transparent to-transparent pointer-events-none" />
        </div>

        <div className="p-6 sm:p-10 space-y-8">
          <div className="space-y-2">
            <span className="badge-gold">Official Package</span>
            <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium text-taupe-900">
              {pkg.name}
            </ScrollWordHeading>
            <p className="text-sm text-taupe-600 font-light max-w-xl">{pkg.tagline}</p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center bg-champagne-100/60 p-6 rounded-2xl border border-champagne-200"
          >
            <div>
              <span className="text-xs uppercase tracking-wider text-taupe-500 block">Investasi Total</span>
              <span className="font-serif text-3xl font-bold text-taupe-900">
                <RollingNumber value={pkg.price} duration={0.75} formatValue={formatRupiah} />
              </span>
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-gold-600 block font-semibold">Down Payment (DP 50%)</span>
              <span className="font-serif text-2xl font-bold text-gold-600">
                <RollingNumber value={deposit} duration={0.75} formatValue={formatRupiah} />
              </span>
            </div>
            <div className="md:text-right">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="inline-block w-full sm:w-auto">
                <Link
                  to={`/booking?package=${pkg.slug}`}
                  className="btn-gold text-sm px-6 py-3 w-full sm:w-auto inline-flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Pilih Paket Ini</span>
                </Link>
              </motion.div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="space-y-4"
          >
            <h3 className="font-serif text-2xl text-taupe-900 font-medium">Deskripsi Lengkap</h3>
            <p className="text-base text-taupe-600 leading-relaxed font-light">{pkg.description}</p>
          </motion.div>

          <div className="space-y-4">
            <h3 className="font-serif text-2xl text-taupe-900 font-medium">Fasilitas yang Termasuk</h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {pkg.features?.map((f, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(i * 0.045, 0.35),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className="flex items-start gap-3 bg-white p-4 rounded-xl border border-champagne-200 hover:border-gold-300/80 transition-colors text-sm text-taupe-700"
                >
                  <CheckCircle2 className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </motion.li>
              ))}
            </ul>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="p-5 rounded-2xl bg-ivory-100 border border-champagne-300 space-y-2"
          >
            <h4 className="text-xs uppercase tracking-wider font-semibold text-taupe-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-gold-500" />
              <span>Ketentuan Press On Nails</span>
            </h4>
            <p className="text-xs text-taupe-600 leading-relaxed font-light">
              Seluruh paket telah mencakup 1 pasang Press On Nails cantik yang dipinjamkan dan wajib dikembalikan setelah acara selesai. Denda kehilangan/kerusakan sebesar {formatRupiah(settings.press_on_nails_penalty)}.
            </p>
          </motion.div>

          <div className="pt-6 border-t border-champagne-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-taupe-600 hover:text-gold-600 flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-emerald-500" />
              <span>Ada pertanyaan mengenai paket ini? Tanya kami via WhatsApp</span>
            </a>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                to={`/booking?package=${pkg.slug}`}
                className="btn-primary text-sm px-8 py-3 inline-block"
              >
                Ajukan Request Booking
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </motion.div>
    </AnimatePresence>
  );
};
