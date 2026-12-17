import React from 'react';
import {
  ZoomIn,
  ZoomOut,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Maximize2,
} from 'lucide-react';
import { ImageFrameConfig } from '@/types/database.types';
import { getImageFrameStyle } from '@/utils/formatters';

interface ImageAdjusterProps {
  imageUrl: string;
  frame: ImageFrameConfig;
  onChange: (nextFrame: ImageFrameConfig) => void;
  aspectClass?: string;
  label?: string;
}

export const ImageAdjuster: React.FC<ImageAdjusterProps> = ({
  imageUrl,
  frame,
  onChange,
  aspectClass = 'aspect-[4/5]',
  label = 'Pratinjau & Penyesuaian Bingkai Foto',
}) => {
  const safeFrame: ImageFrameConfig = {
    zoom: frame?.zoom ?? 100,
    posX: frame?.posX ?? 50,
    posY: frame?.posY ?? 50,
  };

  const updateField = (key: keyof ImageFrameConfig, val: number) => {
    onChange({
      ...safeFrame,
      [key]: val,
    });
  };

  return (
    <div className="bg-champagne-50/70 p-4 sm:p-5 rounded-2xl border border-champagne-300 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-taupe-700 flex items-center gap-1.5">
          <Maximize2 className="w-3.5 h-3.5 text-gold-600" />
          <span>{label}</span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ zoom: 110, posX: 50, posY: 15 })}
            className="px-2.5 py-1 rounded-lg bg-white border border-champagne-300 hover:border-gold-400 text-[10px] font-medium text-taupe-700 transition-colors"
          >
            Fokus Atas / Wajah
          </button>
          <button
            type="button"
            onClick={() => onChange({ zoom: 100, posX: 50, posY: 50 })}
            className="px-2.5 py-1 rounded-lg bg-white border border-champagne-300 hover:border-gold-400 text-[10px] font-medium text-taupe-700 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset Tengah</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* Live Preview Frame */}
        <div className="sm:col-span-5 flex justify-center">
          <div
            className={`relative w-full max-w-[200px] ${aspectClass} rounded-2xl overflow-hidden border-4 border-white shadow-soft-md bg-champagne-200`}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Pratinjau Penyesuaian"
                className="w-full h-full object-cover transition-all duration-150"
                style={getImageFrameStyle(safeFrame)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-taupe-400">
                Belum ada gambar
              </div>
            )}
            <div className="absolute bottom-1.5 right-1.5 bg-taupe-900/75 text-ivory-50 text-[9px] font-mono px-2 py-0.5 rounded-full backdrop-blur-sm">
              {safeFrame.zoom}% • X:{safeFrame.posX}% • Y:{safeFrame.posY}%
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="sm:col-span-7 space-y-3.5 text-xs">
          {/* 1. Zoom (Besar - Kecil) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-taupe-700">
              <span className="font-medium flex items-center gap-1.5">
                <ZoomIn className="w-3.5 h-3.5 text-gold-600" />
                <span>Ukuran (Perbesar / Perkecil)</span>
              </span>
              <span className="font-mono font-semibold text-gold-700">{safeFrame.zoom}%</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateField('zoom', Math.max(100, safeFrame.zoom - 5))}
                className="p-1 rounded-lg bg-white border border-champagne-300 hover:bg-champagne-100 text-taupe-700"
                title="Perkecil"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={100}
                max={200}
                step={5}
                value={safeFrame.zoom}
                onChange={(e) => updateField('zoom', Number(e.target.value))}
                className="flex-1 accent-gold-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => updateField('zoom', Math.min(200, safeFrame.zoom + 5))}
                className="p-1 rounded-lg bg-white border border-champagne-300 hover:bg-champagne-100 text-taupe-700"
                title="Perbesar"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 2. Geser Kiri - Kanan (Horizontal X) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-taupe-700">
              <span className="font-medium flex items-center gap-1.5">
                <MoveHorizontal className="w-3.5 h-3.5 text-gold-600" />
                <span>Geser Kiri ↔ Kanan</span>
              </span>
              <span className="font-mono font-semibold text-taupe-800">{safeFrame.posX}%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-taupe-400">Kiri</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={safeFrame.posX}
                onChange={(e) => updateField('posX', Number(e.target.value))}
                className="flex-1 accent-gold-500 cursor-pointer"
              />
              <span className="text-[10px] text-taupe-400">Kanan</span>
            </div>
          </div>

          {/* 3. Geser Atas - Bawah (Vertical Y) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-taupe-700">
              <span className="font-medium flex items-center gap-1.5">
                <MoveVertical className="w-3.5 h-3.5 text-gold-600" />
                <span>Geser Atas ↕ Bawah</span>
              </span>
              <span className="font-mono font-semibold text-taupe-800">{safeFrame.posY}%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-taupe-400">Atas</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={safeFrame.posY}
                onChange={(e) => updateField('posY', Number(e.target.value))}
                className="flex-1 accent-gold-500 cursor-pointer"
              />
              <span className="text-[10px] text-taupe-400">Bawah</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
