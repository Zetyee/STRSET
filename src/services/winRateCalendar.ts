import { AppLanguage, UserProfile, WorkoutProgram } from '../types';
import {
  calculateWinRateSummary,
  DailyWinRateEntry,
  WorkoutDailyEntry,
} from './winRateEngine';
import { resolveMembershipStatus } from './membershipService';
import {
  getProgramStartDateKey,
  getScheduledProgramDayForDate,
} from './storageService';
import {
  extractDateFromKey,
  getLocalDateString,
  resolveLocalDateString,
} from './dateService';

export type WinRateCalendarDayStatus =
  | 'completed'
  | 'partial'
  | 'missed'
  | 'rest_day'
  | 'scheduled'
  | 'no_schedule';

export interface WinRateCalendarDayCell {
  dateKey: string;
  day: number;
  status: WinRateCalendarDayStatus;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isRestDay: boolean;
  scheduledDayNumber: number | null;
  scheduledTitle: string | null;
  workoutEntries: WorkoutDailyEntry[];
  workoutPercent: number | null;
  dailyBreakdown: DailyWinRateEntry | null;
  hasMealLog: boolean;
  hasHydrationLog: boolean;
  hasAnyActivity: boolean;
}

export interface WinRateCalendarMonthSummary {
  completedCount: number;
  partialCount: number;
  missedCount: number;
  restDaysCount: number;
  scheduledCount: number;
}

export interface WinRateCalendarMonthData {
  isLocked: boolean;
  year: number;
  monthIndex: number; // 0-indexed
  todayDateKey: string;
  programStartDate: string | null;
  days: WinRateCalendarDayCell[];
  summary: WinRateCalendarMonthSummary;
  overallAllTimeScore: number | null;
}

const getDaysInMonthLocal = (year: number, monthIndex: number): number =>
  new Date(year, monthIndex + 1, 0).getDate();

