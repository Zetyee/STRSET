import {
  UserProfile,
  UserAssessment,
  FitnessAssessmentSession,
  FitnessTestRecord,
  ThemeMode,
  AppLanguage,
  ExercisePerformanceLog,
  BodyCompositionEntry,
  AssessmentAccessState,
  WorkoutProgram,
  WorkoutDay,
  DumbbellExerciseRecord,
  WeeklyEvaluationRecord,
  DifficultyRating,
  WorkoutSplitType,
  LoggedFoodItem,
  DailyMealLog,
  TextSize,
  MembershipTier,
  MembershipHistoryEntry,
  SubscriptionStatus,
  SubscriptionBillingCycle,
  AdaptiveProgramProposal,
  DumbbellLoadType,
  ProgramSnapshotRecord,
  SpecificEquipment,
  UserEquipmentInventory,
  MuscleGrowthStrategy,
  PhysicalGoalHistoryEntry,
  CustomWorkoutScheduleConfig,
  PendingGoalProgramAdjustment,
  WorkoutDuration,
} from '../types';
import {
  matchWorkoutProgram,
  getProgramById,
  adaptProgramToUser,
  sanitizeWorkoutDayToCapabilities,
} from './programEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import {
  ensureInitialBaselineSnapshot,
  recordCapabilityHistoryEntry,
  resolveCapabilityMapping,
  sortAndDeduplicatePerformanceLogs,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { inventoryToAssessmentPatch } from './equipmentAdaptationService';
import {
  getLocalDateString,
  extractDateFromKey,
  resolveLocalDateString,
  shiftLocalDate,
  diffCalendarDays,
} from './dateService';
import {
  activateOrExtendPremiumProfile,
  expirePremiumProfileIfNeeded,
  getSynchronizedNowMs,
  resolveMembershipStatus,
  ResolvedMembershipStatus,
  setPremiumAccessEnabledOnProfile,
  SetPremiumAccessResult,
} from './membershipService';
import {
  buildPendingGoalProgramAdjustment,
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  normalizePhysicalGoal,
  recommendWorkoutProgramForUser,
  resolveActivePhysicalGoal,
} from './physicalGoalService';

export {
  getLocalDateString,
  extractDateFromKey,
  resolveLocalDateString,
  shiftLocalDate,
  diffCalendarDays,
};

const STORAGE_KEY_CURRENT_USER = 'eazyfit_current_user_v1';
const STORAGE_KEY_USERS_DB = 'eazyfit_registered_users_v1';
const STORAGE_KEY_THEME = 'eazyfit_theme_preference_v1';
const STORAGE_KEY_PREMIUM_UNLOCKED = 'eazyfit_premium_unlocked_v1';
const STORAGE_KEY_ACTIVE_VIEW = 'eazyfit_active_view_v1';
const STORAGE_KEY_LANGUAGE = 'startset_language_v1';
const STORAGE_KEY_TEXT_SIZE = 'startset_text_size_preference_v1';
const STORAGE_KEY_MEMBERSHIP_TIER = 'startset_membership_tier_v1';
const STORAGE_KEY_SUBSCRIPTION_STATUS = 'startset_subscription_status_v1';
const STORAGE_KEY_FREE_TRIAL_PROMO = 'startset_free_trial_promo_active_v1';

export type UserSyncListener = (user: UserProfile) => void;
const syncListeners: UserSyncListener[] = [];

export function registerSyncListener(listener: UserSyncListener): () => void {
  syncListeners.push(listener);
  return () => {
    const idx = syncListeners.indexOf(listener);
    if (idx !== -1) syncListeners.splice(idx, 1);
  };
}

export function notifySyncListeners(user: UserProfile): void {
  for (const listener of syncListeners) {
    try {
      listener(user);
    } catch (e) {
      console.warn('StorageService sync listener error:', e);
    }
  }
}

// Module-level debounce tracker to prevent duplicate records from rapid multiple clicks
let lastCompletionTime = 0;
let lastCompletionSignature = '';

export interface ProgramProgressInfo {
  completedDayNumbers: number[];
  completedCount: number;
  totalWorkoutDays: number;
  totalScheduleDays: number;
  currentDayNumber: number;
  isAllCompleted: boolean;
  percent: number;
}


/**
 * Merges and deduplicates membership history entries chronologically (effectiveDate asc, effectiveAt asc).
 */
export function mergeMembershipHistories(
  listA?: MembershipHistoryEntry[],
  listB?: MembershipHistoryEntry[]
): MembershipHistoryEntry[] {
  const combined = [...(listA || []), ...(listB || [])].filter(
    (e): e is MembershipHistoryEntry =>
      Boolean(e && (e.tier === 'free' || e.tier === 'premium') && e.effectiveDate)
  );
  const bySignature = new Map<string, MembershipHistoryEntry>();
  for (const entry of combined) {
    const sig = `${entry.effectiveDate}|${entry.effectiveAt || ''}|${entry.tier}`;
    if (!bySignature.has(sig)) {
      bySignature.set(sig, entry);
    }
  }
  return Array.from(bySignature.values()).sort((a, b) => {
    const dateCmp = a.effectiveDate.localeCompare(b.effectiveDate);
    if (dateCmp !== 0) return dateCmp;
    return (a.effectiveAt || '').localeCompare(b.effectiveAt || '');
  });
}

/**
 * Records a plan transition on UserProfile without altering historical mealLogs, workouts, or hydration.
 * If the user had an established prior tier before membershipHistory existed, captures that genuine prior tier anchor first.
 */
