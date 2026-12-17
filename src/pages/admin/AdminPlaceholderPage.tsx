import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Sparkles, ArrowLeft, Construction } from 'lucide-react';

interface Props {
  title: string;
  description: string;
}

export const AdminPlaceholderPage: React.FC<Props> = ({ title, description }) => {
  const location = useLocation();

  return (
    <div className="card-luxury p-8 sm:p-12 rounded-3xl border border-champagne-300 text-center space-y-5 my-6">
      <div className="w-14 h-14 rounded-2xl bg-champagne-200 text-gold-600 flex items-center justify-center mx-auto">
        <Construction className="w-7 h-7" />
      </div>

      <div className="space-y-2 max-w-md mx-auto">
        <span className="badge-gold">Modul Admin</span>
        <h2 className="font-serif text-2xl font-medium text-taupe-900">{title}</h2>
        <p className="text-xs sm:text-sm text-taupe-600 font-light leading-relaxed">
          {description}
        </p>
        <p className="text-[11px] font-mono text-taupe-400">
          Route: {location.pathname}
        </p>
      </div>

      <div className="pt-2">
        <Link
          to="/admin/dashboard"
          className="btn-secondary text-xs px-5 py-2.5 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Overview Dashboard</span>
        </Link>
      </div>
    </div>
  );
};
