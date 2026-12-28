import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  MessageCircle,
  Instagram,
  Facebook,
  MapPin,
  Clock,
  Send,
} from 'lucide-react';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { notificationService } from '@/services/adminOpsService';
import { createWhatsAppLink, parseSocialLink, formatWhatsAppNumber, formatDisplayWhatsApp } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';

export const ContactPage: React.FC = () => {
  const { success } = useToast();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    eventDate: '',
    message: '',
  });

  useEffect(() => {
    const loadSettings = async () => {
      const data = await settingsService.getSettings();
      setSettings(data);
    };
    loadSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const waText = `Halo Dita Henna Art,\n\nNama: ${formData.name}\nWhatsApp: ${formData.phone}\nTanggal Acara: ${formData.eventDate || '-'}\nPesan: ${formData.message}`;
    const link = createWhatsAppLink(settings.whatsapp_number, waText);

    await notificationService.createNotification({
      title: 'Pertanyaan Klien Baru',
      message: `${formData.name} (${formData.phone}): "${formData.message}"`,
      type: 'INQUIRY',
      reference_id: formatWhatsAppNumber(formData.phone),
    });

    success('Pertanyaan Anda telah tercatat untuk admin & mengarahkan ke WhatsApp Dita Henna Art...', {
      title: 'Konsultasi Terkirim',
    });
    window.open(link, '_blank');
  };

  const directWa = createWhatsAppLink(
    settings.whatsapp_number,
    'Halo Dita Henna Art, saya ingin berkonsultasi mengenai layanan dan ketersediaan jadwal.'
  );
  const igSocial = parseSocialLink(settings.instagram, 'instagram');
  const fbSocial = parseSocialLink(settings.facebook, 'facebook');

  return (
    <div className="space-y-20 pb-20">
      {/* Header Banner */}
      <section className="bg-champagne-100/60 py-16 sm:py-24 border-b border-champagne-200 text-center">
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Connect with Us</span>
          </div>
          <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-4xl sm:text-5xl lg:text-6xl text-taupe-900 font-normal">
            Hubungi Dita Henna Art
          </ScrollWordHeading>
          <p className="text-base sm:text-lg text-taupe-600 font-light max-w-2xl mx-auto">
            Kami siap menyambut dan mendengarkan impian pernikahan Anda dengan hangat. Hubungi kami melalui WhatsApp atau media sosial.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          {/* Contact Details */}
          <div className="space-y-8">
            <div className="space-y-2">
              <span className="section-tag">Kontak Langsung</span>
              <ScrollWordHeading as="h2" className="section-heading">
                Konsultasi Ramah & Terbuka
              </ScrollWordHeading>
              <p className="text-sm text-taupe-600 font-light leading-relaxed">
                Silakan hubungi kami untuk berkonsultasi mengenai ketersediaan jadwal, rekomendasi paket, serta referensi desain.
              </p>
            </div>

            <div className="space-y-4">
              <MotionCard index={0} hoverY={-4} interactive>
                <a
                  href={directWa}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-4 p-5 rounded-2xl bg-white border border-champagne-200 shadow-soft hover:border-gold-400 hover:shadow-soft-md transition-shadow group"
                >
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <MessageCircle className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-taupe-400 uppercase tracking-wider block">WhatsApp Official</span>
                    <p className="font-medium text-taupe-900 truncate">
                      {formatDisplayWhatsApp(settings.whatsapp_number)}
                    </p>
                    <span className="text-xs text-emerald-600">Klik untuk langsung chat</span>
                  </div>
                </a>
              </MotionCard>

              <MotionCard index={1} hoverY={-4} interactive>
                <a
                  href={igSocial.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-4 p-5 rounded-2xl bg-white border border-champagne-200 shadow-soft hover:border-gold-400 hover:shadow-soft-md transition-shadow group"
                >
                  <div className="w-12 h-12 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Instagram className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-taupe-400 uppercase tracking-wider block">Instagram</span>
                    <p className="font-medium text-taupe-900 truncate">{igSocial.displayName}</p>
                    <span className="text-xs text-pink-600">Lihat update feed &amp; stories harian</span>
                  </div>
                </a>
              </MotionCard>

              <MotionCard index={2} hoverY={-4} interactive>
                <a
                  href={fbSocial.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-4 p-5 rounded-2xl bg-white border border-champagne-200 shadow-soft hover:border-gold-400 hover:shadow-soft-md transition-shadow group"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Facebook className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-taupe-400 uppercase tracking-wider block">Facebook Page</span>
                    <p className="font-medium text-taupe-900 truncate">{fbSocial.displayName}</p>
                    <span className="text-xs text-blue-600">Galeri album &amp; ulasan klien</span>
                  </div>
                </a>
              </MotionCard>
            </div>

            <div className="p-6 rounded-2xl bg-ivory-100 border border-champagne-300 space-y-3">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gold-600 shrink-0 mt-0.5" />
                <div className="text-xs text-taupe-700">
                  <strong className="block text-taupe-900 text-sm">Cakupan Wilayah Operasional:</strong>
                  {settings.operational_area}. Layanan ke luar area dapat didiskusikan via admin.
                </div>
              </div>
              <div className="flex items-start gap-3 pt-2 border-t border-champagne-200">
                <Clock className="w-5 h-5 text-gold-600 shrink-0 mt-0.5" />
                <div className="text-xs text-taupe-700">
                  <strong className="block text-taupe-900 text-sm">Jam Pelayanan Chat:</strong>
                  Setiap Hari: 08.00 - 21.00 WITA (Asia/Makassar)
                </div>
              </div>
            </div>
          </div>

          {/* Quick Consultation Form */}
          <MotionCard index={1} hoverY={-3} hoverScale={1.005} className="card-luxury p-8 sm:p-10 rounded-3xl border border-champagne-300">
            <h3 className="font-serif text-2xl text-taupe-900 font-medium mb-2">
              Kirim Pesan Konsultasi
            </h3>
            <p className="text-xs sm:text-sm text-taupe-600 font-light mb-6">
              Isi data singkat berikut untuk memulai percakapan cepat dengan kami.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-taupe-700 block mb-1.5">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Siti Nurhaliza"
                  className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-taupe-700 block mb-1.5">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="081234567890"
                  className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-taupe-700 block mb-1.5">
                  Estimasi Tanggal Acara
                </label>
                <input
                  type="date"
                  value={formData.eventDate}
                  onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-taupe-700 block mb-1.5">
                  Pesan / Pertanyaan Anda *
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Ceritakan konsep pernikahan Anda atau tanyakan ketersediaan tanggal..."
                  className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full btn-gold text-sm py-3.5 flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Kirim via WhatsApp</span>
              </button>
            </form>
          </MotionCard>
        </div>
      </section>
    </div>
  );
};
