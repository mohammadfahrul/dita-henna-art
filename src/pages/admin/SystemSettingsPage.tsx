import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import {
  Settings,
  User,
  RotateCcw,
  Save,
  MessageCircle,
  CreditCard,
  Clock,
  CheckCircle2,
  Package as PackageIcon,
  ShieldAlert,
  ExternalLink,
  Layers,
  Instagram,
  Facebook,
  Bell,
  Smartphone,
  BellRing,
  Send,
  MapPin,
  Navigation,
  Home,
  Download,
  Upload,
  Trash2,
  Database,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  clearAllTestOperationalData,
  exportProductionConfigBundle,
  importProductionConfigBundle,
  syncLocalConfigToSupabase,
} from '@/utils/deploySync';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { packageService } from '@/services/packageService';
import { Package, ImageFrameConfig } from '@/types/database.types';
import { HoverEditableImage } from '@/components/admin/HoverEditableImage';
import { ImagePreviewModal } from '@/components/admin/ImagePreviewModal';
import { LocationPickerMap } from '@/components/common/LocationPickerMap';
import { formatRupiah, parseSocialLink } from '@/utils/formatters';
import { parseCoordPair } from '@/utils/geo';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import {
  getNotificationPermission,
  requestMobileNotificationPermission,
  showMobilePushNotification,
} from '@/utils/mobileNotifications';
import {
  isOneSignalConfigured,
  subscribeAdminOneSignal,
  getOneSignalSubscriptionStatus,
} from '@/utils/oneSignal';

type SettingsTab = 'profile' | 'packages' | 'contact' | 'rules' | 'locations' | 'mobile_push' | 'deploy_sync';

type ActiveImageEditor =
  | { type: 'brand_logo' }
  | { type: 'account_avatar' }
  | { type: 'about_image' }
  | { type: 'home_showcase_image' }
  | { type: 'package_image'; pkg: Package }
  | null;

