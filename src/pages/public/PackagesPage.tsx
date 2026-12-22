import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, CheckCircle2, Calendar, ArrowRight, Info, Crown, Loader2 } from 'lucide-react';
import { packageService } from '@/services/packageService';
import { Package } from '@/types/database.types';
import { formatRupiah, getImageFrameStyle } from '@/utils/formatters';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { SkeletonCard } from '@/components/common/SkeletonCard';

export const PackagesPage: React.FC = () => {
  const [packages, setPackages] = useState<Package[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadPackages = async () => {
      try {
        const data = await packageService.getPackages();
        setPackages(data);
      } catch (err) {
        console.error('Error loading packages:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadPackages();
  }, []);

  return (
    <div className="space-y-20 pb-20">
      {/* Header Banner */}
      <section className="bg-champagne-100/60 py-16 sm:py-24 border-b border-champagne-200 text-center">
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pricelist & Facilities</span>
          </div>
          <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-4xl sm:text-5xl lg:text-6xl text-taupe-900 font-normal">
            Paket Layanan Henna
          </ScrollWordHeading>
          <p className="text-base sm:text-lg text-taupe-600 font-light max-w-2xl mx-auto">
            Transparansi fasilitas dan harga terbaik untuk mahkota tangan pengantin. Seluruh paket dirancang untuk memberikan kemewahan maksimal di hari istimewa Anda.
          </p>
        </div>
      </section>

      {/* Package Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonCard key={i} variant="package" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
            {packages.map((pkg, idx) => {
              const isRoyal = pkg.slug === 'royal-bride';
              const deposit = Math.round(pkg.price * 0.5);

              return (
                <MotionCard
                  key={pkg.id}
                  index={idx}
                  hoverY={-5}
                  className={`card-luxury rounded-3xl overflow-hidden flex flex-col justify-between border-2 transition-shadow duration-300 hover:shadow-soft-lg ${
                    isRoyal
                      ? 'border-gold-400 ring-4 ring-gold-400/20 shadow-soft-lg bg-gradient-to-br from-white via-ivory-50 to-champagne-100/40'
                      : 'border-champagne-300/80 shadow-soft hover:border-gold-300'
                  }`}
                >
                  <div>
                    {/* Top Image & Badge */}
                    <div className="relative aspect-[16/9] overflow-hidden">
                      <img
                        src={pkg.image_url}
                        alt={pkg.name}
                        className="w-full h-full object-cover transition-transform duration-700"
                        style={getImageFrameStyle(pkg.image_frame)}
                      />

                      {isRoyal && (
                        <div className="absolute top-4 right-4 bg-gradient-to-r from-gold-500 to-gold-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-md">
                          <Crown className="w-4 h-4" />
                          <span>PAKET PALING REKOMENDASI</span>
                        </div>
                      )}
                    </div>

                    {/* Body Content */}
                    <div className="p-6 sm:p-8 space-y-6">
                      <div className="space-y-1">
                        <span className="text-xs uppercase tracking-widest text-gold-600 font-semibold block">
                          Dita Henna Official
                        </span>
                        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-taupe-900">
                          {pkg.name}
                        </h2>
                      </div>

                      <p className="text-sm text-taupe-600 font-light leading-relaxed">
                        {pkg.description}
                      </p>

                      {/* Price and Deposit Highlight */}
                      <div className="bg-ivory-100/80 p-5 rounded-2xl border border-champagne-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <span className="text-xs text-taupe-500 uppercase tracking-wider block">
                            Biaya Paket:
                          </span>
                          <span className="font-serif text-3xl font-bold text-taupe-900">
                            {formatRupiah(pkg.price)}
                          </span>
                        </div>
                        <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-champagne-200 pt-3 sm:pt-0 sm:pl-5">
                          <span className="text-xs text-gold-600 font-semibold uppercase tracking-wider block">
                            Down Payment (DP):
                          </span>
                          <span className="font-serif text-base font-semibold text-gold-600">
                            Sesuai kesepakatan Admin
                          </span>
                          <span className="text-[10px] text-taupe-400 block">
                            *Dibayarkan setelah jadwal disetujui
                          </span>
                        </div>
                      </div>

                      {/* Features List */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-widest text-taupe-700">
                          Fasilitas yang Didapatkan:
                        </h4>
                        <ul className="space-y-2.5">
                          {pkg.features?.map((f, i) => (
                            <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-taupe-700 font-light">
                              <CheckCircle2 className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="p-6 sm:p-8 pt-0 border-t border-champagne-200/80 bg-white/50 flex flex-col sm:flex-row gap-3">
                    <Link
                      to={`/booking?package=${pkg.slug}`}
                      className={`flex-1 py-3 px-6 rounded-full text-sm font-semibold flex items-center justify-center gap-2 shadow-soft transition-transform active:scale-[0.98] ${
                        isRoyal ? 'btn-gold' : 'btn-primary'
                      }`}
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Pilih Paket & Booking</span>
                    </Link>
                    <Link
                      to={`/packages/${pkg.slug}`}
                      state={{ packageData: pkg }}
                      className="btn-secondary text-sm px-5 py-3 flex items-center justify-center gap-1.5"
                    >
                      <span>Detail Paket</span>
                      <ArrowRight className="w-4 h-4 text-taupe-500" />
                    </Link>
                  </div>
                </MotionCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Note About Royal Bride Entitlement */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="bg-gold-50/70 border border-gold-300/80 p-6 rounded-3xl flex items-start gap-4">
          <Info className="w-6 h-6 text-gold-600 shrink-0 mt-1" />
          <div className="space-y-2 text-xs sm:text-sm text-taupe-700 leading-relaxed">
            <h4 className="font-serif text-base font-semibold text-taupe-900">
              Ketentuan Fasilitas Khusus Paket Royal Bride
            </h4>
            <p>
              Khusus pemesan <strong>Package 04 — Royal Bride</strong>, Anda memperoleh hak istimewa berupa 
              <strong> 1 (satu) sesi henna gratis</strong> untuk acara Lamaran ATAU After Wedding (mencakup kedua tangan dan 1 pasang Press On Nails).
            </p>
            <p className="text-taupe-500 text-xs">
              Sesi gratis ini dapat ditukarkan kapan saja tanpa masa kedaluwarsa (1 kali penukaran), dan dicatat secara otomatis dalam sistem operasional kami.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
