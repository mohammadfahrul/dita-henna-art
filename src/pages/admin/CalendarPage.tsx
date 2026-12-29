import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Sparkles,
  ShieldAlert,
  Plus,
  Eye,
  CheckCircle2,
  XCircle,
  CalendarPlus,
} from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { Booking } from '@/types/database.types';
import { formatRupiah, formatIndonesianDate } from '@/utils/formatters';
import { downloadAdminBookingIcs } from '@/utils/calendarIcs';
import { useToast } from '@/context/ToastContext';

export const CalendarPage: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const { success, error: toastError } = useToast();

  useEffect(() => {
    loadCalendarData();
  }, [currentDate]);

  const loadCalendarData = async () => {
    setIsLoading(true);
    try {
      const [data, savedBlocks] = await Promise.all([
        bookingService.getBookings(),
        bookingService.getBlockedDates(),
      ]);
      setBookings(data);
      setBlockedDates(savedBlocks);
    } catch (err) {
      console.error('Error fetching calendar data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Month navigation
  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateStr(now.toISOString().split('T')[0]);
  };

  // Calendar calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Selected date events
  const selectedDateBookings = bookings.filter(
    (b) => b.event_date === selectedDateStr && b.status !== 'CANCELLED' && b.status !== 'REJECTED'
  );

  const isSelectedDateBlocked = blockedDates.includes(selectedDateStr);

  const handleToggleBlockDate = async () => {
    let updated: string[];
    if (isSelectedDateBlocked) {
      await bookingService.unblockDate(selectedDateStr);
      updated = blockedDates.filter((d) => d !== selectedDateStr);
      success(`Tanggal ${formatIndonesianDate(selectedDateStr)} berhasil dibuka kembali.`);
    } else {
      await bookingService.blockDate(selectedDateStr, blockReason || 'Tanggal ditutup oleh admin');
      updated = [...blockedDates, selectedDateStr];
      success(`Tanggal ${formatIndonesianDate(selectedDateStr)} berhasil diblokir.`);
    }
    setBlockedDates(updated);
    setBlockReason('');
    setBlockModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-taupe-900 font-medium">
            Kalender Jadwal & Acara
          </h1>
          <p className="text-xs sm:text-sm text-taupe-500 font-light mt-1">
            Pantau seluruh reservasi acara pernikahan di Palu, Donggala, Balaesang, dan atur blok hari libur (WITA).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setBlockModalOpen(true)}
            className="btn-secondary text-xs px-4 py-2 flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            <span>{isSelectedDateBlocked ? 'Buka Blokir Tanggal' : 'Blokir Tanggal Ini'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Calendar (Left 2 cols) & Day Agenda (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar View */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-champagne-300 p-6 shadow-soft space-y-5">
          {/* Calendar Controls */}
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-taupe-900">
              {monthNames[month]} {year}
            </h2>

            <div className="flex items-center gap-2">
              <button
                onClick={goToToday}
                className="px-3 py-1.5 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-xs text-taupe-700 transition-colors"
              >
                Hari Ini
              </button>
              <div className="flex items-center gap-1">
                <button
                  onClick={prevMonth}
                  className="p-1.5 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-taupe-700 transition-colors"
                  aria-label="Bulan Sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={nextMonth}
                  className="p-1.5 rounded-xl border border-champagne-300 hover:bg-champagne-100 text-taupe-700 transition-colors"
                  aria-label="Bulan Berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 text-center font-semibold text-[11px] text-taupe-400 uppercase tracking-wider py-2 border-b border-champagne-200">
            <span className="text-rose-500">Min</span>
            <span>Sen</span>
            <span>Sel</span>
            <span>Rab</span>
            <span>Kam</span>
            <span>Jum</span>
            <span className="text-gold-600">Sab</span>
          </div>

          {/* Calendar Day Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {/* Empty offset days */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 sm:h-24 rounded-2xl bg-champagne-50/30" />
            ))}

            {/* Actual Days */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = selectedDateStr === dateStr;
              const isToday = new Date().toISOString().split('T')[0] === dateStr;
              const dayBookings = bookings.filter(
                (b) => b.event_date === dateStr && b.status !== 'CANCELLED' && b.status !== 'REJECTED'
              );
              const isBlocked = blockedDates.includes(dateStr);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDateStr(dateStr)}
                  className={`h-20 sm:h-24 p-2 rounded-2xl border text-left flex flex-col justify-between transition-all relative ${
                    isSelected
                      ? 'border-gold-500 bg-gold-500/10 shadow-soft ring-2 ring-gold-400/40'
                      : isBlocked
                      ? 'border-rose-200 bg-rose-50/60'
                      : 'border-champagne-200 hover:border-gold-300 hover:bg-champagne-50/50 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-semibold rounded-full w-6 h-6 flex items-center justify-center ${
                        isToday
                          ? 'bg-gold-500 text-taupe-950 font-bold'
                          : isBlocked
                          ? 'text-rose-600'
                          : 'text-taupe-800'
                      }`}
                    >
                      {day}
                    </span>

                    {isBlocked && (
                      <span className="w-2 h-2 rounded-full bg-rose-500" title="Tanggal Diblokir" />
                    )}
                  </div>

                  {/* Booking Badges */}
                  <div className="space-y-1 w-full overflow-hidden">
                    {dayBookings.slice(0, 2).map((b, idx) => (
                      <div
                        key={idx}
                        className={`text-[9px] px-1.5 py-0.5 rounded truncate font-medium ${
                          b.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'APPROVED'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                        title={`${b.customer_name} (${b.package_name_snapshot})`}
                      >
                        {b.customer_name.split(' ')[0]}
                      </div>
                    ))}
                    {dayBookings.length > 2 && (
                      <span className="text-[9px] text-taupe-400 block font-medium">
                        +{dayBookings.length - 2} acara lagi
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-champagne-200 text-xs text-taupe-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>Confirmed Booking</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <span>Menunggu DP</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>Permintaan Baru</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>Jadwal Diblokir / Libur</span>
            </span>
          </div>
        </div>

        {/* Selected Date Agenda (Right Sidebar) */}
        <div className="bg-white rounded-3xl border border-champagne-300 p-6 shadow-soft space-y-5">
          <div className="space-y-1 border-b border-champagne-200 pb-4">
            <span className="badge-gold text-[10px]">Agenda Harian</span>
            <h3 className="font-serif text-lg font-semibold text-taupe-900">
              {formatIndonesianDate(selectedDateStr)}
            </h3>
            <p className="text-xs text-taupe-500">Zona Waktu: WITA (Asia/Makassar)</p>
          </div>

          {/* Block status alert */}
          {isSelectedDateBlocked && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>Tanggal Ini Diblokir</strong>
                <p className="text-[11px] text-rose-700 mt-0.5">
                  Calon pengantin tidak dapat memilih tanggal ini pada formulir booking publik.
                </p>
              </div>
            </div>
          )}

          {/* Event items for this date */}
          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-taupe-400">
              Daftar Acara ({selectedDateBookings.length}):
            </h4>

            {selectedDateBookings.length === 0 ? (
              <div className="text-center py-10 space-y-2 text-taupe-400">
                <CalendarIcon className="w-8 h-8 mx-auto text-taupe-300" />
                <p className="text-xs">Tidak ada jadwal acara pada tanggal ini.</p>
              </div>
            ) : (
              selectedDateBookings.map((b) => (
                <div
                  key={b.booking_code}
                  className="p-4 rounded-2xl border border-champagne-200 bg-champagne-50/40 hover:bg-champagne-100/50 transition-colors space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-taupe-900">
                      {b.booking_code}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        b.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.status === 'APPROVED'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <div>
                    <h5 className="font-semibold text-taupe-900 text-sm">{b.customer_name}</h5>
                    <p className="text-xs text-gold-700 font-medium">{b.package_name_snapshot}</p>
                  </div>

                  <div className="text-[11px] text-taupe-500 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-taupe-400" />
                      <span>Pukul {b.event_time} WITA ({b.event_type})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-taupe-400" />
                      <span className="truncate">{b.event_city} — {b.event_address}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-champagne-200 flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-xs text-taupe-900">
                      {formatRupiah(b.total_amount)}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const ok = downloadAdminBookingIcs(b);
                          if (ok) success(`Jadwal ${b.booking_code} (.ics) siap — tap "Buka" pada file unduhan untuk masuk ke Kalender HP.`);
                        }}
                        className="text-xs text-taupe-700 hover:text-gold-700 font-medium flex items-center gap-1"
                        title="Simpan ke Kalender HP (.ics)"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-gold-600" />
                        <span>Kalender HP</span>
                      </button>
                      <Link
                        to={`/admin/bookings/${b.booking_code}`}
                        className="text-xs text-gold-700 hover:text-gold-900 underline font-medium flex items-center gap-1"
                      >
                        <span>Rincian</span>
                        <Eye className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Block Date Modal */}
      {blockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-taupe-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 border border-champagne-300 shadow-2xl">
            <h3 className="font-serif text-lg font-medium text-taupe-900">
              {isSelectedDateBlocked ? 'Buka Kunci Tanggal' : 'Blokir Tanggal Jadwal'}
            </h3>
            <p className="text-xs text-taupe-600 leading-relaxed">
              {isSelectedDateBlocked
                ? `Apakah Anda ingin membuka kembali tanggal ${formatIndonesianDate(selectedDateStr)} agar calon pengantin dapat melakukan pemesanan?`
                : `Menutup tanggal ${formatIndonesianDate(selectedDateStr)} dari pemesanan publik (misalnya hari libur atau kuota sudah penuh).`}
            </p>

            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                onClick={() => setBlockModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-taupe-600 hover:bg-champagne-100 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleToggleBlockDate}
                className={`px-5 py-2.5 rounded-xl text-xs font-semibold text-white transition-all ${
                  isSelectedDateBlocked
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {isSelectedDateBlocked ? 'Buka Tanggal' : 'Konfirmasi Blokir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
