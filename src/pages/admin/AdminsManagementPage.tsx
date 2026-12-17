import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Plus,
  Shield,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  X,
  Save,
  Lock,
} from 'lucide-react';
import { adminService, AdminAccountRow } from '@/services/adminOpsService';
import { RoleName } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const ROLE_DESCRIPTIONS: Record<RoleName, { label: string; desc: string; badge: string }> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    desc: 'Akses penuh ke seluruh layanan, tim admin, riwayat aktivitas, dan pengaturan sistem.',
    badge: 'bg-gold-100 text-gold-800 border-gold-300',
  },
  ADMIN_BOOKING: {
    label: 'Admin Booking & Jadwal',
    desc: 'Mengelola antrean booking, approval jadwal, kalender acara, & database pelanggan.',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  ADMIN_FINANCE: {
    label: 'Admin Keuangan & DP',
    desc: 'Memverifikasi bukti transfer DP 50%, pelunasan, & memantau pemasukan.',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  ADMIN_CONTENT: {
    label: 'Admin Konten & Portofolio',
    desc: 'Mengelola paket harga, layanan tambahan, dan galeri portofolio.',
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

export const AdminsManagementPage: React.FC = () => {
  const { role } = useAuth();
  const { success, error: toastError } = useToast();

  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [formData, setFormData] = useState<{
    full_name: string;
    email: string;
    role_name: RoleName;
  }>({
    full_name: '',
    email: '',
    role_name: 'ADMIN_BOOKING',
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadAdmins();
  }, []);

  const loadAdmins = async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getAdmins();
      setAdmins(data);
    } catch (err) {
      console.error('Error fetching admins:', err);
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

  const handleRoleChange = async (admin: AdminAccountRow, newRole: RoleName) => {
    const ok = await adminService.updateAdminRole(admin.id, newRole);
    if (ok) {
      success(`Role ${admin.full_name} berhasil diubah ke ${newRole}.`);
      loadAdmins();
    } else {
      toastError('Gagal mengubah role admin.');
    }
  };

  const handleToggleActive = async (admin: AdminAccountRow) => {
    const nextState = !admin.is_active;
    const ok = await adminService.toggleAdminActive(admin.id, nextState);
    if (ok) {
      success(`Akun ${admin.full_name} ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`);
      loadAdmins();
    } else {
      toastError('Gagal memperbarui status akun.');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const ok = await adminService.createAdmin(formData);
      if (ok) {
        success(`Admin baru ${formData.full_name} berhasil ditambahkan.`);
        setModalOpen(false);
        setFormData({ full_name: '', email: '', role_name: 'ADMIN_BOOKING' });
        loadAdmins();
      }
    } catch {
      toastError('Gagal menambahkan admin baru.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Akses Tim</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Manajemen Tim Admin
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Kelola akun, pembagian peran, dan status aktif tim admin Dita Henna Art.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Admin Baru</span>
        </button>
      </div>

      {/* RBAC Role Reference Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(Object.entries(ROLE_DESCRIPTIONS) as [RoleName, any][]).map(([key, info]) => (
          <div
            key={key}
            className="bg-white p-4 rounded-2xl border border-champagne-200 shadow-soft space-y-2"
          >
            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${info.badge}`}>
              {key}
            </span>
            <h3 className="font-serif text-sm font-semibold text-taupe-900">{info.label}</h3>
            <p className="text-[11px] text-taupe-500 font-light leading-relaxed">{info.desc}</p>
          </div>
        ))}
      </div>

      {/* Admins Table */}
      <div className="bg-white rounded-3xl border border-champagne-300 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat daftar admin...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-champagne-50/70 text-taupe-600 uppercase tracking-wider text-[10px] font-semibold border-b border-champagne-200">
                <tr>
                  <th className="py-4 px-5">Nama Admin</th>
                  <th className="py-4 px-5">Email Login</th>
                  <th className="py-4 px-5">Role & Izin Akses</th>
                  <th className="py-4 px-5">Status Akun</th>
                  <th className="py-4 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne-100">
                {admins.map((adm) => (
                  <tr key={adm.id} className="hover:bg-champagne-50/40 transition-colors">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-champagne-200 border border-gold-300 flex items-center justify-center font-serif font-bold text-taupe-800 overflow-hidden shrink-0">
                          {adm.avatar_url ? (
                            <img src={adm.avatar_url} alt={adm.full_name} className="w-full h-full object-cover object-top" />
                          ) : (
                            adm.full_name.charAt(0)
                          )}
                        </div>
                        <span className="font-semibold text-taupe-900">{adm.full_name}</span>
                      </div>
                    </td>

                    <td className="py-4 px-5 font-mono text-taupe-600">{adm.email}</td>

                    <td className="py-4 px-5">
                      <select
                        value={adm.role_name}
                        onChange={(e) => handleRoleChange(adm, e.target.value as RoleName)}
                        disabled={adm.email === 'admin@ditahenna.art'}
                        className="px-3 py-1.5 rounded-xl border border-champagne-300 bg-white text-xs font-medium text-taupe-900 focus:border-gold-500 focus:outline-none disabled:opacity-60"
                      >
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        <option value="ADMIN_BOOKING">ADMIN_BOOKING</option>
                        <option value="ADMIN_FINANCE">ADMIN_FINANCE</option>
                        <option value="ADMIN_CONTENT">ADMIN_CONTENT</option>
                      </select>
                    </td>

                    <td className="py-4 px-5">
                      {adm.is_active ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3" />
                          <span>Non-Aktif</span>
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-5 text-right">
                      {adm.email === 'admin@ditahenna.art' ? (
                        <span className="text-[11px] text-taupe-400 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Owner Utama</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleToggleActive(adm)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                            adm.is_active
                              ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {adm.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Admin Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-champagne-300 shadow-2xl">
            <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
              <div>
                <span className="badge-gold text-[10px]">Registrasi Staff</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  Tambah Akun Admin Baru
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-taupe-400 hover:text-taupe-800 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Nama Lengkap Admin:</label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="e.g. Nadia (Admin Booking)"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Alamat Email:</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="nadia@ditahenna.art"
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-taupe-700 block">Pilih Role Akses:</label>
                <select
                  value={formData.role_name}
                  onChange={(e) => setFormData({ ...formData, role_name: e.target.value as RoleName })}
                  className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none bg-white text-taupe-900 font-medium"
                >
                  <option value="ADMIN_BOOKING">ADMIN_BOOKING (Booking, Kalender, Pelanggan)</option>
                  <option value="ADMIN_FINANCE">ADMIN_FINANCE (Verifikasi DP & Pembayaran)</option>
                  <option value="ADMIN_CONTENT">ADMIN_CONTENT (Paket, Layanan, Portofolio)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Akses Penuh)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-champagne-50 border border-champagne-200 text-[11px] text-taupe-600 font-light">
                Pastikan alamat email yang didaftarkan aktif dan sesuai dengan akun tim yang bersangkutan.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-champagne-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Admin'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
