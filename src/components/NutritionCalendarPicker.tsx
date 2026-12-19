import React, { useState, useEffect, useMemo } from 'react';
import { DailyMealLog } from '../types';
import { useAutoDateRollover } from '../hooks/useAutoDateRollover';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  X,
  RotateCcw,
  Utensils,
  Flame,
  Check,
} from 'lucide-react';

export interface NutritionCalendarPickerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  mealLogs?: Record<string, DailyMealLog>;
  language: 'id' | 'en';
  todayDateKey?: string;
}

/**
 * Safely parse YYYY-MM-DD into numeric year, month (0-indexed), and day without UTC shift.
 */
export function parseLocalYMD(dateStr: string): { year: number; month: number; day: number } {
  const parts = (dateStr || '').split('-');
  const now = new Date();
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1; // 0-indexed
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      return { year: y, month: m, day: d };
    }
  }
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

/**
 * Format year, month (0-indexed), and day into YYYY-MM-DD.
 */
export function formatLocalYMD(year: number, month: number, day: number): string {
  const y = String(year);
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Accurately calculate the exact number of days in any month, strictly respecting leap years.
 * e.g., Feb 2024 -> 29, Feb 2025 -> 28, Feb 2028 -> 29.
 */
export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Get starting day of week for Monday-first standard (0 = Monday, 6 = Sunday).
 */
export function getMondayFirstDayOfWeek(year: number, monthIndex: number): number {
  const jsDay = new Date(year, monthIndex, 1).getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  return (jsDay + 6) % 7;
}

export const MONTH_NAMES = {
  id: [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

export const WEEKDAY_LABELS = {
  id: [
    { short: 'Sen', full: 'Senin' },
    { short: 'Sel', full: 'Selasa' },
    { short: 'Rab', full: 'Rabu' },
    { short: 'Kam', full: 'Kamis' },
    { short: 'Jum', full: 'Jumat' },
    { short: 'Sab', full: 'Sabtu' },
    { short: 'Min', full: 'Minggu' },
  ],
  en: [
    { short: 'Mon', full: 'Monday' },
    { short: 'Tue', full: 'Tuesday' },
    { short: 'Wed', full: 'Wednesday' },
    { short: 'Thu', full: 'Thursday' },
    { short: 'Fri', full: 'Friday' },
    { short: 'Sat', full: 'Saturday' },
    { short: 'Sun', full: 'Sunday' },
  ],
};

export const NutritionCalendarPicker: React.FC<NutritionCalendarPickerProps> = ({
  isOpen,
  onClose,
  selectedDate,
  onSelectDate,
  mealLogs = {},
  language,
  todayDateKey,
}) => {
  const isEn = language === 'en';
  const { currentDateKey: rolloverDateKey } = useAutoDateRollover();
  const todayStr = todayDateKey || rolloverDateKey;
  const todayParsed = useMemo(() => parseLocalYMD(todayStr), [todayStr]);

  // Current viewing month and year inside calendar
  const initialParsed = useMemo(() => parseLocalYMD(selectedDate), [selectedDate]);
  const [viewYear, setViewYear] = useState<number>(initialParsed.year);
  const [viewMonth, setViewMonth] = useState<number>(initialParsed.month);

  // Sync viewing month/year whenever the modal opens or selectedDate changes externally
  useEffect(() => {
    if (isOpen) {
      const parsed = parseLocalYMD(selectedDate);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [isOpen, selectedDate]);

  // Generate selectable year options (e.g. 2020 through 2035)
  const availableYears = useMemo(() => {
    const startYear = Math.min(2020, todayParsed.year - 4);
    const endYear = Math.max(2035, todayParsed.year + 6);
    const years: number[] = [];
    for (let y = startYear; y <= endYear; y++) {
      years.push(y);
    }
    return years;
  }, [todayParsed.year]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleJumpToToday = () => {
    setViewYear(todayParsed.year);
    setViewMonth(todayParsed.month);
    onSelectDate(todayStr);
    onClose();
  };

  const handleSelectDay = (dayNumber: number) => {
    const formatted = formatLocalYMD(viewYear, viewMonth, dayNumber);
    onSelectDate(formatted);
    onClose();
  };

  // Calendar grid calculations
  const totalDaysInMonth = useMemo(
    () => getDaysInMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const startOffset = useMemo(
    () => getMondayFirstDayOfWeek(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Previous month trailing days
  const prevMonthDaysCount = useMemo(() => {
    const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    return getDaysInMonth(prevY, prevM);
  }, [viewYear, viewMonth]);

  // Selected date log info for header summary
  const selectedLog = mealLogs[selectedDate];
  const selectedParsed = useMemo(() => parseLocalYMD(selectedDate), [selectedDate]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendar-picker-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-3xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden flex flex-col text-[#202938] dark:text-[#F8FAFC] transition-colors"
      >
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-[#C8D3E2] dark:border-[#243B61] bg-gradient-to-r from-amber-500/10 via-[#EAF1FB]/50 to-blue-500/10 dark:from-[#141E34] dark:via-[#163063]/60 dark:to-[#1F2438] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 dark:bg-[#F5C451]/15 text-amber-600 dark:text-[#F5C451] flex items-center justify-center shadow-xs">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="calendar-picker-title"
                className="text-sm font-bold font-athletic-heading tracking-wide uppercase text-[#202938] dark:text-[#F8FAFC]"
              >
                {isEn ? 'SELECT NUTRITION DATE' : 'PILIH TANGGAL PANTAUAN GIZI'}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {isEn ? 'View & log nutritional intake by date' : 'Lihat & catat asupan gizi sesuai tanggal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#E4E8EF] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#B0C0D8] flex items-center justify-center transition"
            aria-label={isEn ? 'Close calendar' : 'Tutup kalender'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Date Status & Quick Jump Bar */}
        <div className="px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#0B1426] border-b border-[#C8D3E2] dark:border-[#243B61] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {isEn ? 'Currently viewed:' : 'Sedang dilihat:'}
            </span>
            <span className="font-bold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
              {selectedParsed.day}{' '}
              {MONTH_NAMES[language][selectedParsed.month]}{' '}
              {selectedParsed.year}
            </span>
            {selectedDate === todayStr && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                · {isEn ? 'Today' : 'Hari Ini'}
              </span>
            )}
          </div>

          {/* Quick jump to today if viewing different date */}
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={handleJumpToToday}
              className="py-1 px-2.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#315B96] hover:text-white dark:hover:bg-[#2563EB] text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isEn ? 'Go to Today' : 'Kembali ke Hari Ini'}</span>
            </button>
          )}
        </div>

        {/* Year & Month Direct Selection Controls */}
        <div className="p-4 sm:p-5 pb-2 space-y-4">
          <div className="flex items-center justify-between gap-2 bg-[#F5F7FA] dark:bg-[#0B1426] p-2 rounded-2xl border border-[#C8D3E2] dark:border-[#2B436B]">
            {/* Prev month button */}
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-2 rounded-xl bg-white dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] border border-[#C8D3E2] dark:border-[#2E4873] text-[#202938] dark:text-[#F8FAFC] shadow-2xs transition"
              title={isEn ? 'Previous Month' : 'Bulan Sebelumnya'}
              aria-label={isEn ? 'Previous month' : 'Bulan sebelumnya'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Direct Month & Year Dropdowns */}
            <div className="flex items-center gap-2 flex-1 justify-center">
              {/* Month Selector */}
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                className="py-1.5 px-3 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-bold text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#60A5FA] cursor-pointer shadow-2xs transition"
                aria-label={isEn ? 'Select Month' : 'Pilih Bulan'}
              >
                {MONTH_NAMES[language].map((mName, mIdx) => (
                  <option key={mIdx} value={mIdx}>
                    {mName}
                  </option>
                ))}
              </select>

              {/* Year Selector */}
              <select
                value={viewYear}
                onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                className="py-1.5 px-3 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-bold text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#60A5FA] cursor-pointer shadow-2xs transition"
                aria-label={isEn ? 'Select Year' : 'Pilih Tahun'}
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Next month button */}
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-2 rounded-xl bg-white dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] border border-[#C8D3E2] dark:border-[#2E4873] text-[#202938] dark:text-[#F8FAFC] shadow-2xs transition"
              title={isEn ? 'Next Month' : 'Bulan Berikutnya'}
              aria-label={isEn ? 'Next month' : 'Bulan berikutnya'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Names Header (Senin - Minggu / Mon - Sun) */}
          <div className="grid grid-cols-7 gap-1 text-center font-semibold text-xs text-[#687386] dark:text-[#8FA2BE]">
            {WEEKDAY_LABELS[language].map((w, idx) => (
              <div
                key={idx}
                className="py-1 uppercase tracking-wider"
                title={w.full}
              >
                {w.short}
              </div>
            ))}
          </div>

          {/* Calendar Day Grid (1 - 31) */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
            {/* Leading offset days from previous month (dimmed) */}
            {Array.from({ length: startOffset }).map((_, idx) => {
              const dayNum = prevMonthDaysCount - startOffset + idx + 1;
              return (
                <div
                  key={`prev-${idx}`}
                  className="h-10 sm:h-11 rounded-xl flex items-center justify-center text-xs text-[#CBD5E1] dark:text-[#4E648A] font-medium opacity-50 select-none"
                >
                  {dayNum}
                </div>
              );
            })}

            {/* Current month days (1..totalDaysInMonth) */}
            {Array.from({ length: totalDaysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateKey = formatLocalYMD(viewYear, viewMonth, day);
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayStr;
              const logEntry = mealLogs[dateKey];
              const hasMealsLogged = Boolean(logEntry && logEntry.items && logEntry.items.length > 0);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`relative h-10 sm:h-11 rounded-xl flex flex-col items-center justify-center text-xs font-semibold transition group ${
                    isSelected
                      ? 'bg-[#315B96] dark:bg-gradient-to-br dark:from-[#2563EB] dark:to-[#1D4ED8] text-white shadow-md dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.65)] font-bold ring-2 ring-[#315B96]/40 dark:ring-[#3B82F6]/60 z-10'
                      : isToday
                      ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] border-2 border-[#315B96] dark:border-[#3B82F6] font-bold'
                      : 'bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] border border-[#C8D3E2] dark:border-[#2E4873] text-[#202938] dark:text-[#F8FAFC]'
                  }`}
                  aria-pressed={isSelected}
                  title={`${day} ${MONTH_NAMES[language][viewMonth]} ${viewYear}${
                    isToday ? ` (${isEn ? 'Today' : 'Hari Ini'})` : ''
                  }${
                    hasMealsLogged
                      ? ` • ${logEntry.items.length} ${isEn ? 'items' : 'makanan'} (${logEntry.totalCalories} kkal)`
                      : ''
                  }`}
                >
                  <span className="leading-tight tabular-nums">{day}</span>

                  {/* Meal presence indicator dot */}
                  {hasMealsLogged && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-0.5 transition ${
                        isSelected
                          ? 'bg-amber-300 ring-1 ring-white/50'
                          : 'bg-amber-500 dark:bg-[#F5C451]'
                      }`}
                      aria-label={isEn ? 'Has logged meals' : 'Ada catatan makanan'}
                    />
                  )}

                  {/* Tiny "Today" marker if today and not selected */}
                  {isToday && !isSelected && !hasMealsLogged && (
                    <span className="w-1.5 h-1.5 rounded-full mt-0.5 bg-[#315B96] dark:bg-[#60A5FA]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend & Stats info */}
          <div className="pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] flex flex-wrap items-center justify-between text-xs text-[#687386] dark:text-[#B0C0D8] gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                <span>{isEn ? 'Meals logged' : 'Ada catatan makan'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-md border-2 border-[#315B96] dark:border-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] inline-block" />
                <span>{isEn ? 'Today' : 'Hari ini'}</span>
              </div>
            </div>

            {selectedLog && selectedLog.items.length > 0 ? (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {selectedLog.totalCalories} kkal ({selectedLog.items.length}{' '}
                  {isEn ? 'items' : 'makanan'})
                </span>
              </span>
            ) : (
              <span className="italic text-[#94A3B8] dark:text-[#8FA2BE]">
                {isEn ? 'No meals logged' : 'Belum ada catatan'}
              </span>
            )}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 sm:p-5 pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] bg-[#F8FAFC] dark:bg-[#0B1426] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleJumpToToday}
            className="py-2.5 px-3.5 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] transition flex items-center gap-1.5 shadow-2xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
            <span>{isEn ? 'Today' : 'Hari Ini'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Done' : 'Selesai'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
