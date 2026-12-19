import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Moon,
  Sparkles,
} from 'lucide-react';
import { AppLanguage, WorkoutDay } from '../types';

export interface WeeklyScheduleItemState {
  day: WorkoutDay;
  dateKey?: string;
  displayTitle: string;
  isSelected: boolean;
  isTodaySlot: boolean;
  isPastSlotInCycle: boolean;
  isDone: boolean;
  isDoneToday: boolean;
  isDayOneAssessmentSlot: boolean;
  isDaySeven: boolean;
  isDetailExpanded: boolean;
  estimatedMinutes: number;
}

interface WeeklyScheduleSectionProps {
  title: string;
  weekLabel: string;
  completedDaysCount: number;
  totalDaysCount: number;
  items: WeeklyScheduleItemState[];
  language: AppLanguage;
  onSelectDay: (dayNumber: number) => void;
  formatDayLabel: (dayNumber: number) => string;
}

function formatCompactDateParts(
  dateKey: string | undefined,
  dayNumber: number,
  isEn: boolean
): { weekday: string; dayNum: string; monthShort: string; ariaDate: string } {
  if (dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    const [yearStr, monthStr, dayStr] = dateKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (!Number.isNaN(utcDate.getTime())) {
      const weekdayId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      const weekdayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const w = (isEn ? weekdayEn : weekdayId)[utcDate.getUTCDay()];
      const m = (isEn ? monthsEn : monthsId)[month - 1] || '';
      return {
        weekday: w,
        dayNum: String(day),
        monthShort: m,
        ariaDate: `${w}, ${day} ${m}`,
      };
    }
  }

  return {
    weekday: isEn ? `Day ${dayNumber}` : `Hari ${dayNumber}`,
    dayNum: String(dayNumber),
    monthShort: '',
    ariaDate: isEn ? `Day ${dayNumber}` : `Hari ${dayNumber}`,
  };
}

function getCompactWorkoutName(item: WeeklyScheduleItemState, isEn: boolean): string {
  if (item.isDayOneAssessmentSlot) {
    return isEn ? 'Baseline Test' : 'Tes Awal';
  }
  if (item.isDaySeven) {
    return isEn ? 'Evaluation' : 'Evaluasi';
  }
  if (item.day.isRestDay) {
    return isEn ? 'Recovery' : 'Pemulihan';
  }
  // Remove leading prefixes like "Full Body A:" or "Upper Body -" while keeping meaningful focus
  const cleaned = item.displayTitle
    .replace(/\([^)]*\)/g, '')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s+/g, ' ')
    .trim();
  const segments = cleaned.split(/\s*[:\-–]\s*/).filter(Boolean);
  if (segments.length > 1) {
    const first = segments[0].trim();
    return first.length >= 4 && first.length <= 22 ? first : segments[1].trim();
  }
  return cleaned;
}

