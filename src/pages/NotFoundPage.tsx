import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Home, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md space-y-6">
        <div className="w-16 h-16 rounded-full bg-champagne-200 text-gold-600 flex items-center justify-center mx-auto">
          <Sparkles className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="font-serif text-6xl sm:text-7xl font-bold text-gold-600 block">404</span>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-taupe-900">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-xs sm:text-sm text-taupe-600 font-light leading-relaxed">
            Halaman yang Anda tuju mungkin telah dipindahkan, dihapus, atau tautan yang Anda masukkan kurang tepat.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="btn-gold text-xs sm:text-sm px-6 py-3 flex items-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
          <Link
            to="/packages"
            className="btn-secondary text-xs sm:text-sm px-6 py-3"
          >
            Lihat Paket Henna
          </Link>
        </div>
      </div>
    </div>
  );
};
