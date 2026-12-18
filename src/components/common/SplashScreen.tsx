import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

const SPLASH_SESSION_KEY = 'dha_splash_shown_v1';

export const SplashScreen: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      const prefersReduced =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return false;
      return !sessionStorage.getItem(SPLASH_SESSION_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="app-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center px-6 select-none overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, #FFFDF9 0%, #FAF7F2 55%, #F2EAE0 100%)',
          }}
          aria-hidden="true"
        >
          {/* Subtle ambient gold glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 0.55, scale: 1 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute w-72 h-72 rounded-full pointer-events-none blur-3xl"
            style={{ background: 'rgba(197, 168, 128, 0.18)' }}
          />

          <div className="relative flex flex-col items-center text-center max-w-xs">
            {/* Medallion Emblem with rotating delicate gold ring */}
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-24 h-24 flex items-center justify-center mb-6"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'conic-gradient(from 0deg, rgba(197,168,128,0.75), rgba(197,168,128,0.08) 45%, rgba(197,168,128,0.75) 100%)',
                  padding: '1.5px',
                  WebkitMask:
                    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                }}
              />
              <div className="w-20 h-20 rounded-full bg-white shadow-soft-lg border border-champagne-200 overflow-hidden flex items-center justify-center p-1">
                <img
                  src="/icon-192.png"
                  alt="Dita Henna Art"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            </motion.div>

            {/* Brand Title */}
            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-2xl sm:text-3xl font-medium tracking-wide text-taupe-900"
            >
              Dita Henna Art
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22, ease: 'easeOut' }}
              className="mt-1.5 text-[10px] uppercase tracking-[0.28em] text-gold-700 font-medium"
            >
              Bridal &amp; Event Studio
            </motion.p>

            {/* Minimalist Gold Progress Line */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.28 }}
              className="mt-7 w-36 h-[2px] rounded-full bg-champagne-200/90 overflow-hidden"
            >
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #B39268 0%, #D9C3A3 50%, #B39268 100%)',
                }}
              />
            </motion.div>

            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.32 }}
              className="mt-3 text-[11px] text-taupe-400 tracking-wide font-light"
            >
              Menyiapkan studio...
            </motion.span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
