import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, ZoomIn, ZoomOut, RotateCcw, Check, Move, Loader2 } from 'lucide-react';
import { ImageFrameConfig } from '@/types/database.types';
import { getImageFrameStyle } from '@/utils/formatters';
import { processImageFileWithStats, formatFileSize, isSupportedImageFile } from '@/utils/imageUpload';

interface ImagePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  sizeLabel: string;
  initialImageUrl: string;
  initialFrame?: ImageFrameConfig;
  aspectClass?: string;
  roundedClass?: string;
  onApply: (imageUrl: string, frame: ImageFrameConfig) => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  sizeLabel,
  initialImageUrl,
  initialFrame,
  aspectClass = 'aspect-[4/5]',
  roundedClass = 'rounded-2xl',
  onApply,
}) => {
  const [imageUrl, setImageUrl] = useState(initialImageUrl);
  const [frame, setFrame] = useState<ImageFrameConfig>(
    initialFrame || { zoom: 100, posX: 50, posY: 50 }
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [fileError, setFileError] = useState('');
  const [compressionNote, setCompressionNote] = useState('');
  const dragStartRef = useRef<{ x: number; y: number; posX: number; posY: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setImageUrl(initialImageUrl);
      setFrame(initialFrame || { zoom: 100, posX: 50, posY: 50 });
      setFileError('');
      setCompressionNote('');
    }
  }, [isOpen, initialImageUrl, initialFrame]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setFileError('Mohon pilih file gambar (JPG, PNG, WEBP, atau HEIC).');
      e.target.value = '';
      return;
    }

    setIsProcessingFile(true);
    setFileError('');
    setCompressionNote('');
    try {
      const result = await processImageFileWithStats(file, {
        maxBytes: 300 * 1024, // Batas otomatis konversi di 300 KB
      });
      setImageUrl(result.dataUrl);
      setFrame({ zoom: 100, posX: 50, posY: 50 });
      if (result.wasCompressed) {
        setCompressionNote(
          `Gambar dioptimalkan (${formatFileSize(result.originalBytes)} → ${formatFileSize(result.compressedBytes)}).`
        );
      } else {
        setCompressionNote(
          `Gambar siap digunakan (${formatFileSize(result.originalBytes)}).`
        );
      }
    } catch (err: any) {
      setFileError(err?.message || 'Gagal memproses file foto.');
    } finally {
      setIsProcessingFile(false);
      e.target.value = '';
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: frame.posX,
      posY: frame.posY,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    // Sensitivity tuned so dragging feels natural
    const nextX = Math.max(0, Math.min(100, Math.round(dragStartRef.current.posX - dx * 0.35)));
    const nextY = Math.max(0, Math.min(100, Math.round(dragStartRef.current.posY - dy * 0.35)));
    setFrame((prev) => ({ ...prev, posX: nextX, posY: nextY }));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-900/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-ivory-50 rounded-3xl max-w-lg w-full p-6 space-y-5 border border-champagne-300 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
          <div>
            <span className="badge-gold text-[10px]">{sizeLabel}</span>
            <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-taupe-400 hover:text-taupe-800 p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* File Picker & URL */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
            <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-champagne-200 hover:bg-champagne-300 text-taupe-900 font-medium flex items-center justify-center gap-2 transition-colors shrink-0">
              {isProcessingFile ? (
                <Loader2 className="w-3.5 h-3.5 text-gold-600 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-gold-600" />
              )}
              <span>{isProcessingFile ? 'Memproses...' : 'Pilih Gambar'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" disabled={isProcessingFile} />
            </label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Atau tempel URL gambar..."
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono text-[11px]"
            />
          </div>
          {fileError && <p className="text-[11px] text-rose-600">{fileError}</p>}
          {compressionNote && (
            <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
              ✓ {compressionNote}
            </p>
          )}
        </div>

        {/* Interactive Drag-to-Position Preview */}
        <div className="bg-white p-4 rounded-2xl border border-champagne-200 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-taupe-500">
            <span className="flex items-center gap-1.5 font-medium text-taupe-700">
              <Move className="w-3.5 h-3.5 text-gold-600" />
              <span>Seret langsung gambar untuk mengatur posisi</span>
            </span>
            <button
              type="button"
              onClick={() => setFrame({ zoom: 100, posX: 50, posY: 50 })}
              className="text-gold-600 hover:text-gold-700 flex items-center gap-1 font-medium"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex justify-center">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative w-full max-w-[260px] ${aspectClass} ${roundedClass} overflow-hidden border-4 border-champagne-200 shadow-soft-md bg-champagne-100 select-none touch-none ${
                isDragging ? 'cursor-grabbing ring-2 ring-gold-400' : 'cursor-grab'
              }`}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Preview"
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none"
                  style={getImageFrameStyle(frame)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-taupe-400">
                  Pilih gambar terlebih dahulu
                </div>
              )}
            </div>
          </div>

          {/* Simple Zoom Slider */}
          <div className="flex items-center gap-3 pt-1 text-xs">
            <ZoomOut className="w-4 h-4 text-taupe-400 shrink-0" />
            <input
              type="range"
              min={100}
              max={200}
              step={5}
              value={frame.zoom}
              onChange={(e) => setFrame((prev) => ({ ...prev, zoom: Number(e.target.value) }))}
              className="flex-1 accent-gold-500 cursor-pointer"
            />
            <ZoomIn className="w-4 h-4 text-gold-600 shrink-0" />
            <span className="font-mono font-semibold text-taupe-800 w-10 text-right">
              {frame.zoom}%
            </span>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-champagne-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-200/60 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(imageUrl, frame);
              onClose();
            }}
            className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Terapkan Gambar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
