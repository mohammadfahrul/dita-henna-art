import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, MessageCircle, Heart, Lock, Calendar, ShieldCheck } from 'lucide-react';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { createWhatsAppLink, parseSocialLink, getImageFrameStyle } from '@/utils/formatters';

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const loadSettings = async () => {
      const data = await settingsService.getSettings();
      setSettings(data);
    };
    loadSettings();

    window.addEventListener('dita-settings-updated', loadSettings);
    window.addEventListener('storage', loadSettings);
    return () => {
      window.removeEventListener('dita-settings-updated', loadSettings);
      window.removeEventListener('storage', loadSettings);
    };
  }, []);

  const waConsultationLink = createWhatsAppLink(
    settings.whatsapp_number,
    'Halo Dita Henna Art, saya ingin berkonsultasi mengenai ketersediaan jadwal dan layanan henna.'
  );
  const igSocial = parseSocialLink(settings.instagram, 'instagram');
  const fbSocial = parseSocialLink(settings.facebook, 'facebook');

  return (
    <footer className="bg-taupe-900 text-ivory-100/90 pt-14 pb-8 border-t border-taupe-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 mb-10">
          {/* Kolom 1: Brand & Profil Singkat */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border border-gold-400/80 bg-taupe-800 flex items-center justify-center shadow-soft overflow-hidden">
                {settings.brand_logo ? (
                  <img
                    src={settings.brand_logo}
                    alt="Dita Henna Art Logo"
                    className="w-full h-full object-cover"
                    style={getImageFrameStyle(settings.brand_logo_frame)}
                  />
                ) : (
                  <span className="font-serif font-bold text-lg text-gold-400">D</span>
                )}
              </div>
              <div>
                <span className="font-serif text-2xl font-medium tracking-wide text-ivory-50 block leading-tight">
                  Dita Henna Art
                </span>
                <span className="text-[10px] tracking-[0.2em] text-gold-400 uppercase font-medium">
                  Professional Henna • Est. 2023
                </span>
              </div>
            </div>
            <p className="text-xs text-taupe-300 leading-relaxed font-light">
              Henna bridal elegan di  {settings.operational_area}.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={igSocial.url}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-taupe-800 border border-taupe-700/60 flex items-center justify-center text-gold-300 hover:text-white hover:bg-gold-500 transition-colors"
                aria-label={`Instagram ${igSocial.displayName}`}
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={fbSocial.url}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-taupe-800 border border-taupe-700/60 flex items-center justify-center text-gold-300 hover:text-white hover:bg-gold-500 transition-colors"
                aria-label={`Facebook ${fbSocial.displayName}`}
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href={waConsultationLink}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-taupe-800 border border-taupe-700/60 flex items-center justify-center text-emerald-400 hover:text-white hover:bg-emerald-600 transition-colors"
                aria-label="WhatsApp Admin"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Kolom 2: Navigasi Cepat Ringkas */}
          <div>
            <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-gold-400 mb-3.5">
              Tautan Cepat
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Link to="/" className="text-taupe-300 hover:text-gold-300 transition-colors py-1">
                Home
              </Link>
              <Link to="/about" className="text-taupe-300 hover:text-gold-300 transition-colors py-1">
                Tentang Kami
              </Link>
              <Link to="/portfolio" className="text-taupe-300 hover:text-gold-300 transition-colors py-1">
                Portofolio
              </Link>
              <Link to="/packages" className="text-taupe-300 hover:text-gold-300 transition-colors py-1">
                Paket & Harga
              </Link>
              <Link to="/booking" className="text-gold-400 hover:text-gold-300 font-medium transition-colors py-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>Form Booking</span>
              </Link>
              <Link to="/booking/status" className="text-taupe-300 hover:text-gold-300 transition-colors py-1 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                <span>Cek Status</span>
              </Link>
            </div>
          </div>

          {/* Kolom 3: Kontak & Pelayanan */}
          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-gold-400">
              Kontak Resmi
            </h4>
            <div className="text-xs text-taupe-300 space-y-1 font-light">
              <p>
                WhatsApp:{' '}
                <strong className="text-ivory-100 font-medium">
                  {settings.whatsapp_number === '6285796603940' ? '0857-9660-3940' : `+${settings.whatsapp_number}`}
                </strong>
              </p>
              <p>Instagram: <strong className="text-ivory-100 font-medium">{igSocial.displayName}</strong></p>
            </div>

            <a
              href={waConsultationLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-medium shadow-soft transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat Admin WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Bottom Bar Ringkas */}
        <div className="pt-6 border-t border-taupe-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-taupe-400">
          <p className="flex items-center gap-1">
            <span>© {currentYear} Dita Henna Art. Professional Henna Art.</span>
            <Heart className="w-3 h-3 text-blush-400 fill-blush-400 inline mx-0.5" />
            <span>Palu & Donggala.</span>
          </p>

          <div className="flex items-center gap-3">
            <Link to="/booking/status" className="hover:text-gold-300 transition-colors">
              Cek Status Booking
            </Link>
            <span className="text-taupe-600">•</span>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-taupe-800 hover:bg-taupe-700 border border-taupe-700 hover:border-gold-500/40 text-gold-300 hover:text-white transition-all text-[11px]"
            >
              <Lock className="w-3 h-3 text-gold-400" />
              <span>Portal Admin</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
