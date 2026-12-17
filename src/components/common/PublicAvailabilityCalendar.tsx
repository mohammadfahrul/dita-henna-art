import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { bookingService } from '@/services/bookingService';
import { getDaysDifference } from '@/utils/formatters';

interface PublicAvailabilityCalendarProps {
  selectedDate?: string;
  minBookingDays?: number;
  onSelectDate?: (dateStr: string) => void;
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const PublicAvailabilityCalendar: React.FC<PublicAvailabilityCalendarProps> = ({
  selectedDate,
  minBookingDays = 7,
  onSelectDate,
}) => {
  const [viewDate, setViewDate] = useState(() => {
    if (selectedDate) {
      const parsed = new Date(`${selectedDate}T00:00:00`);
      if (!isNaN(parsed.getTime())) return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [busyDates, setBusyDates] = useState<string[]>([]);

  useEffect(() => {
    bookingService
      .getPublicScheduleSummary()
      .then((res) => {
        setBlockedDates(res.blockedDates);
        setBusyDates(res.busyDates);
      })
      .catch(() => {});
  }, []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return (
    <div className="bg-white rounded-2xl border border-champagne-300 p-4 sm:p-5 space-y-4 shadow-soft">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-gold-600" />
          <h4 className="font-serif text-sm sm:text-base font-semibold text-taupe-900">
            {MONTH_NAMES[month]} {year}
          </h4>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg border border-champagne-200 hover:bg-champagne-100 text-taupe-700 transition-colors"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg border border-champagne-200 hover:bg-champagne-100 text-taupe-700 transition-colors"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Days Header */}
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-taupe-400">
        {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar Cells */}
      <div className="grid grid-cols-7 gap-1.5 text-xs">
        {Array.from({ length: firstDayIndex }).map((_, i) => (
          <div key={`empty-${i}`} className="h-9" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isBlocked = blockedDates.includes(dateStr);
          const isBusy = busyDates.includes(dateStr);
          const isTooClose = getDaysDifference(dateStr) < minBookingDays;
          const isDisabled = isBlocked || isTooClose;
          const isSelected = selectedDate === dateStr;

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectDate?.(dateStr)}
              title={
                isBlocked
                  ? 'Tanggal ditutup'
                  : isTooClose
                  ? `Minimal pemesanan H-${minBookingDays}`
                  : isBusy
                  ? 'Jadwal padat (masih bisa diajukan)'
                  : 'Tanggal tersedia'
              }
              className={`h-9 rounded-xl font-medium transition-all relative flex items-center justify-center ${
                isSelected
                  ? 'bg-taupe-900 text-ivory-50 ring-2 ring-gold-400 shadow-soft font-bold'
                  : isBlocked
                  ? 'bg-rose-50 text-rose-400 line-through cursor-not-allowed border border-rose-200/70'
                  : isTooClose
                  ? 'bg-taupe-50 text-taupe-300 cursor-not-allowed'
                  : isBusy
                  ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:border-amber-400 cursor-pointer'
                  : 'bg-ivory-50 text-taupe-800 border border-champagne-200 hover:border-gold-400 hover:bg-gold-50 cursor-pointer'
              }`}
            >
              <span>{day}</span>
              {isBusy && !isBlocked && !isTooClose && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="pt-2 border-t border-champagne-200 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-taupe-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-ivory-50 border border-champagne-300" />
          Tersedia
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-amber-100 border border-amber-300" />
          Jadwal Padat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-rose-100 border border-rose-300" />
          Ditutup
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-taupe-100" />
          Belum H-{minBookingDays}
        </span>
      </div>
    </div>
  );
};
