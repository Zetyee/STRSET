import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Droplets,
  Lock,
  Moon,
  RotateCcw,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { AppLanguage, UserProfile, WorkoutProgram } from '../types';
import { resolveMembershipStatus } from '../services/membershipService';
import { formatWinRatePercent } from '../services/winRateEngine';
import {
  buildWinRateCalendarMonth,
  WinRateCalendarDayCell,
  WinRateCalendarDayStatus,
} from '../services/winRateCalendar';
import {
  getDaysInMonth,
  getMondayFirstDayOfWeek,
  MONTH_NAMES,
  parseLocalYMD,
  WEEKDAY_LABELS,
} from './NutritionCalendarPicker';

export interface WinRateCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  activeProgram: WorkoutProgram;
  todayDateKey: string;
  language: AppLanguage;
  onOpenUpgradeModal?: (featureFocus?: string) => void;
}

const getShortTitle = (raw: string | null): string => {
  if (!raw) return '';
  return raw.replace(/^Hari\s+\d+\s*[·\-–:]\s*/i, '').trim() || raw;
};

export const WinRateCalendarModal: React.FC<WinRateCalendarModalProps> = ({
  isOpen,
  onClose,
  user,
  activeProgram,
  todayDateKey,
  language,
  onOpenUpgradeModal,
}) => {
  const isEn = language === 'en';
  const todayParsed = useMemo(() => parseLocalYMD(todayDateKey), [todayDateKey]);

  const [viewYear, setViewYear] = useState<number>(todayParsed.year);
  const [viewMonth, setViewMonth] = useState<number>(todayParsed.month);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayDateKey);

  // Strict membership verification reusing StartSehat's authoritative membership resolver
  const isPremiumActive = resolveMembershipStatus(user).isPremiumActive;

  useEffect(() => {
    if (isOpen) {
      const parsed = parseLocalYMD(todayDateKey);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setSelectedDateKey(todayDateKey);
    }
  }, [isOpen, todayDateKey]);

  // Build monthly calendar data directly from authoritative Win Rate engine + schedule
  // Data layer enforces `isLocked: true` and `days: []` when user is Free.
  const monthData = useMemo(() => {
    if (!isOpen) return null;
    return buildWinRateCalendarMonth({
      user,
      activeProgram,
      year: viewYear,
      monthIndex: viewMonth,
      todayDateKey,
      language,
    });
  }, [isOpen, user, activeProgram, viewYear, viewMonth, todayDateKey, language]);

  const availableYears = useMemo(() => {
    const startYear = Math.min(2024, todayParsed.year - 2);
    const endYear = Math.max(todayParsed.year + 1, 2027);
    const years: number[] = [];
    for (let y = startYear; y <= endYear; y += 1) {
      years.push(y);
    }
    return years;
  }, [todayParsed.year]);

  const startOffset = useMemo(
    () => getMondayFirstDayOfWeek(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const prevMonthDaysCount = useMemo(() => {
    const prevM = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    return getDaysInMonth(prevY, prevM);
  }, [viewYear, viewMonth]);

  if (!isOpen || !monthData) return null;

  // Defensive UI + Data lock if somehow rendered for a non-Premium user
  if (!isPremiumActive || monthData.isLocked) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="winrate-calendar-locked-modal"
        className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111D35] border border-[#D8B454]/75 dark:border-[#F5C451]/35 p-6 text-center space-y-4 shadow-2xl"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] dark:bg-[#1B2742] text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center mx-auto">
            <Crown className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
              {isEn ? 'Win Rate Calendar' : 'Kalender Win Rate'}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
              {isEn
                ? 'Daily Win Rate history calendar is available exclusively on StartSehat Premium.'
                : 'Kalender riwayat Win Rate harian tersedia khusus untuk pengguna StartSehat Premium.'}
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpgradeModal?.('Kalender Riwayat Win Rate');
              }}
              className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] text-[#0F172A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Crown className="w-4 h-4" />
              <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] w-full px-4 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-semibold text-[#64748B] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] cursor-pointer transition"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
          </div>
        </div>
      </div>
    );
  }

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
    setSelectedDateKey(todayDateKey);
  };

  const selectedCell: WinRateCalendarDayCell | null =
    monthData.days.find((d) => d.dateKey === selectedDateKey) ||
    monthData.days.find((d) => d.isToday) ||
    monthData.days[0] ||
    null;

  const selectedParsed = selectedCell ? parseLocalYMD(selectedCell.dateKey) : todayParsed;

  const statusMeta = (
    status: WinRateCalendarDayStatus
  ): {
    label: string;
    cellClass: string;
    dotClass: string;
    badgeClass: string;
    icon: React.ReactNode;
  } => {
    switch (status) {
      case 'completed':
        return {
          label: isEn ? 'Completed Workout' : 'Latihan Berhasil',
          cellClass:
            'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/55',
          dotClass: 'bg-emerald-500 dark:bg-emerald-400',
          badgeClass: 'text-emerald-700 dark:text-emerald-400',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
        };
      case 'partial':
        return {
          label: isEn ? 'Partial Workout' : 'Selesai Sebagian',
          cellClass:
            'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/75 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50',
          dotClass: 'bg-amber-500 dark:bg-amber-400',
          badgeClass: 'text-amber-700 dark:text-amber-400',
          icon: <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
        };
      case 'missed':
        return {
          label: isEn ? 'Missed Workout' : 'Latihan Terlewat',
          cellClass:
            'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/75 text-rose-900 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50',
          dotClass: 'bg-rose-500 dark:bg-rose-400',
          badgeClass: 'text-rose-700 dark:text-rose-400',
          icon: <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />,
        };
      case 'rest_day':
        return {
          label: isEn ? 'Rest Day' : 'Rest Day',
          cellClass:
            'bg-slate-100 dark:bg-[#162442] border-slate-200 dark:border-[#2A3F68] text-slate-700 dark:text-[#C8D6EA] hover:bg-slate-200/80 dark:hover:bg-[#1D3056]',
          dotClass: 'bg-slate-400 dark:bg-[#6B82A6]',
          badgeClass: 'text-slate-600 dark:text-[#B0C0D8]',
          icon: <Moon className="w-4 h-4 text-slate-500 dark:text-[#8FA2BE] shrink-0" />,
        };
      case 'scheduled':
        return {
          label: isEn ? 'Scheduled' : 'Terjadwal',
          cellClass:
            'bg-white dark:bg-[#152340] border-[#BFDBFE] dark:border-[#2E4F86] text-[#111827] dark:text-[#F8FAFC] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52]',
          dotClass: 'bg-[#2563EB] dark:bg-[#60A5FA]',
          badgeClass: 'text-[#2563EB] dark:text-[#60A5FA]',
          icon: <CalendarIcon className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />,
        };
      default:
        return {
          label: isEn ? 'No Schedule' : 'Tanpa Jadwal',
          cellClass:
            'bg-[#F8FAFC] dark:bg-[#0D172B] border-[#C8D3E2] dark:border-[#243B61] text-[#64748B] dark:text-[#6B82A6] hover:bg-[#F1F5F9] dark:hover:bg-[#13213D]',
          dotClass: 'bg-transparent',
          badgeClass: 'text-[#64748B] dark:text-[#8FA2BE]',
          icon: null,
        };
    }
  };

  const selectedMeta = selectedCell ? statusMeta(selectedCell.status) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="winrate-calendar-title"
      data-testid="winrate-calendar-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md sm:max-w-lg max-h-[92dvh] bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-3xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden flex flex-col text-[#202938] dark:text-[#F8FAFC]"
      >
        {/* Header */}
        <div className="flex-none p-4 sm:p-5 border-b border-[#C8D3E2] dark:border-[#243B61] bg-gradient-to-r from-[#EAF1FB]/70 via-white to-[#FEF0C7]/35 dark:from-[#163063]/55 dark:via-[#111D35] dark:to-[#1B243A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3
                  id="winrate-calendar-title"
                  className="text-sm sm:text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate"
                >
                  {isEn ? 'Win Rate Calendar' : 'Kalender Win Rate'}
                </h3>
                <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] truncate">
                {isEn
                  ? 'Daily workout & consistency history'
                  : 'Riwayat konsistensi & latihan harian'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close calendar' : 'Tutup kalender'}
            data-testid="winrate-calendar-close-btn"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#E4E8EF] dark:hover:bg-[#1B2D52] text-[#64748B] dark:text-[#B0C0D8] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {/* Month / Year Controls */}
          <div className="flex items-center justify-between gap-2 bg-[#F5F7FA] dark:bg-[#0B1426] p-2 rounded-2xl border border-[#C8D3E2] dark:border-[#2B436B]">
            <button
              type="button"
              onClick={handlePrevMonth}
              data-testid="winrate-calendar-prev-month"
              aria-label={isEn ? 'Previous month' : 'Bulan sebelumnya'}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] border border-[#C8D3E2] dark:border-[#2E4873] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 flex-1 justify-center min-w-0">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                aria-label={isEn ? 'Select month' : 'Pilih bulan'}
                data-testid="winrate-calendar-month-select"
                className="min-h-[38px] py-1.5 px-2.5 sm:px-3 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-bold text-[#111827] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#60A5FA] cursor-pointer"
              >
                {MONTH_NAMES[language].map((mName, mIdx) => (
                  <option key={mName} value={mIdx}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                aria-label={isEn ? 'Select year' : 'Pilih tahun'}
                data-testid="winrate-calendar-year-select"
                className="min-h-[38px] py-1.5 px-2.5 sm:px-3 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-bold text-[#111827] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#60A5FA] cursor-pointer tabular-nums"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              data-testid="winrate-calendar-next-month"
              aria-label={isEn ? 'Next month' : 'Bulan berikutnya'}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] border border-[#C8D3E2] dark:border-[#2E4873] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Month Quick Stats */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {monthData.summary.completedCount} {isEn ? 'done' : 'berhasil'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-rose-700 dark:text-rose-400">
              {monthData.summary.missedCount} {isEn ? 'missed' : 'terlewat'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-600 dark:text-[#B0C0D8]">
              {monthData.summary.restDaysCount} {isEn ? 'rest' : 'rest day'}
            </span>
            {monthData.summary.partialCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {monthData.summary.partialCount} {isEn ? 'partial' : 'sebagian'}
                </span>
              </>
            )}
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#64748B] dark:text-[#8FA2BE]">
            {WEEKDAY_LABELS[language].map((w) => (
              <div key={w.short} className="py-1" title={w.full}>
                {w.short}
              </div>
            ))}
          </div>

          {/* Month Day Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center" data-testid="winrate-calendar-grid">
            {Array.from({ length: startOffset }).map((_, idx) => {
              const dayNum = prevMonthDaysCount - startOffset + idx + 1;
              return (
                <div
                  key={`prev-${idx}`}
                  className="h-11 rounded-xl flex items-center justify-center text-xs text-[#CBD5E1] dark:text-[#4E648A] font-medium opacity-45 select-none tabular-nums"
                >
                  {dayNum}
                </div>
              );
            })}

            {monthData.days.map((cell) => {
              const meta = statusMeta(cell.status);
              const isSelected = cell.dateKey === selectedCell?.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  data-testid={`winrate-calendar-day-${cell.dateKey}`}
                  data-day-status={cell.status}
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  aria-pressed={isSelected}
                  aria-label={`${cell.day} ${MONTH_NAMES[language][viewMonth]} ${viewYear} — ${meta.label}`}
                  className={`relative h-11 rounded-xl border flex flex-col items-center justify-center text-xs font-semibold transition cursor-pointer tabular-nums ${
                    meta.cellClass
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#2563EB] dark:ring-[#60A5FA] ring-offset-1 ring-offset-white dark:ring-offset-[#111D35] z-10'
                      : cell.isToday
                      ? 'ring-1 ring-[#2563EB]/70 dark:ring-[#60A5FA]/80'
                      : ''
                  }`}
                >
                  <span className="leading-none">{cell.day}</span>
                  {cell.status !== 'no_schedule' && (
                    <span className={`w-1.5 h-1.5 rounded-full mt-1 ${meta.dotClass}`} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend (color + text label, never hue-only) */}
          <div className="pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[#64748B] dark:text-[#B0C0D8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              <span>{isEn ? 'Completed' : 'Berhasil'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              <span>{isEn ? 'Partial' : 'Sebagian'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-rose-400" />
              <span>{isEn ? 'Missed' : 'Terlewat'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-[#6B82A6]" />
              <span>Rest Day</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA]" />
              <span>{isEn ? 'Scheduled' : 'Terjadwal'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-[#CBD5E1] dark:border-[#2A3F68] bg-[#F8FAFC] dark:bg-[#0D172B]" />
              <span>{isEn ? 'No Schedule' : 'Tanpa Jadwal'}</span>
            </span>
          </div>

          {/* Selected Date Detail Panel */}
          {selectedCell && selectedMeta && (
            <div
              data-testid="winrate-calendar-day-detail"
              className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                    {selectedParsed.day} {MONTH_NAMES[language][selectedParsed.month]}{' '}
                    {selectedParsed.year}
                    {selectedCell.isToday && (
                      <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] ml-1.5">
                        · {isEn ? 'Today' : 'Hari Ini'}
                      </span>
                    )}
                  </div>
                  <div className={`text-xs font-semibold flex items-center gap-1.5 ${selectedMeta.badgeClass}`}>
                    {selectedMeta.icon}
                    <span>{selectedMeta.label}</span>
                    {selectedCell.scheduledDayNumber && (
                      <span className="text-[#64748B] dark:text-[#8FA2BE] font-normal truncate">
                        · {isEn ? `Day ${selectedCell.scheduledDayNumber}` : `Hari ${selectedCell.scheduledDayNumber}`}
                        {selectedCell.scheduledTitle ? ` · ${getShortTitle(selectedCell.scheduledTitle)}` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {selectedCell.dailyBreakdown?.dailyOverall !== null &&
                  selectedCell.dailyBreakdown?.dailyOverall !== undefined && (
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                        Win Rate
                      </span>
                      <span className="text-base font-bold font-display text-[#2563EB] dark:text-[#60A5FA]">
                        {formatWinRatePercent(selectedCell.dailyBreakdown.dailyOverall, language)}
                      </span>
                    </div>
                  )}
              </div>

              {/* Actual Workout Entries Logged on This Date */}
              {selectedCell.workoutEntries.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] text-xs tabular-nums">
                  {selectedCell.workoutEntries.map((entry, idx) => (
                    <div
                      key={`${entry.dayNumber}-${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-[#111827] dark:text-[#F8FAFC] font-medium truncate">
                        {getShortTitle(entry.title)} · {entry.completedExercises}/{entry.plannedExercises}{' '}
                        {isEn ? 'exercises' : 'gerakan'}
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                        {formatWinRatePercent(entry.percent, language)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Authoritative Daily Win Rate Category Breakdown (only when present) */}
              {selectedCell.dailyBreakdown && (
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] text-xs tabular-nums">
                  <div>
                    <span className="text-[#64748B] dark:text-[#8FA2BE] block">Workout</span>
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {selectedCell.dailyBreakdown.workoutStatus === 'rest_day'
                        ? 'Rest'
                        : formatWinRatePercent(selectedCell.dailyBreakdown.workoutScore, language)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] dark:text-[#8FA2BE] inline-flex items-center gap-1">
                      <Utensils className="w-3 h-3" />
                      <span>{isEn ? 'Nutrition' : 'Gizi'}</span>
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                      {selectedCell.dailyBreakdown.nutritionStatus === 'not_applicable'
                        ? '—'
                        : formatWinRatePercent(selectedCell.dailyBreakdown.nutritionScore, language)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] dark:text-[#8FA2BE] inline-flex items-center gap-1">
                      <Droplets className="w-3 h-3" />
                      <span>{isEn ? 'Hydration' : 'Hidrasi'}</span>
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                      {formatWinRatePercent(selectedCell.dailyBreakdown.hydrationScore, language)}
                    </span>
                  </div>
                </div>
              )}

              {/* Quiet contextual message when no activity recorded */}
              {!selectedCell.dailyBreakdown && selectedCell.workoutEntries.length === 0 && (
                <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] pt-1 border-t border-[#C8D3E2] dark:border-[#243B61]">
                  {selectedCell.status === 'rest_day'
                    ? isEn
                      ? 'Scheduled recovery day. Never counted as a missed workout.'
                      : 'Jadwal istirahat dan pemulihan. Tidak dihitung sebagai kegagalan.'
                    : selectedCell.status === 'missed'
                    ? isEn
                      ? 'No confirmed workout logged on this scheduled day.'
                      : 'Belum ada sesi latihan terkonfirmasi pada tanggal terjadwal ini.'
                    : selectedCell.status === 'scheduled'
                    ? isEn
                      ? 'Upcoming or ongoing session. Complete & confirm to log progress.'
                      : 'Sesi terjadwal. Selesaikan & konfirmasi latihan untuk mencatat progres.'
                    : isEn
                    ? 'No workout schedule assigned for this date.'
                    : 'Tidak ada jadwal latihan untuk tanggal ini.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-none p-4 sm:p-5 pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] bg-[#F8FAFC] dark:bg-[#0B1426] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleJumpToToday}
            data-testid="winrate-calendar-today-btn"
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{isEn ? 'Today' : 'Hari Ini'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isEn ? 'Done' : 'Selesai'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