const formatLocalDateKey = (year: number, monthIndex: number, day: number): string =>
  `${String(year)}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/**
 * Pure, single-source-of-truth monthly calendar builder for Win Rate history.
 *
 * Security & entitlement guarantee:
 * - Resolves Premium entitlement strictly using `resolveMembershipStatus(user, nowMs)`.
 * - Returns `isLocked: true` with an empty `days: []` array for Free users so historical
 *   per-day records are never exposed to non-Premium accounts at the data layer.
 *
 * Data consistency guarantee:
 * - Reads daily scores directly from `calculateWinRateSummary(user, activeProgram, 'all', ...)`
 *   so daily calendar entries always match the authoritative Win Rate engine.
 * - Counts ONLY confirmed records in `user.completedWorkouts` (never unsaved/draft sessions).
 * - Never classifies rest days or future/ongoing scheduled days as missed/failed.
 */
export function buildWinRateCalendarMonth(params: {
  user: UserProfile;
  activeProgram: WorkoutProgram;
  year: number;
  monthIndex: number;
  todayDateKey?: string;
  language?: AppLanguage;
  nowMs?: number;
}): WinRateCalendarMonthData {
  const {
    user,
    activeProgram,
    year,
    monthIndex,
    language = 'id',
    nowMs,
  } = params;

  const todayDateKey =
    resolveLocalDateString(params.todayDateKey) || getLocalDateString();

  const membershipStatus = resolveMembershipStatus(user, nowMs);
  if (!membershipStatus.isPremiumActive) {
    return {
      isLocked: true,
      year,
      monthIndex,
      todayDateKey,
      programStartDate: null,
      days: [],
      summary: {
        completedCount: 0,
        partialCount: 0,
        missedCount: 0,
        restDaysCount: 0,
        scheduledCount: 0,
      },
      overallAllTimeScore: null,
    };
  }

  // Pull full historical daily evaluations from the single authoritative Win Rate engine
  const allTimeSummary = calculateWinRateSummary(
    user,
    activeProgram,
    'all',
    language,
    todayDateKey
  );

  const breakdownByDate = new Map<string, DailyWinRateEntry>();
  for (const entry of allTimeSummary.dailyBreakdowns) {
    breakdownByDate.set(entry.date, entry);
  }

  const workoutEntriesByDate = new Map<string, WorkoutDailyEntry[]>();
  for (const wEntry of allTimeSummary.workout.dailyEntries) {
    const existing = workoutEntriesByDate.get(wEntry.date) || [];
    existing.push(wEntry);
    workoutEntriesByDate.set(wEntry.date, existing);
  }

  // Explicit rest-day dates recorded in completedWorkouts (never treated as failures)
  const explicitRestDates = new Set<string>();
  for (const [key, rec] of Object.entries(user.completedWorkouts || {})) {
    if (!rec) continue;
    const dStr =
      resolveLocalDateString(rec.completedDate) ||
      extractDateFromKey(key) ||
      resolveLocalDateString(rec.completedAt);
    if (!dStr) continue;
    const dayMeta = activeProgram.schedule.find((d) => d.dayNumber === rec.dayNumber);
    if ((rec as { isRestDay?: boolean }).isRestDay || dayMeta?.isRestDay) {
      explicitRestDates.add(dStr);
    }
  }

  const programStartDate = getProgramStartDateKey(
    user,
    activeProgram.id,
    todayDateKey
  );
  const totalDays = getDaysInMonthLocal(year, monthIndex);
  const hasProgramSchedule = activeProgram.schedule.length > 0;

  const days: WinRateCalendarDayCell[] = [];
  let completedCount = 0;
  let partialCount = 0;
  let missedCount = 0;
  let restDaysCount = 0;
  let scheduledCount = 0;

  for (let day = 1; day <= totalDays; day += 1) {
    const dateKey = formatLocalDateKey(year, monthIndex, day);
    const isToday = dateKey === todayDateKey;
    const isPast = dateKey < todayDateKey;
    const isFuture = dateKey > todayDateKey;

    const workoutEntries = workoutEntriesByDate.get(dateKey) || [];
    const hasWorkout = workoutEntries.length > 0;
    const dailyBreakdown = breakdownByDate.get(dateKey) || null;

    const mealLog = user.mealLogs?.[dateKey];
    const hasMealLog = Boolean(
      mealLog &&
        Array.isArray(mealLog.items) &&
        mealLog.items.some((item) => !item.isWaterHydration && item.foodKey !== 'air_putih')
    );

    const lastWaterDate = resolveLocalDateString(user.lastWaterDate);
    const hasHydrationLog = Boolean(
      (user.hydrationLogs?.[dateKey] ?? 0) > 0 ||
        (dateKey === lastWaterDate && (user.waterIntakeTodayMl || 0) > 0) ||
        (mealLog?.totalWaterFromDrinksMl || 0) > 0
    );

    const isBeforeStart = dateKey < programStartDate;
    const scheduledInfo =
      hasProgramSchedule && !isBeforeStart
        ? getScheduledProgramDayForDate(activeProgram, user, dateKey)
        : null;

    const isScheduledRestDay = Boolean(scheduledInfo?.isRestDay);
    const isExplicitRest = explicitRestDates.has(dateKey);

    let status: WinRateCalendarDayStatus;
    let workoutPercent: number | null = null;

    if (hasWorkout) {
      workoutPercent =
        dailyBreakdown?.workoutScore !== null && dailyBreakdown?.workoutScore !== undefined
          ? dailyBreakdown.workoutScore
          : Math.round(
              (workoutEntries.reduce((sum, e) => sum + e.percent, 0) /
                workoutEntries.length) *
                100
            ) / 100;

      if (workoutPercent >= 100) {
        status = 'completed';
        completedCount += 1;
      } else {
        status = 'partial';
        partialCount += 1;
      }
    } else if (isExplicitRest || isScheduledRestDay) {
      status = 'rest_day';
      restDaysCount += 1;
    } else if (isBeforeStart || !scheduledInfo) {
      status = 'no_schedule';
    } else if (isPast) {
      status = 'missed';
      missedCount += 1;
    } else {
      status = 'scheduled';
      scheduledCount += 1;
    }

    const scheduledTitle =
      hasWorkout && workoutEntries[0]?.title
        ? workoutEntries[0].title
        : scheduledInfo?.scheduledDay?.title || null;

    const scheduledDayNumber =
      hasWorkout && workoutEntries[0]?.dayNumber
        ? workoutEntries[0].dayNumber
        : scheduledInfo?.scheduledDay?.dayNumber || null;

    days.push({
      dateKey,
      day,
      status,
      isToday,
      isPast,
      isFuture,
      isRestDay: status === 'rest_day',
      scheduledDayNumber,
      scheduledTitle,
      workoutEntries,
      workoutPercent,
      dailyBreakdown,
      hasMealLog,
      hasHydrationLog,
      hasAnyActivity: hasWorkout || hasMealLog || hasHydrationLog,
    });
  }

  return {
    isLocked: false,
    year,
    monthIndex,
    todayDateKey,
    programStartDate,
    days,
    summary: {
      completedCount,
      partialCount,
      missedCount,
      restDaysCount,
      scheduledCount,
    },
    overallAllTimeScore: allTimeSummary.overallScore,
  };
}
