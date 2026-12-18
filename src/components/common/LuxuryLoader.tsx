import React from 'react';
import { motion } from 'motion/react';

interface LuxuryLoaderProps {
  label?: string;
  sublabel?: string;
  variant?: 'section' | 'fullscreen';
  className?: string;
}

/**
 * Unified luxury loading indicator matching the Dita Henna Art splash aesthetic.
 */
export const LuxuryLoader: React.FC<LuxuryLoaderProps> = ({
  label = 'Memuat data...',
  sublabel,
  variant = 'section',
  className = '',
}) => {
  const isFull = variant === 'fullscreen';

  const content = (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col items-center justify-center text-center ${
        isFull ? 'px-6' : 'py-16 px-4'
      } ${className}`}
    >
      {/* Medallion Emblem with rotating gold halo */}
      <div
        className={`relative flex items-center justify-center ${
          isFull ? 'w-20 h-20 mb-5' : 'w-14 h-14 mb-4'
        }`}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(197,168,128,0.8), rgba(197,168,128,0.08) 45%, rgba(197,168,128,0.8) 100%)',
            padding: '1.5px',
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />
        <div
          className={`rounded-full bg-white shadow-soft border border-champagne-200 overflow-hidden p-1 flex items-center justify-center ${
            isFull ? 'w-16 h-16' : 'w-11 h-11'
          }`}
        >
          <img
            src="/icon-192.png"
            alt="Dita Henna Art"
            className="w-full h-full object-cover rounded-full"
          />
        </div>
      </div>

      {isFull && (
        <p className="font-serif text-lg font-medium text-taupe-900 mb-1">
          Dita Henna Art
        </p>
      )}

      <p
        className={`font-medium tracking-wide ${
          isFull ? 'text-xs text-taupe-500' : 'text-xs text-taupe-600'
        }`}
      >
        {label}
      </p>

      {sublabel && (
        <p className="text-[11px] text-taupe-400 mt-1 font-light">{sublabel}</p>
      )}

      {/* Subtle gold shimmer bar */}
      <div
        className={`mt-4 rounded-full bg-champagne-200/80 overflow-hidden ${
          isFull ? 'w-32 h-[2px]' : 'w-24 h-[2px]'
        }`}
      >
        <motion.div
          animate={{ x: ['-100%', '100%'] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="w-1/2 h-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, transparent, #C5A880, transparent)',
          }}
        />
      </div>
    </motion.div>
  );

  if (isFull) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, #FFFDF9 0%, #FAF7F2 55%, #F2EAE0 100%)',
        }}
      >
        {content}
      </div>
    );
  }

  return content;
};
