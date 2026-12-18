import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Heart, Award, Shield, CheckCircle2, MessageCircle } from 'lucide-react';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { createWhatsAppLink, getImageFrameStyle } from '@/utils/formatters';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { RollingNumber } from '@/components/common/RollingNumber';
import { LuxuryPhotoCard } from '@/components/common/LuxuryPhotoCard';

export const AboutPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await settingsService.getSettings();
        setSettings(data);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadSettings();
      }
    };

    window.addEventListener('dita-settings-updated', loadSettings);
    window.addEventListener('storage', loadSettings);
    window.addEventListener('focus', loadSettings);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('dita-settings-updated', loadSettings);
      window.removeEventListener('storage', loadSettings);
      window.removeEventListener('focus', loadSettings);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const waLink = createWhatsAppLink(
    settings.whatsapp_number,
    'Halo Dita Henna Art, saya ingin tahu lebih banyak tentang layanan Anda.'
  );

  return (
    <div className="space-y-20 pb-16">
      {/* Header Banner */}
      <section className="bg-champagne-100/60 py-16 sm:py-24 border-b border-champagne-200">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Since 2023</span>
          </div>
          <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-4xl sm:text-5xl lg:text-6xl text-taupe-900 font-normal">
            Tentang Dita Henna Art
          </ScrollWordHeading>
          <p className="text-base sm:text-lg text-taupe-600 font-light max-w-2xl mx-auto">
            Menghadirkan pesona mahkota tangan pengantin melalui seni ukir henna bernilai estetika, ketelitian mendalam, dan pelayanan tulus.
          </p>
        </div>
      </section>

      {/* Story & Journey */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className="space-y-6 text-taupe-700 font-light leading-relaxed">
            <span className="section-tag">Perjalanan Kami</span>
            <ScrollWordHeading as="h2" className="section-heading">
              Berawal dari Cinta pada Seni Ukir & Pesona Tradisi
            </ScrollWordHeading>
            <p>
              <strong>Dita Henna Art</strong> didirikan pada tahun 2023 oleh Dita Trianda, seorang seniman henna profesional yang berdedikasi menciptakan karya ukir henna yang menonjolkan keanggunan, kemewahan, dan rasa percaya diri calon pengantin wanita.
            </p>
            <p>
              Bagi kami, henna bukan sekadar hiasan seremonial sehari, melainkan bagian dari sejarah dan memori terindah yang akan dikenang sepanjang masa. Setiap garis, lengkungan, dan titik memiliki makna kebahagiaan serta doa untuk masa depan kedua mempelai.
            </p>
            <p>
              Dengan memadukan motif tradisional nusantara, sentuhan modern flora mandala, serta teknik modern White Henna berpadu kristal swarovski, Dita Henna Art telah dipercaya oleh banyak mempelai di wilayah Kec. Balaesang, Kab. Donggala, Kota Palu, dan sekitarnya (Sulawesi Tengah).
            </p>

            <div className="pt-4 grid grid-cols-2 gap-6 border-t border-champagne-200 text-center sm:text-left">
              <div>
                <RollingNumber
                  value={100}
                  suffix="%"
                  className="font-serif text-3xl font-bold text-gold-600 block"
                />
                <span className="text-xs text-taupe-500 uppercase tracking-wider">Formula Aman & Berkualitas</span>
              </div>
              <div>
                <RollingNumber
                  value={settings.min_booking_days_notice || 7}
                  prefix="H-"
                  duration={0.8}
                  className="font-serif text-3xl font-bold text-gold-600 block"
                />
                <span className="text-xs text-taupe-500 uppercase tracking-wider">Sistem Reservasi Terjadwal</span>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="relative rounded-3xl overflow-hidden shadow-soft-lg border-4 border-white aspect-[4/5] bg-champagne-100">
              <LuxuryPhotoCard
                src={settings.dita_about_image}
                isLoading={isLoading}
                alt="Dita — Founder & Professional Henna Artist"
                className="w-full h-full"
                style={getImageFrameStyle(settings.dita_about_image_frame)}
                emptyLabel="Foto profil belum ditetapkan"
              />
              <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-taupe-950/85 via-taupe-950/60 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_65%,transparent_100%)] pointer-events-none" />
              <div className="absolute bottom-5 left-5 right-5 text-white drop-shadow-sm">
                <span className="text-[10px] uppercase tracking-[0.2em] text-gold-300 font-semibold block mb-0.5">
                  Founder & Professional Henna Artist
                </span>
                <p className="font-serif text-lg font-medium text-ivory-50">
                  Dita Trianda
                </p>
                <p className="text-[11px] text-taupe-100 font-light">
                  Seni Henna Bridal • Kec. Balaesang, Kab. Donggala, Kota Palu
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Values / Filosofi Pelayanan */}
      <section className="bg-ivory-100 py-16 border-y border-champagne-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <span className="section-tag">Filosofi Pelayanan</span>
            <ScrollWordHeading as="h2" className="section-heading">
              Nilai & Komitmen Kami
            </ScrollWordHeading>
            <p className="text-sm text-taupe-600 font-light">
              Prinsip utama yang selalu kami jaga dalam setiap sesi henna bersama klien kami.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <MotionCard index={0} className="bg-white p-7 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200 flex items-center justify-center text-gold-600">
                <Heart className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-medium text-taupe-900">Ketulusan & Kenyamanan</h3>
              <p className="text-xs text-taupe-600 leading-relaxed font-light">
                Kami memastikan setiap pengantin merasa rileks, nyaman, dan bahagia selama proses pengerjaan henna tanpa rasa terburu-buru.
              </p>
            </MotionCard>

            <MotionCard index={1} className="bg-white p-7 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200 flex items-center justify-center text-gold-600">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-medium text-taupe-900">Presisi & Detail Tinggi</h3>
              <p className="text-xs text-taupe-600 leading-relaxed font-light">
                Garis yang rapi, simetris, dan proporsional adalah standar tak tergoyahkan kami untuk menghasilkan visual memukau dalam dokumentasi foto pengantin.
              </p>
            </MotionCard>

            <MotionCard index={2} className="bg-white p-7 rounded-2xl border border-champagne-200 shadow-soft hover:shadow-soft-md hover:border-gold-300/70 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-champagne-200 flex items-center justify-center text-gold-600">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-medium text-taupe-900">Keamanan Kulit Terjamin</h3>
              <p className="text-xs text-taupe-600 leading-relaxed font-light">
                Seluruh racikan pasta henna dipilih dari bahan terbaik, teruji bebas dari bahan kimia berbahaya yang memicu iritasi.
              </p>
            </MotionCard>
          </div>
        </div>
      </section>

      {/* CTA Box */}
      <section className="max-w-4xl mx-auto px-4 text-center space-y-6">
        <ScrollWordHeading as="h2" className="font-serif text-3xl font-medium text-taupe-900">
          Tertarik Berkonsultasi Mengenai Jadwal Acara Anda?
        </ScrollWordHeading>
        <p className="text-sm text-taupe-600 max-w-lg mx-auto font-light">
          Kami siap membantu memilihkan warna dan gaya henna yang paling selaras dengan gaun pernikahan Anda.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link to="/booking" className="btn-gold text-sm px-8 py-3.5">
            Ajukan Permintaan Booking
          </Link>
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="btn-outline text-sm px-7 py-3.5 flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4 text-gold-600" />
            <span>Chat WhatsApp</span>
          </a>
        </div>
      </section>
    </div>
  );
};