export function recordMembershipTransition(
  user: UserProfile,
  nextTier: MembershipTier,
  nowIso: string = new Date().toISOString(),
  explicitSource?: MembershipHistoryEntry['source']
): void {
  const effectiveDate = resolveLocalDateString(nowIso) || getLocalDateString();
  const existing = mergeMembershipHistories(user.membershipHistory);

  const prevTier: MembershipTier | undefined =
    existing.length > 0
      ? existing[existing.length - 1].tier
      : user.membershipTier ||
        user.assessment?.selectedPlan ||
        (user.subscriptionStatus === 'premium_active' ||
        user.subscriptionStatus === 'premium_selected' ||
        user.subscriptionStatus === 'premium_pending_verification'
          ? 'premium'
          : user.subscriptionStatus === 'free_selected'
          ? 'free'
          : undefined);

  if (existing.length === 0 && prevTier) {
    const anchorCandidates = [
      resolveLocalDateString(user.selectedPlanAt),
      resolveLocalDateString(user.subscriptionVerifiedAt),
      resolveLocalDateString(user.programStartDate),
      resolveLocalDateString(user.createdAt),
    ].filter((d): d is string => Boolean(d));
    const anchorDate = anchorCandidates.length > 0 ? anchorCandidates.sort()[0] : effectiveDate;
    const anchorAt = user.selectedPlanAt || user.subscriptionVerifiedAt || user.createdAt || nowIso;

    if (prevTier !== nextTier || anchorDate < effectiveDate) {
      existing.push({
        id: `mh_anchor_${anchorDate}`,
        tier: prevTier,
        effectiveDate: anchorDate,
        effectiveAt: anchorAt,
        source: 'initial_plan',
      });
    }
  }

  const latest = existing.length > 0 ? existing[existing.length - 1] : undefined;
  if (latest && latest.effectiveDate === effectiveDate && latest.tier === nextTier) {
    user.membershipHistory = mergeMembershipHistories(existing);
    return;
  }

  const resolvedSource: MembershipHistoryEntry['source'] =
    explicitSource ||
    (prevTier && prevTier !== nextTier
      ? nextTier === 'premium'
        ? 'upgrade'
        : 'downgrade'
      : 'initial_plan');

  existing.push({
    id: `mh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    tier: nextTier,
    effectiveDate,
    effectiveAt: nowIso,
    source: resolvedSource,
  });

  user.membershipHistory = mergeMembershipHistories(existing);
}

/**
 * Calculates consecutive workout days from historical completed workouts.
 * Derives authoritatively from actual completed session dates, ensuring:
 * - Refreshing/viewing the page does NOT increment streak.
 * - Repeating workouts on the same day does NOT double-increment streak.
 * - Scheduled Rest Days (either explicit rest records or `options.program` rest days aligned to `programStartDate`)
 *   bridge/preserve the streak cleanly without incrementing (+1) or breaking (0).
 * - Missing a non-rest workout calendar day breaks streak to 0.
 */
export function calculateStreak(
  completedWorkouts: Record<string, any> | undefined,
  referenceDate: string | Date = new Date(),
  options?: {
    program?: WorkoutProgram;
    programStartDate?: string;
  }
): number {
  if (!completedWorkouts || Object.keys(completedWorkouts).length === 0) {
    return 0;
  }

  const todayStr =
    typeof referenceDate === 'string'
      ? resolveLocalDateString(referenceDate) || getLocalDateString()
      : getLocalDateString(referenceDate);

  const sortedSchedule =
    options?.program?.schedule && options.program.schedule.length > 0
      ? [...options.program.schedule].sort((a, b) => a.dayNumber - b.dayNumber)
      : null;

  const dayMetaByNumber = new Map<number, WorkoutDay>();
  if (sortedSchedule) {
    for (const d of sortedSchedule) {
      dayMetaByNumber.set(d.dayNumber, d);
    }
  }

  // Extract unique dates with valid completed workouts and explicit rest-day markers
  const activeDates = new Set<string>();
  const explicitRestDates = new Set<string>();

  for (const [key, record] of Object.entries(completedWorkouts)) {
    if (!record) continue;
    const dateStr =
      resolveLocalDateString(record.completedDate) ||
      extractDateFromKey(key) ||
      resolveLocalDateString(record.completedAt);
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;

    const mappedDay =
      typeof record.dayNumber === 'number' &&
      (!options?.program || !record.programId || record.programId === options.program.id)
        ? dayMetaByNumber.get(record.dayNumber)
        : undefined;
    if (record.isRestDay || mappedDay?.isRestDay) {
      explicitRestDates.add(dateStr);
      continue;
    }

    const hasExercises = Array.isArray(record.completedExercises) && record.completedExercises.length > 0;
    const hasWarmup = Boolean(record.warmupCompleted);
    const hasDuration = typeof record.durationMinutes === 'number' && record.durationMinutes > 0;
    const isDayValid = typeof record.dayNumber === 'number' && record.dayNumber > 0;

    if (!isDayValid || (!hasExercises && !hasWarmup && !hasDuration)) continue;

    activeDates.add(dateStr);
  }

  if (activeDates.size === 0) {
    return 0;
  }

  const startDateKey = options?.programStartDate
    ? resolveLocalDateString(options.programStartDate)
    : null;

  const isScheduledRestDay = (dateStr: string): boolean => {
    if (explicitRestDates.has(dateStr)) return true;
    if (!sortedSchedule || !startDateKey || sortedSchedule.length === 0) return false;
    const delta = diffCalendarDays(startDateKey, dateStr);
    if (delta < 0) return false;
    const slot = sortedSchedule[delta % sortedSchedule.length];
    return Boolean(slot?.isRestDay);
  };

  let streak = 0;
  let cursor = todayStr;

  if (activeDates.has(todayStr)) {
    streak = 1;
    cursor = shiftLocalDate(todayStr, -1);
  } else {
    // Today stays open until midnight; evaluate continuity ending at yesterday
    cursor = shiftLocalDate(todayStr, -1);
  }

  let steps = 0;
  while (steps < 3650) {
    steps += 1;
    if (activeDates.has(cursor)) {
      streak += 1;
      cursor = shiftLocalDate(cursor, -1);
      continue;
    }
    if (isScheduledRestDay(cursor)) {
      // Scheduled Rest Day preserves existing streak without incrementing +1
      cursor = shiftLocalDate(cursor, -1);
      continue;
    }
    break;
  }

  return streak;
}


/**
 * Checks if a specific program day has been completed in the program history (independent of date).
 * Scheduled rest days are never considered completed workouts.
 */
export function isDayCompletedInProgram(
  programId: string,
  dayNumber: number,
  completedWorkouts: Record<string, any> | undefined
): boolean {
  if (!completedWorkouts) return false;
  return Object.values(completedWorkouts).some((record) => {
    if (!record || record.isRestDay) return false;
    if (record.dayNumber !== dayNumber) return false;

    // Direct program match, or for Day 1: assessment session instance
    const isProgramMatch =
      record.programId === programId ||
      (dayNumber === 1 && (record.sessionInstanceId?.startsWith('assess') || record.notes?.includes('Assessment')));

    if (!isProgramMatch) return false;

    const hasExercises = Array.isArray(record.completedExercises) && record.completedExercises.length > 0;
    const hasWarmup = Boolean(record.warmupCompleted);
    const hasDuration = typeof record.durationMinutes === 'number' && record.durationMinutes > 0;

    return hasExercises || hasWarmup || hasDuration;
  });
}

/**
 * Identifies whether a completedWorkouts record is a one-time Fitness Assessment entry
 * rather than a regular split workout session.
 */
export function isAssessmentOnlyWorkoutRecord(record: any): boolean {
  if (!record) return false;
  return Boolean(
    record.isAssessmentOnly === true ||
      (record.dayNumber === 1 &&
        (record.sessionInstanceId?.startsWith('assess') ||
          (typeof record.notes === 'string' && record.notes.includes('Assessment'))))
  );
}

/**
 * Single source of truth determining whether a schedule day slot represents the one-time
 * Initial Assessment rather than a regular split workout.
 * - Week 1 (or before initial assessment is validated): Day 1 is the Initial Assessment slot.
 * - Week 2+ (once Initial Assessment is validated): Day 1 is a regular workout from the active split.
 */
export function isDayOneInitialAssessmentSlot(
  dayNumber: number,
  weekNumber: number,
  hasCompletedFitnessAssessment: boolean,
  isExplicitAssessmentDay?: boolean
): boolean {
  if (isExplicitAssessmentDay) return true;
  if (dayNumber !== 1) return false;
  if (!hasCompletedFitnessAssessment) return true;
  return weekNumber <= 1;
}

/**
 * Checks if a specific day was completed today in local date
 */
export function isDayCompletedToday(
  programId: string,
  dayNumber: number,
  completedWorkouts: Record<string, any> | undefined,
  todayDateStr?: string,
  options?: { excludeAssessmentOnly?: boolean }
): boolean {
  if (!completedWorkouts) return false;
  const todayKey = todayDateStr || getLocalDateString();
  const excludeAssessmentOnly = Boolean(options?.excludeAssessmentOnly);
  return Object.entries(completedWorkouts).some(([key, record]) => {
    if (!record || record.isRestDay || record.dayNumber !== dayNumber) return false;
    const isAssessmentRec = isAssessmentOnlyWorkoutRecord(record);
    if (excludeAssessmentOnly && isAssessmentRec) return false;
    const isProgramMatch =
      record.programId === programId ||
      (!excludeAssessmentOnly && dayNumber === 1 && isAssessmentRec);
    if (!isProgramMatch) return false;

    const dateStr =
      resolveLocalDateString(record.completedDate) ||
      extractDateFromKey(key) ||
      resolveLocalDateString(record.completedAt);
    return dateStr === todayKey;
  });
}

/**
 * Checks whether a specific day was completed within a given calendar window [cycleStartDate..cycleEndDate].
 */
export function isDayCompletedInCycleRange(
  programId: string,
  dayNumber: number,
  completedWorkouts: Record<string, any> | undefined,
  cycleStartDate: string,
  cycleEndDate: string,
  options?: { excludeAssessmentOnly?: boolean }
): boolean {
  if (!completedWorkouts) return false;
  const excludeAssessmentOnly = Boolean(options?.excludeAssessmentOnly);
  return Object.entries(completedWorkouts).some(([key, record]) => {
    if (!record || record.isRestDay || record.dayNumber !== dayNumber) return false;
    const isAssessmentRec = isAssessmentOnlyWorkoutRecord(record);
    if (excludeAssessmentOnly && isAssessmentRec) return false;
    const isProgramMatch =
      record.programId === programId ||
      (!excludeAssessmentOnly && dayNumber === 1 && isAssessmentRec);
    if (!isProgramMatch) return false;

    const hasExercises = Array.isArray(record.completedExercises) && record.completedExercises.length > 0;
    const hasWarmup = Boolean(record.warmupCompleted);
    const hasDuration = typeof record.durationMinutes === 'number' && record.durationMinutes > 0;
    if (!hasExercises && !hasWarmup && !hasDuration) return false;

    const dateStr =
      resolveLocalDateString(record.completedDate) ||
      extractDateFromKey(key) ||
      resolveLocalDateString(record.completedAt);
    if (!dateStr) return false;
    return dateStr >= cycleStartDate && dateStr <= cycleEndDate;
  });
}

/**
 * Resolves the canonical YYYY-MM-DD start anchor for calendar-aligned workout scheduling.
 */
export function getProgramStartDateKey(
  user: UserProfile | null | undefined,
  activeProgramId?: string,
  fallbackDateKey?: string
): string {
  const candidates: Array<string | null> = [];
  if (user?.programStartDate) {
    candidates.push(resolveLocalDateString(user.programStartDate));
  }
  if (user?.initialBaselineAssessment?.date) {
    candidates.push(resolveLocalDateString(user.initialBaselineAssessment.date));
  }
  if (user?.completedWorkouts) {
    const workoutDates: string[] = [];
    for (const [key, rec] of Object.entries(user.completedWorkouts)) {
      if (!rec) continue;
      if (activeProgramId && rec.programId && rec.programId !== activeProgramId && rec.dayNumber !== 1) continue;
      const d =
        resolveLocalDateString(rec.completedDate) ||
        extractDateFromKey(key) ||
        resolveLocalDateString(rec.completedAt);
      if (d) workoutDates.push(d);
    }
    if (workoutDates.length > 0) {
      workoutDates.sort();
      candidates.push(workoutDates[0]);
    }
  }
  if (user?.latestFitnessAssessment?.date) {
    candidates.push(resolveLocalDateString(user.latestFitnessAssessment.date));
  }
  if (user?.assessment?.completedAt) {
    candidates.push(resolveLocalDateString(user.assessment.completedAt));
  }
  if (user?.createdAt) {
    candidates.push(resolveLocalDateString(user.createdAt));
  }
  const found = candidates.find((c): c is string => Boolean(c));
  return found || fallbackDateKey || getLocalDateString();
}

export interface ScheduledProgramDayResult {
  scheduledDay: WorkoutDay;
  dayIndex: number;
  daysElapsed: number;
  cycleWeek: number;
  cycleStartDateKey: string;
  cycleEndDateKey: string;
  startDateKey: string;
  referenceDateKey: string;
  isRestDay: boolean;
  isCompletedOnDate: boolean;
}

/**
 * Resolves Today's Workout strictly by calendar day relative to `programStartDate`,
 * so missed yesterday workouts do not shift subsequent calendar days and
 * completed today sessions stay marked Completed Today until the next calendar midnight.
 */
export function getScheduledProgramDayForDate(
  program: WorkoutProgram | undefined,
  user: UserProfile | null | undefined,
  referenceDateRaw: string = getLocalDateString()
): ScheduledProgramDayResult {
  const referenceDateKey = resolveLocalDateString(referenceDateRaw) || getLocalDateString();
  const sortedSchedule =
    program?.schedule && program.schedule.length > 0
      ? [...program.schedule].sort((a, b) => a.dayNumber - b.dayNumber)
      : [
          {
            dayNumber: 1,
            title: 'Day 1',
            focus: 'Baseline',
            isRestDay: false,
            warmupMinutes: 5,
            cooldownMinutes: 5,
            exercises: [],
          } as WorkoutDay,
        ];

  const len = sortedSchedule.length;
  const startDateKey = getProgramStartDateKey(user, program?.id, referenceDateKey);
  const daysElapsed = Math.max(0, diffCalendarDays(startDateKey, referenceDateKey));
  const dayIndex = daysElapsed % len;
  const cycleWeek = Math.floor(daysElapsed / len) + 1;
  const cycleStartDateKey = shiftLocalDate(startDateKey, (cycleWeek - 1) * len);
  const cycleEndDateKey = shiftLocalDate(cycleStartDateKey, len - 1);
  const rawScheduledDay = sortedSchedule[dayIndex];
  const isRehabProgram =
    program?.id === 'posture_desk_relief' || program?.id === 'joint_safe_wellness';
  const scheduledDay = sanitizeWorkoutDayToCapabilities(
    rawScheduledDay,
    user || undefined,
    isRehabProgram
  );

  let isCompletedOnDate = false;
  if (program && user) {
    const excludeAssessmentForScheduledDay =
      scheduledDay.dayNumber === 1 &&
      !isDayOneInitialAssessmentSlot(
        scheduledDay.dayNumber,
        cycleWeek,
        hasValidatedDay1Assessment(user),
        scheduledDay.isAssessmentDay
      );
    isCompletedOnDate = isDayCompletedToday(
      program.id,
      scheduledDay.dayNumber,
      user.completedWorkouts,
      referenceDateKey,
      { excludeAssessmentOnly: excludeAssessmentForScheduledDay }
    );
    if (!isCompletedOnDate && scheduledDay.dayNumber === 1 && cycleWeek === 1 && user.latestFitnessAssessment) {
      const assessDate = resolveLocalDateString(user.latestFitnessAssessment.date);
      if (assessDate === referenceDateKey) {
        isCompletedOnDate = true;
      }
    }
    if (!isCompletedOnDate && scheduledDay.dayNumber === 7 && Array.isArray(user.weeklyEvaluations)) {
      isCompletedOnDate = user.weeklyEvaluations.some(
        (ev) =>
          ev.programId === program.id &&
          ev.status === 'submitted' &&
          resolveLocalDateString(ev.submittedAt) === referenceDateKey
      );
    }
  }

  return {
    scheduledDay,
    dayIndex,
    daysElapsed,
    cycleWeek,
    cycleStartDateKey,
    cycleEndDateKey,
    startDateKey,
    referenceDateKey,
    isRestDay: Boolean(scheduledDay.isRestDay),
    isCompletedOnDate,
  };
}

/**
 * Pure rollover state synchronizer for a calendar date change (`YYYY-MM-DD`).
 * Archives yesterday's water intake into `hydrationLogs`, resets today's water counter,
 * updates `lastActiveDate`, and recalculates schedule-aware `streakDays`.
 */
export function applyDateRolloverToUser(
  user: UserProfile,
  referenceDateRaw: string = getLocalDateString()
): { user: UserProfile; changed: boolean } {
  const todayKey = resolveLocalDateString(referenceDateRaw) || getLocalDateString();
  let changed = false;
  const nextUser: UserProfile = {
    ...user,
    hydrationLogs: user.hydrationLogs ? { ...user.hydrationLogs } : {},
  };

  // 1. Roll over hydration cleanly
  const prevWaterDate = resolveLocalDateString(nextUser.lastWaterDate);
  if (prevWaterDate && prevWaterDate !== todayKey) {
    if ((nextUser.waterIntakeTodayMl || 0) > 0) {
      nextUser.hydrationLogs![prevWaterDate] = Math.max(
        nextUser.hydrationLogs![prevWaterDate] || 0,
        nextUser.waterIntakeTodayMl || 0
      );
    }
    nextUser.waterIntakeTodayMl = nextUser.hydrationLogs![todayKey] || 0;
    nextUser.lastWaterDate = todayKey;
    changed = true;
  } else if (!prevWaterDate) {
    nextUser.lastWaterDate = todayKey;
    if ((nextUser.waterIntakeTodayMl || 0) === 0 && nextUser.hydrationLogs?.[todayKey]) {
      nextUser.waterIntakeTodayMl = nextUser.hydrationLogs[todayKey];
    }
    changed = true;
  }

  // 2. Ensure programStartDate anchor if user already completed assessment
  const baseProgram = nextUser.activeProgramId ? getProgramById(nextUser.activeProgramId) : undefined;
  let adaptedScheduleProgram: WorkoutProgram | undefined = baseProgram;
  if (baseProgram) {
    try {
      const effectiveUser = nextUser.appliedProgramEquipmentOverride
        ? {
            ...nextUser,
            assessment: nextUser.appliedProgramEquipmentOverride,
            equipmentInventory: undefined,
            equipmentUpdatedAt: undefined,
          }
        : nextUser;
      adaptedScheduleProgram = adaptProgramToUser(baseProgram, effectiveUser).adaptedProgram;
    } catch {
      adaptedScheduleProgram = baseProgram;
    }
  }

  const startDateKey = getProgramStartDateKey(nextUser, nextUser.activeProgramId, todayKey);
  if (nextUser.hasCompletedAssessment && !nextUser.programStartDate) {
    nextUser.programStartDate = startDateKey;
    changed = true;
  }

  // 3. Recompute schedule-aware streak as of new reference date
  const recalculatedStreak = calculateStreak(
    nextUser.completedWorkouts,
    todayKey,
    adaptedScheduleProgram
      ? { program: adaptedScheduleProgram, programStartDate: startDateKey }
      : undefined
  );
  if ((nextUser.streakDays ?? 0) !== recalculatedStreak) {
    nextUser.streakDays = recalculatedStreak;
    changed = true;
  }

  // 4. Synchronize lastActiveDate
  if (nextUser.lastActiveDate !== todayKey) {
    nextUser.lastActiveDate = todayKey;
    changed = true;
  }

  return { user: nextUser, changed };
}

/**
 * Determines the next incomplete workout day in the program schedule.
 * Respects program sequence:
 * - Day 1 completed -> Day 2 is next.
 * - Day 2 completed -> Day 3 is next.
 * - Resting does NOT reset progress to Day 1.
 * - Scheduled rest days are skipped in determining the next workout session.
 * - Repeating Day 1 does NOT skip or mess up sequence.
 * - Never returns a scheduled rest day as a pending workout session.
 */
export function getNextProgramDay(
  program: WorkoutProgram | undefined,
  completedWorkouts: Record<string, any> | undefined
): number {
  if (!program || !program.schedule || program.schedule.length === 0) return 1;

  const sortedSchedule = [...program.schedule].sort((a, b) => a.dayNumber - b.dayNumber);

  // Identify which non-rest workout days are truly completed
  const completedDays = new Set<number>();
  if (completedWorkouts) {
    for (const record of Object.values(completedWorkouts)) {
      if (!record || record.isRestDay) continue;

      const isProgramMatch =
        record.programId === program.id ||
        (record.dayNumber === 1 && (record.sessionInstanceId?.startsWith('assess') || record.notes?.includes('Assessment')));

      if (
        isProgramMatch &&
        typeof record.dayNumber === 'number' &&
        ((Array.isArray(record.completedExercises) && record.completedExercises.length > 0) ||
          record.warmupCompleted ||
          record.durationMinutes > 0)
      ) {
        completedDays.add(record.dayNumber);
      }
    }
  }

  // Find the first workout day (!isRestDay) in sequence that has not yet been completed
  const nextWorkoutDay = sortedSchedule.find((d) => !d.isRestDay && !completedDays.has(d.dayNumber));
  if (nextWorkoutDay) {
    return nextWorkoutDay.dayNumber;
  }

  // All non-rest workout days are completed!
  // Return the first workout day (ready for next round/cycle)
  const firstWorkoutDay = sortedSchedule.find((d) => !d.isRestDay);
  return firstWorkoutDay ? firstWorkoutDay.dayNumber : sortedSchedule[0].dayNumber;
}

/**
 * Returns comprehensive progress status for a program
 */
export function getProgramProgress(
  program: WorkoutProgram | undefined,
  completedWorkouts: Record<string, any> | undefined
): ProgramProgressInfo {
  if (!program || !program.schedule || program.schedule.length === 0) {
    return {
      completedDayNumbers: [],
      completedCount: 0,
      totalWorkoutDays: 0,
      totalScheduleDays: 0,
      currentDayNumber: 1,
      isAllCompleted: false,
      percent: 0,
    };
  }

  const workoutDays = program.schedule.filter((d) => !d.isRestDay);
  const totalWorkoutDays = workoutDays.length;
  const totalScheduleDays = program.schedule.length;

  const completedSet = new Set<number>();
  if (completedWorkouts) {
    for (const record of Object.values(completedWorkouts)) {
      if (!record || record.isRestDay) continue;

      const isProgramMatch =
        record.programId === program.id ||
        (record.dayNumber === 1 && (record.sessionInstanceId?.startsWith('assess') || record.notes?.includes('Assessment')));

      if (
        isProgramMatch &&
        typeof record.dayNumber === 'number' &&
        ((Array.isArray(record.completedExercises) && record.completedExercises.length > 0) ||
          record.warmupCompleted ||
          record.durationMinutes > 0)
      ) {
        // Only count if it corresponds to an actual non-rest workout day in this program
        if (workoutDays.some((d) => d.dayNumber === record.dayNumber)) {
          completedSet.add(record.dayNumber);
        }
      }
    }
  }

  const completedDayNumbers = Array.from(completedSet).sort((a, b) => a - b);
  const currentDayNumber = getNextProgramDay(program, completedWorkouts);
  const isAllCompleted = workoutDays.length > 0 && workoutDays.every((d) => completedSet.has(d.dayNumber));
  const percent = totalWorkoutDays > 0 ? Math.round((completedSet.size / totalWorkoutDays) * 100) : 0;

  return {
    completedDayNumbers,
    completedCount: completedSet.size,
    totalWorkoutDays,
    totalScheduleDays,
    currentDayNumber,
    isAllCompleted,
    percent: Math.min(100, percent),
  };
}

export interface WeekCompletionStatus {
  isComplete: boolean;
  completedCount: number;
  totalRequired: number;
  requiredDays: number[];
  completedDays: number[];
  missingDays: number[];
  percent: number;
}

/**
 * Single source of truth validating whether the user has truly completed & saved
 * a valid Day 1 Fitness Assessment (with actual recorded test/strength metrics),
 * rather than merely opening the modal or holding an incomplete draft.
 */
export function hasValidatedDay1Assessment(user?: UserProfile | null): boolean {
  if (!user) return false;

  const candidateSessions = [
    user.initialBaselineAssessment,
    user.latestFitnessAssessment,
    ...(Array.isArray(user.fitnessAssessmentHistory) ? user.fitnessAssessmentHistory : []),
  ].filter((s): s is FitnessAssessmentSession => Boolean(s));

  for (const session of candidateSessions) {
    const hasCompletedTest =
      Array.isArray(session.tests) &&
      session.tests.some(
        (t) =>
          t &&
          t.status === 'completed' &&
          ((typeof t.reps === 'number' && !Number.isNaN(t.reps) && t.reps >= 0) ||
            (typeof t.durationSeconds === 'number' &&
              !Number.isNaN(t.durationSeconds) &&
              t.durationSeconds >= 0) ||
            (typeof t.workingWeightKg === 'number' &&
              !Number.isNaN(t.workingWeightKg) &&
              t.workingWeightKg > 0))
      );

    const hasValidResistanceRecord =
      Array.isArray(session.dumbbellRecords) &&
      session.dumbbellRecords.some(
        (r) =>
          r &&
          typeof r.reps === 'number' &&
          !Number.isNaN(r.reps) &&
          r.reps > 0 &&
          (r.loadType === 'bodyweight' ||
            (typeof r.weightKg === 'number' && !Number.isNaN(r.weightKg) && r.weightKg > 0))
      );

    if (hasCompletedTest || hasValidResistanceRecord) {
      return true;
    }
  }

  return false;
}

export interface WeekCompletionOptions {
  cycleStartDate?: string;
  cycleEndDate?: string;
  user?: UserProfile | null;
  referenceDateKey?: string;
}

export interface EffectiveEvaluationWeek {
  weekNumber: number;
  cycleStartDate: string;
  cycleEndDate: string;
  cycleWeek: number;
  startDateKey: string;
}

export type WeeklyEvaluationLifecyclePhase = 'submitted' | 'not_yet_due' | 'available';

export interface WeeklyEvaluationLifecycle {
  phase: WeeklyEvaluationLifecyclePhase;
  evaluationWeek: number;
  cycleWeek: number;
  submittedEvaluation?: WeeklyEvaluationRecord;
  previousSubmittedEvaluation?: WeeklyEvaluationRecord;
  completionStatus: WeekCompletionStatus;
  nextEvaluationWeek: number;
  cycleStartDate: string;
  cycleEndDate: string;
  isCurrentCycleEvalSubmitted: boolean;
}

/**
 * Single source of truth for the active evaluation week and its calendar window.
 * Keeps WeeklyWorkoutEvaluationCard, Dashboard schedule cards, and submitWeeklyEvaluation
 * aligned across both calendar rollover (cycleWeek) and explicit evaluation advancement (currentProgramWeek).
 */
export function resolveEffectiveEvaluationWeek(
  program: WorkoutProgram | undefined,
  user: UserProfile | null | undefined,
  referenceDateRaw: string = getLocalDateString()
): EffectiveEvaluationWeek {
  const scheduled = getScheduledProgramDayForDate(program, user, referenceDateRaw);
  const storedWeek = user?.currentProgramWeek || 1;
  const weekNumber = Math.max(storedWeek, scheduled.cycleWeek);
  const len = program?.schedule && program.schedule.length > 0 ? program.schedule.length : 7;
  const cycleStartDate = shiftLocalDate(scheduled.startDateKey, (weekNumber - 1) * len);
  const cycleEndDate = shiftLocalDate(cycleStartDate, len - 1);

  return {
    weekNumber,
    cycleStartDate,
    cycleEndDate,
    cycleWeek: scheduled.cycleWeek,
    startDateKey: scheduled.startDateKey,
  };
}

/**
 * Resolves the authoritative Weekly Evaluation lifecycle state ('submitted' | 'not_yet_due' | 'available')
 * so submitted evaluations stay confirmed on screen and next-week evaluations never appear prematurely.
 */
export function resolveWeeklyEvaluationLifecycle(
  program: WorkoutProgram | undefined,
  user: UserProfile | null | undefined,
  referenceDateRaw: string = getLocalDateString()
): WeeklyEvaluationLifecycle {
  const scheduled = getScheduledProgramDayForDate(program, user, referenceDateRaw);
  const programId = program?.id || user?.activeProgramId || 'beginner_foundation';
  const len = program?.schedule && program.schedule.length > 0 ? program.schedule.length : 7;
  const hasAssessment = hasValidatedDay1Assessment(user);

  const submittedEvals = (user?.weeklyEvaluations || [])
    .filter((e) => e.programId === programId && e.status === 'submitted')
    .sort((a, b) => b.weekNumber - a.weekNumber);

  const currentCycleEval = submittedEvals.find((e) => e.weekNumber === scheduled.cycleWeek);
  const latestSubmittedEval = submittedEvals[0];

  const getCycleBounds = (weekNum: number) => {
    const start = shiftLocalDate(scheduled.startDateKey, (weekNum - 1) * len);
    const end = shiftLocalDate(start, len - 1);
    return { start, end };
  };

  if (latestSubmittedEval) {
    const lastW = latestSubmittedEval.weekNumber;
    const candidateNextWeek = Math.max(
      lastW + 1,
      user?.currentProgramWeek || 1,
      scheduled.cycleWeek
    );
    const nextBounds = getCycleBounds(candidateNextWeek);
    const nextStatus = isWeekFullyCompleted(
      program,
      user?.completedWorkouts,
      candidateNextWeek,
      hasAssessment,
      { cycleStartDate: nextBounds.start, cycleEndDate: nextBounds.end }
    );

    if (nextStatus.isComplete) {
      return {
        phase: 'available',
        evaluationWeek: candidateNextWeek,
        cycleWeek: scheduled.cycleWeek,
        previousSubmittedEvaluation: latestSubmittedEval,
        completionStatus: nextStatus,
        nextEvaluationWeek: candidateNextWeek,
        cycleStartDate: nextBounds.start,
        cycleEndDate: nextBounds.end,
        isCurrentCycleEvalSubmitted: Boolean(currentCycleEval),
      };
    }

    if (scheduled.cycleWeek <= lastW) {
      const submittedBounds = getCycleBounds(lastW);
      const submittedStatus = isWeekFullyCompleted(
        program,
        user?.completedWorkouts,
        lastW,
        hasAssessment,
        { cycleStartDate: submittedBounds.start, cycleEndDate: submittedBounds.end }
      );
      return {
        phase: 'submitted',
        evaluationWeek: lastW,
        cycleWeek: scheduled.cycleWeek,
        submittedEvaluation: latestSubmittedEval,
        previousSubmittedEvaluation: latestSubmittedEval,
        completionStatus: submittedStatus,
        nextEvaluationWeek: lastW + 1,
        cycleStartDate: submittedBounds.start,
        cycleEndDate: submittedBounds.end,
        isCurrentCycleEvalSubmitted: true,
      };
    }

    return {
      phase: 'not_yet_due',
      evaluationWeek: candidateNextWeek,
      cycleWeek: scheduled.cycleWeek,
      previousSubmittedEvaluation: latestSubmittedEval,
      completionStatus: nextStatus,
      nextEvaluationWeek: candidateNextWeek,
      cycleStartDate: nextBounds.start,
      cycleEndDate: nextBounds.end,
      isCurrentCycleEvalSubmitted: Boolean(currentCycleEval),
    };
  }

  const targetWeek = Math.max(user?.currentProgramWeek || 1, scheduled.cycleWeek);
  const targetBounds = getCycleBounds(targetWeek);
  const targetStatus = isWeekFullyCompleted(
    program,
    user?.completedWorkouts,
    targetWeek,
    hasAssessment,
    { cycleStartDate: targetBounds.start, cycleEndDate: targetBounds.end }
  );

  return {
    phase: targetStatus.isComplete ? 'available' : 'not_yet_due',
    evaluationWeek: targetWeek,
    cycleWeek: scheduled.cycleWeek,
    completionStatus: targetStatus,
    nextEvaluationWeek: targetWeek,
    cycleStartDate: targetBounds.start,
    cycleEndDate: targetBounds.end,
    isCurrentCycleEvalSubmitted: Boolean(currentCycleEval),
  };
}

/**
 * Validates whether all mandatory workout sessions for a given week of a program have been completed.
 * Strict rules:
 * - Uses actual schedule from program (does not assume 7 workout days; respects 2, 3, 4, 5 days).
 * - Rest days (isRestDay: true) are strictly excluded from mandatory completion requirements.
 * - Once Day 1 Fitness Assessment is validly completed & saved, Day 1 functions as the one-time
 *   initial assessment requirement across the program lifecycle (Week 1, Week 2, ...) and is NOT
 *   counted as a regular workout or required again in subsequent weeks.
 * - If Day 1 Assessment has NOT been validly completed, Day 1 remains an unmet requirement.
 * - Inspects actual completed workouts stored in completedWorkouts (not mere page visits or streak).
 * - Shares the exact same calendar cycle window & completion checks as schedule cards
 *   (isDayCompletedInCycleRange), while preserving explicit weekNumber matching for sequential multi-week logs.
 */
export function isWeekFullyCompleted(
  program: WorkoutProgram | undefined,
  completedWorkouts: Record<string, any> | undefined,
  weekNumber: number = 1,
  hasCompletedFitnessAssessment: boolean = false,
  options?: WeekCompletionOptions
): WeekCompletionStatus {
  if (!program || !program.schedule || program.schedule.length === 0) {
    return {
      isComplete: false,
      completedCount: 0,
      totalRequired: 0,
      requiredDays: [],
      completedDays: [],
      missingDays: [],
      percent: 0,
    };
  }

  let cycleStartDate = options?.cycleStartDate;
  let cycleEndDate = options?.cycleEndDate;
  if ((!cycleStartDate || !cycleEndDate) && options?.user) {
    const startKey = getProgramStartDateKey(
      options.user,
      program.id,
      options.referenceDateKey || getLocalDateString()
    );
    const len = program.schedule.length;
    cycleStartDate = shiftLocalDate(startKey, (weekNumber - 1) * len);
    cycleEndDate = shiftLocalDate(cycleStartDate, len - 1);
  }

  const isWeek1 = weekNumber <= 1;

  // Mandatory workout days:
  // - Rest days are always excluded.
  // - In Week 1, once Initial Assessment is completed & validated, Day 1 was the one-time Initial Assessment
  //   and is excluded so users are not asked to repeat Day 1 in Week 1.
  // - Starting Week 2+, Day 1 follows the user's active workout split and is a mandatory workout session
  //   (unless explicitly flagged isAssessmentDay on a special schedule fixture).
  const requiredDaysList = program.schedule
    .filter(
      (d) =>
        !d.isRestDay &&
        !(
          hasCompletedFitnessAssessment &&
          (d.isAssessmentDay || (isWeek1 && d.dayNumber === 1))
        )
    )
    .map((d) => d.dayNumber)
    .sort((a, b) => a - b);
  const totalRequired = requiredDaysList.length;

  const completedDayNumbersSet = new Set<number>();

  if (completedWorkouts) {
    for (const [key, record] of Object.entries(completedWorkouts)) {
      if (!record || record.isRestDay) continue;

      const isAssessmentOnlyRecord = isAssessmentOnlyWorkoutRecord(record);

      // In Week 2+, assessment-only records must NEVER satisfy Day 1's split workout session
      if (!isWeek1 && isAssessmentOnlyRecord) continue;

      // Never allow an unvalidated assessment-only record to satisfy Day 1
      if (isAssessmentOnlyRecord && !hasCompletedFitnessAssessment) continue;

      // Check program identity match (or Week 1 Day 1 assessment)
      const isProgramMatch =
        record.programId === program.id || (isWeek1 && isAssessmentOnlyRecord);

      if (!isProgramMatch) continue;

      // Strict completion validation: must have completed exercises, warmup, or logged duration
      const hasExercises = Array.isArray(record.completedExercises) && record.completedExercises.length > 0;
      const hasWarmup = Boolean(record.warmupCompleted);
      const hasDuration = typeof record.durationMinutes === 'number' && record.durationMinutes > 0;

      if (!hasExercises && !hasWarmup && !hasDuration) continue;
      if (!requiredDaysList.includes(record.dayNumber)) continue;

      const dateStr =
        resolveLocalDateString(record.completedDate) ||
        extractDateFromKey(key) ||
        resolveLocalDateString(record.completedAt);

      const matchesCycleRange = Boolean(
        cycleStartDate &&
          cycleEndDate &&
          dateStr &&
          dateStr >= cycleStartDate &&
          dateStr <= cycleEndDate
      );

      const hasExplicitWeek = typeof record.weekNumber === 'number';
      const matchesExplicitWeek = hasExplicitWeek
        ? record.weekNumber === weekNumber
        : weekNumber === 1 && (!cycleEndDate || !dateStr || dateStr <= cycleEndDate);

      if (matchesCycleRange || matchesExplicitWeek) {
        completedDayNumbersSet.add(record.dayNumber);
      }
    }
  }

  const completedDays = Array.from(completedDayNumbersSet).sort((a, b) => a - b);
  const missingDays = requiredDaysList.filter((d) => !completedDayNumbersSet.has(d)).sort((a, b) => a - b);
  const isComplete = totalRequired > 0 && missingDays.length === 0;
  const percent = totalRequired > 0 ? Math.round((completedDays.length / totalRequired) * 100) : 0;

  return {
    isComplete,
    completedCount: completedDays.length,
    totalRequired,
    requiredDays: requiredDaysList,
    completedDays,
    missingDays,
    percent: Math.min(100, percent),
  };
}

export const StorageService = {
  _simulateFailure: false,

  // Enable/disable storage failure simulation for testing (Scenario F)
  simulateSaveFailure(enable: boolean): void {
    this._simulateFailure = enable;
  },

  // Exported helpers attached to StorageService
  calculateStreak,
  isAssessmentOnlyWorkoutRecord,
  isDayOneInitialAssessmentSlot,
  isDayCompletedInProgram,
  isDayCompletedToday,
  isDayCompletedInCycleRange,
  getProgramStartDateKey,
  getScheduledProgramDayForDate,
  resolveEffectiveEvaluationWeek,
  resolveWeeklyEvaluationLifecycle,
  getNextProgramDay,
  getProgramProgress,
  hasValidatedDay1Assessment,
  isWeekFullyCompleted,
  getLocalDateString,
  shiftLocalDate,
  diffCalendarDays,
  applyDateRolloverToUser,
  registerSyncListener,

  resolveMembershipStatus(user?: UserProfile | null, nowMs?: number): ResolvedMembershipStatus {
    const activeUser = user !== undefined ? user : this.getCurrentUser();
    return resolveMembershipStatus(activeUser, nowMs);
  },

  checkAndApplyPremiumExpiration(options?: {
    user?: UserProfile | null;
    nowMs?: number;
    save?: boolean;
    skipSyncListener?: boolean;
  }): { user: UserProfile | null; expired: boolean; changed: boolean } {
    const targetUser = options?.user !== undefined ? options.user : this.getCurrentUser();
    if (!targetUser) {
      return { user: null, expired: false, changed: false };
    }
    const result = expirePremiumProfileIfNeeded(targetUser, options?.nowMs);
    if (result.changed && options?.save !== false) {
      this.saveCurrentUser(result.user, { skipSyncListener: options?.skipSyncListener });
    }
    return result;
  },

  syncUserForDateRollover(
    user: UserProfile,
    referenceDateKey: string = getLocalDateString(),
    options?: { save?: boolean; skipSyncListener?: boolean; nowMs?: number }
  ): { user: UserProfile; changed: boolean } {
    const result = applyDateRolloverToUser(user, referenceDateKey);
    const expiryResult = expirePremiumProfileIfNeeded(result.user, options?.nowMs);
    const combinedChanged = result.changed || expiryResult.changed;
    if (combinedChanged && options?.save !== false) {
      this.saveCurrentUser(expiryResult.user, { skipSyncListener: options?.skipSyncListener });
    }
    return { user: expiryResult.user, changed: combinedChanged };
  },
  // Single Source of Truth: Check if User has truly completed assessment
  hasCompletedAssessment(user: UserProfile | null): boolean {
    if (!user || !user.assessment) {
      return false;
    }
    const a = user.assessment;
    // Core fields must be answered
    const hasCore = Boolean(
      a.level &&
      a.equipment &&
      a.daysPerWeek &&
      a.preferredDuration
    );
    if (!hasCore) {
      return false;
    }
    // Must be explicitly marked completed and have a valid active program in catalog
    const isCompletedFlag = a.isCompleted === true || user.hasCompletedAssessment === true;
    const hasProgram = Boolean(user.activeProgramId && getProgramById(user.activeProgramId));
    const hasCompletionTimestamp = Boolean(a.completedAt || user.lastAssessmentRecordId);

    return Boolean(isCompletedFlag && hasProgram && hasCompletionTimestamp);
  },

  // Active View Persistence (home, dashboard, onboarding, plan_selection)
  getActiveView(): 'home' | 'dashboard' | 'onboarding' | 'plan_selection' {
    try {
      const val = localStorage.getItem(STORAGE_KEY_ACTIVE_VIEW);
      if (val === 'home' || val === 'dashboard' || val === 'onboarding' || val === 'plan_selection') {
        return val;
      }
      return 'home';
    } catch (e) {
      return 'home';
    }
  },

  setActiveView(view: 'home' | 'dashboard' | 'onboarding' | 'plan_selection'): void {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_VIEW, view);
    } catch (e) {}
  },

  // Assessment Access State Helper
  getUserAccessState(user: UserProfile | null): AssessmentAccessState {
    if (!user || !user.assessment) {
      return 'assessment_required';
    }
    // If the user already has a valid completed Day 1 assessment, an active program, and program_ready:
    if (user.onboardingAccessState === 'program_ready') {
      if (user.latestFitnessAssessment && user.activeProgramId) {
        return 'program_ready';
      }
    }
    // Backward compatibility for demo user or existing accounts with assessment and active program
    if (user.latestFitnessAssessment && user.activeProgramId && (!user.onboardingAccessState || user.onboardingAccessState === 'program_ready')) {
      return 'program_ready';
    }
    if (user.latestFitnessAssessment && user.onboardingAccessState === 'assessment_completed') {
      return 'assessment_completed';
    }
    if (user.onboardingAccessState === 'assessment_in_progress') {
      return 'assessment_in_progress';
    }
    return user.onboardingAccessState || 'assessment_required';
  },

  setAssessmentInProgress(draftState?: UserProfile['draftAssessmentState']): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    if (this.getUserAccessState(user) !== 'program_ready') {
      user.onboardingAccessState = 'assessment_in_progress';
      if (draftState) {
        user.draftAssessmentState = draftState;
      }
      this.saveCurrentUser(user);
    }
    return user;
  },

  saveAssessmentDraft(draftState: UserProfile['draftAssessmentState']): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    user.draftAssessmentState = draftState;
    if (this.getUserAccessState(user) !== 'program_ready') {
      user.onboardingAccessState = 'assessment_in_progress';
    }
    this.saveCurrentUser(user);
    return user;
  },

  getAssessmentDraft(): UserProfile['draftAssessmentState'] | undefined {
    const user = this.getCurrentUser();
    return user?.draftAssessmentState;
  },

  clearAssessmentDraft(): void {
    const user = this.getCurrentUser();
    if (user) {
      user.draftAssessmentState = undefined;
      user.draftAssessmentSession = undefined;
      this.saveCurrentUser(user);
    }
  },

  // Theme Preference
  getThemePreference(): ThemeMode {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
      return 'light'; // Default is light as requested
    } catch (e) {
      return 'light';
    }
  },

  setThemePreference(theme: ThemeMode): void {
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
      if (typeof document !== 'undefined') {
        if (theme === 'dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
      const currentUser = this.getCurrentUser();
      if (currentUser && currentUser.themePreference !== theme) {
        currentUser.themePreference = theme;
        this.saveCurrentUser(currentUser);
      }
    } catch (e) {
      console.error('Failed to save theme preference', e);
    }
  },

  // Language Preference (Default 'en' as requested)
  getLanguagePreference(): AppLanguage {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LANGUAGE);
      if (saved === 'en' || saved === 'id') {
        return saved;
      }
      return 'en';
    } catch (e) {
      return 'en';
    }
  },

  setLanguagePreference(lang: AppLanguage): void {
    try {
      localStorage.setItem(STORAGE_KEY_LANGUAGE, lang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
      }
      const currentUser = this.getCurrentUser();
      if (currentUser && currentUser.preferredLanguage !== lang) {
        currentUser.preferredLanguage = lang;
        this.saveCurrentUser(currentUser);
      }
    } catch (e) {
      console.error('Failed to save language preference', e);
    }
  },

  // Text Size Preference (Default 'medium')
  getTextSizePreference(): TextSize {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TEXT_SIZE);
      if (saved === 'small' || saved === 'medium' || saved === 'large') {
        return saved;
      }
      return 'medium'; // Default is medium as requested
    } catch (e) {
      return 'medium';
    }
  },

  setTextSizePreference(size: TextSize): void {
    try {
      localStorage.setItem(STORAGE_KEY_TEXT_SIZE, size);
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-text-size', size);
      }
      const currentUser = this.getCurrentUser();
      if (currentUser && currentUser.textSizePreference !== size) {
        currentUser.textSizePreference = size;
        this.saveCurrentUser(currentUser);
      }
    } catch (e) {
      console.error('Failed to save text size preference', e);
    }
  },

  // Check if current user is guest / not signed in with a permanent account
  isGuestUser(user: UserProfile | null): boolean {
    if (!user) return true;
    if (user.isGuest === true) return true;
    if (user.email === 'tamu@startset.app' || user.email === 'tamu@eazyfit.app') return true;
    const allUsers = this.getAllUsers();
    // If user id has usr_ prefix or guest and email is not registered in mock DB
    if (user.id.startsWith('usr_') && !allUsers[user.email.toLowerCase()]) return true;
    return false;
  },

  // Migrate guest data (assessment, workouts, streak) to newly authenticated/registered user account
  migrateGuestDataToUser(guestUser: UserProfile, targetUser: UserProfile): UserProfile {
    // Retain target's completed assessment if it exists, otherwise transfer guest's assessment
    const mergedAssessment = targetUser.assessment?.isCompleted
      ? targetUser.assessment
      : (guestUser.assessment || targetUser.assessment);

    // Merge completed workouts without duplicates
    const mergedWorkouts = {
      ...(targetUser.completedWorkouts || {}),
      ...(guestUser.completedWorkouts || {}),
    };

    // Merge exercise performance logs
    const mergedLogs: Record<string, ExercisePerformanceLog[]> = {
      ...(targetUser.exercisePerformanceLogs || {}),
    };
    if (guestUser.exercisePerformanceLogs) {
      for (const [exId, logs] of Object.entries(guestUser.exercisePerformanceLogs)) {
        mergedLogs[exId] = [...(mergedLogs[exId] || []), ...logs];
      }
    }

    // Merge body composition history without duplicates on date or ID
    const targetBodyHistory = targetUser.bodyCompositionHistory || [];
    const guestBodyHistory = guestUser.bodyCompositionHistory || [];
    const seenIds = new Set(targetBodyHistory.map((th) => th.id).filter(Boolean));
    const seenDates = new Set(targetBodyHistory.map((th) => th.date).filter(Boolean));
    const deduplicatedGuest = guestBodyHistory.filter((gh) => {
      if (gh.id && seenIds.has(gh.id)) return false;
      if (gh.date && seenDates.has(gh.date)) return false;
      if (gh.id) seenIds.add(gh.id);
      if (gh.date) seenDates.add(gh.date);
      return true;
    });
    const mergedBodyHistory = [...targetBodyHistory, ...deduplicatedGuest];

    const mergedUser: UserProfile = {
      ...targetUser,
      name: (targetUser.name && targetUser.name.trim()) ? targetUser.name : guestUser.name,
      username: targetUser.usernameNormalized || targetUser.username,
      usernameNormalized: targetUser.usernameNormalized || targetUser.username,
      updatedAt: targetUser.updatedAt,
      isGuest: false,
      assessment: mergedAssessment,
      hasCompletedAssessment: Boolean(
        mergedAssessment?.isCompleted || targetUser.hasCompletedAssessment || guestUser.hasCompletedAssessment
      ),
      activeProgramId: targetUser.activeProgramId || guestUser.activeProgramId,
      lastGeneratedProgramId: targetUser.lastGeneratedProgramId || guestUser.lastGeneratedProgramId,
      lastAssessmentRecordId: targetUser.lastAssessmentRecordId || guestUser.lastAssessmentRecordId,
      onboardingAccessState:
        targetUser.onboardingAccessState === 'program_ready'
          ? 'program_ready'
          : (guestUser.onboardingAccessState || targetUser.onboardingAccessState),
      completedWorkouts: mergedWorkouts,
      exercisePerformanceLogs: mergedLogs,
      latestFitnessAssessment: targetUser.latestFitnessAssessment || guestUser.latestFitnessAssessment,
      fitnessAssessmentHistory: [
        ...(targetUser.fitnessAssessmentHistory || []),
        ...(guestUser.fitnessAssessmentHistory || []),
      ],
      latestBodyComposition: targetUser.latestBodyComposition || guestUser.latestBodyComposition,
      bodyCompositionHistory: mergedBodyHistory,
      waterIntakeTodayMl: Math.max(targetUser.waterIntakeTodayMl || 0, guestUser.waterIntakeTodayMl || 0),
      hydrationLogs: (() => {
        const mergedHydration: Record<string, number> = {
          ...(guestUser.hydrationLogs || {}),
          ...(targetUser.hydrationLogs || {}),
        };
        for (const [d, ml] of Object.entries(guestUser.hydrationLogs || {})) {
          mergedHydration[d] = Math.max(mergedHydration[d] || 0, ml || 0);
        }
        if (guestUser.lastWaterDate && (guestUser.waterIntakeTodayMl || 0) > 0) {
          mergedHydration[guestUser.lastWaterDate] = Math.max(
            mergedHydration[guestUser.lastWaterDate] || 0,
            guestUser.waterIntakeTodayMl || 0
          );
        }
        if (targetUser.lastWaterDate && (targetUser.waterIntakeTodayMl || 0) > 0) {
          mergedHydration[targetUser.lastWaterDate] = Math.max(
            mergedHydration[targetUser.lastWaterDate] || 0,
            targetUser.waterIntakeTodayMl || 0
          );
        }
        return Object.keys(mergedHydration).length > 0 ? mergedHydration : undefined;
      })(),
      streakDays: Math.max(targetUser.streakDays || 0, guestUser.streakDays || 0, this.calculateStreak(mergedWorkouts, guestUser.lastActiveDate || getLocalDateString())),
      lastActiveDate: getLocalDateString(),
      preferredLanguage: targetUser.preferredLanguage || this.getLanguagePreference(),
      membershipTier: targetUser.membershipTier || guestUser.membershipTier || this.getMembershipTier(),
      subscriptionStatus: targetUser.subscriptionStatus || guestUser.subscriptionStatus || this.getSubscriptionStatus(),
      subscriptionBillingCycle: targetUser.subscriptionBillingCycle || guestUser.subscriptionBillingCycle,
      subscriptionPriceIdr: targetUser.subscriptionPriceIdr !== undefined ? targetUser.subscriptionPriceIdr : guestUser.subscriptionPriceIdr,
      subscriptionVerifiedAt: targetUser.subscriptionVerifiedAt || guestUser.subscriptionVerifiedAt,
      selectedPlanAt: targetUser.selectedPlanAt || guestUser.selectedPlanAt,
      premiumStartedAt: targetUser.premiumStartedAt || guestUser.premiumStartedAt,
      premiumExpiresAt: targetUser.premiumExpiresAt || guestUser.premiumExpiresAt,
      premiumExpiredAt: targetUser.premiumExpiredAt || guestUser.premiumExpiredAt,
      premiumAccessEnabled:
        targetUser.premiumAccessEnabled !== undefined
          ? targetUser.premiumAccessEnabled
          : guestUser.premiumAccessEnabled,
      premiumAccessUpdatedAt:
        targetUser.premiumAccessUpdatedAt || guestUser.premiumAccessUpdatedAt,
      membershipHistory: (() => {
        const merged = mergeMembershipHistories(targetUser.membershipHistory, guestUser.membershipHistory);
        return merged.length > 0 ? merged : undefined;
      })(),
      previousProgramIds: Array.from(
        new Set([...(targetUser.previousProgramIds || []), ...(guestUser.previousProgramIds || [])])
      ),
      weeklyEvaluations: [
        ...(targetUser.weeklyEvaluations || []),
        ...(guestUser.weeklyEvaluations || []).filter(
          (ge) => !(targetUser.weeklyEvaluations || []).some((te) => te.programId === ge.programId && te.weekNumber === ge.weekNumber)
        ),
      ],
      latestWeeklyEvaluation: targetUser.latestWeeklyEvaluation || guestUser.latestWeeklyEvaluation,
      currentProgramWeek: Math.max(targetUser.currentProgramWeek || 1, guestUser.currentProgramWeek || 1),
      draftWeeklyRating: targetUser.draftWeeklyRating !== undefined ? targetUser.draftWeeklyRating : guestUser.draftWeeklyRating,
      themePreference: targetUser.themePreference || guestUser.themePreference || this.getThemePreference(),
      textSizePreference: targetUser.textSizePreference || guestUser.textSizePreference || this.getTextSizePreference(),
      programStartDate:
        targetUser.programStartDate ||
        guestUser.programStartDate ||
        targetUser.initialBaselineAssessment?.date ||
        guestUser.initialBaselineAssessment?.date ||
        targetUser.createdAt,
      equipmentInventory: targetUser.equipmentInventory || guestUser.equipmentInventory,
      equipmentUpdatedAt: targetUser.equipmentUpdatedAt || guestUser.equipmentUpdatedAt,
      programAdaptationHistory: [
        ...(targetUser.programAdaptationHistory || []),
        ...(guestUser.programAdaptationHistory || []),
      ],
      appliedProgramEquipmentOverride:
        targetUser.appliedProgramEquipmentOverride || guestUser.appliedProgramEquipmentOverride,
      pendingEquipmentAdaptation:
        targetUser.pendingEquipmentAdaptation || guestUser.pendingEquipmentAdaptation,
      mealLogs: {
        ...(guestUser.mealLogs || {}),
        ...(targetUser.mealLogs || {}),
      },
      countryOfOrigin:
        targetUser.countryOfOrigin ??
        targetUser.assessment?.countryOfOrigin ??
        guestUser.countryOfOrigin ??
        guestUser.assessment?.countryOfOrigin ??
        '',
      halalPriority:
        targetUser.halalPriority ??
        targetUser.assessment?.halalPriority ??
        guestUser.halalPriority ??
        guestUser.assessment?.halalPriority,
      dietaryPreference:
        targetUser.dietaryPreference ??
        targetUser.assessment?.dietaryPreference ??
        guestUser.dietaryPreference ??
        guestUser.assessment?.dietaryPreference,
      foodAllergies:
        targetUser.foodAllergies ??
        targetUser.assessment?.foodAllergies ??
        guestUser.foodAllergies ??
        guestUser.assessment?.foodAllergies,
      dislikedFoods:
        targetUser.dislikedFoods ??
        targetUser.assessment?.dislikedFoods ??
        guestUser.dislikedFoods ??
        guestUser.assessment?.dislikedFoods,
      foodBudget:
        targetUser.foodBudget ??
        targetUser.assessment?.foodBudget ??
        guestUser.foodBudget ??
        guestUser.assessment?.foodBudget,
      dietaryPreferencesUpdatedAt:
        targetUser.dietaryPreferencesUpdatedAt || guestUser.dietaryPreferencesUpdatedAt,
    };

    return mergedUser;
  },

  // Get currently logged-in user
  getCurrentUser(): UserProfile | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY_CURRENT_USER);
      if (!data) return null;
      const user = JSON.parse(data) as UserProfile;
      // Normalization and backward compatibility
      if (user.latestFitnessAssessment && user.activeProgramId) {
        user.onboardingAccessState = user.onboardingAccessState || 'program_ready';
      } else {
        if (!user.latestFitnessAssessment) {
          if (user.onboardingAccessState === 'program_ready' || user.onboardingAccessState === 'assessment_completed') {
            user.onboardingAccessState = 'assessment_required';
          } else if (!user.onboardingAccessState) {
            user.onboardingAccessState = 'assessment_required';
          }
        }
      }
      // Synchronize streak deterministically from valid completed workout history if not already set
      if (user.streakDays === undefined && user.completedWorkouts) {
        user.streakDays = this.calculateStreak(user.completedWorkouts);
      }
      // Deduplicate bodyCompositionHistory if duplicates exist from previous sessions
      if (user.bodyCompositionHistory && Array.isArray(user.bodyCompositionHistory)) {
        const seenIds = new Set<string>();
        user.bodyCompositionHistory = user.bodyCompositionHistory.filter((item, index) => {
          const idKey = item.id || `bc-${index}`;
          if (seenIds.has(idKey)) return false;
          seenIds.add(idKey);
          return true;
        });
      }
      return user;
    } catch (e) {
      console.error('Failed to read current user from localStorage', e);
      return null;
    }
  },

  // Save or update user
  saveCurrentUser(user: UserProfile, options?: { skipSyncListener?: boolean }): boolean {
    if (this._simulateFailure) {
      console.warn('StorageService: Simulated save failure activated');
      return false;
    }

    let savedPrimary = false;
    try {
      ensureInitialBaselineSnapshot(user);
      localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(user));
      savedPrimary = true;
    } catch (e) {
      console.error('Failed to save current user to localStorage', e);
    }

    // Best-effort secondary local backup map (non-fatal on mobile 5MB QuotaExceededError)
    if (savedPrimary && user.email) {
      try {
        const users = this.getAllUsers();
        users[user.email.toLowerCase()] = user;
        localStorage.setItem(STORAGE_KEY_USERS_DB, JSON.stringify(users));
      } catch (e) {
        console.warn('Secondary local user cache update skipped (storage quota/restricted):', e);
      }
    }

    if (!options?.skipSyncListener) {
      notifySyncListeners(user);
    }
    return savedPrimary;
  },

  // Clear session (Logout)
  logout(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_CURRENT_USER);
    } catch (e) {}
  },

  // Get all registered users from mock DB
  getAllUsers(): Record<string, UserProfile> {
    try {
      const data = localStorage.getItem(STORAGE_KEY_USERS_DB);
      if (!data) return {};
      return JSON.parse(data);
    } catch (e) {
      return {};
    }
  },

  // Create or Login with demo/guest account
  loginDemoUser(): UserProfile {
    const demoUser: UserProfile = {
      id: 'demo-user-1',
      name: 'Teman StartSehat',
      email: 'demo@startset.app',
      createdAt: new Date().toISOString(),
      hasCompletedAssessment: true,
      assessment: {
        goal: 'muscle_building',
        level: 'beginner',
        equipment: 'bodyweight_only',
        specificEquipment: ['bodyweight', 'mat'],
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        hasPullUpBarAccess: false,
        isCompleted: true,
        completedAt: new Date().toISOString(),
        gender: 'male',
        age: 26,
        heightCm: 172,
        weightKg: 68,
        targetWeightKg: 65,
      },
      activeProgramId: 'beginner_foundation',
      completedWorkouts: {
        [`${getLocalDateString()}_day_1`]: {
          programId: 'beginner_foundation',
          dayNumber: 1,
          completedExercises: ['push_up', 'plank', 'bodyweight_squat'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment baseline Day 1 terverifikasi.',
          completedDate: getLocalDateString(),
          completedAt: new Date().toISOString(),
          sessionInstanceId: 'assess-demo-1',
        },
      },
      latestFitnessAssessment: {
        id: 'assess-demo-1',
        date: getLocalDateString(),
        entryType: 'guided_test',
        tests: [
          {
            id: 'push_up',
            name: 'Jumlah Push-up Bersih dalam 60 Detik',
            category: 'upper_body',
            movementVariation: 'Standard Push-up',
            reps: 18,
            difficultyRating: 3,
            status: 'completed',
            measuredDate: getLocalDateString(),
            notes: 'Teknik bersih dengan rentang gerak penuh memenuhi instruksi.',
          },
          {
            id: 'plank',
            name: 'Durasi Plank (Maksimal 60 Detik)',
            category: 'core',
            movementVariation: 'Forearm Plank',
            durationSeconds: 37,
            difficultyRating: 4,
            status: 'completed',
            measuredDate: getLocalDateString(),
            notes: 'Mencapai 37 detik dengan tulang belakang netral sebelum teknik goyah.',
          },
          {
            id: 'bodyweight_squat',
            name: 'Jumlah Bodyweight Squat Bersih dalam 60 Detik',
            category: 'lower_body',
            movementVariation: 'Bodyweight Air Squat',
            reps: 26,
            difficultyRating: 2,
            status: 'completed',
            measuredDate: getLocalDateString(),
            notes: 'Kedalaman paha konsisten sejajar lantai, tumit menapak.',
          },
        ],
        dumbbellRecords: [
          {
            id: 'db-demo-1',
            exerciseName: 'Dumbbell Goblet Squat',
            loadType: 'total_both',
            weightKg: 12,
            reps: 10,
            sets: 3,
            notes: 'Paha sejajar lantai, form stabil terkontrol',
          },
          {
            id: 'db-demo-2',
            exerciseName: 'Dumbbell Shoulder Press',
            loadType: 'per_dumbbell',
            weightKg: 6,
            reps: 8,
            sets: 3,
            notes: 'Beban aktual per sisi pada dumbbell adjustable',
          },
        ],
        summaryBaseline: 'Kekuatan dasar tubuh atas dan bawah solid, daya tahan otot inti menengah.',
      },
      fitnessAssessmentHistory: [],
      latestBodyComposition: {
        id: 'bc-demo-today',
        date: getLocalDateString(),
        timestamp: Date.now(),
        weightKg: 68,
        heightCm: 172,
        age: 26,
        gender: 'male',
        method: 'practical_circumference',
        circumferences: {
          waistCm: 79,
          neckCm: 37.5,
          chestCm: 96,
          upperArmCm: 33,
          thighCm: 54,
        },
        metrics: {
          bmi: 23.0,
          bmiCategory: 'Berat Normal / Ideal',
          bodyFatPercent: 17.2,
          bodyFatCategory: 'Kebugaran Prima (14–17%)',
          fatMassKg: 11.7,
          fatFreeMassKg: 56.3,
          waistToHeightRatio: 0.46,
          waistToHeightCategory: 'Rasio Sehat / Optimal (0.40 - 0.49)',
          methodUsed: 'practical_circumference',
          methodLabel: 'Metode Praktis (Lingkar Tubuh U.S. Navy)',
          scientificReference: 'Hodgdon, J.A. & Beckett, M.B. (1984) - U.S. Navy Circumference Method',
          formulaDetails: 'Pria: 86.010 × log10(16.34 in) - 70.041 × log10(67.72 in) + 36.76',
          isAdolescent: false,
          limitations: [
            'Akurasi metode lingkar tubuh dipengaruhi oleh ketegangan pita ukur, lokasi anatomi yang presisi, dan retensi air.',
            'Persamaan divalidasi pada populasi militer dewasa (18–60 tahun); pada remaja merupakan perkiraan kasar.',
          ],
          fitnessInsights: [
            'Komposisi tubuh berada pada zona optimal untuk kebugaran prima dan hipertrofi terencana.',
            'Massa Bebas Lemak (FFM) terestimasi ~56.3 kg mencakup tulang, organ, air tubuh, dan otot aktif.',
            'Rasio pinggang terhadap tinggi tubuh berada dalam kategori sehat (< 0.50), menandakan distribusi lemak sentral yang baik.',
          ],
        },
        notes: 'Pengukuran pagi hari sebelum makan dan setelah hidrasi awal.',
      },
      bodyCompositionHistory: [
        {
          id: 'bc-demo-today',
          date: getLocalDateString(),
          timestamp: Date.now(),
          weightKg: 68,
          heightCm: 172,
          age: 26,
          gender: 'male',
          method: 'practical_circumference',
          circumferences: {
            waistCm: 79,
            neckCm: 37.5,
            chestCm: 96,
            upperArmCm: 33,
            thighCm: 54,
          },
          metrics: {
            bmi: 23.0,
            bmiCategory: 'Berat Normal / Ideal',
            bodyFatPercent: 17.2,
            bodyFatCategory: 'Kebugaran Prima (14–17%)',
            fatMassKg: 11.7,
            fatFreeMassKg: 56.3,
            waistToHeightRatio: 0.46,
            waistToHeightCategory: 'Rasio Sehat / Optimal (0.40 - 0.49)',
            methodUsed: 'practical_circumference',
            methodLabel: 'Metode Praktis (Lingkar Tubuh U.S. Navy)',
            scientificReference: 'Hodgdon, J.A. & Beckett, M.B. (1984) - U.S. Navy Circumference Method',
            formulaDetails: 'Pria: 86.010 × log10(16.34 in) - 70.041 × log10(67.72 in) + 36.76',
            isAdolescent: false,
            limitations: [
              'Akurasi metode lingkar tubuh dipengaruhi oleh ketegangan pita ukur, lokasi anatomi yang presisi, dan retensi air.',
            ],
            fitnessInsights: [
              'Komposisi tubuh berada pada zona optimal untuk kebugaran prima dan hipertrofi terencana.',
            ],
          },
        },
        {
          id: 'bc-demo-prev',
          date: shiftLocalDate(getLocalDateString(), -14),
          timestamp: Date.now() - 14 * 86400000,
          weightKg: 69.5,
          heightCm: 172,
          age: 26,
          gender: 'male',
          method: 'practical_circumference',
          circumferences: {
            waistCm: 82,
            neckCm: 37,
            chestCm: 95,
            upperArmCm: 32.5,
            thighCm: 54.5,
          },
          metrics: {
            bmi: 23.5,
            bmiCategory: 'Berat Normal / Ideal',
            bodyFatPercent: 19.3,
            bodyFatCategory: 'Rata-rata Sehat (18–24%)',
            fatMassKg: 13.4,
            fatFreeMassKg: 56.1,
            waistToHeightRatio: 0.48,
            waistToHeightCategory: 'Rasio Sehat / Optimal (0.40 - 0.49)',
            methodUsed: 'practical_circumference',
            methodLabel: 'Metode Praktis (Lingkar Tubuh U.S. Navy)',
            scientificReference: 'Hodgdon, J.A. & Beckett, M.B. (1984) - U.S. Navy Circumference Method',
            formulaDetails: 'Pria: 86.010 × log10(17.72 in) - 70.041 × log10(67.72 in) + 36.76',
            isAdolescent: false,
            limitations: [
              'Akurasi metode lingkar tubuh dipengaruhi oleh ketegangan pita ukur, lokasi anatomi yang presisi, dan retensi air.',
            ],
            fitnessInsights: [
              'Baseline pengukuran awal sebelum memulai siklus program latihan.',
            ],
          },
        },
      ],
      waterIntakeTodayMl: 1250,
      lastWaterDate: getLocalDateString(),
      streakDays: 1,
      lastActiveDate: getLocalDateString(),
      onboardingAccessState: 'program_ready',
    };
    this.saveCurrentUser(demoUser);
    return demoUser;
  },

  // Save Fitness Assessment Session (Day 1 Assessment)
  saveFitnessAssessment(session: FitnessAssessmentSession): UserProfile | null {
    // Strict storage validation for Plank (0 to 60 seconds)
    const plankTest = session.tests.find((t) => t.id === 'plank');
    if (plankTest && plankTest.durationSeconds !== undefined && plankTest.status === 'completed') {
      if (plankTest.durationSeconds < 0 || plankTest.durationSeconds > 60) {
        throw new Error('Validasi gagal: Durasi plank harus antara 0 hingga 60 detik.');
      }
    }

    const user = this.getCurrentUser();
    if (!user) return null;

    user.fitnessAssessmentHistory = user.fitnessAssessmentHistory || [];

    // Tag baseline records from initial Day 1 assessment explicitly
    const nowIso = new Date().toISOString();
    const baselineSession: FitnessAssessmentSession = {
      ...session,
      tests: (session.tests || []).map((t) => {
        const mappedBw = resolveCapabilityMapping({
          exerciseId: t.capabilityExerciseId || t.id,
          exerciseName: t.name,
        });
        const capId = t.capabilityExerciseId || mappedBw?.capabilityExerciseId || t.id;
        return {
          ...t,
          capabilityExerciseId: capId,
          movementVariation: t.movementVariation || mappedBw?.movementVariation,
          measuredDate: t.measuredDate || session.date,
          source: t.source || 'initial_assessment',
          updatedAt: t.updatedAt || nowIso,
        };
      }),
      dumbbellRecords: (session.dumbbellRecords || []).map((r) => {
        const mapped = resolveCapabilityMapping({
          exerciseId: r.capabilityExerciseId || r.id,
          exerciseName: r.customExerciseName || r.exerciseName,
          loadType: r.loadType,
          weightKg: r.weightKg,
          movementVariation: r.movementVariation,
        });
        return {
          ...r,
          capabilityExerciseId: r.capabilityExerciseId || mapped?.capabilityExerciseId,
          movementVariation: r.movementVariation || mapped?.movementVariation,
          measuredDate: r.measuredDate || session.date,
          source: r.source || 'initial_assessment',
          updatedAt: r.updatedAt || nowIso,
        };
      }),
    };

    const isInitialCapture = !user.initialBaselineAssessment || user.fitnessAssessmentHistory.length === 0;

    // Preserve immutable historical Day 1 initial baseline snapshot
    if (isInitialCapture) {
      user.initialBaselineAssessment = JSON.parse(JSON.stringify(baselineSession));
      for (const t of baselineSession.tests) {
        if (t.status !== 'completed') continue;
        const capId = t.capabilityExerciseId || t.id;
        recordCapabilityHistoryEntry(user, {
          id: `ch_init_${capId}_${baselineSession.id}`,
          capabilityExerciseId: capId,
          exerciseName: t.name,
          category: 'bodyweight',
          action: 'initial_baseline',
          source: 'initial_assessment',
          measuredDate: t.measuredDate || baselineSession.date,
          recordedAt: t.updatedAt || nowIso,
          reps: t.reps,
          durationSeconds: t.durationSeconds,
          sets: t.sets,
          movementVariation: t.movementVariation,
          difficultyRating: t.difficultyRating,
          notes: t.notes,
        });
      }
      for (const r of baselineSession.dumbbellRecords || []) {
        const capId = r.capabilityExerciseId || r.id;
        recordCapabilityHistoryEntry(user, {
          id: `ch_init_${capId}_${baselineSession.id}`,
          capabilityExerciseId: capId,
          exerciseName: r.customExerciseName || r.exerciseName,
          category: 'resistance',
          action: 'initial_baseline',
          source: 'initial_assessment',
          measuredDate: r.measuredDate || baselineSession.date,
          recordedAt: r.updatedAt || nowIso,
          weightKg: r.weightKg,
          reps: r.reps,
          sets: r.sets,
          loadType: r.loadType,
          movementVariation: r.movementVariation,
          difficultyRating: r.difficultyRating,
          notes: r.notes,
        });
      }
    }

    // Keep past sessions, prepend new session without overwriting history
    user.fitnessAssessmentHistory = [baselineSession, ...user.fitnessAssessmentHistory];
    user.latestFitnessAssessment = JSON.parse(JSON.stringify(baselineSession));
    if (user.assessment && baselineSession.dumbbellRecords) {
      user.assessment.dumbbellRecords = JSON.parse(JSON.stringify(baselineSession.dumbbellRecords));
    }

    // Reconcile so any newer Progressive Overload records are never overwritten by baseline
    syncCapabilitiesFromPerformanceLogs(user);

    // Mark Day 1 Initial Assessment record cleanly without overwriting or spoofing Week 2+ regular workouts
    const todayKey = getLocalDateString();
    const programId = user.activeProgramId || 'beginner_foundation';

    user.completedWorkouts = user.completedWorkouts || {};
    const primaryDay1Key = `${todayKey}_day_1`;
    const existingDay1Rec = user.completedWorkouts[primaryDay1Key];
    const resolvedSaveProgForWeek = getProgramById(programId);
    const activeCycleWeek = resolvedSaveProgForWeek
      ? getScheduledProgramDayForDate(resolvedSaveProgForWeek, user, todayKey).cycleWeek
      : 1;
    const effectiveAssessWeek = Math.max(user.currentProgramWeek || 1, activeCycleWeek);
    const usePrimaryDay1Key =
      isInitialCapture &&
      effectiveAssessWeek <= 1 &&
      (!existingDay1Rec || isAssessmentOnlyWorkoutRecord(existingDay1Rec));
    const assessmentRecordKey = usePrimaryDay1Key
      ? primaryDay1Key
      : `${todayKey}_assessment_${session.id}`;

    user.completedWorkouts[assessmentRecordKey] = {
      programId,
      dayNumber: 1,
      completedExercises: session.tests.map((t) => t.id),
      durationMinutes: 15,
      notes: `Sesi Fitness Assessment (${session.entryType === 'manual_entry' ? 'Input Manual' : 'Tes Terpandu'}) selesai.`,
      completedDate: todayKey,
      completedAt: new Date().toISOString(),
      sessionInstanceId: session.id,
      weekNumber: 1,
      isAssessmentOnly: true,
    };

    // Calculate streak accurately from valid workout history
    const resolvedSaveProg = getProgramById(programId);
    user.streakDays = this.calculateStreak(
      user.completedWorkouts,
      todayKey,
      resolvedSaveProg
        ? {
            program: adaptProgramToUser(resolvedSaveProg, user).adaptedProgram,
            programStartDate: getProgramStartDateKey(user, programId, todayKey),
          }
        : undefined
    );
    user.lastActiveDate = todayKey;
    user.lastAssessmentRecordId = session.id;
    user.onboardingAccessState = 'assessment_completed';

    const saveSuccess = this.saveCurrentUser(user);
    if (!saveSuccess) {
      return null;
    }
    return user;
  },

  // 6-step transactional Day 1 assessment validation, save, retrieval, program generation, validation, and unlock
  validateAndCompleteAssessment(session: FitnessAssessmentSession): {
    success: boolean;
    user?: UserProfile;
    error?: string;
  } {
    // Step 1: Validate inputs according to existing assessment design
    if (!session || !session.tests || session.tests.length === 0) {
      return { success: false, error: 'Asesmen tidak valid: belum ada data tes yang dicatat.' };
    }

    const completedTests = session.tests.filter((t) => t.status === 'completed');
    if (completedTests.length === 0) {
      return {
        success: false,
        error: 'Asesmen tidak valid: setidaknya satu tolok ukur gerakan harus diselesaikan dengan data terukur.',
      };
    }

    for (const t of completedTests) {
      if (t.id === 'plank') {
        if (t.durationSeconds === undefined || isNaN(t.durationSeconds) || t.durationSeconds < 0 || t.durationSeconds > 60) {
          return {
            success: false,
            error: 'Validasi gagal: Durasi plank harus berupa angka antara 0 hingga 60 detik.',
          };
        }
      } else {
        if (t.reps !== undefined && (isNaN(t.reps) || t.reps < 0)) {
          return {
            success: false,
            error: `Validasi gagal pada tes "${t.name}": jumlah repetisi harus berupa angka non-negatif yang valid.`,
          };
        }
      }
    }

    if (session.dumbbellRecords && session.dumbbellRecords.length > 0) {
      for (const db of session.dumbbellRecords) {
        if (db.loadType !== 'bodyweight') {
          if (db.weightKg === undefined || db.weightKg <= 0 || isNaN(db.weightKg)) {
            return { success: false, error: `Validasi gagal pada "${db.exerciseName}": beban harus lebih dari 0 kg.` };
          }
        }
        if (!db.reps || db.reps <= 0 || isNaN(db.reps)) {
          return { success: false, error: `Validasi gagal pada "${db.exerciseName}": repetisi harus lebih dari 0.` };
        }
      }
    }

    // Step 2: Save the submitted assessment successfully
    const savedUser = this.saveFitnessAssessment(session);
    if (!savedUser) {
      return {
        success: false,
        error: 'Penyimpanan gagal: profil pengguna tidak ditemukan di sesi aplikasi.',
      };
    }

    // Step 3: Confirm that the saved record can be retrieved
    const confirmedUser = this.getCurrentUser();
    if (!confirmedUser || confirmedUser.latestFitnessAssessment?.id !== session.id) {
      return {
        success: false,
        error: 'Verifikasi penyimpanan gagal: data asesmen yang tersimpan tidak dapat dibaca kembali dari memori lokal.',
      };
    }

    // Step 4: Generate the personalized workout using that saved assessment
    try {
      const assessment = confirmedUser.assessment;
      if (!assessment) {
        return { success: false, error: 'Profil assessment dasar tidak ditemukan.' };
      }

      const matchRes = matchWorkoutProgram(assessment, session);
      let programId = confirmedUser.activeProgramId || matchRes.primaryProgram.id;
      // If user demonstrated high capacity, adopt the matched program (e.g. home_calisthenics or hypertrophy_builder)
      const pushReps = session.tests.find((t) => t.id === 'push_up')?.reps || 0;
      const pullReps = session.tests.find((t) => t.id === 'pull_up')?.reps || 0;
      const squatReps = session.tests.find((t) => t.id === 'bodyweight_squat')?.reps || 0;
      if (pushReps >= 35 || pullReps >= 15 || squatReps >= 35) {
        programId = matchRes.primaryProgram.id;
      }

      const rawProgram = getProgramById(programId) || matchRes.primaryProgram;
      const { adaptedProgram } = adaptProgramToUser(rawProgram, confirmedUser);

      // Step 5: Validate that the generated program is usable
      if (!adaptedProgram || !adaptedProgram.schedule || adaptedProgram.schedule.length === 0) {
        return { success: false, error: 'Validasi program gagal: jadwal latihan personal kosong atau rusak.' };
      }

      const validDays = adaptedProgram.schedule.filter((d) => !d.isRestDay);
      if (validDays.length === 0 || !validDays.some((d) => d.exercises && d.exercises.length > 0)) {
        return { success: false, error: 'Validasi program gagal: tidak ada gerakan latihan terstruktur yang dapat dihasilkan.' };
      }

      // Step 6: Only then set the application state to program_ready and unlock the personalized menus
      confirmedUser.activeProgramId = programId;
      confirmedUser.lastGeneratedProgramId = programId;
      confirmedUser.lastAssessmentRecordId = session.id;
      confirmedUser.onboardingAccessState = 'program_ready';
      confirmedUser.draftAssessmentState = undefined;
      confirmedUser.draftAssessmentSession = undefined;

      // Synchronize Day 1 assessment record to the finalized programId without clobbering Week 2+ workouts
      const todayKey = getLocalDateString();
      confirmedUser.completedWorkouts = confirmedUser.completedWorkouts || {};
      const day1Key = `${todayKey}_day_1`;
      const existingAtDay1 = confirmedUser.completedWorkouts[day1Key];
      const cycleWeekNow = getScheduledProgramDayForDate(adaptedProgram, confirmedUser, todayKey).cycleWeek;
      const effectiveWeekNow = Math.max(confirmedUser.currentProgramWeek || 1, cycleWeekNow);
      const targetAssessKey =
        effectiveWeekNow <= 1 && (!existingAtDay1 || isAssessmentOnlyWorkoutRecord(existingAtDay1))
          ? day1Key
          : `${todayKey}_assessment_${session.id}`;
      confirmedUser.completedWorkouts[targetAssessKey] = {
        programId,
        dayNumber: 1,
        completedExercises: session.tests.map((t) => t.id),
        durationMinutes: 15,
        notes: `Sesi Fitness Assessment (${session.entryType === 'manual_entry' ? 'Input Manual' : 'Tes Terpandu'}) selesai.`,
        completedDate: todayKey,
        completedAt: new Date().toISOString(),
        sessionInstanceId: session.id,
        weekNumber: 1,
        isAssessmentOnly: true,
      };

      // Stamp canonical programStartDate on assessment completion
      if (!confirmedUser.programStartDate) {
        confirmedUser.programStartDate = getProgramStartDateKey(confirmedUser, programId, todayKey);
      }

      // Calculate streak authoritatively from full workout history
      confirmedUser.streakDays = this.calculateStreak(confirmedUser.completedWorkouts, todayKey, {
        program: adaptedProgram,
        programStartDate: confirmedUser.programStartDate,
      });
      confirmedUser.lastActiveDate = todayKey;

      this.saveCurrentUser(confirmedUser);

      return {
        success: true,
        user: confirmedUser,
      };
    } catch (genErr: any) {
      return {
        success: false,
        error: `Gagal menghasilkan program personalisasi: ${genErr.message || 'Kesalahan internal mesin program'}. Silakan coba lagi.`,
      };
    }
  },

  // Log workout session completion with duplicate protection and repeat session preservation
  completeWorkoutDay(
    programId: string,
    dayNumber: number,
    completedExercises: string[],
    durationMinutes: number,
    notes?: string,
    performanceLogs?: ExercisePerformanceLog[],
    warmupCompleted: boolean = true,
    sessionInstanceId?: string,
    completionDate?: string
  ): UserProfile | null {
    if (this._simulateFailure) {
      console.warn('StorageService: Simulated save failure in completeWorkoutDay');
      return null;
    }

    const user = this.getCurrentUser();
    if (!user) return null;

    const todayKey = completionDate || getLocalDateString();
    const signature = `${todayKey}_${programId}_day_${dayNumber}_${sessionInstanceId || 'primary'}`;
    user.completedWorkouts = user.completedWorkouts || {};
    const primaryKey = `${todayKey}_day_${dayNumber}`;
    const existingRecord = user.completedWorkouts[primaryKey];
    const isAlreadyCompleted = Boolean(existingRecord);
    const now = Date.now();

    // Debounce rapid multiple button presses (under 1500ms) with identical signature only when already recorded
    if (existingRecord && signature === lastCompletionSignature && now - lastCompletionTime < 1500) {
      return user;
    }
    lastCompletionSignature = signature;
    lastCompletionTime = now;

    // If day was already completed and this is a repeated workout instance OR a workout from a different program,
    // persist it under a distinct key so the previous completed session is preserved in history
    let targetKey = primaryKey;
    if (isAlreadyCompleted) {
      if (existingRecord.programId !== programId) {
        targetKey = `${todayKey}_${programId}_day_${dayNumber}`;
      } else if (sessionInstanceId) {
        targetKey = `${primaryKey}_repeat_${sessionInstanceId}`;
      } else {
        targetKey = `${primaryKey}_repeat_${Date.now()}`;
      }
    }

    const resolvedForWeek = getProgramById(programId);
    const cycleWeekOnDate = resolvedForWeek
      ? getScheduledProgramDayForDate(resolvedForWeek, user, todayKey).cycleWeek
      : 1;
    const workoutWeek = Math.max(user.currentProgramWeek || 1, cycleWeekOnDate);
    user.completedWorkouts[targetKey] = {
      programId,
      dayNumber,
      completedExercises,
      durationMinutes,
      notes,
      warmupCompleted,
      completedDate: todayKey,
      completedAt: new Date().toISOString(),
      sessionInstanceId: sessionInstanceId || 'primary',
      weekNumber: workoutWeek,
    };

    if (performanceLogs && performanceLogs.length > 0 && this.isPremiumActive(user)) {
      ensureInitialBaselineSnapshot(user);
      user.exercisePerformanceLogs = user.exercisePerformanceLogs || {};
      const nowIso = new Date().toISOString();
      for (const rawLog of performanceLogs) {
        const mapping = resolveCapabilityMapping({
          exerciseId: rawLog.exerciseId,
          exerciseName: rawLog.exerciseName,
          weightKg: rawLog.weightKg,
          loadType: rawLog.loadType,
          movementVariation: rawLog.movementVariation,
          capabilityExerciseId: rawLog.capabilityExerciseId,
        });
        const enrichedLog: ExercisePerformanceLog = {
          ...rawLog,
          userId: rawLog.userId || user.id,
          programId: rawLog.programId || programId,
          recordedAt: rawLog.recordedAt || nowIso,
          capabilityExerciseId: rawLog.capabilityExerciseId || mapping?.capabilityExerciseId,
          movementVariation: rawLog.movementVariation || mapping?.movementVariation,
          loadType: rawLog.loadType || mapping?.loadType,
        };
        const exList = user.exercisePerformanceLogs[enrichedLog.exerciseId] || [];
        user.exercisePerformanceLogs[enrichedLog.exerciseId] = sortAndDeduplicatePerformanceLogs([
          enrichedLog,
          ...exList,
        ]);
      }
      // Automatically synchronize validated workout performance into Exercise Capability Registry
      syncCapabilitiesFromPerformanceLogs(user);
    }

    // Authoritative streak derived from the full history of completed sessions (schedule-aware for real programs)
    const resolvedCompProg = getProgramById(programId);
    const compStartKey = resolvedCompProg
      ? getProgramStartDateKey(user, programId, todayKey)
      : undefined;
    user.streakDays = this.calculateStreak(
      user.completedWorkouts,
      todayKey,
      resolvedCompProg && compStartKey
        ? {
            program: adaptProgramToUser(resolvedCompProg, user).adaptedProgram,
            programStartDate: compStartKey,
          }
        : undefined
    );
    user.lastActiveDate = todayKey;

    const saveSuccess = this.saveCurrentUser(user);
    if (!saveSuccess) {
      return null;
    }
    this.clearActiveWorkoutSession(user.id);
    return user;
  },

  getActiveWorkoutSession(userId?: string): {
    programId: string;
    dayNumber: number;
    startedAt: string;
    sessionInstanceId?: string;
    draftProgress?: {
      activeTab?: 'warmup' | 'workout';
      activeExerciseIndex?: number;
      activeWarmupIndex?: number;
      completedExercises?: Record<string, boolean>;
      completedWarmup?: Record<string, boolean>;
      isWarmupFinished?: boolean;
      exercisePerformances?: Record<
        string,
        {
          weightKg?: number;
          repsCompleted?: number;
          formQuality: 'good' | 'fair' | 'struggling';
          rirObserved: number;
        }
      >;
      customLoadStrs?: Record<string, string>;
      customRepsStrs?: Record<string, string>;
      touchedPerformances?: Record<string, boolean>;
    };
  } | null {
    try {
      const key = userId ? `startset_active_session_${userId}` : 'startset_active_session_default';
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  saveActiveWorkoutSession(
    session: {
      programId: string;
      dayNumber: number;
      startedAt: string;
      sessionInstanceId?: string;
      draftProgress?: {
        activeTab?: 'warmup' | 'workout';
        activeExerciseIndex?: number;
        activeWarmupIndex?: number;
        completedExercises?: Record<string, boolean>;
        completedWarmup?: Record<string, boolean>;
        isWarmupFinished?: boolean;
        exercisePerformances?: Record<
          string,
          {
            weightKg?: number;
            repsCompleted?: number;
            formQuality: 'good' | 'fair' | 'struggling';
            rirObserved: number;
          }
        >;
        customLoadStrs?: Record<string, string>;
        customRepsStrs?: Record<string, string>;
        touchedPerformances?: Record<string, boolean>;
      };
    },
    userId?: string
  ): void {
    try {
      const key = userId ? `startset_active_session_${userId}` : 'startset_active_session_default';
      localStorage.setItem(key, JSON.stringify(session));
    } catch {}
  },

  clearActiveWorkoutSession(userId?: string): void {
    try {
      const key = userId ? `startset_active_session_${userId}` : 'startset_active_session_default';
      localStorage.removeItem(key);
    } catch {}
  },

  // Check if a day has at least one completed session for the active program
  isDayCompleted(dayNumber: number, dateKey?: string): boolean {
    const user = this.getCurrentUser();
    if (!user || !user.completedWorkouts) return false;
    const activeProgramId = user.activeProgramId;
    if (!activeProgramId) return false;
    if (dateKey) {
      return this.isDayCompletedToday(activeProgramId, dayNumber, user.completedWorkouts, dateKey);
    }
    return this.isDayCompletedInProgram(activeProgramId, dayNumber, user.completedWorkouts);
  },

  // Record an individual exercise performance log and sync Exercise Capability Registry (Premium only)
  recordExercisePerformance(log: ExercisePerformanceLog): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !this.isPremiumActive(user)) return null;

    ensureInitialBaselineSnapshot(user);
    user.exercisePerformanceLogs = user.exercisePerformanceLogs || {};

    const mapping = resolveCapabilityMapping({
      exerciseId: log.exerciseId,
      exerciseName: log.exerciseName,
      weightKg: log.weightKg,
      loadType: log.loadType,
      movementVariation: log.movementVariation,
      capabilityExerciseId: log.capabilityExerciseId,
    });

    const uniqueId =
      log.id && !log.id.endsWith('_dup')
        ? log.id
        : `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const nowIso = log.recordedAt || new Date().toISOString();
    const enrichedLog: ExercisePerformanceLog = {
      ...log,
      id: uniqueId,
      userId: log.userId || user.id,
      recordedAt: nowIso,
      capabilityExerciseId: log.capabilityExerciseId || mapping?.capabilityExerciseId,
      movementVariation: log.movementVariation || mapping?.movementVariation,
      loadType: log.loadType || mapping?.loadType,
      isValidated: log.isValidated !== undefined ? log.isValidated : true,
    };

    const existing = user.exercisePerformanceLogs[enrichedLog.exerciseId] || [];

    // Anti-double-submit guard: skip accidental identical submission within 2 seconds
    const newestExisting = existing[0];
    if (newestExisting) {
      const prevTs = newestExisting.recordedAt ? Date.parse(newestExisting.recordedAt) : 0;
      const currTs = Date.parse(nowIso);
      const isSamePayload =
        newestExisting.date === enrichedLog.date &&
        (newestExisting.weightKg || 0) === (enrichedLog.weightKg || 0) &&
        newestExisting.repsCompleted === enrichedLog.repsCompleted &&
        newestExisting.setsCompleted === enrichedLog.setsCompleted &&
        newestExisting.rirObserved === enrichedLog.rirObserved &&
        newestExisting.formQuality === enrichedLog.formQuality &&
        (newestExisting.movementVariation || '') === (enrichedLog.movementVariation || '') &&
        (newestExisting.notes || '') === (enrichedLog.notes || '');
      if (isSamePayload && !Number.isNaN(prevTs) && !Number.isNaN(currTs) && Math.abs(currTs - prevTs) < 2000) {
        return user;
      }
    }

    if (user.deletedPerformanceLogIds?.[enrichedLog.id]) {
      delete user.deletedPerformanceLogIds[enrichedLog.id];
    }

    user.exercisePerformanceLogs[enrichedLog.exerciseId] = sortAndDeduplicatePerformanceLogs(
      [enrichedLog, ...existing],
      user.deletedPerformanceLogIds
    );

    // Clear explicit dismissal if user logs a fresh performance for this mapped movement
    if (enrichedLog.capabilityExerciseId && user.capabilityDismissedAt) {
      delete user.capabilityDismissedAt[enrichedLog.capabilityExerciseId];
    }

    // Isolate Registry sync errors so Progressive Overload history is never lost even if Registry sync fails
    try {
      syncCapabilitiesFromPerformanceLogs(user);
    } catch (syncErr) {
      console.warn('Registry sync skipped due to error (PO log preserved):', syncErr);
    }

    const saved = this.saveCurrentUser(user);
    return saved ? user : null;
  },

  /**
   * Delete a single Progressive Overload performance log owned by the active user,
   * record a deletion tombstone so stale caches cannot resurrect it,
   * and re-synchronize Exercise Capability Registry (reverting to Day 1 baseline if no logs remain).
   */
  deleteExercisePerformanceLog(
    exerciseId: string,
    logId: string
  ): {
    user: UserProfile | null;
    deleted: boolean;
    restoredFromBaseline: boolean;
    error?: string;
  } {
    const user = this.getCurrentUser();
    if (!user) {
      return {
        user: null,
        deleted: false,
        restoredFromBaseline: false,
        error: 'Sesi pengguna tidak ditemukan.',
      };
    }
    if (!this.isPremiumActive(user)) {
      return {
        user,
        deleted: false,
        restoredFromBaseline: false,
        error: 'Fitur Progressive Overload hanya tersedia untuk anggota Premium aktif.',
      };
    }

    const logsMap = user.exercisePerformanceLogs || {};
    let resolvedBucketKey = exerciseId;
    let currentList = logsMap[exerciseId];
    let targetLog = Array.isArray(currentList)
      ? currentList.find((item) => item.id === logId)
      : undefined;

    if (!targetLog) {
      for (const [bucketKey, list] of Object.entries(logsMap)) {
        if (!Array.isArray(list)) continue;
        const found = list.find((item) => item.id === logId);
        if (found) {
          resolvedBucketKey = bucketKey;
          currentList = list;
          targetLog = found;
          break;
        }
      }
    }

    if (!targetLog || !Array.isArray(currentList) || currentList.length === 0) {
      return {
        user,
        deleted: false,
        restoredFromBaseline: false,
        error: 'Catatan latihan tidak ditemukan.',
      };
    }

    // Strict user ownership check
    if (targetLog.userId && targetLog.userId !== user.id) {
      return {
        user,
        deleted: false,
        restoredFromBaseline: false,
        error: 'Anda hanya dapat menghapus catatan latihan milik Anda sendiri.',
      };
    }

    ensureInitialBaselineSnapshot(user);

    const remainingList = currentList.filter((item) => item.id !== logId);
    user.exercisePerformanceLogs = user.exercisePerformanceLogs || {};
    // Keep key with [] instead of deleting key so Firestore setDoc({ merge: true }) overwrites the array cleanly
    user.exercisePerformanceLogs[resolvedBucketKey] = remainingList;

    // Track deletion tombstone (capped to latest 250 deletions)
    const tombstones: Record<string, string> = {
      ...(user.deletedPerformanceLogIds || {}),
      [logId]: new Date().toISOString(),
    };
    const sortedTombstones = Object.entries(tombstones).sort((a, b) =>
      b[1].localeCompare(a[1])
    );
    user.deletedPerformanceLogIds = Object.fromEntries(sortedTombstones.slice(0, 250));

    // Determine capability mapping before sync to check if baseline was restored
    const targetMapping = resolveCapabilityMapping({
      exerciseId: targetLog.exerciseId || resolvedBucketKey,
      exerciseName: targetLog.exerciseName,
      weightKg: targetLog.weightKg,
      loadType: targetLog.loadType,
      movementVariation: targetLog.movementVariation,
      capabilityExerciseId: targetLog.capabilityExerciseId,
    });

    try {
      syncCapabilitiesFromPerformanceLogs(user);
    } catch (syncErr) {
      console.warn('Registry re-sync warning after log deletion (history deletion preserved):', syncErr);
    }

    let restoredFromBaseline = false;
    if (targetMapping) {
      const capId = targetMapping.capabilityExerciseId;
      if (targetMapping.definition.category === 'bodyweight') {
        const rec = user.latestFitnessAssessment?.tests?.find(
          (t) => t.capabilityExerciseId === capId || t.id === capId
        );
        restoredFromBaseline = rec?.source === 'initial_assessment';
      } else {
        const rec = user.latestFitnessAssessment?.dumbbellRecords?.find(
          (r) => r.capabilityExerciseId === capId || r.id === capId
        );
        restoredFromBaseline = rec?.source === 'initial_assessment';
      }
    }

    const saved = this.saveCurrentUser(user);
    if (!saved) {
      return {
        user: null,
        deleted: false,
        restoredFromBaseline: false,
        error: 'Gagal menyimpan perubahan ke penyimpanan lokal.',
      };
    }

    return {
      user,
      deleted: true,
      restoredFromBaseline,
    };
  },

  // Water intake tracker
  addWaterIntake(amountMl: number, fallbackUser?: UserProfile | null): UserProfile | null {
    const sourceUser = fallbackUser ?? this.getCurrentUser();
    if (!sourceUser) return null;

    const hydrationLogs: Record<string, number> = { ...(sourceUser.hydrationLogs || {}) };
    const user: UserProfile = {
      ...sourceUser,
      hydrationLogs,
    };

    const todayKey = getLocalDateString();
    if (user.lastWaterDate && user.lastWaterDate !== todayKey) {
      if ((user.waterIntakeTodayMl || 0) > 0) {
        hydrationLogs[user.lastWaterDate] = Math.max(
          hydrationLogs[user.lastWaterDate] || 0,
          user.waterIntakeTodayMl || 0
        );
      }
      user.waterIntakeTodayMl = 0;
      user.lastWaterDate = todayKey;
    } else if (!user.lastWaterDate) {
      user.lastWaterDate = todayKey;
    }

    user.waterIntakeTodayMl = Math.max(0, (user.waterIntakeTodayMl || 0) + amountMl);
    hydrationLogs[todayKey] = user.waterIntakeTodayMl;
    this.saveCurrentUser(user);
    return user;
  },

  // Reset water intake
  resetWaterIntake(fallbackUser?: UserProfile | null): UserProfile | null {
    const sourceUser = fallbackUser ?? this.getCurrentUser();
    if (!sourceUser) return null;

    const hydrationLogs: Record<string, number> = { ...(sourceUser.hydrationLogs || {}) };
    const user: UserProfile = {
      ...sourceUser,
      hydrationLogs,
    };

    const todayKey = getLocalDateString();
    if (user.lastWaterDate && user.lastWaterDate !== todayKey && (user.waterIntakeTodayMl || 0) > 0) {
      hydrationLogs[user.lastWaterDate] = Math.max(
        hydrationLogs[user.lastWaterDate] || 0,
        user.waterIntakeTodayMl || 0
      );
    }
    user.waterIntakeTodayMl = 0;
    user.lastWaterDate = todayKey;
    hydrationLogs[todayKey] = 0;
    this.saveCurrentUser(user);
    return user;
  },

  // Update anthropometric circumferences & body profile
  updateAnthropometrics(data: {
    heightCm?: number;
    weightKg?: number;
    age?: number;
    gender?: 'male' | 'female' | 'other';
    waistCircumferenceCm?: number;
    neckCircumferenceCm?: number;
    hipCircumferenceCm?: number;
    characterGenderPreference?: 'male' | 'female' | 'neutral' | 'other';
    bodyFatEstimatePercent?: number;
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const currentAssessment = user.assessment || ({} as any);
    if (data.heightCm !== undefined) currentAssessment.heightCm = data.heightCm;
    if (data.weightKg !== undefined) currentAssessment.weightKg = data.weightKg;
    if (data.age !== undefined) currentAssessment.age = data.age;
    if (data.gender !== undefined) currentAssessment.gender = data.gender;
    if (data.waistCircumferenceCm !== undefined) currentAssessment.waistCircumferenceCm = data.waistCircumferenceCm;
    if (data.neckCircumferenceCm !== undefined) currentAssessment.neckCircumferenceCm = data.neckCircumferenceCm;
    if (data.hipCircumferenceCm !== undefined) currentAssessment.hipCircumferenceCm = data.hipCircumferenceCm;
    if (data.characterGenderPreference !== undefined) {
      currentAssessment.characterGenderPreference = data.characterGenderPreference;
    }
    user.assessment = currentAssessment;

    this.saveCurrentUser(user);
    return user;
  },

  // Update assessment & active program (Synchronize assessment, preserve history, regenerate program)
  updateAssessmentAndProgram(assessment: UserAssessment, programId: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    // 1. Validate that programId exists in program catalog
    const resolvedProg = getProgramById(programId);
    if (!resolvedProg) {
      console.error('Penyimpanan assessment gagal: programId tidak valid', programId);
      return null;
    }

    // 2. Validate assessment data integrity (all core required fields)
    if (
      !assessment ||
      !assessment.level ||
      !assessment.equipment ||
      !assessment.daysPerWeek ||
      !assessment.preferredDuration
    ) {
      console.error('Penyimpanan assessment gagal: data assessment tidak lengkap', assessment);
      return null;
    }

    const normalizedAssessment: UserAssessment = {
      ...assessment,
      goal: assessment.goal || 'muscle_building',
    };

    // 3. Test running the generator with the candidate assessment
    const candidateUser: UserProfile = {
      ...user,
      assessment: normalizedAssessment,
      activeProgramId: programId,
    };

    try {
      const { adaptedProgram } = adaptProgramToUser(resolvedProg, candidateUser);
      if (!adaptedProgram || !adaptedProgram.schedule || adaptedProgram.schedule.length === 0) {
        console.error('Penyimpanan assessment gagal: generator menghasilkan jadwal kosong');
        return null;
      }
      const validDays = adaptedProgram.schedule.filter((d) => !d.isRestDay);
      if (validDays.length === 0 || !validDays.some((d) => d.exercises && d.exercises.length > 0)) {
        console.error('Penyimpanan assessment gagal: generator tidak menghasilkan latihan terstruktur');
        return null;
      }
    } catch (e) {
      console.error('Penyimpanan assessment gagal: error pada generator program', e);
      return null;
    }

    // 4. Preserve past program history if different from new program
    if (user.activeProgramId && user.activeProgramId !== programId) {
      user.previousProgramIds = user.previousProgramIds || [];
      if (!user.previousProgramIds.includes(user.activeProgramId)) {
        user.previousProgramIds.push(user.activeProgramId);
      }
    }

    // 5. Mark assessment as strictly completed with timestamp and version
    const nowIso = new Date().toISOString();
    normalizedAssessment.isCompleted = true;
    normalizedAssessment.completedAt = nowIso;
    normalizedAssessment.version = (user.assessment?.version || 0) + 1;

    const resolvedGoal = normalizePhysicalGoal(
      normalizedAssessment.muscleStrategy || user.activePhysicalGoal
    );
    normalizedAssessment.muscleStrategy = resolvedGoal;

    user.assessment = normalizedAssessment;
    user.hasCompletedAssessment = true;
    user.activeProgramId = programId;
    user.lastGeneratedProgramId = programId;
    user.lastAssessmentRecordId = 'assess_' + Date.now();
    user.programStartDate = user.programStartDate || getLocalDateString();

    // Sync Country of Origin & dietary preferences from onboarding assessment cleanly
    if (normalizedAssessment.countryOfOrigin !== undefined) {
      user.countryOfOrigin = normalizedAssessment.countryOfOrigin.trim()
        ? normalizedAssessment.countryOfOrigin.trim().toUpperCase()
        : '';
      user.assessment.countryOfOrigin = user.countryOfOrigin;
    }
    if (normalizedAssessment.halalPriority !== undefined) {
      user.halalPriority = normalizedAssessment.halalPriority;
    } else if (user.halalPriority === undefined) {
      user.halalPriority = true;
      user.assessment.halalPriority = true;
    }
    if (normalizedAssessment.dietaryPreference !== undefined) {
      user.dietaryPreference = normalizedAssessment.dietaryPreference;
    }
    if (normalizedAssessment.foodAllergies !== undefined) {
      user.foodAllergies = [...normalizedAssessment.foodAllergies];
    }
    if (normalizedAssessment.dislikedFoods !== undefined) {
      user.dislikedFoods = [...normalizedAssessment.dislikedFoods];
    }
    if (normalizedAssessment.foodBudget !== undefined) {
      user.foodBudget = normalizedAssessment.foodBudget;
    }
    user.dietaryPreferencesUpdatedAt = nowIso;
    user.assessment.dietaryPreferencesUpdatedAt = nowIso;

    const aiGoalRec = evaluateAiRecommendedPhysicalGoal(user, user.preferredLanguage || 'id');
    const aiProgRec = recommendWorkoutProgramForUser(user, resolvedGoal, user.preferredLanguage || 'id');
    const macroTargets = computeUserNutritionTargets(user, resolvedGoal, user.preferredLanguage || 'id').targets;

    const prevGoal = user.activePhysicalGoal;
    user.activePhysicalGoal = resolvedGoal;
    user.physicalGoalUpdatedAt = nowIso;
    user.physicalGoalSource = resolvedGoal === aiGoalRec.recommendedGoal ? 'ai_accepted' : 'user';
    user.aiRecommendedGoal = aiGoalRec;
    user.aiRecommendedProgram = aiProgRec;
    if (!user.physicalGoalHistory || user.physicalGoalHistory.length === 0 || prevGoal !== resolvedGoal) {
      const historyEntry: PhysicalGoalHistoryEntry = {
        id: `pgoal_${Date.now()}`,
        previousGoal: prevGoal,
        newGoal: resolvedGoal,
        source: 'onboarding',
        changedAt: nowIso,
        aiRecommendedAtChange: aiGoalRec.recommendedGoal,
        dailyCaloriesSnapshot: macroTargets.dailyCalories,
        macroSnapshot: {
          proteinGrams: macroTargets.proteinGrams,
          carbGrams: macroTargets.carbGrams,
          fatGrams: macroTargets.fatGrams,
        },
        programAdjustmentApplied: true,
      };
      user.physicalGoalHistory = [historyEntry, ...(user.physicalGoalHistory || [])].slice(0, 30);
    }

    // Preserve and synchronize membership tier authoritatively (never trust standalone localStorage)
    const expCheck = expirePremiumProfileIfNeeded(user);
    const hasActivePrem = this.isPremiumActive(expCheck.user);
    const resolvedTier: MembershipTier = hasActivePrem ? 'premium' : 'free';
    if (!user.membershipHistory || user.membershipHistory.length === 0 || user.membershipTier !== resolvedTier) {
      recordMembershipTransition(user, resolvedTier);
    }
    user.membershipTier = resolvedTier;
    user.assessment.selectedPlan = resolvedTier;
    if (resolvedTier === 'premium') {
      user.subscriptionStatus = 'premium_active';
      user.subscriptionPriceIdr = user.subscriptionPriceIdr || 49999;
      this.setPremiumUnlocked(true);
    } else {
      user.subscriptionStatus = 'free_selected';
      user.subscriptionPriceIdr = 0;
      user.assessment.bodyCompositionTrack = 'standard_free';
      user.assessment.premiumBodyComp = undefined;
      this.setPremiumUnlocked(false);
    }

    // 6. Update access state consistently
    user.onboardingAccessState = user.latestFitnessAssessment ? 'program_ready' : 'assessment_completed';

    // 7. Clear stale drafts so old temporary answers don't leak
    user.draftAssessmentState = undefined;
    user.draftAssessmentSession = undefined;

    this.saveCurrentUser(user);
    return user;
  },

  // Switch program directly while preserving Progressive Overload history & Registry capabilities
  switchProgram(programId: string, splitType?: WorkoutSplitType): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    const resolvedProg = getProgramById(programId);
    if (!resolvedProg) return null;

    if (user.activeProgramId && user.activeProgramId !== programId) {
      user.previousProgramIds = user.previousProgramIds || [];
      if (!user.previousProgramIds.includes(user.activeProgramId)) {
        user.previousProgramIds.push(user.activeProgramId);
      }
    }

    user.activeProgramId = programId;
    user.lastGeneratedProgramId = programId;
    if (user.assessment) {
      if (splitType) {
        user.assessment.selectedSplit = splitType;
      } else if (resolvedProg.splitType) {
        user.assessment.selectedSplit = resolvedProg.splitType;
      }
    }

    // Guarantee Progressive Overload history and synced Registry remain intact across program switches
    syncCapabilitiesFromPerformanceLogs(user);

    this.saveCurrentUser(user);
    return user;
  },

  // Export data as JSON string for download
  exportBackupJson(): string {
    const user = this.getCurrentUser();
    const data = {
      app: 'StartSehat',
      version: '1.2.0-assessment-theme',
      exportedAt: new Date().toISOString(),
      user: user,
    };
    return JSON.stringify(data, null, 2);
  },

  // Import data from JSON string
  importBackupJson(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && parsed.user && parsed.user.email) {
        this.saveCurrentUser(parsed.user);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to parse backup JSON', e);
      return false;
    }
  },

  // -------------------------------------------------------------
  // SISTEM PAKET REGULER & PREMIUM STARTSET
  // -------------------------------------------------------------

  getMembershipTier(): MembershipTier {
    try {
      const user = this.getCurrentUser();
      if (!user) return 'free';
      return resolveMembershipStatus(user).effectiveTier;
    } catch (e) {
      return 'free';
    }
  },

  setMembershipTier(tier: MembershipTier, nowMs?: number): void {
    try {
      const user = this.getCurrentUser();
      if (user) {
        if (tier === 'premium') {
          activateOrExtendPremiumProfile(user, { nowMs, source: 'upgrade' });
          this.setPremiumUnlocked(true);
        } else {
          const effectiveNowMs = getSynchronizedNowMs(nowMs);
          const nowIso = new Date(effectiveNowMs).toISOString();
          recordMembershipTransition(user, 'free', nowIso, 'downgrade');
          user.membershipTier = 'free';
          user.subscriptionStatus = 'free_selected';
          user.subscriptionPriceIdr = 0;
          user.selectedPlanAt = nowIso;
          user.premiumAccessEnabled = false;
          user.premiumAccessUpdatedAt = nowIso;
          if (user.premiumExpiresAt || user.premiumStartedAt) {
            user.premiumExpiredAt = user.premiumExpiredAt || nowIso;
          }
          if (user.assessment) {
            user.assessment.selectedPlan = 'free';
          }
          this.setPremiumUnlocked(false);
        }
        try {
          localStorage.setItem(STORAGE_KEY_MEMBERSHIP_TIER, user.membershipTier || 'free');
          localStorage.setItem(STORAGE_KEY_SUBSCRIPTION_STATUS, user.subscriptionStatus || 'free_selected');
        } catch {}
        this.saveCurrentUser(user);
      }
    } catch (e) {
      console.error('Failed to set membership tier', e);
    }
  },

  getSubscriptionStatus(user?: UserProfile | null, nowMs?: number): SubscriptionStatus {
    try {
      const activeUser = user !== undefined ? user : this.getCurrentUser();
      if (!activeUser) return 'none';
      const resolved = resolveMembershipStatus(activeUser, nowMs);
      if (resolved.hasActivePremiumMembership) return 'premium_active';
      if (resolved.isExpired) return 'premium_expired';
      return activeUser.subscriptionStatus || 'free_selected';
    } catch (e) {
      return 'none';
    }
  },

  setSubscriptionStatus(
    status: SubscriptionStatus,
    details?: { billingCycle?: SubscriptionBillingCycle; priceIdr?: number; nowMs?: number }
  ): void {
    try {
      const user = this.getCurrentUser();
      if (user) {
        if (status === 'premium_active' || status === 'premium_selected') {
          activateOrExtendPremiumProfile(user, {
            nowMs: details?.nowMs,
            billingCycle: details?.billingCycle,
            priceIdr: details?.priceIdr,
            source: 'upgrade',
          });
          this.setPremiumUnlocked(true);
        } else if (status === 'free_selected' || status === 'premium_expired') {
          const nowIso = new Date(getSynchronizedNowMs(details?.nowMs)).toISOString();
          recordMembershipTransition(user, 'free', nowIso, status === 'premium_expired' ? 'expired' : 'downgrade');
          user.membershipTier = 'free';
          user.subscriptionStatus = 'free_selected';
          user.selectedPlanAt = nowIso;
          user.subscriptionPriceIdr = 0;
          user.premiumExpiredAt = user.premiumExpiredAt || nowIso;
          user.premiumAccessEnabled = false;
          user.premiumAccessUpdatedAt = nowIso;
          if (details?.billingCycle) user.subscriptionBillingCycle = details.billingCycle;
          this.setPremiumUnlocked(false);
        } else {
          user.subscriptionStatus = status;
        }
        try {
          localStorage.setItem(STORAGE_KEY_MEMBERSHIP_TIER, user.membershipTier || 'free');
          localStorage.setItem(STORAGE_KEY_SUBSCRIPTION_STATUS, user.subscriptionStatus || 'free_selected');
        } catch {}
        this.saveCurrentUser(user);
      }
    } catch (e) {
      console.error('Failed to set subscription status', e);
    }
  },

  /**
   * Free-trial promo override is permanently disabled so Regular users cannot bypass Premium locks.
   * Promo code discount (`lebihmurahdarikopilo` -> Rp23.999) remains supported during checkout/upgrade.
   */
  isFreeTrialPromoActive(): boolean {
    return false;
  },

  /**
   * Retained strictly as a safe cleanup no-op so frontend flags cannot unlock Premium.
   */
  setFreeTrialPromoActive(_active: boolean): void {
    try {
      localStorage.removeItem(STORAGE_KEY_FREE_TRIAL_PROMO);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('startset:promo-status-changed', { detail: { active: false } }));
      }
    } catch (e) {
      console.error('Failed to clear free trial promo flag', e);
    }
  },

  /**
   * Authoritative check whether user has an active, non-expired 30-day Premium membership.
   * Rejects standalone localStorage flags and expired or forged timestamps.
   */
  isStandardPremiumActive(user?: UserProfile | null, nowMs?: number): boolean {
    const activeUser = user !== undefined ? user : this.getCurrentUser();
    return resolveMembershipStatus(activeUser, nowMs).isPremiumActive;
  },

  /**
   * Global Premium Access Guard: strictly requires an active, non-expired 30-day Premium window.
   */
  isPremiumActive(user?: UserProfile | null, nowMs?: number): boolean {
    return this.isStandardPremiumActive(user, nowMs);
  },

  /**
   * Activates a 30-day Premium period (or extends remaining window +30 days when already active).
   */
  verifyAndActivatePremium(
    billingCycle: SubscriptionBillingCycle = 'monthly',
    priceIdr: number = 49999,
    nowMs?: number
  ): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    activateOrExtendPremiumProfile(user, {
      nowMs,
      billingCycle,
      priceIdr,
      source: 'upgrade',
    });
    this.setPremiumUnlocked(true);
    try {
      localStorage.setItem(STORAGE_KEY_MEMBERSHIP_TIER, 'premium');
      localStorage.setItem(STORAGE_KEY_SUBSCRIPTION_STATUS, 'premium_active');
    } catch (e) {}
    this.saveCurrentUser(user);
    return user;
  },

  /**
   * Pilihan paket awal (Reguler vs Premium) serta perubahan paket (upgrade / downgrade / perpanjangan 30 hari).
   * Mencatat riwayat perubahan paket berdasarkan tanggal efektif tanpa memutasi data nutrisi/latihan/hidrasi lama.
   */
  selectPlan(
    tier: MembershipTier,
    billingCycle?: SubscriptionBillingCycle,
    customPriceIdr?: number,
    nowMs?: number
  ): UserProfile {
    let user = this.getCurrentUser();
    const effectiveNowMs = getSynchronizedNowMs(nowMs);
    const now = new Date(effectiveNowMs).toISOString();
    const todayLocal = getLocalDateString(new Date(effectiveNowMs));
    const priceIdr =
      tier === 'premium'
        ? customPriceIdr !== undefined
          ? customPriceIdr
          : user?.subscriptionPriceIdr || 49999
        : 0;

    if (!user) {
      user = {
        id: 'usr_' + effectiveNowMs,
        name: 'Member StartSehat',
        email: 'member@startset.app',
        createdAt: now,
        isGuest: true,
        membershipTier: 'free',
        subscriptionStatus: 'free_selected',
        subscriptionBillingCycle: billingCycle || (tier === 'premium' ? 'monthly' : undefined),
        subscriptionPriceIdr: tier === 'free' ? 0 : priceIdr,
        selectedPlanAt: now,
        membershipHistory:
          tier === 'free'
            ? [
                {
                  id: `mh_init_${todayLocal}`,
                  tier: 'free',
                  effectiveDate: todayLocal,
                  effectiveAt: now,
                  source: 'initial_plan',
                },
              ]
            : [],
        waterIntakeTodayMl: 0,
        lastWaterDate: todayLocal,
        streakDays: 0,
        lastActiveDate: todayLocal,
        completedWorkouts: {},
      };
      if (tier === 'premium') {
        activateOrExtendPremiumProfile(user, {
          nowMs: effectiveNowMs,
          billingCycle: billingCycle || 'monthly',
          priceIdr,
          source: 'initial_plan',
        });
      }
      this.saveCurrentUser(user);
    } else {
      if (tier === 'premium') {
        activateOrExtendPremiumProfile(user, {
          nowMs: effectiveNowMs,
          billingCycle: billingCycle || user.subscriptionBillingCycle || 'monthly',
          priceIdr,
          source: user.membershipHistory && user.membershipHistory.length > 0 ? 'upgrade' : 'initial_plan',
        });
      } else {
        const currentStatus = resolveMembershipStatus(user, effectiveNowMs);
        recordMembershipTransition(user, 'free', now, 'downgrade');
        user.membershipTier = 'free';
        user.subscriptionStatus = 'free_selected';
        user.selectedPlanAt = now;
        user.subscriptionPriceIdr = 0;
        user.premiumAccessEnabled = false;
        user.premiumAccessUpdatedAt = now;
        if (currentStatus.hasActivePremiumMembership || user.premiumExpiresAt || user.premiumStartedAt) {
          user.premiumExpiredAt = now;
        }
        if (user.assessment) {
          user.assessment.selectedPlan = 'free';
        }
      }
      this.saveCurrentUser(user);
    }

    try {
      localStorage.setItem(STORAGE_KEY_MEMBERSHIP_TIER, user.membershipTier || 'free');
      localStorage.setItem(
        STORAGE_KEY_SUBSCRIPTION_STATUS,
        user.subscriptionStatus || 'free_selected'
      );
      this.setPremiumUnlocked(this.isPremiumActive(user, effectiveNowMs));
    } catch (e) {}

    return user;
  },

  /**
   * Toggles temporary Premium feature access ON/OFF for an active, unexpired Premium user
   * without altering premiumStartedAt, premiumExpiresAt, or the 30-day countdown.
   */
  setPremiumAccessEnabled(
    enabled: boolean,
    options?: {
      user?: UserProfile | null;
      nowMs?: number;
      save?: boolean;
      skipSyncListener?: boolean;
      authorizedUid?: string | null;
    }
  ): SetPremiumAccessResult {
    const targetUser = options?.user !== undefined ? options.user : this.getCurrentUser();
    if (!targetUser) {
      return { success: false, changed: false, user: null, reason: 'missing_user' };
    }

    if (
      options?.authorizedUid !== undefined &&
      (!options.authorizedUid || options.authorizedUid !== targetUser.id)
    ) {
      return {
        success: false,
        changed: false,
        user: targetUser,
        reason: 'unauthorized',
      };
    }

    const result = setPremiumAccessEnabledOnProfile(targetUser, enabled, options?.nowMs);

    if (result.user) {
      this.setPremiumUnlocked(this.isPremiumActive(result.user, options?.nowMs));
      if (result.changed && options?.save !== false) {
        this.saveCurrentUser(result.user, { skipSyncListener: options?.skipSyncListener });
      }
    }

    return result;
  },

  // Feature Flag / Akses Fitur Premium (Tersinkronisasi langsung dengan status aktif, toggle ON/OFF, & kedaluwarsa 30 hari)
  isPremiumUnlocked(nowMs?: number): boolean {
    return this.isPremiumActive(undefined, nowMs);
  },

  setPremiumUnlocked(unlocked: boolean): void {
    try {
      if (unlocked) {
        localStorage.setItem(STORAGE_KEY_PREMIUM_UNLOCKED, 'true');
      } else {
        localStorage.removeItem(STORAGE_KEY_PREMIUM_UNLOCKED);
      }
    } catch (e) {
      console.error('Failed to set premium state', e);
    }
  },

  // Simpan entri analisis komposisi tubuh baru (Premium only)
  saveBodyCompositionEntry(entry: BodyCompositionEntry): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !this.isPremiumActive(user)) return null;

    if (!user.bodyCompositionHistory) {
      user.bodyCompositionHistory = [];
    }

    // Hindari duplikasi ID jika entri yang sama disimpan ulang (misal saat edit assessment)
    const existingIdx = user.bodyCompositionHistory.findIndex((item) => item.id === entry.id);
    if (existingIdx >= 0) {
      user.bodyCompositionHistory[existingIdx] = entry;
    } else {
      user.bodyCompositionHistory = [entry, ...user.bodyCompositionHistory];
    }
    user.latestBodyComposition = entry;

    // Sinkronkan data berat dan tinggi badan ke assessment jika ada
    if (user.assessment) {
      user.assessment.weightKg = entry.weightKg;
      user.assessment.heightCm = entry.heightCm;
      user.assessment.premiumBodyComp = entry;
      user.assessment.bodyCompositionTrack = 'premium_deep_analysis';
    }

    this.saveCurrentUser(user);
    return user;
  },

  // Hapus catatan riwayat pengukuran (Premium only)
  deleteBodyCompositionEntry(entryId: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !user.bodyCompositionHistory || !this.isPremiumActive(user)) return null;

    user.bodyCompositionHistory = user.bodyCompositionHistory.filter((item) => item.id !== entryId);
    user.latestBodyComposition = user.bodyCompositionHistory.length > 0 ? user.bodyCompositionHistory[0] : undefined;

    this.saveCurrentUser(user);
    return user;
  },

  // Dapatkan riwayat komposisi tubuh pengguna saat ini
  getBodyCompositionHistory(): BodyCompositionEntry[] {
    const user = this.getCurrentUser();
    return user?.bodyCompositionHistory || [];
  },

  // -------------------------------------------------------------
  // PANTAUAN GIZI & CATATAN MAKANAN HARIAN (PREMIUM)
  // -------------------------------------------------------------

  getDailyMealLog(dateStr?: string): DailyMealLog {
    const user = this.getCurrentUser();
    const targetDate = dateStr || getLocalDateString();
    const existingLog = user?.mealLogs?.[targetDate];
    if (existingLog) {
      return existingLog;
    }
    return {
      date: targetDate,
      items: [],
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      totalFiber: 0,
    };
  },

  saveFoodItem(item: LoggedFoodItem, dateStr?: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !this.isPremiumActive(user)) return null;

    // Privacy guard: strictly strip any accidental image/photo keys or data:image/blob URLs before persistence
    const forbiddenImageKeys = new Set([
      'imageUrl',
      'photoData',
      'imageData',
      'base64',
      'imageBase64',
      'photoUrl',
      'previewUrl',
      'blobUrl',
      'rawPhoto',
    ]);
    const cleanRecord: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(item as unknown as Record<string, unknown>)) {
      if (forbiddenImageKeys.has(key)) continue;
      if (typeof val === 'string' && (val.includes('data:image/') || val.startsWith('blob:'))) continue;
      cleanRecord[key] = val;
    }
    const sanitizedItem = cleanRecord as unknown as LoggedFoodItem;

    const targetDate = dateStr || resolveLocalDateString(sanitizedItem.loggedAt) || getLocalDateString();
    user.mealLogs = user.mealLogs || {};
    const dayLog: DailyMealLog = user.mealLogs[targetDate] || {
      date: targetDate,
      items: [],
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      totalFiber: 0,
    };

    if (user.deletedMealItemIds?.[sanitizedItem.id]) {
      delete user.deletedMealItemIds[sanitizedItem.id];
    }

    const existingIdx = dayLog.items.findIndex((i: LoggedFoodItem) => i.id === sanitizedItem.id);
    if (existingIdx >= 0) {
      dayLog.items[existingIdx] = sanitizedItem;
    } else {
      dayLog.items.push(sanitizedItem);
    }

    this.recomputeMealLogTotals(dayLog);
    user.mealLogs[targetDate] = dayLog;

    // Air putih murni otomatis menambah catatan hidrasi harian pengguna tanpa menambah kalori
    if (
      sanitizedItem.isWaterHydration ||
      sanitizedItem.foodKey === 'air_putih' ||
      sanitizedItem.name.toLowerCase().includes('air putih') ||
      sanitizedItem.name.toLowerCase().includes('air mineral')
    ) {
      const waterVol = sanitizedItem.volumeMl || sanitizedItem.weightGrams || 500;
      if (waterVol > 0) {
        const today = getLocalDateString();
        user.hydrationLogs = user.hydrationLogs || {};
        if (targetDate === today) {
          if (user.lastWaterDate && user.lastWaterDate !== today) {
            if ((user.waterIntakeTodayMl || 0) > 0) {
              user.hydrationLogs[user.lastWaterDate] = Math.max(
                user.hydrationLogs[user.lastWaterDate] || 0,
                user.waterIntakeTodayMl || 0
              );
            }
            user.waterIntakeTodayMl = 0;
          }
          user.waterIntakeTodayMl = (user.waterIntakeTodayMl || 0) + waterVol;
          user.lastWaterDate = today;
          user.hydrationLogs[today] = user.waterIntakeTodayMl;
        } else {
          user.hydrationLogs[targetDate] = (user.hydrationLogs[targetDate] || 0) + waterVol;
        }
      }
    }

    this.saveCurrentUser(user);
    return user;
  },

  saveFoodItemsBatch(
    items: LoggedFoodItem[],
    dateStr?: string,
    confirmationGroupId?: string
  ): { user: UserProfile | null; savedCount: number; skippedDuplicate: boolean } {
    const user = this.getCurrentUser();
    if (!user || !this.isPremiumActive(user) || !Array.isArray(items) || items.length === 0) {
      return { user: null, savedCount: 0, skippedDuplicate: false };
    }

    const targetDate = dateStr || resolveLocalDateString(items[0]?.loggedAt) || getLocalDateString();
    user.mealLogs = user.mealLogs || {};
    const dayLog: DailyMealLog = user.mealLogs[targetDate] || {
      date: targetDate,
      items: [],
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      totalFiber: 0,
    };

    if (
      confirmationGroupId &&
      dayLog.items.some((existing: LoggedFoodItem) => existing.confirmationGroupId === confirmationGroupId)
    ) {
      return { user, savedCount: 0, skippedDuplicate: true };
    }

    const forbiddenImageKeys = new Set([
      'imageUrl',
      'photoData',
      'imageData',
      'base64',
      'imageBase64',
      'photoUrl',
      'previewUrl',
      'blobUrl',
      'rawPhoto',
    ]);

    let savedCount = 0;
    let totalWaterDelta = 0;
    for (const rawItem of items) {
      const cleanRecord: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(rawItem as unknown as Record<string, unknown>)) {
        if (forbiddenImageKeys.has(key)) continue;
        if (typeof val === 'string' && (val.includes('data:image/') || val.startsWith('blob:'))) continue;
        cleanRecord[key] = val;
      }
      const sanitizedItem = cleanRecord as unknown as LoggedFoodItem;
      if (confirmationGroupId && !sanitizedItem.confirmationGroupId) {
        sanitizedItem.confirmationGroupId = confirmationGroupId;
      }

      if (dayLog.items.some((i: LoggedFoodItem) => i.id === sanitizedItem.id)) {
        continue;
      }
      if (user.deletedMealItemIds?.[sanitizedItem.id]) {
        delete user.deletedMealItemIds[sanitizedItem.id];
      }
      dayLog.items.push(sanitizedItem);
      savedCount += 1;

      if (
        sanitizedItem.isWaterHydration ||
        sanitizedItem.foodKey === 'air_putih' ||
        sanitizedItem.name.toLowerCase().includes('air putih') ||
        sanitizedItem.name.toLowerCase().includes('air mineral')
      ) {
        totalWaterDelta += sanitizedItem.volumeMl || sanitizedItem.weightGrams || 500;
      }
    }

    if (savedCount === 0) {
      return { user, savedCount: 0, skippedDuplicate: true };
    }

    this.recomputeMealLogTotals(dayLog);
    user.mealLogs[targetDate] = dayLog;

    if (totalWaterDelta > 0) {
      const today = getLocalDateString();
      user.hydrationLogs = user.hydrationLogs || {};
      if (targetDate === today) {
        if (user.lastWaterDate && user.lastWaterDate !== today) {
          if ((user.waterIntakeTodayMl || 0) > 0) {
            user.hydrationLogs[user.lastWaterDate] = Math.max(
              user.hydrationLogs[user.lastWaterDate] || 0,
              user.waterIntakeTodayMl || 0
            );
          }
          user.waterIntakeTodayMl = 0;
        }
        user.waterIntakeTodayMl = (user.waterIntakeTodayMl || 0) + totalWaterDelta;
        user.lastWaterDate = today;
        user.hydrationLogs[today] = user.waterIntakeTodayMl;
      } else {
        user.hydrationLogs[targetDate] = (user.hydrationLogs[targetDate] || 0) + totalWaterDelta;
      }
    }

    this.saveCurrentUser(user);
    return { user, savedCount, skippedDuplicate: false };
  },

  updateFoodItem(itemId: string, itemUpdates: Partial<LoggedFoodItem>, dateStr?: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !user.mealLogs || !this.isPremiumActive(user)) return null;

    const targetDate = dateStr || getLocalDateString();
    const dayLog = user.mealLogs[targetDate];
    if (!dayLog) return null;

    const itemIdx = dayLog.items.findIndex((i: LoggedFoodItem) => i.id === itemId);
    if (itemIdx === -1) return null;

    const forbiddenImageKeys = new Set([
      'imageUrl',
      'photoData',
      'imageData',
      'base64',
      'imageBase64',
      'photoUrl',
      'previewUrl',
      'blobUrl',
      'rawPhoto',
    ]);
    const cleanUpdates: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(itemUpdates as Record<string, unknown>)) {
      if (forbiddenImageKeys.has(key)) continue;
      if (typeof val === 'string' && (val.includes('data:image/') || val.startsWith('blob:'))) continue;
      cleanUpdates[key] = val;
    }

    const prevItem = dayLog.items[itemIdx];
    const isPrevWater = Boolean(
      prevItem.isWaterHydration ||
        prevItem.foodKey === 'air_putih' ||
        (prevItem.name || '').toLowerCase().includes('air putih') ||
        (prevItem.name || '').toLowerCase().includes('air mineral')
    );
    const prevWaterVol = isPrevWater ? prevItem.volumeMl || prevItem.weightGrams || 0 : 0;

    const updatedItem: LoggedFoodItem = {
      ...prevItem,
      ...(cleanUpdates as Partial<LoggedFoodItem>),
      updatedAt: new Date().toISOString(),
    };
    dayLog.items[itemIdx] = updatedItem;

    if (user.deletedMealItemIds?.[itemId]) {
      delete user.deletedMealItemIds[itemId];
    }

    const isNextWater = Boolean(
      updatedItem.isWaterHydration ||
        updatedItem.foodKey === 'air_putih' ||
        (updatedItem.name || '').toLowerCase().includes('air putih') ||
        (updatedItem.name || '').toLowerCase().includes('air mineral')
    );
    const nextWaterVol = isNextWater ? updatedItem.volumeMl || updatedItem.weightGrams || 0 : 0;
    const waterDelta = nextWaterVol - prevWaterVol;
    if (waterDelta !== 0) {
      const today = getLocalDateString();
      user.hydrationLogs = user.hydrationLogs || {};
      if (targetDate === today) {
        user.waterIntakeTodayMl = Math.max(0, (user.waterIntakeTodayMl || 0) + waterDelta);
        user.lastWaterDate = today;
        user.hydrationLogs[today] = user.waterIntakeTodayMl;
      } else {
        user.hydrationLogs[targetDate] = Math.max(0, (user.hydrationLogs[targetDate] || 0) + waterDelta);
      }
    }

    this.recomputeMealLogTotals(dayLog);
    user.mealLogs[targetDate] = dayLog;
    this.saveCurrentUser(user);
    return user;
  },

  deleteFoodItem(itemId: string, dateStr?: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !user.mealLogs || !this.isPremiumActive(user)) return null;

    const targetDate = dateStr || getLocalDateString();
    const dayLog = user.mealLogs[targetDate];
    if (!dayLog) return null;

    const deletedItem = dayLog.items.find((i: LoggedFoodItem) => i.id === itemId);
    dayLog.items = dayLog.items.filter((i: LoggedFoodItem) => i.id !== itemId);

    // Record deletion tombstone so deleted items never resurrect during Firestore sync
    const nextTombstones: Record<string, string> = {
      ...(user.deletedMealItemIds || {}),
      [itemId]: new Date().toISOString(),
    };
    const tombstoneEntries = Object.entries(nextTombstones)
      .sort((a, b) => b[1].localeCompare(a[1]))
      .slice(0, 200);
    user.deletedMealItemIds = Object.fromEntries(tombstoneEntries);

    if (
      deletedItem &&
      (deletedItem.isWaterHydration ||
        deletedItem.foodKey === 'air_putih' ||
        (deletedItem.name || '').toLowerCase().includes('air putih') ||
        (deletedItem.name || '').toLowerCase().includes('air mineral'))
    ) {
      const waterVol = deletedItem.volumeMl || deletedItem.weightGrams || 500;
      if (waterVol > 0) {
        const today = getLocalDateString();
        user.hydrationLogs = user.hydrationLogs || {};
        if (targetDate === today) {
          user.waterIntakeTodayMl = Math.max(0, (user.waterIntakeTodayMl || 0) - waterVol);
          user.lastWaterDate = today;
          user.hydrationLogs[today] = user.waterIntakeTodayMl;
        } else if (user.hydrationLogs[targetDate] !== undefined) {
          user.hydrationLogs[targetDate] = Math.max(0, user.hydrationLogs[targetDate] - waterVol);
        }
      }
    }

    this.recomputeMealLogTotals(dayLog);
    user.mealLogs[targetDate] = dayLog;
    this.saveCurrentUser(user);
    return user;
  },

  recomputeMealLogTotals(dayLog: DailyMealLog): void {
    let cal = 0;
    let prot = 0;
    let carb = 0;
    let fat = 0;
    let fib = 0;
    let totalWaterMl = 0;

    for (const item of dayLog.items) {
      cal += item.caloriesKcal || 0;
      prot += item.proteinG || 0;
      carb += item.carbsG || 0;
      fat += item.fatG || 0;
      fib += item.fiberG || 0;

      if (item.isWaterHydration || item.itemKind === 'beverage' || item.foodKey === 'air_putih') {
        totalWaterMl += item.volumeMl || item.weightGrams || 0;
      }
    }

    dayLog.totalCalories = Math.round(cal);
    dayLog.totalProtein = parseFloat(prot.toFixed(1));
    dayLog.totalCarbs = parseFloat(carb.toFixed(1));
    dayLog.totalFat = parseFloat(fat.toFixed(1));
    dayLog.totalFiber = parseFloat(fib.toFixed(1));
    dayLog.totalWaterFromDrinksMl = Math.round(totalWaterMl);
  },


  // -------------------------------------------------------------
  // FITUR PROFIL & DATA KEMAMPUAN LATIHAN
  // Sumber Data Tunggal Terhubung dengan Day 1 Assessment & Generator
  // -------------------------------------------------------------

  /**
   * Update or insert a bodyweight exercise capability record (e.g. push_up, pull_up, plank, squat, lunge).
   * Synchronizes directly with user.latestFitnessAssessment and user.assessment.
   */
  updateBodyweightCapability(record: {
    id: string;
    name: string;
    category?: 'upper_body' | 'core' | 'lower_body' | 'pull';
    movementVariation?: string;
    reps?: number;
    durationSeconds?: number;
    sets?: number;
    difficultyRating?: 1 | 2 | 3 | 4 | 5;
    notes?: string;
    measuredDate?: string;
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    // Preserve immutable initial Day 1 baseline before applying manual update
    ensureInitialBaselineSnapshot(user);

    const todayStr = record.measuredDate || getLocalDateString();
    const nowIso = new Date().toISOString();
    const mapped = resolveCapabilityMapping({
      exerciseId: record.id,
      exerciseName: record.name,
      movementVariation: record.movementVariation,
    });
    const capId = mapped?.capabilityExerciseId || record.id;

    // Ensure latestFitnessAssessment session exists
    if (!user.latestFitnessAssessment) {
      user.latestFitnessAssessment = {
        id: 'fa_' + Date.now(),
        date: todayStr,
        entryType: 'manual_entry',
        tests: [],
        dumbbellRecords: [],
        summaryBaseline: 'Data kemampuan latihan tercatat dari menu Profil & Kemampuan.',
      };
    }

    const session = user.latestFitnessAssessment;
    session.tests = session.tests || [];

    const existingIdx = session.tests.findIndex(
      (t) => t.id === record.id || t.id === capId || t.capabilityExerciseId === capId
    );
    const updatedTest: FitnessTestRecord = {
      id: capId,
      capabilityExerciseId: capId,
      name: record.name,
      category: record.category || (capId === 'plank' ? 'core' : capId === 'pull_up' ? 'pull' : capId === 'push_up' ? 'upper_body' : 'lower_body'),
      movementVariation: record.movementVariation || mapped?.movementVariation,
      reps: record.reps,
      durationSeconds: record.durationSeconds,
      sets: record.sets,
      difficultyRating: record.difficultyRating,
      status: 'completed' as const,
      notes: record.notes,
      measuredDate: todayStr,
      source: 'manual_capability',
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      session.tests[existingIdx] = {
        ...session.tests[existingIdx],
        ...updatedTest,
      };
    } else {
      session.tests.push(updatedTest);
    }

    if (user.capabilityDismissedAt) {
      delete user.capabilityDismissedAt[record.id];
      delete user.capabilityDismissedAt[capId];
    }

    session.date = todayStr;
    user.lastAssessmentRecordId = session.id;

    recordCapabilityHistoryEntry(user, {
      id: `ch_bw_${capId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      capabilityExerciseId: capId,
      exerciseName: record.name,
      category: 'bodyweight',
      action: 'manual_update',
      source: 'manual_capability',
      measuredDate: todayStr,
      recordedAt: nowIso,
      reps: record.reps,
      durationSeconds: record.durationSeconds,
      sets: record.sets,
      movementVariation: updatedTest.movementVariation,
      difficultyRating: record.difficultyRating,
      notes: record.notes,
    });

    // Special logic for pull-up: if user recorded pull-ups > 0, ensure pull-up bar access is recognized
    if (capId === 'pull_up' && (record.reps || 0) > 0 && user.assessment) {
      user.assessment.hasPullUpBarAccess = true;
      if (!user.assessment.specificEquipment) user.assessment.specificEquipment = ['bodyweight'];
      if (!user.assessment.specificEquipment.includes('pull_up_bar')) {
        user.assessment.specificEquipment.push('pull_up_bar');
      }
    }

    // Reconcile Registry safely (respecting manual edit timestamp over older PO logs)
    syncCapabilitiesFromPerformanceLogs(user);

    // Update fitnessAssessmentHistory ONLY if latest entry is not the immutable initial Day 1 baseline
    user.fitnessAssessmentHistory = user.fitnessAssessmentHistory || [];
    if (
      user.fitnessAssessmentHistory.length > 0 &&
      user.fitnessAssessmentHistory[0].id === session.id &&
      user.fitnessAssessmentHistory[0].id !== user.initialBaselineAssessment?.id
    ) {
      user.fitnessAssessmentHistory[0] = JSON.parse(JSON.stringify(session));
    }

    this.saveCurrentUser(user);
    return user;
  },

  /**
   * Update or insert a resistance / dumbbell / gym exercise capability record.
   * Preserves initialBaselineAssessment immutably while synchronizing user.latestFitnessAssessment and user.assessment.
   */
  saveResistanceCapability(record: {
    id: string;
    exerciseName: string;
    customExerciseName?: string;
    loadType: any;
    weightKg: number;
    reps: number;
    sets: number;
    notes?: string;
    category?: any;
    equipmentType?: any;
    measuredDate?: string;
    movementVariation?: string;
    difficultyRating?: 1 | 2 | 3 | 4 | 5;
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    // Preserve immutable initial Day 1 baseline before applying manual update
    ensureInitialBaselineSnapshot(user);

    const todayStr = record.measuredDate || getLocalDateString();
    const nowIso = new Date().toISOString();

    if (!user.latestFitnessAssessment) {
      user.latestFitnessAssessment = {
        id: 'fa_' + Date.now(),
        date: todayStr,
        entryType: 'manual_entry',
        tests: [],
        dumbbellRecords: [],
        summaryBaseline: 'Data kemampuan latihan tercatat dari menu Profil & Kemampuan.',
      };
    }

    const session = user.latestFitnessAssessment;
    session.dumbbellRecords = session.dumbbellRecords || [];

    const mapped = resolveCapabilityMapping({
      exerciseId: record.id,
      exerciseName: record.customExerciseName || record.exerciseName,
      loadType: record.loadType,
      weightKg: record.weightKg,
      movementVariation: record.movementVariation,
    });
    const capId = mapped?.capabilityExerciseId || record.id;

    const existingIdx = session.dumbbellRecords.findIndex(
      (r) =>
        r.id === record.id ||
        r.id === capId ||
        r.capabilityExerciseId === capId ||
        r.exerciseName.toLowerCase() === record.exerciseName.toLowerCase()
    );

    const resolvedVariation = record.movementVariation || mapped?.movementVariation;
    const fullRecord: DumbbellExerciseRecord = {
      ...record,
      id: capId,
      capabilityExerciseId: capId,
      movementVariation: resolvedVariation,
      measuredDate: todayStr,
      source: 'manual_capability',
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      session.dumbbellRecords[existingIdx] = fullRecord;
    } else {
      session.dumbbellRecords.push(fullRecord);
    }

    if (user.capabilityDismissedAt) {
      delete user.capabilityDismissedAt[capId];
      delete user.capabilityDismissedAt[record.id];
    }

    session.date = todayStr;
    user.lastAssessmentRecordId = session.id;

    // Synchronize to user.assessment.dumbbellRecords as well
    if (user.assessment) {
      user.assessment.dumbbellRecords = session.dumbbellRecords;
    }

    recordCapabilityHistoryEntry(user, {
      id: `ch_res_${capId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      capabilityExerciseId: capId,
      exerciseName: record.customExerciseName || record.exerciseName,
      category: 'resistance',
      action: 'manual_update',
      source: 'manual_capability',
      measuredDate: todayStr,
      recordedAt: nowIso,
      weightKg: record.weightKg,
      reps: record.reps,
      sets: record.sets,
      loadType: record.loadType,
      movementVariation: resolvedVariation,
      difficultyRating: record.difficultyRating,
      notes: record.notes,
    });

    // Reconcile Registry safely (respecting manual edit timestamp over older PO logs)
    syncCapabilitiesFromPerformanceLogs(user);

    // Update fitnessAssessmentHistory ONLY if latest entry is not the immutable initial Day 1 baseline
    user.fitnessAssessmentHistory = user.fitnessAssessmentHistory || [];
    if (
      user.fitnessAssessmentHistory.length > 0 &&
      user.fitnessAssessmentHistory[0].id === session.id &&
      user.fitnessAssessmentHistory[0].id !== user.initialBaselineAssessment?.id
    ) {
      user.fitnessAssessmentHistory[0] = JSON.parse(JSON.stringify(session));
    }

    this.saveCurrentUser(user);
    return user;
  },

  /**
   * Delete a capability record from Registry without ever erasing Progressive Overload history or Day 1 baseline.
   */
  deleteCapabilityRecord(category: 'bodyweight' | 'resistance', recordId: string): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    ensureInitialBaselineSnapshot(user);
    const dismissedIso = new Date().toISOString();
    const todayStr = getLocalDateString();
    user.capabilityDismissedAt = user.capabilityDismissedAt || {};
    user.capabilityDismissedAt[recordId] = dismissedIso;

    let deletedName = recordId;
    let resolvedCapId = recordId;

    if (user.latestFitnessAssessment) {
      const session = user.latestFitnessAssessment;
      if (category === 'bodyweight') {
        if (session.tests) {
          const matchedBw = session.tests.filter(
            (t) => t.id === recordId || t.capabilityExerciseId === recordId
          );
          for (const m of matchedBw) {
            if (m.capabilityExerciseId) {
              user.capabilityDismissedAt[m.capabilityExerciseId] = dismissedIso;
              resolvedCapId = m.capabilityExerciseId;
            }
            if (m.id) user.capabilityDismissedAt[m.id] = dismissedIso;
            if (m.name) deletedName = m.name;
          }
          session.tests = session.tests.filter(
            (t) => t.id !== recordId && t.capabilityExerciseId !== recordId
          );
        }
      } else {
        if (session.dumbbellRecords) {
          const matched = session.dumbbellRecords.filter(
            (r) => r.id === recordId || r.capabilityExerciseId === recordId
          );
          for (const m of matched) {
            if (m.capabilityExerciseId) {
              user.capabilityDismissedAt[m.capabilityExerciseId] = dismissedIso;
              resolvedCapId = m.capabilityExerciseId;
            }
            if (m.id) user.capabilityDismissedAt[m.id] = dismissedIso;
            if (m.exerciseName) deletedName = m.exerciseName;
          }
          session.dumbbellRecords = session.dumbbellRecords.filter(
            (r) => r.id !== recordId && r.capabilityExerciseId !== recordId
          );
        }
        if (user.assessment?.dumbbellRecords) {
          user.assessment.dumbbellRecords = user.assessment.dumbbellRecords.filter(
            (r: DumbbellExerciseRecord) =>
              r.id !== recordId && r.capabilityExerciseId !== recordId
          );
        }
      }
    }

    recordCapabilityHistoryEntry(user, {
      id: `ch_del_${resolvedCapId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      capabilityExerciseId: resolvedCapId,
      exerciseName: deletedName,
      category,
      action: 'manual_delete',
      source: 'manual_capability',
      measuredDate: todayStr,
      recordedAt: dismissedIso,
    });

    this.saveCurrentUser(user);
    return user;
  },

  /**
   * Update basic profile parameters safely without resetting history or streaks.
   */
  updateBasicProfile(data: Partial<UserAssessment>): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const existingGoal = resolveActivePhysicalGoal(user);

    // Strict sanitization of equipment flags
    if (data.equipment === 'bodyweight_only') {
      data.hasDumbbells = false;
      data.hasBench = false;
      data.hasBarbell = false;
      (user as any).hasGymAccess = false;
      (user as any).hasDumbbells = false;
      (user as any).equipment = 'bodyweight_only';
      if (!data.hasPullUpBarAccess) {
        data.hasPullUpBarAccess = false;
      }
    } else if (data.equipment === 'full_gym') {
      data.hasDumbbells = true;
      data.hasBench = true;
      data.hasBarbell = true;
      data.hasPullUpBarAccess = true;
      (user as any).hasGymAccess = true;
      (user as any).equipment = 'full_gym';
    }

    // Never silently overwrite user's chosen Physical Goal during biometric edits unless explicitly passed
    const preservedGoal = data.muscleStrategy ? normalizePhysicalGoal(data.muscleStrategy) : existingGoal;

    user.assessment = {
      ...(user.assessment || ({} as any)),
      ...data,
      goal: data.goal || user.assessment?.goal || 'muscle_building',
      muscleStrategy: preservedGoal,
      version: ((user.assessment?.version || 1) + 1),
      completedAt: new Date().toISOString(),
    };
    user.activePhysicalGoal = preservedGoal;

    // Refresh AI Goal & AI Program suggestions separately WITHOUT overwriting user's chosen Physical Goal
    const lang = user.preferredLanguage || 'id';
    user.aiRecommendedGoal = evaluateAiRecommendedPhysicalGoal(user, lang);
    user.aiRecommendedProgram = recommendWorkoutProgramForUser(user, preservedGoal, lang);

    // If user has a separate appliedProgramEquipmentOverride snapshot, propagate non-equipment
    // profile updates (e.g., preferredDuration, level, daysPerWeek, trainingExperience, complaints)
    // while keeping its equipment snapshot intact unless equipment itself changed in this call.
    if (user.appliedProgramEquipmentOverride) {
      const {
        equipment: _eq,
        hasDumbbells: _hd,
        hasBench: _hb,
        hasBarbell: _hbar,
        hasPullUpBarAccess: _hpub,
        specificEquipment: _seq,
        dumbbellConfig: _dc,
        dumbbellType: _dt,
        dumbbellMinWeightKg: _dmin,
        dumbbellMaxWeightKg: _dmax,
        dumbbellStepKg: _dstep,
        dumbbellFixedWeightKg: _dfix,
        equipmentInventory: _einv,
        ...nonEquipmentUpdates
      } = data as Record<string, any>;

      user.appliedProgramEquipmentOverride = {
        ...user.appliedProgramEquipmentOverride,
        ...(data.equipment ? data : nonEquipmentUpdates),
        goal: data.goal || user.appliedProgramEquipmentOverride.goal || 'muscle_building',
        muscleStrategy: preservedGoal,
      };
    }

    // Sync Country of Origin & dietary preference fields without touching mealLogs/workouts
    const dietTouchKeys = [
      'countryOfOrigin',
      'halalPriority',
      'dietaryPreference',
      'foodAllergies',
      'dislikedFoods',
      'foodBudget',
    ] as const;
    if (dietTouchKeys.some((k) => k in data)) {
      const nowDietIso = new Date().toISOString();
      const targetAssessment = user.assessment!;
      if ('countryOfOrigin' in data) {
        const cleanedCountry = (data.countryOfOrigin || '').trim().toUpperCase();
        user.countryOfOrigin = cleanedCountry;
        targetAssessment.countryOfOrigin = cleanedCountry;
      }
      if ('halalPriority' in data) {
        user.halalPriority = data.halalPriority;
        targetAssessment.halalPriority = data.halalPriority;
      }
      if ('dietaryPreference' in data) {
        user.dietaryPreference = data.dietaryPreference;
        targetAssessment.dietaryPreference = data.dietaryPreference;
      }
      if ('foodAllergies' in data) {
        user.foodAllergies = data.foodAllergies ? [...data.foodAllergies] : [];
        targetAssessment.foodAllergies = user.foodAllergies;
      }
      if ('dislikedFoods' in data) {
        user.dislikedFoods = data.dislikedFoods ? [...data.dislikedFoods] : [];
        targetAssessment.dislikedFoods = user.dislikedFoods;
      }
      if ('foodBudget' in data) {
        user.foodBudget = data.foodBudget;
        targetAssessment.foodBudget = data.foodBudget;
      }
      user.dietaryPreferencesUpdatedAt = nowDietIso;
      targetAssessment.dietaryPreferencesUpdatedAt = nowDietIso;
    }

    // Keep user top-level mirrors synchronized
    if (data.equipment) {
      (user as any).equipment = data.equipment;
    }
    if (data.hasDumbbells !== undefined) {
      (user as any).hasDumbbells = data.hasDumbbells;
    }

    this.saveCurrentUser(user);
    this.recalibrateActiveProgram();
    return this.getCurrentUser();
  },

  /**
   * Safely updates Country of Origin and dietary/allergy/budget preferences
   * without altering workout schedules, active Physical Goal, or deleting mealLogs/history.
   */
  updateDietaryPreferences(updates: {
    countryOfOrigin?: string;
    halalPriority?: boolean;
    dietaryPreference?: UserAssessment['dietaryPreference'];
    foodAllergies?: UserAssessment['foodAllergies'];
    dislikedFoods?: string[];
    foodBudget?: UserAssessment['foodBudget'];
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const nowIso = new Date().toISOString();
    const cleanedCountry =
      updates.countryOfOrigin !== undefined
        ? updates.countryOfOrigin.trim().toUpperCase()
        : user.countryOfOrigin ?? user.assessment?.countryOfOrigin ?? '';

    user.countryOfOrigin = cleanedCountry;
    if (updates.halalPriority !== undefined) user.halalPriority = updates.halalPriority;
    if (updates.dietaryPreference !== undefined) user.dietaryPreference = updates.dietaryPreference;
    if (updates.foodAllergies !== undefined) user.foodAllergies = [...updates.foodAllergies];
    if (updates.dislikedFoods !== undefined) user.dislikedFoods = [...updates.dislikedFoods];
    if (updates.foodBudget !== undefined) user.foodBudget = updates.foodBudget;
    user.dietaryPreferencesUpdatedAt = nowIso;

    if (user.assessment) {
      user.assessment = {
        ...user.assessment,
        countryOfOrigin: cleanedCountry,
        ...(updates.halalPriority !== undefined ? { halalPriority: updates.halalPriority } : {}),
        ...(updates.dietaryPreference !== undefined ? { dietaryPreference: updates.dietaryPreference } : {}),
        ...(updates.foodAllergies !== undefined ? { foodAllergies: [...updates.foodAllergies] } : {}),
        ...(updates.dislikedFoods !== undefined ? { dislikedFoods: [...updates.dislikedFoods] } : {}),
        ...(updates.foodBudget !== undefined ? { foodBudget: updates.foodBudget } : {}),
        dietaryPreferencesUpdatedAt: nowIso,
        version: (user.assessment.version || 1) + 1,
      };
    }

    this.saveCurrentUser(user);
    return this.getCurrentUser();
  },

  /**
   * Explicitly changes the user's active Physical Goal anytime (e.g. from Profile -> Edit Profil Dasar)
   * after user confirmation. Preserves all workout logs, meal logs, weight/body comp, streaks, and
   * never silently overwrites active workout program unless applyRecommendedProgram is explicitly true.
   */
  changePhysicalGoal(params: {
    nextGoal: MuscleGrowthStrategy;
    applyRecommendedProgram?: boolean;
    applyProgramId?: string;
    applySplitType?: WorkoutSplitType;
    stageProgramProposalIfNeeded?: boolean;
    source?: 'onboarding' | 'profile_edit' | 'ai_accepted';
    assessmentUpdates?: Partial<UserAssessment>;
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const nowIso = new Date().toISOString();
    const lang = user.preferredLanguage || 'id';
    const previousGoal = resolveActivePhysicalGoal(user);
    const nextGoal = normalizePhysicalGoal(params.nextGoal);

    if (params.assessmentUpdates) {
      user.assessment = {
        ...(user.assessment || ({} as any)),
        ...params.assessmentUpdates,
        goal: params.assessmentUpdates.goal || user.assessment?.goal || 'muscle_building',
      };
    }
    if (user.assessment) {
      user.assessment.muscleStrategy = nextGoal;
      user.assessment.version = (user.assessment.version || 1) + 1;
      user.assessment.completedAt = nowIso;
    }
    if (user.appliedProgramEquipmentOverride) {
      user.appliedProgramEquipmentOverride.muscleStrategy = nextGoal;
    }

    user.activePhysicalGoal = nextGoal;
    user.physicalGoalUpdatedAt = nowIso;
    user.physicalGoalSource = params.source === 'ai_accepted' ? 'ai_accepted' : 'user';

    const aiGoalRec = evaluateAiRecommendedPhysicalGoal(user, lang);
    const aiProgRec = recommendWorkoutProgramForUser(user, nextGoal, lang);
    const macroTargets = computeUserNutritionTargets(user, nextGoal, lang).targets;

    user.aiRecommendedGoal = aiGoalRec;
    user.aiRecommendedProgram = aiProgRec;

    const shouldApplyProgram = Boolean(params.applyRecommendedProgram || params.applyProgramId);
    const historyEntry: PhysicalGoalHistoryEntry = {
      id: `pgoal_${Date.now()}`,
      previousGoal,
      newGoal: nextGoal,
      source: params.source || 'profile_edit',
      changedAt: nowIso,
      aiRecommendedAtChange: aiGoalRec.recommendedGoal,
      dailyCaloriesSnapshot: macroTargets.dailyCalories,
      macroSnapshot: {
        proteinGrams: macroTargets.proteinGrams,
        carbGrams: macroTargets.carbGrams,
        fatGrams: macroTargets.fatGrams,
      },
      programAdjustmentApplied: shouldApplyProgram,
    };
    user.physicalGoalHistory = [historyEntry, ...(user.physicalGoalHistory || [])].slice(0, 30);

    if (shouldApplyProgram) {
      const targetProgramId = params.applyProgramId || aiProgRec.programId;
      const targetSplit = params.applySplitType || aiProgRec.recommendedSplit;
      user.pendingGoalProgramAdjustment = undefined;
      this.saveCurrentUser(user);
      if (targetProgramId && getProgramById(targetProgramId)) {
        this.switchProgram(targetProgramId, targetSplit);
      } else {
        this.recalibrateActiveProgram();
      }
      return this.getCurrentUser();
    }

    if (params.stageProgramProposalIfNeeded !== false && previousGoal !== nextGoal) {
      user.pendingGoalProgramAdjustment = buildPendingGoalProgramAdjustment({
        previousGoal,
        nextGoal,
        user,
        lang,
      });
    } else if (previousGoal === nextGoal) {
      user.pendingGoalProgramAdjustment = undefined;
    }

    this.saveCurrentUser(user);
    this.recalibrateActiveProgram();
    return this.getCurrentUser();
  },

  /**
   * Saves user-customized workout program split, frequency, training vs rest days, and duration
   * while preserving all workout logs, progressive overload logs, and capability records.
   */
  applyCustomWorkoutSchedule(config: {
    daysPerWeek: number;
    preferredDuration: WorkoutDuration;
    selectedSplit: WorkoutSplitType;
    programId?: string;
    trainingDayIndices?: number[];
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const nowIso = new Date().toISOString();
    const clampedDays = Math.max(2, Math.min(6, Math.round(config.daysPerWeek || 3)));
    const normalizedIndices =
      Array.isArray(config.trainingDayIndices) && config.trainingDayIndices.length >= 2
        ? Array.from(
            new Set(
              config.trainingDayIndices.filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
            )
          ).sort((a, b) => a - b)
        : undefined;

    const effectiveDays = normalizedIndices ? normalizedIndices.length : clampedDays;

    if (user.assessment) {
      user.assessment.daysPerWeek = effectiveDays;
      user.assessment.preferredDuration = config.preferredDuration;
      user.assessment.selectedSplit = config.selectedSplit;
      user.assessment.version = (user.assessment.version || 1) + 1;
    }

    const activeGoal = resolveActivePhysicalGoal(user);
    const aiProgRec = recommendWorkoutProgramForUser(user, activeGoal, user.preferredLanguage || 'id');
    const resolvedProgramId =
      config.programId ||
      (config.selectedSplit === 'ai_recommended'
        ? aiProgRec.programId
        : config.selectedSplit === 'full_body'
        ? 'split_full_body'
        : config.selectedSplit === 'upper_lower'
        ? 'split_upper_lower'
        : config.selectedSplit === 'body_part'
        ? 'split_body_part'
        : 'split_ppl');

    const scheduleConfig: CustomWorkoutScheduleConfig = {
      daysPerWeek: effectiveDays,
      preferredDuration: config.preferredDuration,
      selectedSplit: config.selectedSplit,
      activeProgramId: resolvedProgramId,
      trainingDayIndices: normalizedIndices,
      updatedAt: nowIso,
    };

    user.customWorkoutSchedule = scheduleConfig;
    user.aiRecommendedProgram = aiProgRec;
    user.pendingGoalProgramAdjustment = undefined;
    this.saveCurrentUser(user);

    if (resolvedProgramId && getProgramById(resolvedProgramId)) {
      this.switchProgram(resolvedProgramId, config.selectedSplit);
    } else {
      this.recalibrateActiveProgram();
    }
    return this.getCurrentUser();
  },

  /**
   * Explicitly applies the pending AI workout program adjustment proposed after a Physical Goal change.
   */
  applyPendingGoalProgramAdjustment(): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !user.pendingGoalProgramAdjustment) return user || null;

    const pending: PendingGoalProgramAdjustment = user.pendingGoalProgramAdjustment;
    user.pendingGoalProgramAdjustment = undefined;
    this.saveCurrentUser(user);

    if (getProgramById(pending.recommendedProgramId)) {
      return this.switchProgram(pending.recommendedProgramId, pending.recommendedSplit);
    }
    return this.recalibrateActiveProgram();
  },

  dismissPendingGoalProgramAdjustment(): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;
    user.pendingGoalProgramAdjustment = undefined;
    this.saveCurrentUser(user);
    return this.getCurrentUser();
  },

  /**
   * Recalibrate active program with latest capabilities without disturbing completed workouts.
   */
  recalibrateActiveProgram(): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user || !user.assessment || !user.activeProgramId) return null;

    const resolvedProg = getProgramById(user.activeProgramId);
    if (!resolvedProg) return null;

    try {
      const { adaptedProgram } = adaptProgramToUser(resolvedProg, user);
      if (adaptedProgram) {
        user.lastGeneratedProgramId = user.activeProgramId;
        this.saveCurrentUser(user);
      }
    } catch (e) {
      console.error('Recalibrate program failed', e);
    }
    return user;
  },

  /**
   * Retrieves active week number for the user's ongoing program cycle. Defaults to 1.
   */
  getCurrentProgramWeek(user?: UserProfile | null): number {
    const u = user || this.getCurrentUser();
    return u?.currentProgramWeek || 1;
  },

  /**
   * Retrieves any existing submitted weekly evaluation for a specific program and week.
   */
  getWeeklyEvaluation(
    programId: string,
    weekNumber: number,
    user?: UserProfile | null
  ): WeeklyEvaluationRecord | undefined {
    const u = user || this.getCurrentUser();
    if (!u || !Array.isArray(u.weeklyEvaluations)) return undefined;
    return u.weeklyEvaluations.find(
      (e) => e.programId === programId && e.weekNumber === weekNumber
    );
  },

  /**
   * Saves the draft flame rating selection temporarily without marking evaluation as final/submitted.
   * This guarantees user selections remain visible across page reloads before submitting.
   */
  saveDraftWeeklyRating(rating: DifficultyRating, user?: UserProfile | null): UserProfile | null {
    const targetUser = user || this.getCurrentUser();
    if (!targetUser || !this.isPremiumActive(targetUser)) return null;
    targetUser.draftWeeklyRating = rating;
    this.saveCurrentUser(targetUser);
    return targetUser;
  },

  /**
   * Evaluates weekly program progress and submits weekly evaluation if mandatory sessions are satisfied.
   * Rules enforced:
   * 1. Requires active, non-expired Premium membership.
   * 2. Requires all non-rest workout days scheduled for the active week to be truly completed in completedWorkouts.
   * 3. Rejects submission with exact prompt message if any mandatory session is missing:
   *    "Selesaikan program latihan minggu ini terlebih dahulu."
   * 4. Prevents accidental duplicate submissions for the same week.
   * 5. Saves evaluation record, links to user, advances week cycle (e.g. Week 1 -> Week 2),
   *    clears draft rating, recalibrates next week's program, and preserves all completed workouts history.
   */
  submitWeeklyEvaluation(
    rating: DifficultyRating,
    userNotes?: string,
    todayDateKey?: string
  ): {
    success: boolean;
    message: string;
    updatedUser?: UserProfile;
    evaluation?: WeeklyEvaluationRecord;
    missingDays?: number[];
  } {
    if (this._simulateFailure) {
      console.warn('StorageService: Simulated failure in submitWeeklyEvaluation');
      return { success: false, message: 'Gagal menyimpan evaluasi (simulated failure).' };
    }

    const user = this.getCurrentUser();
    if (!user) {
      return { success: false, message: 'User profile tidak ditemukan.' };
    }

    if (!this.isPremiumActive(user)) {
      return {
        success: false,
        message: 'Evaluasi mingguan & kalibrasi hanya tersedia untuk anggota Premium aktif.',
      };
    }

    const activeProgramId = user.activeProgramId || 'beginner_foundation';
    const resolvedProg = getProgramById(activeProgramId) || WORKOUT_PROGRAMS[0];
    const lifecycle = resolveWeeklyEvaluationLifecycle(resolvedProg, user, todayDateKey);

    // Guard against duplicate submission when current cycle evaluation is already submitted
    if (lifecycle.phase === 'submitted') {
      return {
        success: false,
        message: `Evaluasi mingguan untuk Minggu ${lifecycle.evaluationWeek} sudah berhasil dikirim sebelumnya.`,
      };
    }

    const currentWeek = lifecycle.evaluationWeek;
    const status = lifecycle.completionStatus;

    if (lifecycle.phase !== 'available' || !status.isComplete) {
      return {
        success: false,
        message: 'Selesaikan program latihan minggu ini terlebih dahulu.',
        missingDays: status.missingDays,
      };
    }

    // Strict idempotency guard: one submitted evaluation per (userId/programId/weekNumber)
    user.weeklyEvaluations = user.weeklyEvaluations || [];
    const alreadySubmitted = user.weeklyEvaluations.some(
      (e) => e.programId === activeProgramId && e.weekNumber === currentWeek && e.status === 'submitted'
    );
    if (alreadySubmitted) {
      return {
        success: false,
        message: `Evaluasi mingguan untuk Minggu ${currentWeek} sudah berhasil dikirim sebelumnya.`,
      };
    }

    const nextProgramWeek = currentWeek + 1;

    // Construct immutable evaluation record
    const evalRecord: WeeklyEvaluationRecord = {
      id: `weval_${activeProgramId}_w${currentWeek}_${Date.now()}`,
      userId: user.id,
      programId: activeProgramId,
      weekNumber: currentWeek,
      difficultyRating: rating,
      submittedAt: new Date().toISOString(),
      completedWorkoutsCount: status.completedCount,
      totalRequiredSessions: status.totalRequired,
      status: 'submitted',
      userNotes: userNotes?.trim() || undefined,
      adaptedTargetWeek: nextProgramWeek,
    };

    // Compute adaptive summary cleanly before saving so both record & adapted curriculum align
    try {
      const previewUser: UserProfile = {
        ...user,
        currentProgramWeek: nextProgramWeek,
        weeklyEvaluations: [...user.weeklyEvaluations, evalRecord],
        latestWeeklyEvaluation: evalRecord,
      };
      const adaptedPreview = adaptProgramToUser(resolvedProg, previewUser);
      if (adaptedPreview.insights.weeklyEvaluationAdaptation?.summary) {
        evalRecord.adaptationSummary = adaptedPreview.insights.weeklyEvaluationAdaptation.summary;
      }
    } catch {
      // Fallback safely if preview adaptation throws
    }

    user.weeklyEvaluations.push(evalRecord);
    user.latestWeeklyEvaluation = evalRecord;
    user.draftWeeklyRating = undefined; // Clear temporary draft selection
    user.currentProgramWeek = nextProgramWeek; // Advance adaptive curriculum week for next week's workout menu

    // Save user profile without modifying or erasing previous workout history
    this.saveCurrentUser(user);

    // Recalibrate next week's program adapting to the evaluation rating & performance history
    this.recalibrateActiveProgram();

    const refreshedUser = this.getCurrentUser() || user;
    return {
      success: true,
      message: 'Evaluasi mingguan berhasil dikirim.',
      updatedUser: refreshedUser,
      evaluation: evalRecord,
    };
  },

  /**
   * Saves detailed equipment inventory changes for ANY user (bodyweight or gym) without resetting
   * any progress, streak, workout history, Day 1 baseline, or Progressive Overload logs.
   * Optionally stages a deferred AdaptiveProgramProposal pending explicit user confirmation.
   */
  saveEquipmentInventory(
    inventory: UserEquipmentInventory,
    options?: {
      proposal?: AdaptiveProgramProposal;
      previousAssessmentSnapshot?: UserAssessment;
    }
  ): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    const nowIso = new Date().toISOString();
    const normalizedInventory: UserEquipmentInventory = {
      ...inventory,
      updatedAt: nowIso,
    };

    const existingAssessment: UserAssessment = user.assessment || {
      goal: 'muscle_building',
      level: 'beginner',
      equipment: 'bodyweight_only',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
    };

    const priorSnapshot: UserAssessment = JSON.parse(
      JSON.stringify(options?.previousAssessmentSnapshot || existingAssessment)
    );

    const patchedAssessment = {
      ...existingAssessment,
      ...inventoryToAssessmentPatch(normalizedInventory, existingAssessment),
      version: (existingAssessment.version || 1) + 1,
    } as UserAssessment;

    user.programStartDate =
      user.programStartDate ||
      user.initialBaselineAssessment?.date ||
      user.createdAt ||
      getLocalDateString();

    user.equipmentInventory = normalizedInventory;
    user.equipmentUpdatedAt = nowIso;
    user.assessment = patchedAssessment;
    (user as any).equipment = patchedAssessment.equipment;
    (user as any).hasDumbbells = patchedAssessment.hasDumbbells;

    if (options?.proposal) {
      // Keep the schedule on the pre-edit equipment snapshot until user explicitly confirms adaptation
      if (!user.appliedProgramEquipmentOverride) {
        user.appliedProgramEquipmentOverride = priorSnapshot;
      }
      user.pendingEquipmentAdaptation = {
        proposal: options.proposal,
        previousEquipmentSnapshot: user.appliedProgramEquipmentOverride,
        nextInventory: normalizedInventory,
      };
    }

    ensureInitialBaselineSnapshot(user);
    this.saveCurrentUser(user);
    return this.getCurrentUser() || user;
  },

  /**
   * Confirms & applies the staged adaptive workout program:
   * - Archives a traceable snapshot of the previous workout schedule before applying
   * - Unlocks active schedule generation on the new equipment
   * - Optionally records ONLY user-checked confirmed initial weights in Capability Registry
   * - NEVER resets streakDays, completedWorkouts, logs, or Day 1 baseline.
   */
  applyEquipmentProgramAdaptation(options?: {
    previousScheduleSnapshot?: WorkoutDay[];
    programId?: string;
    programTitle?: string;
    previousTools?: SpecificEquipment[];
    previousToolsLabel?: string;
    exerciseLoadDecisions?: Array<{
      capabilityExerciseId?: string;
      exerciseName: string;
      weightKg?: number;
      loadType?: DumbbellLoadType;
      reps?: number;
      sets?: number;
      saveToCapabilityRegistry?: boolean;
    }>;
  }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    user.programStartDate =
      user.programStartDate ||
      user.initialBaselineAssessment?.date ||
      user.createdAt ||
      getLocalDateString();

    if (options?.previousScheduleSnapshot && options.previousScheduleSnapshot.length > 0) {
      const snapshotRecord: ProgramSnapshotRecord = {
        id: `snap_${Date.now()}`,
        savedAt: new Date().toISOString(),
        reason: 'equipment_change',
        programId: options.programId || user.activeProgramId || 'beginner_foundation',
        programTitle: options.programTitle || 'Program Aktif Sebelum Adaptasi',
        equipmentSummary:
          options.previousToolsLabel ||
          user.pendingEquipmentAdaptation?.proposal.previousToolsLabel ||
          'Konfigurasi Sebelumnya',
        equipmentSnapshot:
          options.previousTools ||
          user.appliedProgramEquipmentOverride?.specificEquipment ||
          ['bodyweight'],
        schedule: JSON.parse(JSON.stringify(options.previousScheduleSnapshot)),
      };
      const existingHistory = user.programAdaptationHistory || [];
      user.programAdaptationHistory = [snapshotRecord, ...existingHistory].slice(0, 20);
    }

    // Clear deferral override so active program uses the updated user.equipmentInventory & user.assessment
    user.appliedProgramEquipmentOverride = undefined;
    user.pendingEquipmentAdaptation = undefined;
    if (user.assessment) {
      user.assessment.version = (user.assessment.version || 1) + 1;
    }

    this.saveCurrentUser(user);

    // Optionally record ONLY user-confirmed starting capabilities (never fabricated)
    if (options?.exerciseLoadDecisions && options.exerciseLoadDecisions.length > 0) {
      const todayStr = getLocalDateString();
      for (const decision of options.exerciseLoadDecisions) {
        if (
          decision.saveToCapabilityRegistry &&
          decision.weightKg !== undefined &&
          decision.weightKg > 0
        ) {
          this.saveResistanceCapability({
            id:
              decision.capabilityExerciseId ||
              `res_${decision.exerciseName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            exerciseName: decision.exerciseName,
            weightKg: decision.weightKg,
            reps: decision.reps || 10,
            sets: decision.sets || 3,
            loadType: decision.loadType || 'per_dumbbell',
            measuredDate: todayStr,
            notes: 'Beban awal terkonfirmasi saat adaptasi equipment baru',
          });
        }
      }
    }

    return this.getCurrentUser() || user;
  },

  /**
   * Dismisses the pending adaptation banner if the user chooses to keep their current schedule for now
   * (while keeping all newly added equipment active in Profile, Capability Registry, and Progressive Overload).
   */
  dismissPendingEquipmentAdaptation(options?: { keepCurrentSchedule?: boolean }): UserProfile | null {
    const user = this.getCurrentUser();
    if (!user) return null;

    user.pendingEquipmentAdaptation = undefined;
    if (options?.keepCurrentSchedule === false) {
      user.appliedProgramEquipmentOverride = undefined;
    }
    this.saveCurrentUser(user);
    return this.getCurrentUser() || user;
  },

  // Reset all application data in local storage
  resetAllData(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_CURRENT_USER);
      localStorage.removeItem(STORAGE_KEY_USERS_DB);
      localStorage.removeItem(STORAGE_KEY_THEME);
      localStorage.removeItem(STORAGE_KEY_PREMIUM_UNLOCKED);
      localStorage.removeItem(STORAGE_KEY_MEMBERSHIP_TIER);
      localStorage.removeItem(STORAGE_KEY_SUBSCRIPTION_STATUS);
      localStorage.removeItem(STORAGE_KEY_ACTIVE_VIEW);
      localStorage.removeItem(STORAGE_KEY_FREE_TRIAL_PROMO);
    } catch (e) {}
  },
};

