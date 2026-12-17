import React from 'react';
import { Camera } from 'lucide-react';
import { ImageFrameConfig } from '@/types/database.types';
import { getImageFrameStyle } from '@/utils/formatters';

interface HoverEditableImageProps {
  src: string;
  alt: string;
  frame?: ImageFrameConfig;
  aspectClass?: string;
  roundedClass?: string;
  onEditClick: () => void;
  buttonLabel?: string;
  className?: string;
  fallbackContent?: React.ReactNode;
}

export const HoverEditableImage: React.FC<HoverEditableImageProps> = ({
  src,
  alt,
  frame,
  aspectClass = 'aspect-[4/5]',
  roundedClass = 'rounded-2xl',
  onEditClick,
  buttonLabel = 'Ubah Gambar',
  className = '',
  fallbackContent,
}) => {
  return (
    <div
      onClick={onEditClick}
      className={`group relative overflow-hidden cursor-pointer border-2 border-champagne-300 bg-champagne-100 shadow-soft ${aspectClass} ${roundedClass} ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover transition-transform duration-300"
          style={getImageFrameStyle(frame)}
        />
      ) : (
        fallbackContent || (
          <div className="w-full h-full flex items-center justify-center text-xs text-taupe-400">
            Belum ada gambar
          </div>
        )
      )}

      {/* Single clean hover overlay option */}
      <div className="absolute inset-0 bg-taupe-900/55 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center backdrop-blur-[1px]">
        <span className="px-3.5 py-2 rounded-full bg-white/95 text-taupe-900 text-xs font-semibold shadow-soft-md flex items-center gap-1.5 transform scale-95 group-hover:scale-100 transition-transform">
          <Camera className="w-3.5 h-3.5 text-gold-600" />
          <span>{buttonLabel}</span>
        </span>
      </div>
    </div>
  );
};
