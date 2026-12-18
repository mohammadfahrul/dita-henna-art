import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  DollarSign,
  TrendingUp,
  Package,
  ArrowUpRight,
  ChevronRight,
  Eye,
  Crown,
  Calendar as CalendarIcon,
  MapPin,
  MessageCircle,
  BellRing,
} from 'lucide-react';
import { formatRupiah, formatIndonesianDate, getDaysDifference, createWhatsAppLink } from '@/utils/formatters';
import { buildGoogleMapsUrl } from '@/utils/geo';
import { useAuth } from '@/context/AuthContext';
import { bookingService } from '@/services/bookingService';
import { paymentService } from '@/services/paymentService';
import { Payment } from '@/types/database.types';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';
import { MotionCard } from '@/components/common/MotionCard';
import { RollingNumber } from '@/components/common/RollingNumber';

export const DashboardOverviewPage: React.FC = () => {
  const { profile, role } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      bookingService.getBookings(),
      paymentService.getPayments().catch(() => [] as Payment[]),
    ])
      .then(([bookingData, paymentData]) => {
        if (!active) return;
        if (Array.isArray(bookingData)) setBookings(bookingData);
        if (Array.isArray(paymentData)) setPayments(paymentData);
      })
      .catch((err) => {
        console.error('Error loading dashboard data:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Compute live statistics
  const totalBookings = bookings.length;
  const newBookings = bookings.filter((b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW').length;
  const waitingDp = bookings.filter((b) => b.status === 'APPROVED').length;
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const completedBookings = bookings.filter((b) => b.status === 'COMPLETED').length;

  const totalRevenue = bookings
    .filter((b) => b.status === 'CONFIRMED' || b.status === 'COMPLETED')
    .reduce((sum, b) => sum + (b.total_amount || 0), 0);

  const pendingActionBookings = bookings.filter(
    (b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW'
  );
  const pendingActionPayments = payments.filter((p) => p.status === 'PENDING');

  const imminentReminders = bookings
    .filter((b) => {
      if (!b.event_date) return false;
      if (!['CONFIRMED', 'APPROVED', 'RESCHEDULE_APPROVED'].includes(b.status)) return false;
      const diff = getDaysDifference(b.event_date);
      return diff >= 0 && diff <= 3;
    })
    .sort((a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime());

  return (
    <div className="space-y-8 pb-12">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-taupe-900 via-taupe-800 to-taupe-900 text-ivory-50 p-6 sm:p-8 rounded-3xl border border-taupe-700 shadow-soft-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="badge-gold text-[10px]">
            Sistem Operasional Aktif
          </span>
          <ScrollWordHeading as="h1" start="top 95%" stagger={0.035} duration={0.5} className="font-serif text-2xl sm:text-3xl font-medium">
            Selamat Datang, {profile?.full_name || 'Admin'}
          </ScrollWordHeading>
          <p className="text-xs sm:text-sm text-taupe-300 font-light">
            Kelola permintaan reservasi, jadwal kalender bridal, dan verifikasi pembayaran Dita Henna Art.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/bookings"
            className="btn-gold text-xs px-5 py-2.5 flex items-center gap-1.5"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Lihat Semua Booking</span>
          </Link>
        </div>
      </div>

      {/* KPI Statistic Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Link to="/admin/bookings" className="block group focus:outline-none">
          <MotionCard index={0} hoverY={-3} hoverScale={1.008} className="card-luxury p-5 rounded-2xl border border-champagne-300 group-hover:border-gold-400 transition-colors space-y-2 h-full">
            <div className="flex items-center justify-between text-taupe-400">
              <span className="text-xs uppercase tracking-wider font-semibold">Total Booking</span>
              <div className="w-8 h-8 rounded-xl bg-champagne-100 flex items-center justify-center text-taupe-700">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl font-bold text-taupe-900">
              <RollingNumber value={totalBookings} duration={0.75} />
            </p>
            <span className="text-[11px] text-taupe-500 flex items-center justify-between">
              <span>Akumulasi keseluruhan permintaan</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-gold-600 transition-opacity shrink-0" />
            </span>
          </MotionCard>
        </Link>

        <Link to="/admin/bookings?tab=PENDING" className="block group focus:outline-none">
          <MotionCard index={1} hoverY={-3} hoverScale={1.008} className="card-luxury p-5 rounded-2xl border border-champagne-300 group-hover:border-amber-400 transition-colors space-y-2 h-full">
            <div className="flex items-center justify-between text-amber-600">
              <span className="text-xs uppercase tracking-wider font-semibold">Booking Baru</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl font-bold text-amber-700">
              <RollingNumber value={newBookings} duration={0.75} />
            </p>
            <span className="text-[11px] text-amber-600 flex items-center justify-between">
              <span>Menunggu peninjauan admin</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </span>
          </MotionCard>
        </Link>

        <Link to="/admin/bookings?tab=CONFIRMED" className="block group focus:outline-none">
          <MotionCard index={2} hoverY={-3} hoverScale={1.008} className="card-luxury p-5 rounded-2xl border border-champagne-300 group-hover:border-emerald-400 transition-colors space-y-2 h-full">
            <div className="flex items-center justify-between text-emerald-600">
              <span className="text-xs uppercase tracking-wider font-semibold">Confirmed</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl font-bold text-emerald-700">
              <RollingNumber value={confirmedBookings} duration={0.75} />
            </p>
            <span className="text-[11px] text-emerald-600 flex items-center justify-between">
              <span>DP terverifikasi & jadwal terkunci</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </span>
          </MotionCard>
        </Link>

        <Link to="/admin/payments" className="block group focus:outline-none">
          <MotionCard index={3} hoverY={-3} hoverScale={1.008} className="card-luxury p-5 rounded-2xl border border-champagne-300 group-hover:border-gold-400 transition-colors space-y-2 h-full">
            <div className="flex items-center justify-between text-gold-600">
              <span className="text-xs uppercase tracking-wider font-semibold">Estimasi Pemasukan</span>
              <div className="w-8 h-8 rounded-xl bg-gold-50 flex items-center justify-center text-gold-600">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-gold-700">
              <RollingNumber value={totalRevenue} duration={0.9} formatValue={formatRupiah} />
            </p>
            <span className="text-[11px] text-taupe-500 flex items-center justify-between">
              <span>Dari booking confirmed & selesai</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-gold-600 transition-opacity shrink-0" />
            </span>
          </MotionCard>
        </Link>
      </div>

      {/* Actionable Queue ("Butuh Tindakan Segera") */}
      {(pendingActionBookings.length > 0 || pendingActionPayments.length > 0) && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-amber-200 shadow-soft space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-champagne-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-taupe-900">
                  Butuh Tindakan Segera
                </h3>
                <p className="text-xs text-taupe-500">
                  Antrean permintaan booking baru dan bukti resi DP yang menunggu konfirmasi Anda.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold w-fit">
              {pendingActionBookings.length + pendingActionPayments.length} Antrean
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingActionPayments.slice(0, 4).map((p) => {
              const pCode = (p as any).bookings?.booking_code || (p as any).booking_code || p.booking_id;
              const custName = (p as any).bookings?.customer_name || 'Klien';
              return (
                <div
                  key={`pay-${p.id}`}
                  className="p-3.5 rounded-2xl bg-champagne-50/80 border border-champagne-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 mb-1">
                      Verifikasi Resi DP
                    </span>
                    <p className="text-xs font-semibold text-taupe-900 truncate">
                      {custName} <span className="font-mono text-taupe-500">({pCode})</span>
                    </p>
                    <p className="text-[11px] text-gold-700 font-mono font-semibold">
                      {formatRupiah(p.amount)}
                    </p>
                  </div>
                  <Link
                    to="/admin/payments"
                    className="btn-gold text-[11px] px-3 py-1.5 shrink-0"
                  >
                    Cek Resi
                  </Link>
                </div>
              );
            })}

            {pendingActionBookings.slice(0, 4).map((b) => (
              <div
                key={`book-${b.booking_code}`}
                className="p-3.5 rounded-2xl bg-champagne-50/80 border border-champagne-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800 mb-1">
                    Booking Baru Masuk
                  </span>
                  <p className="text-xs font-semibold text-taupe-900 truncate">
                    {b.customer_name} <span className="font-mono text-taupe-500">({b.booking_code})</span>
                  </p>
                  <p className="text-[11px] text-taupe-500">
                    Acara: {formatIndonesianDate(b.event_date)}
                  </p>
                </div>
                <Link
                  to={`/admin/bookings/${b.booking_code}`}
                  className="px-3 py-1.5 rounded-xl bg-taupe-900 hover:bg-taupe-800 text-ivory-50 text-[11px] font-medium shrink-0 transition-colors"
                >
                  Tinjau
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Imminent Event Reminders (H-3 to Day-0) */}
      {imminentReminders.length > 0 && (
        <div className="bg-champagne-100/80 p-5 sm:p-6 rounded-3xl border border-gold-300/80 shadow-soft space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gold-500/20 border border-gold-400/40 flex items-center justify-center text-gold-700">
                <BellRing className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-taupe-900">
                  Pengingat Acara Terdekat (H-3 s.d. Hari H)
                </h3>
                <p className="text-xs text-taupe-500">
                  Jadwal pengantin yang akan berlangsung dalam 3 hari ke depan.
                </p>
              </div>
            </div>
            <span className="badge-gold text-[10px]">{imminentReminders.length} Jadwal</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {imminentReminders.map((b) => {
              const diff = getDaysDifference(b.event_date);
              const badgeText = diff === 0 ? 'HARI INI' : diff === 1 ? 'BESOK (H-1)' : `H-${diff}`;
              const mapsUrl =
                b.location_map_url ||
                buildGoogleMapsUrl(b.event_lat, b.event_lng, `${b.event_address}, ${b.event_city}`);
              const waReminder = createWhatsAppLink(
                b.customer_whatsapp,
                `Halo Kak ${b.customer_name}, mengingatkan jadwal sesi Dita Henna Art untuk acara Anda pada ${formatIndonesianDate(b.event_date)} pukul ${b.event_time} WITA (${b.booking_code}).`
              );

              return (
                <div
                  key={b.booking_code}
                  className="bg-white p-4 rounded-2xl border border-champagne-300 shadow-soft space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-1 ${
                          diff === 0
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {badgeText} • {b.event_time} WITA
                      </span>
                      <h4 className="font-serif text-base font-semibold text-taupe-900">
                        {b.customer_name}
                      </h4>
                      <p className="text-[11px] text-gold-700 font-medium">
                        {b.package_name_snapshot}
                      </p>
                    </div>
                    <Link
                      to={`/admin/bookings/${b.booking_code}`}
                      className="text-[11px] font-semibold text-taupe-700 hover:text-gold-600 underline shrink-0"
                    >
                      Detail
                    </Link>
                  </div>

                  <p className="text-xs text-taupe-600 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gold-600 shrink-0 mt-0.5" />
                    <span>
                      {b.event_address}, {b.event_city}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-champagne-100 hover:bg-champagne-200 text-taupe-800 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                    >
                      <MapPin className="w-3 h-3 text-gold-600" />
                      <span>Buka Maps</span>
                    </a>
                    <a
                      href={waReminder}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Ingatkan via WA</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grid: Upcoming Schedule & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent / Upcoming Bookings Table */}
        <div className="lg:col-span-2 card-luxury p-6 rounded-3xl border border-champagne-300 space-y-5">
          <div className="flex items-center justify-between border-b border-champagne-200 pb-4">
            <div>
              <h3 className="font-serif text-xl font-medium text-taupe-900">
                Permintaan Booking Terbaru
              </h3>
              <p className="text-xs text-taupe-500 font-light">
                Daftar antrian booking yang masuk melalui website publik.
              </p>
            </div>
            <Link
              to="/admin/bookings"
              className="text-xs text-gold-600 hover:text-gold-700 font-semibold flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {bookings.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <div className="w-12 h-12 rounded-full bg-champagne-100 flex items-center justify-center text-taupe-400 mx-auto">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <p className="text-sm text-taupe-600 font-medium">Belum ada booking yang masuk</p>
              <p className="text-xs text-taupe-400 max-w-xs mx-auto">
                Ketika calon pengantin mengisi formulir di website publik, data akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="md:hidden space-y-3">
                {bookings.slice(0, 6).map((b) => (
                  <div
                    key={`dash-m-${b.booking_code}`}
                    className="p-4 rounded-2xl bg-white border border-champagne-200 shadow-soft space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/admin/bookings/${b.booking_code}`}
                          className="font-mono text-xs font-bold text-taupe-900 hover:text-gold-700 inline-flex items-center gap-1"
                        >
                          <span>{b.booking_code}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-taupe-400" />
                        </Link>
                        <p className="text-[11px] text-taupe-500 mt-0.5">
                          {b.package_name_snapshot || 'Paket Henna'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                          b.status === 'SUBMITTED'
                            ? 'bg-amber-100 text-amber-800'
                            : b.status === 'APPROVED'
                              ? 'bg-blue-100 text-blue-800'
                              : b.status === 'CONFIRMED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-champagne-50/70 p-3 rounded-xl border border-champagne-200/80">
                      <div className="min-w-0">
                        <span className="text-[10px] text-taupe-400 block">Pelanggan</span>
                        <p className="font-semibold text-taupe-900 truncate">{b.customer_name}</p>
                        <p className="text-[11px] text-taupe-500 font-mono truncate">
                          {b.customer_whatsapp}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-taupe-400 block">Tanggal Acara</span>
                        <p className="font-semibold text-taupe-900 truncate">
                          {formatIndonesianDate(b.event_date)}
                        </p>
                        <p className="text-[10px] text-taupe-500 truncate">
                          {b.event_time} WITA
                        </p>
                      </div>
                    </div>

                    <Link
                      to={`/admin/bookings/${b.booking_code}`}
                      className="w-full py-2 px-3 rounded-xl bg-champagne-100 hover:bg-champagne-200 text-taupe-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat Detail Booking</span>
                    </Link>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-champagne-200 text-taupe-400 uppercase tracking-wider font-semibold">
                      <th className="pb-3">Kode</th>
                      <th className="pb-3">Pelanggan</th>
                      <th className="pb-3">Paket</th>
                      <th className="pb-3">Tanggal Acara</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne-100">
                    {bookings.slice(0, 6).map((b) => (
                      <tr key={b.booking_code} className="hover:bg-champagne-50/50 transition-colors">
                        <td className="py-3 font-mono font-bold text-taupe-900">{b.booking_code}</td>
                        <td className="py-3">
                          <span className="font-semibold text-taupe-900 block">{b.customer_name}</span>
                          <span className="text-[11px] text-taupe-500">{b.customer_whatsapp}</span>
                        </td>
                        <td className="py-3 text-taupe-700">{b.package_name_snapshot}</td>
                        <td className="py-3 text-taupe-700">
                          {b.event_date} <br />
                          <span className="text-[10px] text-taupe-400">{b.event_time} WITA</span>
                        </td>
                        <td className="py-3">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${b.status === 'SUBMITTED'
                              ? 'bg-amber-100 text-amber-800'
                              : b.status === 'APPROVED'
                                ? 'bg-blue-100 text-blue-800'
                                : b.status === 'CONFIRMED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-gray-100 text-gray-800'
                            }`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            to={`/admin/bookings/${b.booking_code}`}
                            className="btn-outline text-[11px] py-1 px-3 inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Detail</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Quick Operational Shortcuts */}
        <div className="card-luxury p-6 rounded-3xl border border-champagne-300 space-y-6">
          <div className="border-b border-champagne-200 pb-3">
            <h3 className="font-serif text-lg font-medium text-taupe-900">
              Akses Cepat Operasional
            </h3>
            <p className="text-xs text-taupe-500">Pusat kendali fitur harian</p>
          </div>

          <div className="space-y-3">
            <Link
              to="/admin/calendar"
              className="p-3.5 rounded-2xl bg-white border border-champagne-200 hover:border-gold-400 flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-champagne-100 text-gold-600 flex items-center justify-center">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-taupe-900">Kalender & Blok Tanggal</h4>
                  <p className="text-[10px] text-taupe-400">Cek jadwal bentrok & atur libur</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-taupe-400 group-hover:text-gold-600 transition-colors" />
            </Link>

            <Link
              to="/admin/payments"
              className="p-3.5 rounded-2xl bg-white border border-champagne-200 hover:border-gold-400 flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-champagne-100 text-gold-600 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-taupe-900">Verifikasi Pembayaran DP</h4>
                  <p className="text-[10px] text-taupe-400">Periksa bukti transfer client</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-taupe-400 group-hover:text-gold-600 transition-colors" />
            </Link>

            <Link
              to="/admin/entitlements"
              className="p-3.5 rounded-2xl bg-white border border-champagne-200 hover:border-gold-400 flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-champagne-100 text-gold-600 flex items-center justify-center">
                  <Crown className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-taupe-900">Hak Free Sesi Royal Bride</h4>
                  <p className="text-[10px] text-taupe-400">Tandai penukaran lamaran/after wedding</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-taupe-400 group-hover:text-gold-600 transition-colors" />
            </Link>

            <Link
              to="/admin/packages"
              className="p-3.5 rounded-2xl bg-white border border-champagne-200 hover:border-gold-400 flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-champagne-100 text-gold-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-taupe-900">Manajemen Paket & Harga</h4>
                  <p className="text-[10px] text-taupe-400">Atur harga tanpa ubah kode</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-taupe-400 group-hover:text-gold-600 transition-colors" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
