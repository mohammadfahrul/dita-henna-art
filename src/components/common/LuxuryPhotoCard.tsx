import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Image as ImageIcon } from 'lucide-react';

interface LuxuryPhotoCardProps {
  src?: string;
  alt: string;
  isLoading?: boolean;
  style?: React.CSSProperties;
  className?: string;
  emptyLabel?: string;
}

/**
 * Photo container that shows a luxury shimmer animation while loading,
 * fades in the user-configured image once ready, and displays a clean
 * empty photo card (no default fallback image) when no image is set.
 */
export const LuxuryPhotoCard: React.FC<LuxuryPhotoCardProps> = ({
  src,
  alt,
  isLoading = false,
  style,
  className = 'w-full h-full',
  emptyLabel = 'Belum ada foto',
}) => {
  const cleanSrc = (src || '').trim();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgLoaded(false);
    setImgError(false);
  }, [cleanSrc]);

  const showShimmer = isLoading || (Boolean(cleanSrc) && !imgLoaded && !imgError);
  const showEmpty = !isLoading && (!cleanSrc || imgError);

  return (
    <div className={`relative overflow-hidden bg-champagne-100 ${className}`}>
      {/* Animated luxury shimmer while loading settings or decoding image */}
      {showShimmer && (
        <div
          className="absolute inset-0 z-10 overflow-hidden bg-gradient-to-br from-ivory-50 via-champagne-100 to-champagne-200/70 flex items-center justify-center"
          aria-hidden="true"
        >
          <motion.div
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 w-2/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.65) 50%, transparent 100%)',
            }}
          />
          <motion.div
            animate={{ opacity: [0.4, 0.85, 0.4], scale: [0.96, 1.02, 0.96] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-10 w-12 h-12 rounded-full border border-gold-300/60 bg-white/70 flex items-center justify-center shadow-soft"
          >
            <ImageIcon className="w-5 h-5 text-gold-600/80" />
          </motion.div>
        </div>
      )}

      {/* Clean empty photo card when no photo is configured/deleted */}
      {showEmpty && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-ivory-50 via-champagne-100/70 to-champagne-200/50 text-taupe-400 p-6 text-center">
          <div className="w-12 h-12 rounded-2xl border border-champagne-300/80 bg-white/70 flex items-center justify-center">
            <ImageIcon className="w-5 h-5 text-taupe-400" />
          </div>
          <span className="text-xs font-light tracking-wide">{emptyLabel}</span>
        </div>
      )}

      {/* Actual user-selected photo with smooth fade-in */}
      {!isLoading && cleanSrc && !imgError && (
        <motion.img
          src={cleanSrc}
          alt={alt}
          style={style}
          initial={{ opacity: 0 }}
          animate={{ opacity: imgLoaded ? 1 : 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
          decoding="async"
        />
      )}
    </div>
  );
};
