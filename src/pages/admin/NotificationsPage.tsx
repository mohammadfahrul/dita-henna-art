import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Trash2,
  CalendarCheck,
  CreditCard,
  AlertTriangle,
  Clock,
  Eye,
  Sparkles,
  MessageCircle,
  Smartphone,
  BellRing,
  Settings,
} from 'lucide-react';
import { notificationService } from '@/services/adminOpsService';
import { Notification } from '@/types/database.types';
import { useToast } from '@/context/ToastContext';
import {
  getNotificationPermission,
  requestMobileNotificationPermission,
  showMobilePushNotification,
  NOTIFICATION_CHANNEL_NAME,
} from '@/utils/mobileNotifications';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filterTab, setFilterTab] = useState<'ALL' | 'UNREAD' | 'BOOKING_NEW' | 'DP_UPLOADED' | 'INQUIRY'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );

  const { success, error: toastError, notifyBooking } = useToast();

  useEffect(() => {
    loadNotifications();

    const onRefresh = () => loadNotifications();
    window.addEventListener('dita-notification-new', onRefresh);
    window.addEventListener('storage', onRefresh);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(NOTIFICATION_CHANNEL_NAME);
        bc.onmessage = onRefresh;
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener('dita-notification-new', onRefresh);
      window.removeEventListener('storage', onRefresh);
      bc?.close();
    };
  }, []);

  const handleEnableMobileNotifications = async () => {
    const status = await requestMobileNotificationPermission();
    setNotifPermission(status);
    if (status === 'granted') {
      success('Notifikasi mobile smartphone telah diaktifkan pada perangkat ini.', {
        title: 'Notifikasi HP Aktif',
      });
    } else if (status === 'denied') {
      toastError('Izin notifikasi diblokir browser. Aktifkan izin notifikasi di pengaturan situs HP Anda.');
    } else if (status === 'unsupported') {
      toastError('Browser ini belum mendukung Web Notification API.');
    }
  };

  const handleTestMobileNotification = async () => {
    if (notifPermission !== 'granted') {
      const status = await requestMobileNotificationPermission();
      setNotifPermission(status);
    }

    const title = 'Booking Baru • Dita Henna Art';
    const message = 'Siti Rahmawati memesan Paket Royal Bride untuk tanggal 12 Desember 2026.';
    notifyBooking(title, message, {
      actionLabel: 'Lihat Notifikasi',
      onAction: () => loadNotifications(),
    });

    const sentPush = await showMobilePushNotification({
      title,
      body: message,
      type: 'BOOKING_NEW',
      url: '/admin/notifications',
      tag: 'dita-test-notif',
    });

    if (sentPush) {
      success('Notifikasi uji coba dikirim ke pop-up layar dan baki notifikasi perangkat.', {
        title: 'Tes Terkirim',
      });
    }
  };

  const loadNotifications = async () => {
    setIsLoading(true);
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    await notificationService.markAsRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    window.dispatchEvent(new CustomEvent('dita-notifications-updated'));
  };

  const handleMarkAllRead = async () => {
    const ok = await notificationService.markAllAsRead();
    if (ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      window.dispatchEvent(new CustomEvent('dita-notifications-updated'));
      success('Semua notifikasi ditandai sudah dibaca.');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await notificationService.deleteNotification(id);
    if (ok) {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      window.dispatchEvent(new CustomEvent('dita-notifications-updated'));
      success('Notifikasi dihapus.');
    } else {
      toastError('Gagal menghapus notifikasi.');
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const filtered = notifications.filter((n) => {
    if (filterTab === 'UNREAD') return !n.is_read;
    if (filterTab === 'BOOKING_NEW') return n.type === 'BOOKING_NEW';
    if (filterTab === 'DP_UPLOADED') return n.type === 'DP_UPLOADED';
    if (filterTab === 'INQUIRY') return n.type === 'INQUIRY';
    return true;
  });

  const getTypeIcon = (type: Notification['type']) => {
    switch (type) {
      case 'BOOKING_NEW':
        return <CalendarCheck className="w-5 h-5 text-gold-600" />;
      case 'DP_UPLOADED':
        return <CreditCard className="w-5 h-5 text-emerald-600" />;
      case 'INQUIRY':
        return <MessageCircle className="w-5 h-5 text-gold-600" />;
      case 'RESCHEDULE':
        return <Clock className="w-5 h-5 text-amber-600" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-rose-500" />;
    }
  };

  const formatTimeAgo = (iso: string) => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${Math.max(1, mins)} menit lalu`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    return `${days} hari lalu`;
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 text-gold-700 text-xs font-semibold uppercase tracking-wider mb-1">
            <Bell className="w-3.5 h-3.5" />
            <span>Pemberitahuan</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Pusat Notifikasi
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Daftar pemberitahuan booking baru, bukti transfer DP, pertanyaan klien, dan pengingat jadwal.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="btn-secondary text-xs px-4 py-2.5 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" />
            <span>Tandai Semua Sudah Dibaca ({unreadCount})</span>
          </button>
        )}
      </div>

      {/* Mobile Smartphone Push Banner */}
      <div className="bg-gradient-to-br from-taupe-900 via-taupe-800 to-taupe-900 text-ivory-50 p-5 sm:p-6 rounded-3xl border border-gold-400/40 shadow-soft-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gold-500/20 border border-gold-400/50 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-gold-300" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-base sm:text-lg font-medium text-ivory-50">
                Notifikasi Mobile Smartphone
              </h2>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  notifPermission === 'granted'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : notifPermission === 'denied'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                    : 'bg-gold-500/20 text-gold-300 border-gold-400/40'
                }`}
              >
                {notifPermission === 'granted'
                  ? 'Aktif di Perangkat Ini'
                  : notifPermission === 'denied'
                  ? 'Diblokir Browser'
                  : 'Belum Diaktifkan'}
              </span>
            </div>
            <p className="text-xs text-taupe-300 font-light leading-relaxed max-w-2xl">
              Aktifkan izin notifikasi perangkat agar booking baru dan pertanyaan klien langsung tampil di layar ponsel Anda. Pengaturan saluran notifikasi tambahan tersedia di{' '}
              <Link to="/admin/settings" className="text-gold-300 underline hover:text-gold-200 font-medium">
                Pengaturan Sistem → Notifikasi Mobile
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {notifPermission !== 'granted' && (
            <button
              type="button"
              onClick={handleEnableMobileNotifications}
              className="btn-gold text-xs px-4 py-2.5 flex items-center gap-1.5"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Aktifkan di HP</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleTestMobileNotification}
            className="px-4 py-2.5 rounded-full bg-ivory-50/10 hover:bg-ivory-50/20 border border-gold-400/40 text-ivory-50 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Bell className="w-3.5 h-3.5 text-gold-300" />
            <span>Tes Pop-up &amp; Notif HP</span>
          </button>
          <Link
            to="/admin/settings"
            className="px-3.5 py-2.5 rounded-full bg-taupe-800 hover:bg-taupe-700 border border-taupe-700 text-taupe-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-gold-300" />
            <span>Pengaturan</span>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-champagne-300">
        {[
          { key: 'ALL', label: `Semua (${notifications.length})` },
          { key: 'UNREAD', label: `Belum Dibaca (${unreadCount})` },
          { key: 'BOOKING_NEW', label: 'Booking Baru' },
          { key: 'INQUIRY', label: 'Pertanyaan Client' },
          { key: 'DP_UPLOADED', label: 'Bukti Transfer DP' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterTab(tab.key as any)}
            className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
              filterTab === tab.key
                ? 'bg-taupe-900 text-ivory-50 shadow-soft'
                : 'text-taupe-600 hover:bg-champagne-100 hover:text-taupe-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="py-20 text-center text-taupe-400 space-y-3 bg-white rounded-3xl border border-champagne-200">
            <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs">Memuat notifikasi...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-3 bg-white rounded-3xl border border-champagne-200">
            <Sparkles className="w-10 h-10 text-gold-400 mx-auto" />
            <h3 className="font-serif text-base text-taupe-800">Tidak ada notifikasi</h3>
            <p className="text-xs text-taupe-500 max-w-sm mx-auto font-light">
              Semua pemberitahuan pada kategori ini sudah tertangani dengan baik.
            </p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.is_read
                  ? 'bg-white border-champagne-200 opacity-85'
                  : 'bg-champagne-50/80 border-gold-400/60 shadow-soft'
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    n.is_read ? 'bg-champagne-100' : 'bg-white border border-gold-300 shadow-sm'
                  }`}
                >
                  {getTypeIcon(n.type)}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.is_read && (
                      <span className="w-2 h-2 rounded-full bg-gold-500 animate-pulse" />
                    )}
                    <h4 className="font-serif text-base font-semibold text-taupe-900">
                      {n.title}
                    </h4>
                    <span className="text-[11px] text-taupe-400">
                      • {formatTimeAgo(n.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-taupe-600 leading-relaxed font-light">
                    {n.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                {n.reference_id && n.reference_id.startsWith('DHA-') && (
                  <Link
                    to={`/admin/bookings/${n.reference_id}`}
                    onClick={() => handleMarkRead(n.id)}
                    className="px-3 py-1.5 rounded-xl bg-taupe-900 hover:bg-taupe-800 text-ivory-50 text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-gold-300" />
                    <span>Lihat Booking</span>
                  </Link>
                )}

                {n.type === 'INQUIRY' && n.reference_id && /^\d+$/.test(n.reference_id) && (
                  <a
                    href={`https://wa.me/${n.reference_id}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleMarkRead(n.id)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Balas WhatsApp</span>
                  </a>
                )}

                {!n.is_read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="px-3 py-1.5 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-taupe-700 text-xs transition-colors"
                    title="Tandai sudah dibaca"
                  >
                    Tandai Dibaca
                  </button>
                )}

                <button
                  onClick={() => handleDelete(n.id)}
                  className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors"
                  title="Hapus notifikasi"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