export const WeeklyScheduleSection: React.FC<WeeklyScheduleSectionProps> = ({
  title,
  weekLabel,
  completedDaysCount,
  totalDaysCount,
  items,
  language,
  onSelectDay,
  formatDayLabel,
}) => {
  const isEn = language === 'en';
  const [isViewAllOpen, setIsViewAllOpen] = useState(false);

  return (
    <section
      aria-label={title}
      data-testid="weekly-schedule-section"
      className="space-y-2 min-w-0 max-w-full"
    >
      {/* Header Row with View All toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <h2 className="text-sm sm:text-lg font-extrabold uppercase tracking-tight font-display text-[#111827] dark:text-[#F8FAFC]">
            {title}
          </h2>
          <p className="font-sans text-[11px] sm:text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
            {weekLabel} · {completedDaysCount}/{totalDaysCount}{' '}
            {isEn ? 'done' : 'selesai'}
          </p>
        </div>

        <button
          type="button"
          data-testid="weekly-schedule-view-all-btn"
          aria-expanded={isViewAllOpen}
          onClick={() => setIsViewAllOpen((prev) => !prev)}
          className="font-sans inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] hover:bg-[#F4F8FE] dark:hover:bg-[#162747] hover:border-[#2563EB]/45 dark:hover:border-[#3B82F6]/50 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] transition cursor-pointer shrink-0"
        >
          <span>
            {isViewAllOpen
              ? isEn
                ? 'Compact View'
                : 'Ringkas'
              : isEn
              ? 'View All'
              : 'Lihat Semua'}
          </span>
          {isViewAllOpen ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>
      </div>

      {/* DEFAULT COMPACT HORIZONTAL 7-DAY SCHEDULE */}
      {!isViewAllOpen && (
        <div className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] p-2 sm:p-2.5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06),0_10px_24px_-16px_rgba(2,6,23,0.7)] min-w-0 max-w-full overflow-hidden">
          <div
            data-testid="weekly-schedule-horizontal-track"
            className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 snap-x snap-mandatory lg:grid lg:grid-cols-7 lg:overflow-x-visible lg:pb-0 lg:snap-none"
          >
            {items.map((item) => {
              const {
                day,
                dateKey,
                displayTitle,
                isSelected,
                isTodaySlot,
                isPastSlotInCycle,
                isDone,
                isDoneToday,
                isDaySeven,
              } = item;

              const dateParts = formatCompactDateParts(dateKey, day.dayNumber, isEn);
              const shortWorkout = getCompactWorkoutName(item, isEn);

              const shortStatusText = isDone
                ? isTodaySlot && isDoneToday
                  ? isEn
                    ? 'Done'
                    : 'Selesai'
                  : isEn
                  ? 'Done'
                  : 'Selesai'
                : day.isRestDay
                ? isEn
                  ? 'Rest'
                  : 'Istirahat'
                : isTodaySlot
                ? isEn
                  ? 'Today'
                  : 'Hari Ini'
                : isPastSlotInCycle
                ? isEn
                  ? 'Missed'
                  : 'Terlewat'
                : isEn
                ? 'Upcoming'
                : 'Mendatang';

              const cardSurfaceClass = isTodaySlot
                ? 'bg-[#EFF6FF] dark:bg-[#142A54] border-[#2563EB] dark:border-[#3B82F6] ring-1 ring-[#2563EB]/20 dark:ring-[#3B82F6]/30 shadow-[0_2px_8px_-4px_rgba(37,99,235,0.28)]'
                : isSelected
                ? 'bg-[#F4F8FE] dark:bg-[#132445] border-[#2563EB]/65 dark:border-[#60A5FA]/65'
                : isDone
                ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-300/90 dark:border-emerald-700/65 hover:border-emerald-400 dark:hover:border-emerald-600'
                : day.isRestDay
                ? 'bg-[#F5F7FA] dark:bg-[#0D1629] border-[#DCE3ED] dark:border-[#213557] hover:border-[#C8D3E2] dark:hover:border-[#2E4873]'
                : 'bg-white dark:bg-[#0F1A30] border-[#DCE3ED] dark:border-[#243B61] hover:border-[#B2C2D8] dark:hover:border-[#385585]';

              const weekdayTextClass = isTodaySlot
                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                : isDone
                ? 'text-emerald-700 dark:text-emerald-400'
                : day.isRestDay
                ? 'text-[#64748B] dark:text-[#8FA2BE]'
                : 'text-[#64748B] dark:text-[#8FA2BE]';

              const dayNumClass = isTodaySlot
                ? 'text-[#1D4ED8] dark:text-[#F8FAFC]'
                : isDone
                ? 'text-emerald-900 dark:text-emerald-100'
                : day.isRestDay
                ? 'text-[#475569] dark:text-[#9FB2CE]'
                : 'text-[#111827] dark:text-[#F8FAFC]';

              const statusColorClass = isDone
                ? 'text-emerald-700 dark:text-emerald-400'
                : isTodaySlot
                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                : day.isRestDay
                ? 'text-[#64748B] dark:text-[#8FA2BE]'
                : isPastSlotInCycle
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-[#64748B] dark:text-[#8FA2BE]';

              const workoutTextClass = isTodaySlot
                ? 'text-[#1E3A8A] dark:text-[#E2EAF6]'
                : isDone
                ? 'text-[#065F46] dark:text-emerald-100'
                : day.isRestDay
                ? 'text-[#64748B] dark:text-[#8FA2BE]'
                : 'text-[#334155] dark:text-[#CBD5E1]';

              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => onSelectDay(day.dayNumber)}
                  data-testid={`weekly-schedule-day-${day.dayNumber}`}
                  data-day-status={
                    isDone
                      ? 'completed'
                      : day.isRestDay
                      ? 'rest'
                      : isTodaySlot
                      ? 'today'
                      : isPastSlotInCycle
                      ? 'missed'
                      : 'upcoming'
                  }
                  aria-expanded={item.isDetailExpanded}
                  aria-label={`${dateParts.ariaDate} — ${displayTitle} — ${shortStatusText}`}
                  title={displayTitle}
                  className={`w-[88px] min-w-[88px] shrink-0 snap-start lg:w-auto lg:min-w-0 min-h-[82px] sm:min-h-[88px] p-2 rounded-xl border text-left flex flex-col justify-between gap-1 transition cursor-pointer touch-manipulation ${cardSurfaceClass}`}
                >
                  {/* Top Row: Weekday + Status Icon */}
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`font-sans text-[11px] font-semibold uppercase tracking-wide leading-none ${weekdayTextClass}`}
                    >
                      {dateParts.weekday}
                    </span>
                    <span className="shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : day.isRestDay ? (
                        <Moon className="w-3.5 h-3.5 text-[#94A3B8] dark:text-[#6B82A6]" />
                      ) : isTodaySlot ? (
                        isDaySeven ? (
                          <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="block w-2.5 h-2.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA] ring-2 ring-[#2563EB]/25 dark:ring-[#60A5FA]/30"
                          />
                        )
                      ) : isPastSlotInCycle ? (
                        <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Circle className="w-3 h-3 text-[#CBD5E1] dark:text-[#385585]" />
                      )}
                    </span>
                  </div>

                  {/* Middle: Date + Short Workout Label */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`font-display font-bold text-lg sm:text-xl leading-none tabular-nums ${dayNumClass}`}
                      >
                        {dateParts.dayNum}
                      </span>
                      {dateParts.monthShort && (
                        <span className="font-sans text-[10px] font-medium text-[#64748B] dark:text-[#8FA2BE] leading-none">
                          {dateParts.monthShort}
                        </span>
                      )}
                    </div>
                    <p
                      className={`font-sans text-[11px] font-semibold leading-tight line-clamp-2 break-words ${workoutTextClass}`}
                    >
                      {shortWorkout}
                    </p>
                  </div>

                  {/* Bottom: Concise Status Text */}
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <span
                      className={`font-sans text-[10px] font-semibold leading-none whitespace-nowrap ${statusColorClass}`}
                    >
                      {shortStatusText}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* EXPANDED FULL DETAILED SCHEDULE LIST (Triggered by View All) */}
      {isViewAllOpen && (
        <div
          data-testid="weekly-schedule-full-list"
          className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] divide-y divide-[#D2DCE9] dark:divide-[#243B61] overflow-hidden shadow-xs dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]"
        >
          {items.map((item) => {
            const {
              day,
              dateKey,
              displayTitle,
              isSelected,
              isTodaySlot,
              isPastSlotInCycle,
              isDone,
              isDoneToday,
              isDaySeven,
              isDetailExpanded,
              estimatedMinutes,
            } = item;

            const dateParts = formatCompactDateParts(dateKey, day.dayNumber, isEn);

            const statusText = isDone
              ? isTodaySlot && isDoneToday
                ? isEn
                  ? 'Done Today'
                  : 'Selesai Hari Ini'
                : isEn
                ? 'Completed'
                : 'Selesai'
              : day.isRestDay
              ? isEn
                ? 'Rest Day'
                : 'Istirahat'
              : isTodaySlot
              ? isEn
                ? 'Today'
                : 'Hari Ini'
              : isPastSlotInCycle
              ? isEn
                ? 'Missed'
                : 'Terlewat'
              : isEn
              ? 'Upcoming'
              : 'Mendatang';

            const rowSurfaceClass = isSelected
              ? 'bg-[#EAF1FB]/75 dark:bg-[#163063]/65'
              : isTodaySlot
              ? 'bg-[#F4F8FE] dark:bg-[#132445]/75 hover:bg-[#EAF1FB]/60 dark:hover:bg-[#163063]/55'
              : day.isRestDay
              ? 'bg-[#F8FAFC] dark:bg-[#0D1629] hover:bg-[#F1F5F9] dark:hover:bg-[#13203B]'
              : 'bg-white dark:bg-[#111D35] hover:bg-[#F8FAFC] dark:hover:bg-[#152340]';

            const badgeSurfaceClass = isDone
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/50'
              : isTodaySlot || isSelected
              ? 'bg-[#2563EB] text-white border-[#2563EB]'
              : day.isRestDay
              ? 'bg-[#E2E8F0]/70 dark:bg-[#182846] text-[#64748B] dark:text-[#9FB2CE] border-transparent'
              : 'bg-[#F1F5F9] dark:bg-[#152340] text-[#1E293B] dark:text-[#E2EAF6] border-transparent';

            const statusColorClass = isDone
              ? 'text-emerald-700 dark:text-emerald-400'
              : isTodaySlot || isSelected
              ? 'text-[#2563EB] dark:text-[#60A5FA]'
              : day.isRestDay
              ? 'text-[#64748B] dark:text-[#8FA2BE]'
              : isPastSlotInCycle
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-[#64748B] dark:text-[#8FA2BE]';

            return (
              <button
                key={day.dayNumber}
                type="button"
                onClick={() => onSelectDay(day.dayNumber)}
                data-testid={`weekly-schedule-day-${day.dayNumber}`}
                aria-expanded={isDetailExpanded}
                className={`w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 transition cursor-pointer touch-manipulation ${rowSurfaceClass}`}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                  <span
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 text-xs font-bold tabular-nums ${badgeSurfaceClass}`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : day.isRestDay ? (
                      <Moon className="w-4 h-4" />
                    ) : isDaySeven ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      `${isEn ? 'D' : 'H'}${day.dayNumber}`
                    )}
                  </span>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold font-sans">
                      <span
                        className={
                          isTodaySlot || isSelected
                            ? 'text-[#2563EB] dark:text-[#60A5FA]'
                            : 'text-[#64748B] dark:text-[#8FA2BE]'
                        }
                      >
                        {formatDayLabel(day.dayNumber)}
                        {dateKey ? ` · ${dateParts.ariaDate}` : ''}
                      </span>
                      {isTodaySlot && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">
                            ·
                          </span>
                          <span className="text-[#2563EB] dark:text-[#60A5FA]">
                            {isEn ? 'Today' : 'Hari Ini'}
                          </span>
                        </>
                      )}
                      {!day.isRestDay && !item.isDayOneAssessmentSlot && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">
                            ·
                          </span>
                          <span className="font-medium text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                            {day.exercises.length} {isEn ? 'exercises' : 'gerakan'} · ~{estimatedMinutes}{' '}
                            {isEn ? 'min' : 'mnt'}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Full workout name — never truncated */}
                    <p className="text-sm sm:text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-snug break-words">
                      {displayTitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-2">
                  <span className={`font-sans text-xs font-semibold whitespace-nowrap ${statusColorClass}`}>
                    {statusText}
                  </span>
                  {isDetailExpanded ? (
                    <ChevronDown className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] dark:text-[#6B82A6]" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