export const SystemSettingsPage: React.FC = () => {
  const { role, profile, updateProfileAvatar, updateAccountCredentials } = useAuth();
  const { success, error: toastError, notifyBooking } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [packages, setPackages] = useState<Package[]>([]);
  const [selectedPkg, setSelectedPkg] = useState<Package | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [oneSignalStatus, setOneSignalStatus] = useState<{
    configured: boolean;
    optedIn: boolean;
    permission: boolean;
  }>({ configured: isOneSignalConfigured(), optedIn: false, permission: false });
  const [isActivatingOneSignal, setIsActivatingOneSignal] = useState(false);
  const [isTestingOneSignal, setIsTestingOneSignal] = useState(false);

  const [activeEditor, setActiveEditor] = useState<ActiveImageEditor>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeployingSync, setIsDeployingSync] = useState(false);
  const [isClearingTest, setIsClearingTest] = useState(false);

  // Account credentials form
  const [accountName, setAccountName] = useState(profile?.full_name || '');
  const [accountEmail, setAccountEmail] = useState(profile?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showAccountPasswords, setShowAccountPasswords] = useState(false);
  const [isUpdatingAccount, setIsUpdatingAccount] = useState(false);

  useEffect(() => {
    if (profile) {
      setAccountName(profile.full_name || '');
      setAccountEmail(profile.email || '');
    }
  }, [profile]);

  useEffect(() => {
    loadAllData();
    if (isOneSignalConfigured()) {
      getOneSignalSubscriptionStatus().then(setOneSignalStatus).catch(() => {});
    }
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [settsData, pkgData] = await Promise.all([
        settingsService.getSettings(),
        packageService.getPackages(true),
      ]);
      setSettings(settsData);
      setPackages(pkgData);
      if (pkgData.length > 0) {
        setSelectedPkg((prev) => {
          if (!prev) return pkgData[0] || null;
          return pkgData.find((p) => p.id === prev.id) || pkgData[0] || null;
        });
      }
    } catch (err) {
      console.error('Error loading Super Admin settings:', err);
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

  const handleInputChange = (key: keyof SystemSettings, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      for (const [k, v] of Object.entries(settings)) {
        if (v !== undefined) {
          await settingsService.updateSetting(k as keyof SystemSettings, v);
        }
      }
      success('Pengaturan berhasil disimpan.');
    } catch {
      toastError('Gagal menyimpan pengaturan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSelectedPackage = async () => {
    if (!selectedPkg) return;
    setIsSaving(true);
    try {
      await packageService.updatePackage(selectedPkg.id, {
        name: selectedPkg.name,
        price: selectedPkg.price,
        image_url: selectedPkg.image_url,
        image_frame: selectedPkg.image_frame,
        is_active: selectedPkg.is_active,
      });
      success(`Paket ${selectedPkg.name} berhasil disimpan.`);
      loadAllData();
    } catch {
      toastError('Gagal menyimpan perubahan paket.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleImageApply = async (url: string, frame: ImageFrameConfig) => {
    if (!activeEditor) return;

    try {
      if (activeEditor.type === 'brand_logo') {
        const nextSettings = {
          ...settings,
          brand_logo: url,
          brand_logo_frame: frame,
        };
        setSettings(nextSettings);
        await settingsService.updateSetting('brand_logo', url);
        await settingsService.updateSetting('brand_logo_frame', frame);
        success('Brand Logo website berhasil diperbarui.');
      } else if (activeEditor.type === 'account_avatar') {
        await updateProfileAvatar(url, frame);
        success('Foto profil akun berhasil diubah dan langsung diperbarui di sidebar.');
      } else if (activeEditor.type === 'about_image') {
        const nextSettings = {
          ...settings,
          dita_about_image: url,
          dita_about_image_frame: frame,
        };
        setSettings(nextSettings);
        await settingsService.updateSetting('dita_about_image', url);
        await settingsService.updateSetting('dita_about_image_frame', frame);
        success('Foto halaman About berhasil diperbarui.');
      } else if (activeEditor.type === 'home_showcase_image') {
        const nextSettings = {
          ...settings,
          home_showcase_image: url,
          home_showcase_image_frame: frame,
        };
        setSettings(nextSettings);
        await settingsService.updateSetting('home_showcase_image', url);
        await settingsService.updateSetting('home_showcase_image_frame', frame);
        success('Foto showcase halaman Beranda (Home) berhasil diperbarui.');
      } else if (activeEditor.type === 'package_image') {
        const updatedPkg = { ...activeEditor.pkg, image_url: url, image_frame: frame };
        setSelectedPkg(updatedPkg);
        await packageService.updatePackage(updatedPkg.id, {
          image_url: url,
          image_frame: frame,
        });
        success(`Foto paket ${updatedPkg.name} berhasil diperbarui.`);
        loadAllData();
      }
    } catch {
      toastError('Gagal menyimpan gambar. Coba gunakan ukuran gambar yang lebih kecil.');
    }
  };

  const navTabs: { key: SettingsTab; label: string; desc: string; icon: React.ElementType }[] = [
    { key: 'profile', label: 'Brand, Profil & Foto', desc: 'Logo, Avatar & Halaman', icon: User },
    { key: 'packages', label: 'Paket Henna', desc: 'Harga & foto paket', icon: PackageIcon },
    { key: 'contact', label: 'Kontak & Sosmed', desc: 'WhatsApp, IG, Facebook', icon: MessageCircle },
    { key: 'rules', label: 'Pembayaran & Aturan', desc: 'Rekening BCA, H-7, denda', icon: CreditCard },
    { key: 'locations', label: 'Lokasi & Transport', desc: '2 titik kediaman & tarif km', icon: MapPin },
    { key: 'mobile_push', label: 'Notifikasi Mobile', desc: 'Pengaturan alert smartphone', icon: Bell },
    { key: 'deploy_sync', label: 'Backup & Deploy', desc: 'Ekspor aset & hapus data test', icon: Database },
  ];

  if (isLoading) {
    return <LuxuryLoader label="Memuat pusat pengaturan studio..." className="py-24" />;
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Settings className="w-3.5 h-3.5" />
            <span>Pengaturan Website</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Pengaturan Sistem
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Kelola identitas brand, tampilan halaman, paket layanan, kontak, dan notifikasi.
          </p>
        </div>

        {(activeTab === 'contact' || activeTab === 'rules' || activeTab === 'mobile_push') && (
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={isSaving}
            className="btn-gold text-xs px-5 py-2.5 flex items-center gap-2 self-start sm:self-auto disabled:opacity-50 shadow-gold-glow"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        )}
      </div>

      {/* Main Layout: Left Sidebar Navigation + Right Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Navigation Menu */}
        <aside className="lg:col-span-3 bg-white rounded-3xl border border-champagne-300 shadow-soft p-3 space-y-1.5 lg:sticky lg:top-6">
          <p className="px-3 py-1.5 text-[10px] uppercase tracking-widest font-semibold text-taupe-400">
            Menu Pengaturan
          </p>
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-left transition-all shrink-0 lg:w-full ${active
                    ? 'bg-taupe-900 text-ivory-50 shadow-soft'
                    : 'text-taupe-700 hover:bg-champagne-100/80'
                    }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-gold-500/20 text-gold-300' : 'bg-champagne-100 text-gold-600'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold truncate ${active ? 'text-ivory-50' : 'text-taupe-900'}`}>
                      {tab.label}
                    </p>
                    <p className={`text-[10px] truncate ${active ? 'text-taupe-300' : 'text-taupe-500'}`}>
                      {tab.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Panel Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* TAB 1: IDENTITAS BRAND, PROFIL AKUN & FOTO PUBLIK */}
          {activeTab === 'profile' && (
            <div className="space-y-8">
              {/* Section 1: Identitas Brand & Akun */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-taupe-900">
                      Identitas Brand &amp; Akun
                    </h2>
                    <p className="text-xs text-taupe-500 font-light">
                      Kelola logo resmi website dan foto profil akun anda.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Card 1: Brand Logo Website */}
                  <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft flex flex-col justify-between space-y-5">
                    <div className="flex items-start justify-between border-b border-champagne-200 pb-3.5 gap-3">
                      <div>
                        <span className="badge-gold text-[10px]">Website Publik</span>
                        <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1">
                          Brand Logo
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const defUrl = '';
                          const defFrame = DEFAULT_SETTINGS.brand_logo_frame!;
                          setSettings((prev) => ({
                            ...prev,
                            brand_logo: defUrl,
                            brand_logo_frame: defFrame,
                          }));
                          await settingsService.updateSetting('brand_logo', defUrl);
                          await settingsService.updateSetting('brand_logo_frame', defFrame);
                          success('Brand Logo dikembalikan ke monogram bawaan (D).');
                        }}
                        className="text-[11px] text-taupe-500 hover:text-taupe-800 flex items-center gap-1 shrink-0 pt-1"
                        title="Reset ke monogram bawaan"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    <div className="flex flex-col items-center space-y-3 py-1">
                      <HoverEditableImage
                        src={settings.brand_logo || ''}
                        alt="Brand Logo Dita Henna Art"
                        frame={settings.brand_logo_frame}
                        aspectClass="aspect-square"
                        roundedClass="rounded-full"
                        className="w-36"
                        onEditClick={() => setActiveEditor({ type: 'brand_logo' })}
                        buttonLabel="Ubah Logo"
                        fallbackContent={
                          <div className="w-full h-full bg-ivory-100 flex items-center justify-center">
                            <span className="font-serif font-bold text-5xl text-gold-600 tracking-tighter">
                              D
                            </span>
                          </div>
                        }
                      />
                      <div className="text-center">
                        <p className="text-sm font-semibold text-taupe-900">Dita Henna Art</p>
                        <p className="text-[11px] text-taupe-500">
                          {settings.brand_logo ? 'Logo kustom aktif' : 'Menggunakan monogram bawaan (D)'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Foto Profil Akun Admin (Sync dengan Sidebar) */}
                  <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft flex flex-col justify-between space-y-5">
                    <div className="border-b border-champagne-200 pb-3.5">
                      <span className="badge-gold text-[10px]">Akun Anda</span>
                      <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1">
                        Foto Profil Anda
                      </h3>
                    </div>

                    <div className="flex flex-col items-center space-y-3 py-1">
                      <HoverEditableImage
                        src={profile?.avatar_url || '/images/profile-dita.jpg'}
                        alt={profile?.full_name || 'Avatar Akun'}
                        frame={profile?.avatar_frame}
                        aspectClass="aspect-square"
                        roundedClass="rounded-full"
                        className="w-36"
                        onEditClick={() => setActiveEditor({ type: 'account_avatar' })}
                        buttonLabel="Ubah Gambar"
                      />
                      <div className="text-center">
                        <p className="text-sm font-semibold text-taupe-900">{profile?.full_name}</p>
                        <p className="text-[11px] font-mono text-taupe-500">{profile?.email}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Foto Showcase Halaman Publik */}
              <div className="space-y-3">
                <div className="px-1">
                  <h2 className="font-serif text-lg font-semibold text-taupe-900">
                    Foto Halaman Publik
                  </h2>
                  <p className="text-xs text-taupe-500 font-light">
                    Atur foto visual utama yang tampil di halaman publik.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Card 3: Foto Showcase Beranda (Home) */}
                  <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft flex flex-col justify-between space-y-5">
                    <div className="flex items-start justify-between border-b border-champagne-200 pb-3.5 gap-3">
                      <div>
                        <span className="badge-gold text-[10px]">Halaman / (Home)</span>
                        <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1">
                          Foto Showcase Beranda
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const defUrl = DEFAULT_SETTINGS.home_showcase_image!;
                          const defFrame = DEFAULT_SETTINGS.home_showcase_image_frame!;
                          setSettings((prev) => ({
                            ...prev,
                            home_showcase_image: defUrl,
                            home_showcase_image_frame: defFrame,
                          }));
                          await settingsService.updateSetting('home_showcase_image', defUrl);
                          await settingsService.updateSetting('home_showcase_image_frame', defFrame);
                          success('Foto showcase beranda dikembalikan ke bawaan.');
                        }}
                        className="text-[11px] text-taupe-500 hover:text-taupe-800 flex items-center gap-1 shrink-0 pt-1"
                        title="Reset foto beranda"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-center py-1">
                      <HoverEditableImage
                        src={settings.home_showcase_image || DEFAULT_SETTINGS.home_showcase_image!}
                        alt="Foto Showcase Beranda"
                        frame={settings.home_showcase_image_frame}
                        aspectClass="aspect-[4/3]"
                        className="w-full max-w-[260px]"
                        onEditClick={() => setActiveEditor({ type: 'home_showcase_image' })}
                        buttonLabel="Ubah Gambar"
                      />
                    </div>
                  </div>

                  {/* Card 4: Foto Halaman About (Website Publik) */}
                  <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft flex flex-col justify-between space-y-5">
                    <div className="flex items-start justify-between border-b border-champagne-200 pb-3.5 gap-3">
                      <div>
                        <span className="badge-gold text-[10px]">Halaman / (About)</span>
                        <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1">
                          Foto Showcase About
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const defUrl = '';
                          const defFrame = { zoom: 100, posX: 50, posY: 15 };
                          setSettings((prev) => ({
                            ...prev,
                            dita_about_image: defUrl,
                            dita_about_image_frame: defFrame,
                          }));
                          await settingsService.updateSetting('dita_about_image', defUrl);
                          await settingsService.updateSetting('dita_about_image_frame', defFrame);
                          success('Foto menu About dikosongkan.');
                        }}
                        className="text-[11px] text-taupe-500 hover:text-taupe-800 flex items-center gap-1 shrink-0 pt-1"
                        title="Hapus foto About"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Kosongkan</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-center py-1">
                      <HoverEditableImage
                        src={settings.dita_about_image || ''}
                        alt="Foto Halaman About"
                        frame={settings.dita_about_image_frame}
                        aspectClass="aspect-[4/5]"
                        className="w-44"
                        onEditClick={() => setActiveEditor({ type: 'about_image' })}
                        buttonLabel="Ubah Gambar"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 1b: Kelola Username/Email & Kata Sandi Akun */}
              <div className="bg-white p-6 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-champagne-200 pb-3.5">
                  <div>
                    <span className="badge-gold text-[10px]">Keamanan Akun Admin</span>
                    <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1 flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-gold-600" />
                      <span>Ubah Username / Email &amp; Kata Sandi</span>
                    </h3>
                    <p className="text-xs text-taupe-500 font-light mt-0.5">
                      Perbarui email/username login dan kata sandi akun admin Anda secara aman.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAccountPasswords(!showAccountPasswords)}
                    className="text-xs text-taupe-600 hover:text-gold-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    {showAccountPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showAccountPasswords ? 'Sembunyikan Sandi' : 'Tampilkan Sandi'}</span>
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!currentPassword) {
                      toastError('Masukkan kata sandi saat ini untuk verifikasi.');
                      return;
                    }
                    if (newPassword && newPassword !== confirmNewPassword) {
                      toastError('Konfirmasi kata sandi baru tidak cocok.');
                      return;
                    }
                    setIsUpdatingAccount(true);
                    try {
                      const res = await updateAccountCredentials({
                        currentPassword,
                        newEmail: accountEmail,
                        newPassword: newPassword || undefined,
                        newFullName: accountName,
                      });
                      if (res.success) {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmNewPassword('');
                        success(res.message || 'Akun berhasil diperbarui.');
                      } else {
                        toastError(res.error || 'Gagal memperbarui akun.');
                      }
                    } finally {
                      setIsUpdatingAccount(false);
                    }
                  }}
                  className="space-y-4 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">Nama Tampilan:</label>
                      <input
                        type="text"
                        required
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">Email / Username Login:</label>
                      <input
                        type="email"
                        required
                        value={accountEmail}
                        onChange={(e) => setAccountEmail(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-champagne-100">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">Kata Sandi Saat Ini *:</label>
                      <input
                        type={showAccountPasswords ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Wajib untuk verifikasi"
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">Kata Sandi Baru (Opsional):</label>
                      <input
                        type={showAccountPasswords ? 'text' : 'password'}
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">Ulangi Kata Sandi Baru:</label>
                      <input
                        type={showAccountPasswords ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Konfirmasi sandi baru"
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isUpdatingAccount}
                      className="btn-gold text-xs px-5 py-2.5 flex items-center gap-2 disabled:opacity-50"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{isUpdatingAccount ? 'Menyimpan...' : 'Simpan Perubahan Akun & Sandi'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: PAKET HENNA */}
          {activeTab === 'packages' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-champagne-200 pb-4">
                <div>
                  <span className="badge-gold text-[10px]">Kustomisasi Paket</span>
                  <h2 className="font-serif text-xl font-semibold text-taupe-900 mt-1">
                    Pengaturan Paket Henna
                  </h2>
                  <p className="text-xs text-taupe-500 font-light">
                    Pilih paket di bawah dan sesuaikan dengan kebutuhan anda.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/admin/packages"
                    className="btn-secondary text-[11px] px-3.5 py-2 flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-gold-600" />
                    <span>Kelola Fasilitas Lengkap</span>
                  </Link>
                  <Link
                    to="/admin/services"
                    className="btn-outline text-[11px] px-3.5 py-2 flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5 text-gold-600" />
                    <span>Layanan Tambahan</span>
                  </Link>
                </div>
              </div>

              {/* Package Selector Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPkg(pkg)}
                    className={`p-3 rounded-2xl border text-left transition-all ${selectedPkg?.id === pkg.id
                      ? 'border-gold-500 bg-gold-500/10 ring-1 ring-gold-400'
                      : 'border-champagne-200 hover:bg-champagne-50'
                      }`}
                  >
                    <p className="text-xs font-semibold text-taupe-900 truncate">{pkg.name}</p>
                    <p className="text-[11px] font-mono font-bold text-gold-700 mt-0.5">
                      {formatRupiah(pkg.price)}
                    </p>
                  </button>
                ))}
              </div>

              {selectedPkg && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-2">
                  <div className="md:col-span-5">
                    <HoverEditableImage
                      src={selectedPkg.image_url}
                      alt={selectedPkg.name}
                      frame={selectedPkg.image_frame}
                      aspectClass="aspect-[16/9]"
                      onEditClick={() => setActiveEditor({ type: 'package_image', pkg: selectedPkg })}
                      buttonLabel="Ubah Gambar"
                    />
                  </div>

                  <div className="md:col-span-7 space-y-4 text-xs">
                    <div className="space-y-1">
                      <label className="font-semibold text-taupe-700 block">Nama Paket:</label>
                      <input
                        type="text"
                        value={selectedPkg.name}
                        onChange={(e) => setSelectedPkg({ ...selectedPkg, name: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-taupe-700 block">Harga Paket (Rp):</label>
                      <input
                        type="number"
                        step="10000"
                        value={selectedPkg.price}
                        onChange={(e) => setSelectedPkg({ ...selectedPkg, price: Number(e.target.value) })}
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono font-bold"
                      />
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleSaveSelectedPackage}
                        disabled={isSaving}
                        className="btn-gold text-xs px-5 py-2.5 flex items-center gap-2"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSaving ? 'Menyimpan...' : 'Simpan Paket'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: KONTAK & MEDIA SOSIAL */}
          {activeTab === 'contact' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-6">
              <div className="border-b border-champagne-200 pb-4">
                <span className="badge-gold text-[10px]">Komunikasi Publik</span>
                <h2 className="font-serif text-xl font-semibold text-taupe-900 mt-1">
                  Kontak Resmi, Media Sosial & Wilayah Layanan
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-taupe-700 block">
                    Nomor WhatsApp Admin (Format 62...):
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.whatsapp_number}
                    onChange={(e) => handleInputChange('whatsapp_number', e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono font-medium"
                  />
                  <span className="text-[10px] text-taupe-400">Contoh: 6285796603940</span>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-taupe-700 block">
                    Link atau Username Instagram:
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.instagram}
                    onChange={(e) => handleInputChange('instagram', e.target.value)}
                    placeholder="https://instagram.com/dita.henna atau dita.henna"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                  />
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-taupe-700 bg-champagne-100/80 px-2.5 py-1 rounded-full border border-champagne-200 mt-1">
                    <Instagram className="w-3.5 h-3.5 text-pink-600" />
                    <span>Tampil di publik: <strong>{parseSocialLink(settings.instagram, 'instagram').displayName}</strong></span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-taupe-700 block">
                    Link atau Nama Halaman Facebook:
                  </label>
                  <input
                    type="text"
                    value={settings.facebook}
                    onChange={(e) => handleInputChange('facebook', e.target.value)}
                    placeholder="https://facebook.com/ditahennaart atau Dita Henna Art"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                  />
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-taupe-700 bg-champagne-100/80 px-2.5 py-1 rounded-full border border-champagne-200 mt-1">
                    <Facebook className="w-3.5 h-3.5 text-blue-600" />
                    <span>Tampil di publik: <strong>{parseSocialLink(settings.facebook, 'facebook').displayName}</strong></span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-taupe-700 block">Cakupan Wilayah Operasional:</label>
                  <input
                    type="text"
                    value={settings.operational_area}
                    onChange={(e) => handleInputChange('operational_area', e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="btn-gold text-xs px-6 py-3 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Kontak & Wilayah'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: PEMBAYARAN & ATURAN BISNIS */}
          {activeTab === 'rules' && (
            <div className="space-y-6">
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="border-b border-champagne-200 pb-3">
                  <h3 className="font-serif text-lg font-semibold text-taupe-900 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-gold-600" />
                    <span>Rekening Bank</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Nama Bank:</label>
                    <input
                      type="text"
                      value={settings.bank_name}
                      onChange={(e) => handleInputChange('bank_name', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Nomor Rekening:</label>
                    <input
                      type="text"
                      value={settings.bank_account_number}
                      onChange={(e) => handleInputChange('bank_account_number', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Atas Nama:</label>
                    <input
                      type="text"
                      value={settings.bank_account_holder}
                      onChange={(e) => handleInputChange('bank_account_holder', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="border-b border-champagne-200 pb-3">
                  <h3 className="font-serif text-lg font-semibold text-taupe-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gold-600" />
                    <span>Ketentuan Reservasi & Denda Press On Nails</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Minimal Booking (Hari):</label>
                    <input
                      type="number"
                      min="1"
                      value={settings.min_booking_days_notice}
                      onChange={(e) => handleInputChange('min_booking_days_notice', Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Batas Reschedule (Hari):</label>
                    <input
                      type="number"
                      min="1"
                      value={settings.max_reschedule_days_notice}
                      onChange={(e) => handleInputChange('max_reschedule_days_notice', Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">Denda Press On Nails (Rp):</label>
                    <input
                      type="number"
                      min="0"
                      step="5000"
                      value={settings.press_on_nails_penalty}
                      onChange={(e) => handleInputChange('press_on_nails_penalty', Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={isSaving}
                    className="btn-gold text-xs px-6 py-3 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Pembayaran & Aturan'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: LOKASI KEDIAMAN ADMIN & ATURAN TRANSPORT */}
          {activeTab === 'locations' && (
            <div className="space-y-6">
              {/* Card 1: Lokasi Stay Saat Ini & Tarif Jarak */}
              <div className="card-luxury p-6 rounded-3xl border border-champagne-300 space-y-5">
                <div className="border-b border-champagne-200 pb-3">
                  <h3 className="font-serif text-lg font-medium text-taupe-900 flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-gold-600" />
                    <span>Lokasi Stay Aktif &amp; Rumus Transport</span>
                  </h3>
                  <p className="text-[11px] text-taupe-500 mt-1">
                    Koordinat kediaman bersifat privat (tidak ditampilkan ke publik) dan digunakan untuk menghitung estimasi jarak &amp; biaya transport di halaman detail booking admin.
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <label className="font-semibold text-taupe-700 block">
                    Lokasi Stay Owner Saat Ini:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { value: '' as const, label: 'Belum Dipilih / Fleksibel', desc: 'Bandingkan kedua titik di detail booking' },
                      { value: '1' as const, label: settings.base_location_1_label || 'Kediaman 1', desc: settings.base_location_1_lat ? 'Koordinat siap' : 'Belum diisi' },
                      { value: '2' as const, label: settings.base_location_2_label || 'Kediaman 2', desc: settings.base_location_2_lat ? 'Koordinat siap' : 'Belum diisi' },
                    ].map((opt) => {
                      const active = (settings.active_base_location || '') === opt.value;
                      return (
                        <button
                          key={opt.value || 'none'}
                          type="button"
                          onClick={() => handleInputChange('active_base_location', opt.value)}
                          className={`text-left p-3 rounded-2xl border transition-all ${
                            active
                              ? 'bg-gold-50 border-gold-400 ring-1 ring-gold-300'
                              : 'bg-ivory-50 border-champagne-200 hover:border-champagne-300'
                          }`}
                        >
                          <span className="font-semibold text-taupe-900 block">{opt.label}</span>
                          <span className="text-[11px] text-taupe-500">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-champagne-100">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">
                      Radius Gratis Transport (km):
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={settings.transport_free_radius_km ?? 5}
                      onChange={(e) => handleInputChange('transport_free_radius_km', Math.max(0, Number(e.target.value) || 0))}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                    <span className="text-[11px] text-taupe-400 block">
                      Jarak tempuh dalam radius ini direkomendasikan Rp 0 (Gratis).
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">
                      Tarif per km di Luar Radius Gratis (Rp):
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={settings.transport_rate_per_km ?? 4000}
                      onChange={(e) => handleInputChange('transport_rate_per_km', Math.max(0, Number(e.target.value) || 0))}
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                    <span className="text-[11px] text-taupe-400 block">
                      Rekomendasi otomatis dibulatkan ke kelipatan Rp 5.000 terdekat.
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Kediaman 1 */}
              <div className="card-luxury p-6 rounded-3xl border border-champagne-300 space-y-4">
                <div className="border-b border-champagne-200 pb-3 flex items-center justify-between">
                  <h3 className="font-serif text-lg font-medium text-taupe-900 flex items-center gap-2">
                    <Home className="w-4 h-4 text-gold-600" />
                    <span>Titik Kediaman 1</span>
                  </h3>
                  {settings.active_base_location === '1' && (
                    <span className="badge-gold text-[10px]">Stay Aktif</span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-taupe-700 block">
                    Nama / Label Kediaman 1:
                  </label>
                  <input
                    type="text"
                    value={settings.base_location_1_label || ''}
                    onChange={(e) => handleInputChange('base_location_1_label', e.target.value)}
                    placeholder="Contoh: Rumah Kota Palu"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>

                {(() => {
                  const coords1 = parseCoordPair(settings.base_location_1_lat, settings.base_location_1_lng);
                  return (
                    <LocationPickerMap
                      lat={coords1?.lat ?? null}
                      lng={coords1?.lng ?? null}
                      showMapUrlInput={false}
                      heightClassName="h-56"
                      helperText="Biarkan kosong atau tandai titik Kediaman 1 langsung di peta / GPS."
                      onChange={({ lat, lng }) => {
                        setSettings((prev) => ({
                          ...prev,
                          base_location_1_lat: lat !== null ? String(lat) : '',
                          base_location_1_lng: lng !== null ? String(lng) : '',
                        }));
                      }}
                    />
                  );
                })()}
              </div>

              {/* Card 3: Kediaman 2 */}
              <div className="card-luxury p-6 rounded-3xl border border-champagne-300 space-y-4">
                <div className="border-b border-champagne-200 pb-3 flex items-center justify-between">
                  <h3 className="font-serif text-lg font-medium text-taupe-900 flex items-center gap-2">
                    <Home className="w-4 h-4 text-gold-600" />
                    <span>Titik Kediaman 2</span>
                  </h3>
                  {settings.active_base_location === '2' && (
                    <span className="badge-gold text-[10px]">Stay Aktif</span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-taupe-700 block">
                    Nama / Label Kediaman 2:
                  </label>
                  <input
                    type="text"
                    value={settings.base_location_2_label || ''}
                    onChange={(e) => handleInputChange('base_location_2_label', e.target.value)}
                    placeholder="Contoh: Rumah Desa Lombonga"
                    className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                </div>

                {(() => {
                  const coords2 = parseCoordPair(settings.base_location_2_lat, settings.base_location_2_lng);
                  return (
                    <LocationPickerMap
                      lat={coords2?.lat ?? null}
                      lng={coords2?.lng ?? null}
                      showMapUrlInput={false}
                      heightClassName="h-56"
                      helperText="Biarkan kosong atau tandai titik Kediaman 2 langsung di peta / GPS."
                      onChange={({ lat, lng }) => {
                        setSettings((prev) => ({
                          ...prev,
                          base_location_2_lat: lat !== null ? String(lat) : '',
                          base_location_2_lng: lng !== null ? String(lng) : '',
                        }));
                      }}
                    />
                  );
                })()}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="btn-gold text-xs px-6 py-3 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Lokasi & Transport'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 5: NOTIFIKASI MOBILE SMARTPHONE & PUSH HOSTING */}
          {activeTab === 'mobile_push' && (
            <div className="space-y-6">
              {/* Card 0: OneSignal Web Push (Android & iOS PWA — Background & Layar Mati) */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gold-300/80 shadow-soft space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-champagne-200 pb-4">
                  <div>
                    <span className="badge-gold text-[10px]">Push Resmi Android &amp; iOS</span>
                    <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1 flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-gold-600" />
                      <span>OneSignal Push (Muncul Saat Aplikasi Ditutup)</span>
                    </h3>
                    <p className="text-xs text-taupe-500 font-light mt-0.5">
                      Mengirim notifikasi langsung dengan ikon Dita Henna Art ke Android Chrome/PWA dan iPhone (iOS 16.4+ Layar Utama) meski browser ditutup total.
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-3 py-1 rounded-full border self-start ${
                      !oneSignalStatus.configured
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : oneSignalStatus.optedIn
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-champagne-100 text-taupe-700 border-champagne-300'
                    }`}
                  >
                    {!oneSignalStatus.configured
                      ? 'App ID Belum Diisi'
                      : oneSignalStatus.optedIn
                        ? 'Terhubung & Siap'
                        : 'Belum Diaktifkan'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isActivatingOneSignal}
                    onClick={async () => {
                      setIsActivatingOneSignal(true);
                      try {
                        const res = await subscribeAdminOneSignal(profile?.role_id ? 'ADMIN' : undefined);
                        const latest = await getOneSignalSubscriptionStatus();
                        setOneSignalStatus(latest);
                        if (res.ok) {
                          success('Perangkat ini berhasil didaftarkan ke OneSignal Push!', {
                            title: 'OneSignal Aktif',
                          });
                        } else {
                          toastError(res.error || 'Izin push OneSignal belum aktif.');
                        }
                      } finally {
                        setIsActivatingOneSignal(false);
                      }
                    }}
                    className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>
                      {isActivatingOneSignal
                        ? 'Mengaktifkan...'
                        : oneSignalStatus.optedIn
                          ? 'Perbarui Langganan HP Ini'
                          : 'Aktifkan Push OneSignal di HP Ini'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isTestingOneSignal}
                    onClick={async () => {
                      setIsTestingOneSignal(true);
                      try {
                        const resp = await fetch('/api/notify', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            title: 'Tes Notifikasi Studio',
                            message: 'Push OneSignal Dita Henna Art berhasil masuk ke HP Anda.',
                            type: 'BOOKING_NEW',
                            reference_id: 'TEST-ONESIGNAL',
                          }),
                        });
                        const data = await resp.json().catch(() => ({}));
                        if (data?.ok) {
                          const countText =
                            typeof data.recipients === 'number'
                              ? ` (${data.recipients} perangkat penerima)`
                              : '';
                          success(`Push OneSignal terkirim${countText}. Periksa layar HP Anda!`);
                        } else {
                          toastError(data?.error || 'Gagal mengirim tes push OneSignal.');
                        }
                      } catch {
                        toastError('Endpoint /api/notify hanya aktif setelah di-deploy ke Vercel.');
                      } finally {
                        setIsTestingOneSignal(false);
                      }
                    }}
                    className="btn-secondary text-xs px-5 py-2.5 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Bell className="w-4 h-4 text-gold-600" />
                    <span>{isTestingOneSignal ? 'Mengirim...' : 'Tes Push OneSignal'}</span>
                  </button>
                </div>

                {!oneSignalStatus.configured && (
                  <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 text-[11px] text-amber-900 space-y-1">
                    <strong>Perlu Pengaturan Awal di Vercel:</strong>
                    <p>
                      Tambahkan Environment Variables <code>VITE_ONESIGNAL_APP_ID</code>, <code>ONESIGNAL_APP_ID</code>, dan <code>ONESIGNAL_REST_API_KEY</code> di Vercel lalu redeploy agar push OneSignal aktif.
                    </p>
                  </div>
                )}
              </div>

              {/* Card 1: Notifikasi Browser / PWA di Smartphone */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-champagne-200 pb-4">
                  <div>
                    <span className="badge-gold text-[10px]">Notifikasi Perangkat</span>
                    <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-gold-600" />
                      <span>Notifikasi Langsung di Smartphone</span>
                    </h3>
                    <p className="text-xs text-taupe-500 font-light mt-0.5">
                      Menampilkan pemberitahuan booking baru dan pertanyaan klien secara langsung di perangkat Anda.
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-3 py-1 rounded-full border self-start ${notifPermission === 'granted'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : notifPermission === 'denied'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-champagne-100 text-taupe-700 border-champagne-300'
                      }`}
                  >
                    {notifPermission === 'granted'
                      ? 'Izin Aktif'
                      : notifPermission === 'denied'
                        ? 'Diblokir Browser'
                        : 'Belum Diaktifkan'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const status = await requestMobileNotificationPermission();
                      setNotifPermission(status);
                      if (status === 'granted') {
                        success('Izin notifikasi smartphone berhasil diaktifkan.', {
                          title: 'Notifikasi HP Aktif',
                        });
                      } else if (status === 'denied') {
                        toastError('Izin ditolak browser. Buka pengaturan situs di browser HP Anda untuk mengizinkan notifikasi.');
                      }
                    }}
                    className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>{notifPermission === 'granted' ? 'Perbarui Izin Notifikasi' : 'Aktifkan Notifikasi Perangkat'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const title = 'Pertanyaan Klien • Dita Henna Art';
                      const body = 'Siti Rahmawati menanyakan ketersediaan jadwal & Paket Royal Bride.';
                      notifyBooking(title, body, {
                        actionLabel: 'Lihat Notifikasi',
                      });
                      await showMobilePushNotification({
                        title,
                        body,
                        type: 'INQUIRY',
                        url: '/admin/notifications',
                        tag: 'settings-test-notif',
                      });
                    }}
                    className="btn-secondary text-xs px-5 py-2.5 flex items-center gap-1.5"
                  >
                    <Bell className="w-4 h-4 text-gold-600" />
                    <span>Tes Pop-up &amp; Notif HP</span>
                  </button>
                </div>

                <div className="bg-ivory-100 border border-champagne-200 rounded-2xl p-4 text-xs text-taupe-600 space-y-1.5 font-light">
                  <p className="font-semibold text-taupe-800">Panduan Pemasangan di Smartphone:</p>
                  <p>1. Buka halaman admin melalui <strong>Chrome (Android)</strong> atau <strong>Safari (iPhone)</strong>.</p>
                  <p>2. Pilih menu browser → <strong>Tambahkan ke Layar Utama</strong>, lalu aktifkan izin notifikasi perangkat.</p>
                </div>
              </div>

              {/* Card 2: Background Push saat Browser Ditutup (Live Hosting) */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="border-b border-champagne-200 pb-4">
                  <span className="badge-gold text-[10px]">Notifikasi Latar Belakang</span>
                  <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1 flex items-center gap-2">
                    <Send className="w-4 h-4 text-gold-600" />
                    <span>Integrasi Push Mobile (ntfy &amp; Telegram)</span>
                  </h3>
                  <p className="text-xs text-taupe-500 font-light mt-1">
                    Meneruskan pemberitahuan booking dan pertanyaan klien secara langsung ke aplikasi ponsel Anda.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-taupe-700 block">
                      Topik ntfy.sh:
                    </label>
                    <input
                      type="text"
                      value={settings.mobile_push_ntfy_topic || ''}
                      onChange={(e) => handleInputChange('mobile_push_ntfy_topic', e.target.value)}
                      placeholder="contoh: dita-henna-notif"
                      className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                    />
                    <p className="text-[11px] text-taupe-400">
                      Masukkan nama topik unik yang sama dengan langganan pada aplikasi <strong>ntfy</strong> di ponsel Anda.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-champagne-200">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">
                        Telegram Bot Token (Opsional):
                      </label>
                      <input
                        type="password"
                        value={settings.mobile_push_telegram_token || ''}
                        onChange={(e) => handleInputChange('mobile_push_telegram_token', e.target.value)}
                        placeholder="123456:ABC-DEF..."
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-taupe-700 block">
                        Telegram Chat ID (Opsional):
                      </label>
                      <input
                        type="text"
                        value={settings.mobile_push_telegram_chat_id || ''}
                        onChange={(e) => handleInputChange('mobile_push_telegram_chat_id', e.target.value)}
                        placeholder="contoh: 987654321"
                        className="w-full p-2.5 rounded-xl border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!isSupabaseConfigured) {
                        toastError('Tes ntfy/Telegram hanya berjalan saat terhubung ke Supabase.');
                        return;
                      }
                      if (
                        !settings.mobile_push_ntfy_topic?.trim() &&
                        (!settings.mobile_push_telegram_token?.trim() ||
                          !settings.mobile_push_telegram_chat_id?.trim())
                      ) {
                        toastError('Isi Topik ntfy.sh atau Telegram Bot Token + Chat ID terlebih dahulu, lalu Simpan.');
                        return;
                      }
                      try {
                        const { data, error } = await supabase.functions.invoke('notify-admin', {
                          body: {
                            title: 'Tes Notifikasi Mobile',
                            message: 'Koneksi notifikasi background ke HP Anda berhasil aktif.',
                            type: 'BOOKING_NEW',
                            reference_id: 'TEST-PUSH',
                          },
                        });
                        if (error) {
                          toastError('Fungsi notify-admin belum di-deploy di Supabase Edge Functions.');
                          return;
                        }
                        const delivered: string[] = data?.deliveries || [];
                        if (delivered.length > 0) {
                          success(`Push berhasil dikirim ke: ${delivered.join(', ')}. Periksa HP Anda.`);
                        } else {
                          toastError('Fungsi berjalan, tetapi belum ada saluran terkirim. Pastikan sudah klik Simpan terlebih dahulu.');
                        }
                      } catch {
                        toastError('Gagal menghubungi Edge Function notify-admin di Supabase.');
                      }
                    }}
                    className="btn-secondary text-xs px-5 py-3 flex items-center gap-1.5"
                  >
                    <BellRing className="w-4 h-4 text-gold-600" />
                    <span>Tes Push ntfy / Telegram</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={isSaving}
                    className="btn-gold text-xs px-6 py-3 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Notifikasi Mobile'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: BACKUP, BERSIHKAN DATA TEST & MIGRASI DEPLOY */}
          {activeTab === 'deploy_sync' && (
            <div className="space-y-6">
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-champagne-300 shadow-soft space-y-5">
                <div className="border-b border-champagne-200 pb-4">
                  <span className="badge-gold text-[10px]">Persiapan Produksi</span>
                  <h3 className="font-serif text-lg font-semibold text-taupe-900 mt-1 flex items-center gap-2">
                    <Database className="w-4 h-4 text-gold-600" />
                    <span>Bawa Aset Lokal ke Server Deploy &amp; Bersihkan Data Test</span>
                  </h3>
                  <p className="text-xs text-taupe-500 font-light mt-1 leading-relaxed">
                    Gunakan fitur ini untuk memindahkan foto portofolio, galeri, paket layanan, dan pengaturan Anda ke website live tanpa membawa data client/booking uji coba.
                  </p>
                </div>

                {/* 1. Bersihkan Data Uji Coba */}
                <div className="p-5 rounded-2xl bg-rose-50/70 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <strong className="text-xs font-bold text-rose-950 block">
                      1. Kosongkan Daftar Client, Booking, Pembayaran &amp; Tanggal Test
                    </strong>
                    <p className="text-[11px] text-rose-800 leading-relaxed">
                      Menghapus seluruh data riwayat booking, pelanggan, bukti DP, dan notifikasi uji coba di <strong>database Supabase &amp; perangkat lokal</strong> tanpa menghapus foto portofolio, paket, ulasan, akun admin, dan pengaturan sistem.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isClearingTest}
                    onClick={async () => {
                      const confirmed = window.confirm(
                        'Yakin ingin mengosongkan seluruh data booking, pembayaran DP, pelanggan, dan notifikasi uji coba dari Supabase & lokal? (Portofolio, paket, dan pengaturan sistem tetap aman.)'
                      );
                      if (!confirmed) return;
                      setIsClearingTest(true);
                      try {
                        await clearAllTestOperationalData();
                        success('Seluruh data booking & transaksi uji coba berhasil dikosongkan dari Supabase & lokal. Portofolio, paket & pengaturan tetap aman.');
                      } catch (err: any) {
                        toastError(err?.message || 'Gagal membersihkan data uji coba.');
                      } finally {
                        setIsClearingTest(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isClearingTest ? 'Membersihkan...' : 'Kosongkan Data Test'}</span>
                  </button>
                </div>

                {/* 2. Ekspor & Impor JSON */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-ivory-50 border border-champagne-300 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1">
                      <strong className="text-xs font-bold text-taupe-900 block">
                        2. Ekspor Portofolio &amp; Pengaturan (.json)
                      </strong>
                      <p className="text-[11px] text-taupe-600 leading-relaxed">
                        Unduh seluruh foto portofolio, kategori, paket, layanan tambahan, dan pengaturan website dari browser ini (bebas data client test).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const bundle = await exportProductionConfigBundle();
                          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `dita-henna-config-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          success(`Berhasil mengekspor ${bundle.portfolio.length} foto portofolio, ${bundle.packages.length} paket, dan pengaturan.`);
                        } catch {
                          toastError('Gagal mengekspor konfigurasi.');
                        }
                      }}
                      className="btn-secondary text-xs py-2.5 px-4 flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-gold-600" />
                      <span>Unduh Backup (.json)</span>
                    </button>
                  </div>

                  <div className="p-5 rounded-2xl bg-ivory-50 border border-champagne-300 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1">
                      <strong className="text-xs font-bold text-taupe-900 block">
                        3. Impor Backup di Website Live (.json)
                      </strong>
                      <p className="text-[11px] text-taupe-600 leading-relaxed">
                        Setelah deploy ke Vercel/domain live, login sebagai Super Admin lalu unggah file <code>.json</code> ini untuk langsung mengisi portofolio &amp; pengaturan.
                      </p>
                    </div>
                    <label className="btn-outline text-xs py-2.5 px-4 flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-gold-600" />
                      <span>{isDeployingSync ? 'Mengimpor...' : 'Pilih File Backup (.json)'}</span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        disabled={isDeployingSync}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setIsDeployingSync(true);
                          try {
                            const text = await file.text();
                            const parsed = JSON.parse(text);
                            const res = await importProductionConfigBundle(parsed);
                            setSettings(await settingsService.getSettings());
                            if (res.syncError) {
                              toastError(
                                `Tersimpan lokal (${res.counts.portfolio} portofolio), namun gagal sinkron ke Supabase: ${res.syncError}`
                              );
                            } else {
                              success(
                                `Impor berhasil (${res.counts.portfolio} portofolio, ${res.counts.packages} paket)${
                                  res.supabaseSynced ? ' & otomatis tersinkron ke Supabase!' : '.'
                                }`
                              );
                            }
                          } catch (err: any) {
                            toastError(err?.message || 'Gagal mengimpor file konfigurasi.');
                          } finally {
                            setIsDeployingSync(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* 3. Sync langsung ke Supabase */}
                <div className="p-5 rounded-2xl bg-gold-50/70 border border-gold-300/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <strong className="text-xs font-bold text-taupe-900 block">
                      4. Sinkronkan Langsung ke Database Supabase
                    </strong>
                    <p className="text-[11px] text-taupe-700 leading-relaxed">
                      Mengunggah gambar lokal ke Supabase Storage dan menyinkronkan portofolio, paket, serta pengaturan ke database Supabase (membutuhkan <code>.env</code> Supabase aktif).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isDeployingSync}
                    onClick={async () => {
                      setIsDeployingSync(true);
                      try {
                        const res = await syncLocalConfigToSupabase();
                        if (res.synced) {
                          success(`Sinkronisasi ke Supabase berhasil (${res.portfolioCount} portofolio, ${res.packagesCount} paket).`);
                        } else {
                          toastError(res.error || 'Supabase belum terhubung.');
                        }
                      } finally {
                        setIsDeployingSync(false);
                      }
                    }}
                    className="btn-gold text-xs py-2.5 px-5 flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isDeployingSync ? 'Menyinkronkan...' : 'Sinkronkan ke Supabase'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unified Popup Preview & Customize Modal */}
      {activeEditor && (
        <ImagePreviewModal
          isOpen={true}
          onClose={() => setActiveEditor(null)}
          title={
            activeEditor.type === 'brand_logo'
              ? 'Ubah Brand Logo'
              : activeEditor.type === 'account_avatar'
                ? 'Ubah Foto Profil Akun'
                : activeEditor.type === 'about_image'
                  ? 'Ubah Foto Menu About'
                  : activeEditor.type === 'home_showcase_image'
                    ? 'Ubah Foto Showcase Halaman Beranda'
                    : `Ubah Foto ${activeEditor.pkg.name}`
          }
          sizeLabel={
            activeEditor.type === 'brand_logo'
              ? 'Ukuran Tampil: Rasio 1:1 (Lingkaran Logo Brand)'
              : activeEditor.type === 'account_avatar'
                ? 'Ukuran Tampil: Rasio 1:1 (Lingkaran Avatar)'
                : activeEditor.type === 'package_image'
                  ? 'Ukuran Tampil: Rasio 16:9 (Banner Paket)'
                  : activeEditor.type === 'home_showcase_image'
                    ? 'Ukuran Tampil: Rasio 4:3 (Showcase Halaman Home)'
                    : 'Ukuran Tampil: Rasio 4:5 (Potret)'
          }
          initialImageUrl={
            activeEditor.type === 'brand_logo'
              ? settings.brand_logo || ''
              : activeEditor.type === 'account_avatar'
                ? profile?.avatar_url || ''
                : activeEditor.type === 'about_image'
                  ? settings.dita_about_image || ''
                  : activeEditor.type === 'home_showcase_image'
                    ? settings.home_showcase_image || ''
                    : activeEditor.pkg.image_url
          }
          initialFrame={
            activeEditor.type === 'brand_logo'
              ? settings.brand_logo_frame
              : activeEditor.type === 'account_avatar'
                ? profile?.avatar_frame
                : activeEditor.type === 'about_image'
                  ? settings.dita_about_image_frame
                  : activeEditor.type === 'home_showcase_image'
                    ? settings.home_showcase_image_frame
                    : activeEditor.pkg.image_frame
          }
          aspectClass={
            activeEditor.type === 'brand_logo' || activeEditor.type === 'account_avatar'
              ? 'aspect-square'
              : activeEditor.type === 'package_image'
                ? 'aspect-[16/9]'
                : activeEditor.type === 'home_showcase_image'
                  ? 'aspect-[4/3]'
                  : 'aspect-[4/5]'
          }
          roundedClass={
            activeEditor.type === 'brand_logo' || activeEditor.type === 'account_avatar'
              ? 'rounded-full'
              : 'rounded-2xl'
          }
          onApply={handleImageApply}
        />
      )}
    </div>
  );
};
