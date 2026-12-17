import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Search,
  ShieldAlert,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { auditService } from '@/services/adminOpsService';
import { AuditLog } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import { formatIndonesianDate } from '@/utils/formatters';

export const AuditLogsPage: React.FC = () => {
  const { role } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, [moduleFilter]);

  const loadLogs = async (searchOverride?: string) => {
    setIsLoading(true);
    try {
      const data = await auditService.getAuditLogs({
        module: moduleFilter,
        search: searchOverride !== undefined ? searchOverride : searchQuery,
      });
      setLogs(data);
    } catch (err) {
      console.error('Error loading audit logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (role !== 'SUPER_ADMIN') {
    return (
      <div className="card-luxury p-10 text-center space-y-4 max-w-lg mx-auto my-12">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="font-serif text-xl font-medium text-taupe-900">Akses Terbatas</h2>
        <p className="text-xs text-taupe-500">
          Halaman ini hanya dapat diakses oleh <strong>Super Admin</strong>.
        </p>
      </div>
    );
  }

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    loadLogs(q);
  };

  const modules = ['ALL', 'bookings', 'payments', 'packages', 'portfolio', 'admins', 'settings'];

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Riwayat Aktivitas</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Riwayat Aktivitas Admin
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Catatan persetujuan booking, verifikasi pembayaran, dan pembaruan data.
          </p>
        </div>

        <button
          onClick={() => loadLogs()}
          className="btn-secondary text-xs px-4 py-2.5 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5 text-gold-600" />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {modules.map((mod) => (
            <button
              key={mod}
              onClick={() => setModuleFilter(mod)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium uppercase tracking-wider whitespace-nowrap transition-colors ${
                moduleFilter === mod
                  ? 'bg-taupe-900 text-ivory-50'
                  : 'text-taupe-600 hover:bg-champagne-100'
              }`}
            >
              {mod === 'ALL' ? 'Semua' : mod}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Cari aksi, admin, atau ID..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
          />
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white rounded-3xl border border-champagne-300 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat rekam jejak audit...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <ClipboardList className="w-10 h-10 text-taupe-300 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Belum ada log aktivitas</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Tidak ditemukan catatan aktivitas untuk filter yang dipilih.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-3.5 px-4">Waktu (WITA)</th>
                  <th className="py-3.5 px-4">Pelaksana (Admin)</th>
                  <th className="py-3.5 px-4">Modul</th>
                  <th className="py-3.5 px-4">Aksi</th>
                  <th className="py-3.5 px-4">Target / Record</th>
                  <th className="py-3.5 px-4">Detail Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-champagne-50/40 transition-colors">
                    <td className="py-3.5 px-4 text-taupe-500 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-taupe-400" />
                        <span>{formatIndonesianDate(log.created_at?.split('T')[0] || '')}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-taupe-900">
                      {log.user_name || 'Super Admin'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-champagne-100 text-taupe-800">
                        {log.module}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-gold-700">
                      {log.action}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-taupe-700">
                      {log.record_id || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-taupe-500 font-mono max-w-xs truncate">
                      {log.details ? JSON.stringify(log.details) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
