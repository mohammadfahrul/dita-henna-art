import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  LayoutDashboard,
  CalendarCheck,
  Calendar as CalendarIcon,
  Users,
  CreditCard,
  Package,
  Layers,
  Image as ImageIcon,
  Crown,
  Bell,
  UserCheck,
  ClipboardList,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Shield,
  ChevronDown,
  Check,
  Camera,
  Star,
  Search,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ImagePreviewModal } from '@/components/admin/ImagePreviewModal';
import { LuxuryLoader } from '@/components/common/LuxuryLoader';
import { getImageFrameStyle } from '@/utils/formatters';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { notificationService } from '@/services/adminOpsService';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { Notification, Booking, Payment } from '@/types/database.types';
import {
  NOTIFICATION_CHANNEL_NAME,
  registerNotificationServiceWorker,
  showMobilePushNotification,
  playGentleNotificationChime,
  formatMobileNotificationContent,
} from '@/utils/mobileNotifications';
import { initOneSignal, tagAdminOneSignalDevice, isOneSignalConfigured } from '@/utils/oneSignal';

export const AdminLayout: React.FC = () => {
  const { isAuthenticated, profile, role, logout, hasPermission, isLoading, switchDemoRole, updateProfileAvatar } = useAuth();
  const { success, notifyBooking } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [pendingBookingsCount, setPendingBookingsCount] = useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [allBookingsCache, setAllBookingsCache] = useState<Booking[]>([]);
  const [allPaymentsCache, setAllPaymentsCache] = useState<Payment[]>([]);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const lenisRef = useRef<Lenis | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      duration: 0.85,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const updateLenis = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await settingsService.getSettings();
        setSettings(data);
      } catch {
        // ignore
      }
    };
    loadSettings();

    window.addEventListener('dita-settings-updated', loadSettings);
    window.addEventListener('storage', loadSettings);
    return () => {
      window.removeEventListener('dita-settings-updated', loadSettings);
      window.removeEventListener('storage', loadSettings);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    registerNotificationServiceWorker();
    if (isOneSignalConfigured()) {
      initOneSignal().then(() => tagAdminOneSignalDevice(role)).catch(() => {});
    }

    const syncUnreadCount = async (notifyIfNew = false) => {
      try {
        const [list, bookingsList, paymentsList] = await Promise.all([
          notificationService.getNotifications(),
          bookingService.getBookings().catch(() => [] as Booking[]),
          paymentService.getPayments().catch(() => [] as Payment[]),
        ]);
        if (!notifyIfNew) {
          list.forEach((n) => {
            if (n.id) seenNotifIdsRef.current.add(n.id);
          });
        } else {
          const unseen = list.filter((n) => !n.is_read && n.id && !seenNotifIdsRef.current.has(n.id));
          unseen.slice(0, 3).forEach((n) => handleIncomingNotification(n));
        }
        setUnreadNotifCount(list.filter((n) => !n.is_read).length);
        setAllBookingsCache(bookingsList);
        setAllPaymentsCache(paymentsList);
        setPendingBookingsCount(
          bookingsList.filter((b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW').length
        );
        setPendingPaymentsCount(paymentsList.filter((p) => p.status === 'PENDING').length);
      } catch {
        // ignore
      }
    };
    syncUnreadCount(false);

    const handleIncomingNotification = (notif: Notification) => {
      if (!notif || !notif.id || seenNotifIdsRef.current.has(notif.id)) {
        return;
      }
      seenNotifIdsRef.current.add(notif.id);
      setUnreadNotifCount((prev) => prev + 1);
      playGentleNotificationChime();

      const formatted = formatMobileNotificationContent({
        id: notif.id,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        reference_id: notif.reference_id,
      });

      const actionLabel =
        notif.type === 'BOOKING_NEW' || notif.type === 'RESCHEDULE'
          ? 'Lihat Booking'
          : notif.type === 'DP_UPLOADED'
          ? 'Lihat Pembayaran'
          : 'Lihat Notifikasi';

      notifyBooking(formatted.title, formatted.body, {
        actionLabel,
        onAction: () => navigate(formatted.url),
      });

      showMobilePushNotification({
        title: formatted.title,
        body: formatted.body,
        type: notif.type,
        reference_id: notif.reference_id,
        url: formatted.url,
        tag: formatted.tag,
      });
    };

    const onCustomNotif = (event: Event) => {
      const custom = event as CustomEvent<Notification>;
      if (custom.detail) {
        handleIncomingNotification(custom.detail);
      }
    };

    const onStorageChange = (event: StorageEvent) => {
      if (event.key === 'dita_local_notifications' && event.newValue) {
        try {
          const parsed: Notification[] = JSON.parse(event.newValue);
          if (Array.isArray(parsed) && parsed.length > 0 && !parsed[0].is_read) {
            handleIncomingNotification(parsed[0]);
          }
          setUnreadNotifCount(parsed.filter((n) => !n.is_read).length);
        } catch {
          // ignore
        }
      }
    };

    const onNotificationsUpdated = () => {
      syncUnreadCount(false);
    };

    window.addEventListener('dita-notification-new', onCustomNotif);
    window.addEventListener('dita-notifications-updated', onNotificationsUpdated);
    window.addEventListener('storage', onStorageChange);

    // Fallback polling every 20s while visible in case Supabase Realtime drops on mobile
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncUnreadCount(true);
      }
    }, 20000);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(NOTIFICATION_CHANNEL_NAME);
        bc.onmessage = (msg) => {
          if (msg.data?.type === 'NEW_NOTIFICATION' && msg.data.payload) {
            handleIncomingNotification(msg.data.payload);
          }
        };
      } catch {
        bc = null;
      }
    }

    let supabaseChannel: any = null;
    if (isSupabaseConfigured) {
      try {
        supabaseChannel = supabase
          .channel('admin-notifications-live')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notifications' },
            (payload) => {
              if (payload.new) {
                handleIncomingNotification(payload.new as Notification);
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.warn('Realtime notification subscription warning:', err);
      }
    }

    return () => {
      window.removeEventListener('dita-notification-new', onCustomNotif);
      window.removeEventListener('dita-notifications-updated', onNotificationsUpdated);
      window.removeEventListener('storage', onStorageChange);
      window.clearInterval(pollInterval);
      bc?.close();
      if (supabaseChannel) {
        supabase.removeChannel(supabaseChannel);
      }
    };
  }, [isAuthenticated, navigate, notifyBooking]);

  if (isLoading) {
    return <LuxuryLoader variant="fullscreen" label="Memuat sistem studio..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  const navGroups = [
    {
      title: 'Operasional',
      items: [
        { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard, module: 'dashboard' },
        { label: 'Manajemen Booking', path: '/admin/bookings', icon: CalendarCheck, module: 'bookings', badgeCount: pendingBookingsCount },
        { label: 'Kalender Acara', path: '/admin/calendar', icon: CalendarIcon, module: 'calendar' },
        { label: 'Pembayaran & DP', path: '/admin/payments', icon: CreditCard, module: 'payments', badgeCount: pendingPaymentsCount },
        { label: 'Hak Royal Bride', path: '/admin/entitlements', icon: Crown, module: 'bookings' },
      ],
    },
    {
      title: 'Katalog & Konten',
      items: [
        { label: 'Paket Henna', path: '/admin/packages', icon: Package, module: 'packages' },
        { label: 'Layanan Tambahan', path: '/admin/services', icon: Layers, module: 'services' },
        { label: 'Galeri Portofolio', path: '/admin/portfolio', icon: ImageIcon, module: 'portfolio' },
        { label: 'Ulasan Klien', path: '/admin/reviews', icon: Star, module: 'portfolio' },
      ],
    },
    {
      title: 'Pelanggan & Sistem',
      items: [
        { label: 'Data Pelanggan', path: '/admin/customers', icon: Users, module: 'customers' },
        { label: 'Notifikasi', path: '/admin/notifications', icon: Bell, module: 'notifications', badgeCount: unreadNotifCount },
        { label: 'Manajemen Admin', path: '/admin/admins', icon: UserCheck, module: 'admins', superAdminOnly: true },
        { label: 'Audit Logs', path: '/admin/audit-logs', icon: ClipboardList, module: 'audit_logs', superAdminOnly: true },
        { label: 'Pengaturan Sistem', path: '/admin/settings', icon: Settings, module: 'settings', superAdminOnly: true },
      ],
    },
  ];

  const quickSearchResults = quickSearchQuery.trim()
    ? allBookingsCache
        .filter((b) => {
          const q = quickSearchQuery.trim().toLowerCase();
          const matchingPayment = allPaymentsCache.find(
            (p) =>
              p.booking_id === b.id ||
              ((p as any).bookings?.booking_code || (p as any).booking_code || '').toUpperCase() ===
                b.booking_code.toUpperCase()
          );
          const receiptCode = matchingPayment
            ? `resi-${matchingPayment.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase()}`
            : '';
          return (
            b.booking_code.toLowerCase().includes(q) ||
            b.customer_name.toLowerCase().includes(q) ||
            b.customer_whatsapp.includes(q) ||
            receiptCode.includes(q)
          );
        })
        .slice(0, 6)
    : [];

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-taupe-50/50 flex flex-col md:flex-row">
      {/* Mobile Header Bar */}
      <div className="md:hidden bg-taupe-900 text-ivory-50 px-4 py-3 flex items-center justify-between border-b border-taupe-800 sticky top-0 z-50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gold-500/20 border border-gold-400 flex items-center justify-center overflow-hidden">
            {settings.brand_logo ? (
              <img
                src={settings.brand_logo}
                alt="Dita Henna Art Logo"
                className="w-full h-full object-cover"
                style={getImageFrameStyle(settings.brand_logo_frame)}
              />
            ) : (
              <span className="font-serif font-bold text-gold-400 text-sm">D</span>
            )}
          </div>
          <div>
            <h1 className="font-serif text-sm font-semibold text-ivory-50">Dita Henna Admin</h1>
            <p className="text-[10px] text-gold-300 tracking-wider uppercase">{role?.replace('_', ' ')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {hasPermission('notifications') && (
            <Link
              to="/admin/notifications"
              className="relative p-2 rounded-lg text-taupe-300 hover:text-gold-300 transition-colors"
              aria-label="Notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-taupe-950 text-[9px] font-bold flex items-center justify-center leading-none">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </Link>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-lg text-taupe-300 hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-taupe-950/60 backdrop-blur-[2px] z-30 md:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation (Desktop & Mobile Drawer) */}
      <aside
        className={`fixed md:sticky top-0 bottom-0 left-0 z-40 w-64 bg-taupe-900 text-ivory-100/90 flex flex-col justify-between transition-transform duration-300 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } border-r border-taupe-800 shadow-soft-lg md:h-screen`}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Brand Header */}
          <div className="p-5 border-b border-taupe-800/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center shadow-soft overflow-hidden">
                {settings.brand_logo ? (
                  <img
                    src={settings.brand_logo}
                    alt="Dita Henna Art Logo"
                    className="w-full h-full object-cover"
                    style={getImageFrameStyle(settings.brand_logo_frame)}
                  />
                ) : (
                  <span className="font-serif font-bold text-taupe-950 text-base">D</span>
                )}
              </div>
              <div>
                <span className="font-serif text-base font-semibold text-ivory-50 block leading-tight">
                  Dita Henna Art
                </span>
                <span className="text-[10px] tracking-widest text-gold-400 uppercase font-medium">
                  Studio Admin
                </span>
              </div>
            </div>
            <Link
              to="/"
              target="_blank"
              title="Lihat Website Publik"
              className="text-taupe-400 hover:text-gold-300 transition-colors p-1"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Quick Global Search */}
          <div className="px-3 pt-3 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gold-300/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickSearchQuery}
                onChange={(e) => setQuickSearchQuery(e.target.value)}
                placeholder="Cari nama, DHA-, RESI-..."
                style={{ backgroundColor: '#231D1A', color: '#FAF8F5' }}
                className="w-full pl-8 pr-7 py-2 rounded-xl border border-taupe-700 focus:border-gold-400 focus:outline-none text-[11px] placeholder:text-taupe-400"
              />
              {quickSearchQuery && (
                <button
                  type="button"
                  onClick={() => setQuickSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-taupe-300 hover:text-ivory-50 text-xs"
                  aria-label="Bersihkan pencarian"
                >
                  ✕
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {quickSearchQuery.trim() && (
                <motion.div
                  key="quick-search-results"
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  style={{ backgroundColor: '#1E1916' }}
                  className="mt-2 border border-gold-500/40 rounded-xl shadow-soft-lg overflow-hidden"
                >
                  <div className="max-h-56 overflow-y-auto">
                    <div className="px-3 py-1.5 border-b border-taupe-800 flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-gold-300">
                        Hasil Pencarian ({quickSearchResults.length})
                      </span>
                    </div>
                    {quickSearchResults.length === 0 ? (
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="px-3 py-2.5 text-[11px] text-taupe-300 italic"
                      >
                        Tidak ada booking cocok.
                      </motion.p>
                    ) : (
                      quickSearchResults.map((b, idx) => (
                        <motion.button
                          key={b.booking_code}
                          type="button"
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.18,
                            delay: Math.min(idx * 0.035, 0.18),
                            ease: 'easeOut',
                          }}
                          onClick={() => {
                            setQuickSearchQuery('');
                            setMobileMenuOpen(false);
                            navigate(`/admin/bookings/${b.booking_code}`);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-taupe-800 border-b border-taupe-800/80 last:border-b-0 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-gold-300">
                              {b.booking_code}
                            </span>
                            <span className="text-[10px] text-taupe-300 truncate">
                              {b.event_date}
                            </span>
                          </div>
                          <p className="text-[11px] text-ivory-50 truncate">{b.customer_name}</p>
                        </motion.button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Navigation Links */}
          <nav data-lenis-prevent className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => {
                if (item.superAdminOnly && role !== 'SUPER_ADMIN') return false;
                if (!item.superAdminOnly && item.module !== 'dashboard' && !hasPermission(item.module)) {
                  return false;
                }
                return true;
              });
              if (visibleItems.length === 0) return null;

              return (
                <div key={group.title} className="space-y-1">
                  <p className="px-3 pb-1 text-[10px] uppercase tracking-widest font-semibold text-taupe-500">
                    {group.title}
                  </p>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.path);
                    const badge = item.badgeCount ?? 0;

                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors duration-150 ${
                          active
                            ? 'text-gold-300 font-semibold'
                            : 'text-taupe-300 hover:bg-taupe-800/70 hover:text-ivory-50'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="admin-sidebar-active"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-gold-500/20 to-gold-500/10 border-l-4 border-gold-400 pointer-events-none"
                          />
                        )}
                        <Icon className={`relative z-10 w-4 h-4 ${active ? 'text-gold-400' : 'text-taupe-400'}`} />
                        <span className="relative z-10 flex-1">{item.label}</span>
                        {badge > 0 && (
                          <span className="relative z-10 px-1.5 py-0.5 rounded-full bg-gold-500 text-taupe-950 text-[10px] font-bold leading-none">
                            {badge > 99 ? '99+' : badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* User Profile & Logout */}
          <div className="p-4 border-t border-taupe-800/80 bg-taupe-950/60 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                title="Klik untuk ubah foto profil akun"
                className="group relative w-10 h-10 rounded-full bg-taupe-800 border border-gold-400/40 flex items-center justify-center text-xs font-medium text-gold-300 overflow-hidden shrink-0 cursor-pointer"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name}
                    className="w-full h-full object-cover"
                    style={getImageFrameStyle(profile.avatar_frame)}
                  />
                ) : (
                  profile?.full_name?.charAt(0) || 'A'
                )}
                <div className="absolute inset-0 bg-taupe-900/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-3.5 h-3.5 text-gold-300" />
                </div>
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-ivory-50 truncate">
                  {profile?.full_name || 'Admin'}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  <Shield className="w-3 h-3 text-gold-400" />
                  <span className="text-[10px] text-taupe-400 uppercase tracking-wider truncate">
                    {role?.replace('_', ' ') || 'Admin'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Role Switcher (Local preview mode only) */}
            {!isSupabaseConfigured && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setRoleSwitcherOpen(!roleSwitcherOpen)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-taupe-900 border border-taupe-700/60 text-[11px] text-taupe-300 hover:text-gold-300 hover:border-gold-500/40 transition-colors"
                  title="Ganti peran akun"
                >
                  <span className="truncate">Peran Aktif: {role?.replace('_', ' ')}</span>
                  <ChevronDown className="w-3 h-3 text-taupe-500 shrink-0 ml-1" />
                </button>

                {roleSwitcherOpen && (
                  <div className="absolute bottom-full left-0 right-0 mb-1.5 p-1.5 bg-taupe-900 border border-taupe-700 rounded-xl shadow-2xl z-50 space-y-1">
                    <p className="text-[10px] uppercase font-semibold text-gold-400 px-2 py-1 tracking-wider">
                      Pilih Peran:
                    </p>
                    {(['SUPER_ADMIN', 'ADMIN_BOOKING', 'ADMIN_FINANCE', 'ADMIN_CONTENT'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          switchDemoRole(r);
                          setRoleSwitcherOpen(false);
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                          role === r
                            ? 'bg-gold-500/20 text-gold-300 font-medium'
                            : 'text-taupe-300 hover:bg-taupe-800 hover:text-white'
                        }`}
                      >
                        <span className="truncate">{r.replace('_', ' ')}</span>
                        {role === r && <Check className="w-3 h-3 text-gold-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-rose-300 hover:text-rose-200 hover:bg-rose-950/40 rounded-lg transition-colors border border-rose-900/30"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ImagePreviewModal
        isOpen={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        title="Ubah Foto Profil Akun"
        sizeLabel="Rasio 1:1 • Avatar Sidebar Akun"
        initialImageUrl={profile?.avatar_url || '/images/profile-dita.jpg'}
        initialFrame={profile?.avatar_frame}
        aspectClass="aspect-square"
        roundedClass="rounded-full"
        onApply={async (newUrl, frame) => {
          await updateProfileAvatar(newUrl, frame);
          success('Foto profil akun berhasil diperbarui.');
        }}
      />
    </div>
  );
};
