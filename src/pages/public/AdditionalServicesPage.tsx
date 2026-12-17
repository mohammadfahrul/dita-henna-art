import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Users, Hand, Car, Info, Calendar, Loader2 } from 'lucide-react';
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
        setServices(servicesData);
        setSettings(settsData);
      } catch (err) {
        console.error('Error loading additional services:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadServices();
  }, []);

  const getServiceIcon = (code: string) => {
    switch (code) {
      case 'BRIDESMAID':
        return <Users className="w-7 h-7" />;
      case 'PALM_HENNA':
        return <Hand className="w-7 h-7" />;
      case 'TRANSPORT':
      default:
        return <Car className="w-7 h-7" />;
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
            Lengkapi kesempurnaan momen pernikahan Anda dengan layanan henna bridesmaid, henna telapak tangan, dan akomodasi transportasi resmi.
          </p>
        </div>
      </section>

      {/* Services List */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[0, 1, 2].map((i) => (
              <SkeletonCard key={i} variant="service" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {services.map((svc, idx) => {
              const isTransport = svc.code === 'TRANSPORT';

              return (
                <MotionCard
                  key={svc.id}
                  index={idx}
                  className="card-luxury p-8 rounded-3xl space-y-5 flex flex-col justify-between hover:border-gold-300/80"
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-champagne-200 flex items-center justify-center text-gold-600">
                      {getServiceIcon(svc.code)}
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-taupe-900">
                      {svc.name}
                    </h3>
                    <div className="py-2 border-y border-champagne-200">
                      <span className="text-xs text-taupe-500 block">Tarif Layanan:</span>
                      <span className="font-serif text-2xl font-bold text-taupe-900">
                        {isTransport ? 'Menyesuaikan Lokasi' : formatRupiah(svc.price_per_unit)}
                      </span>
                      <span className="text-xs text-taupe-500 block">
                        {isTransport ? 'Dihitung oleh admin' : `per 1 (satu) ${svc.unit}`}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-taupe-600 leading-relaxed font-light">
                      {svc.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-champagne-200 flex items-center justify-between gap-2">
                    <span className="badge-gold">
                      {isTransport ? 'Dikonfirmasi Admin Manual' : 'Dapat Dipilih Saat Booking'}
                    </span>
                    {!isTransport && (
                      <Link
                        to="/booking"
                        state={{ prefillAddon: svc.code }}
                        className="text-xs font-semibold text-gold-700 hover:text-taupe-900 underline underline-offset-4 transition-colors shrink-0"
                      >
                        + Tambah ke Booking
                      </Link>
                    )}
                  </div>
                </MotionCard>
              );
            })}
          </div>
        )}

        {/* Important Rule Notice */}
        <div className="bg-ivory-100 p-6 rounded-2xl border border-champagne-300 flex items-start gap-4">
          <Info className="w-6 h-6 text-gold-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-taupe-700">
            <h4 className="font-semibold text-taupe-900">Catatan Penting Perhitungan DP:</h4>
            <p className="text-taupe-600 font-light leading-relaxed">
              Seluruh biaya layanan tambahan (bridesmaid, telapak tangan, dan transportasi wilayah {settings.operational_area}) <strong>TIDAK dimasukkan</strong> ke dalam perhitungan Down Payment (DP). DP hanya dihitung 50% dari harga paket utama saja. Pelunasan biaya tambahan dilakukan bersamaan dengan pelunasan sisa tagihan acara.
            </p>
          </div>
        </div>

        <div className="text-center pt-8">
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
