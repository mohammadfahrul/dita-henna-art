import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { MessageCircle, X, Sparkles, Send } from 'lucide-react';
import { settingsService, DEFAULT_SETTINGS } from '@/services/settingsService';
import { notificationService } from '@/services/adminOpsService';
import { createWhatsAppLink } from '@/utils/formatters';

export const FloatingWhatsApp: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState(DEFAULT_SETTINGS.whatsapp_number);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [quickQuestion, setQuickQuestion] = useState('');
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const loadSettings = async () => {
      const data = await settingsService.getSettings();
      if (data?.whatsapp_number) {
        setWhatsappNumber(data.whatsapp_number);
      }
    };
    loadSettings();
  }, []);

  const defaultMessage =
    quickQuestion.trim() ||
    'Halo Admin Dita Henna Art, saya ingin berkonsultasi mengenai layanan henna, pricelist, dan ketersediaan jadwal acara saya.';

  const waLink = createWhatsAppLink(whatsappNumber, defaultMessage);

  const handleStartChat = () => {
    const note = quickQuestion.trim();
    notificationService.createNotification({
      title: 'Pertanyaan Klien Baru',
      message: note
        ? `Calon klien bertanya: "${note}"`
        : 'Calon klien memulai konsultasi melalui layanan WhatsApp.',
      type: 'INQUIRY',
    });
    setQuickQuestion('');
    setIsOpen(false);
    setHasInteracted(true);
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end selection:bg-gold-200">
      {/* Chat Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="whatsapp-popover"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 18 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            style={{ transformOrigin: 'bottom right' }}
            className="mb-3 w-80 sm:w-88 bg-white rounded-2xl shadow-2xl border border-champagne-300 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-taupe-900 via-taupe-850 to-taupe-900 text-ivory-50 p-4 flex items-center justify-between border-b border-taupe-800">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gold-500/20 border border-gold-400 flex items-center justify-center font-serif font-bold text-gold-300">
                    D
                  </div>
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-taupe-900 rounded-full" />
                </div>
                <div>
                  <h4 className="font-serif text-sm font-semibold text-ivory-50">Dita Henna Art</h4>
                  <p className="text-[11px] text-gold-300/90 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Admin Online (WITA)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-taupe-400 hover:text-white p-1 rounded-lg transition-colors"
                aria-label="Tutup jendela chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 bg-champagne-50/50 space-y-3 text-xs text-taupe-700">
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: 0.08 }}
                className="bg-white p-3 rounded-2xl rounded-tl-none border border-champagne-200 shadow-soft space-y-1"
              >
                <p className="font-medium text-taupe-900">Selamat datang di Dita Henna Art! ✨</p>
                <p className="text-taupe-600 font-light leading-relaxed">
                  Ada yang bisa kami bantu seputar paket henna, booking tanggal acara, atau konsultasi desain?
                </p>
                <span className="text-[10px] text-taupe-400 block text-right">Baru saja</span>
              </motion.div>

              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.14 }}
                className="text-[11px] text-taupe-500 bg-champagne-100/60 p-2.5 rounded-xl border border-champagne-200 flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                <span>Area: Kec. Balaesang, Kab. Donggala, Kota Palu & Sekitarnya</span>
              </motion.div>

              <motion.textarea
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.19 }}
                rows={2}
                value={quickQuestion}
                onChange={(e) => setQuickQuestion(e.target.value)}
                placeholder="Tulis pertanyaan singkat Anda di sini (opsional)..."
                className="w-full p-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900 resize-none"
              />
            </div>

            {/* Action / Send Button */}
            <div className="p-3 bg-white border-t border-champagne-200">
              <a
                href={waLink}
                target="_blank"
                rel="noreferrer"
                onClick={handleStartChat}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2 shadow-soft hover:shadow-soft-md transition-all group"
              >
                <Send className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                <span>Mulai Chat via WhatsApp</span>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Button */}
      <motion.button
        initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.25 }}
        whileHover={prefersReducedMotion ? undefined : { scale: 1.05, y: -2 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        onClick={() => {
          setIsOpen(!isOpen);
          setHasInteracted(true);
        }}
        className="group relative flex items-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-soft-lg hover:shadow-xl transition-colors duration-200"
        aria-label="Hubungi Admin WhatsApp"
      >
        <span className="relative flex items-center justify-center w-5 h-5">
          <AnimatePresence mode="wait" initial={false}>
            {isOpen ? (
              <motion.span
                key="close"
                initial={{ opacity: 0, rotate: -90, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.7 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </motion.span>
            ) : (
              <motion.span
                key="chat"
                initial={{ opacity: 0, rotate: 90, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: -90, scale: 0.7 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-center"
              >
                <MessageCircle className="w-5 h-5 fill-white/20" />
              </motion.span>
            )}
          </AnimatePresence>
          {!isOpen && (
            <>
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-gold-400 rounded-full animate-ping opacity-75" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-gold-400 rounded-full" />
            </>
          )}
        </span>
        <span className="text-xs font-semibold tracking-wide pr-1 hidden sm:inline-block">
          {isOpen ? 'Tutup Chat' : 'Chat Admin'}
        </span>
      </motion.button>
    </div>
  );
};
