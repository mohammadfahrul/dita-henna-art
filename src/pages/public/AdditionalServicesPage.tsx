import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Users, Hand, Info, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react';
import { packageService } from '@/services/packageService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { AdditionalService } from '@/types/database.types';
import { formatRupiah } from '@/utils/formatters';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { SkeletonCard } from '@/components/common/SkeletonCard';

export const AdditionalServicesPage: React.FC = () => {
  const [services, setServices] = useState<AdditionalService[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadServices = async () => {
      try {
        const [servicesData, settsData] = await Promise.all([
          packageService.getAdditionalServices(),
          settingsService.getSettings(),
        ]);
        setServices(servicesData.filter((s) => s.code !== 'TRANSPORT'));
        setSettings(settsData);
      } catch (err) {
        console.error('Error loading additional services:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadServices();
  }, []);

  const getServiceMeta = (code: string) => {
    switch (code) {
      case 'BRIDESMAID':
        return {
          icon: <Users className="w-7 h-7" />,
          badge: 'Pendamping & Keluarga',
          highlight: 'Cocok untuk bridesmaid, ibu, & saudara terdekat',
        };
      case 'PALM_HENNA':
        return {
          icon: <Hand className="w-7 h-7" />,
          badge: 'Detail Ekstra Pengantin',
          highlight: 'Mempercantik pose foto telapak tangan bridal',
        };
      default:
        return {
          icon: <Sparkles className="w-7 h-7" />,
          badge: 'Layanan Tambahan',
          highlight: 'Dapat dikombinasikan dengan semua paket utama',
        };
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Header Banner */}
      <section className="bg-champagne-100/60 py-16 sm:py-24 border-b border-champagne-200 text-center">
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Add-on Services</span>
          </div>
          <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-4xl sm:text-5xl lg:text-6xl text-taupe-900 font-normal">
            Layanan Tambahan
          </ScrollWordHeading>
          <p className="text-base sm:text-lg text-taupe-600 font-light max-w-2xl mx-auto">
            Sempurnakan momen spesial Anda dengan tambahan henna telapak tangan untuk pengantin maupun henna cantik untuk bridesmaid dan keluarga tercinta.
          </p>
        </div>
      </section>

      {/* Services List */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {[0, 1].map((i) => (
              <SkeletonCard key={i} variant="service" />
            ))}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-8 ${
              services.length <= 2
                ? 'md:grid-cols-2 max-w-4xl mx-auto'
                : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {services.map((svc, idx) => {
              const meta = getServiceMeta(svc.code);

              return (
                <MotionCard
                  key={svc.id}
                  index={idx}
                  hoverY={-5}
                  className="relative overflow-hidden rounded-3xl border border-champagne-300/90 bg-gradient-to-br from-white via-ivory-50 to-champagne-100/50 shadow-soft hover:shadow-soft-lg hover:border-gold-400 transition-all duration-300 flex flex-col justify-between group"
                >
                  {/* Top gold accent line */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-champagne-300 via-gold-500 to-champagne-300" />

                  <div className="p-7 sm:p-8 space-y-5 flex-1">
                    {/* Icon + Category Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-champagne-100 to-champagne-200/90 border border-gold-300/60 ring-4 ring-champagne-100/70 flex items-center justify-center text-gold-600 shadow-sm group-hover:scale-105 transition-transform duration-300">
                        {meta.icon}
                      </div>
                      <span className="px-3 py-1 rounded-full bg-ivory-100 border border-champagne-300 text-[11px] font-semibold text-gold-700 tracking-wide">
                        {meta.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <div className="space-y-2">
                      <h3 className="font-serif text-2xl sm:text-[26px] font-semibold text-taupe-900 leading-snug">
                        {svc.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-taupe-600 leading-relaxed font-light">
                        {svc.description}
                      </p>
                    </div>

                    {/* Price Highlight Box */}
                    <div className="bg-white/90 p-4 rounded-2xl border border-champagne-200/90 shadow-sm flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-taupe-400 font-semibold block">
                          Tarif Tambahan
                        </span>
                        <span className="font-serif text-2xl sm:text-3xl font-bold text-taupe-900">
                          {formatRupiah(svc.price_per_unit)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-champagne-100 text-taupe-700 text-xs font-medium border border-champagne-200">
                          per {svc.unit}
                        </span>
                      </div>
                    </div>

                    {/* Highlight note */}
                    <div className="flex items-center gap-2 text-xs text-taupe-600 pt-1">
                      <CheckCircle2 className="w-4 h-4 text-gold-500 shrink-0" />
                      <span>{meta.highlight}</span>
                    </div>
                  </div>

                  {/* Card Footer Action */}
                  <div className="px-7 sm:px-8 py-4 bg-champagne-50/70 border-t border-champagne-200/80 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-medium text-taupe-500">
                      Bisa dipilih saat booking
                    </span>
                    <Link
                      to="/booking"
                      state={{ prefillAddon: svc.code }}
                      className="btn-gold text-xs px-4 py-2 inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <span>Tambah ke Booking</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </MotionCard>
              );
            })}
          </div>
        )}

        {/* Important Rule Notice */}
        <div className="bg-ivory-100 p-6 rounded-2xl border border-champagne-300 flex items-start gap-4 max-w-4xl mx-auto">
          <Info className="w-6 h-6 text-gold-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-taupe-700">
            <h4 className="font-semibold text-taupe-900">Informasi Layanan Tambahan & Operasional:</h4>
            <p className="text-taupe-600 font-light leading-relaxed">
              Biaya layanan tambahan (henna telapak tangan maupun bridesmaid/keluarga) otomatis terhitung di rincian estimasi saat Anda mengisi formulir booking. Untuk biaya operasional transportasi di wilayah {settings.operational_area} akan disesuaikan dengan lokasi acara secara terpisah pada formulir booking.
            </p>
          </div>
        </div>

        <div className="text-center pt-4">
          <Link
            to="/booking"
            className="btn-gold text-sm px-8 py-3.5 inline-flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" />
            <span>Mulai Formulir Pemesanan</span>
          </Link>
        </div>
      </section>
    </div>
  );
};
