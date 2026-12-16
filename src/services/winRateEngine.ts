import { AppLanguage, MembershipHistoryEntry, MembershipTier, UserProfile, WorkoutDay, WorkoutProgram } from '../types';
import { getProgramById } from './programEngine';
import {
  calculateBMR,
  calculateMacronutrientTargets,
  calculateTDEE,
} from './nutritionEngine';
import { computeUserNutritionTargets } from './physicalGoalService';
import { isAssessmentOnlyWorkoutRecord, mergeMembershipHistories } from './storageService';
import {
  extractDateFromKey as extractDatePrefix,
  getLocalDateString,
  resolveLocalDateString,
  shiftLocalDate as shiftCalendarDate,
} from './dateService';

export type WinRatePeriod = '7d' | '30d' | 'all';

export type NutrientIndicatorKey = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber';

export type NutrientTargetStatus = 'optimal' | 'under' | 'over' | 'no_data';

export type CategoryDailyStatus = 'evaluated' | 'pending' | 'rest_day' | 'no_data' | 'not_applicable';

export interface NutrientIndicatorBreakdown {
  key: NutrientIndicatorKey;
  label: string;
  scorePercent: number | null;
  averageConsumed: number | null;
  target: number | null;
  unit: string;
  status: NutrientTargetStatus;
}

export interface WorkoutDailyEntry {
  date: string;
  dayNumber: number;
  title: string;
  percent: number;
  completedExercises: number;
  plannedExercises: number;
}

export interface WorkoutPerformanceResult {
  score: number | null;
  hasData: boolean;
  daysLogged: number;
  fullSessionsCount: number;
  partialSessionsCount: number;
  dailyEntries: WorkoutDailyEntry[];
}

export interface NutritionPerformanceResult {
  score: number | null;
  hasData: boolean;
  daysLogged: number;
  evaluatedDaysCount: number;
  isAvailableInCurrentPlan: boolean;
  hasHistoricalPremiumData: boolean;
  indicators: NutrientIndicatorBreakdown[];
}

export interface HydrationPerformanceResult {
  score: number | null;
  hasData: boolean;
  daysLogged: number;
  evaluatedDaysCount: number;
  averageConsumedMl: number | null;
  targetMl: number;
}

export interface DailyWinRateEntry {
  date: string;
  planTier: MembershipTier;
  isPastDay: boolean;
  isRestDay: boolean;
  workoutScore: number | null;
  nutritionScore: number | null;
  hydrationScore: number | null;
  workoutStatus: CategoryDailyStatus;
  nutritionStatus: CategoryDailyStatus;
  hydrationStatus: CategoryDailyStatus;
  dailyOverall: number | null;
  isEvaluated: boolean;
}

export interface WinRateSummary {
  period: WinRatePeriod;
  referenceDate: string;
  currentPlanTier: MembershipTier;
  hasMixedPlanHistory: boolean;
  evaluatedFreeDaysCount: number;
  evaluatedPremiumDaysCount: number;
  overallScore: number | null;
  hasEnoughData: boolean;
  evaluatedDaysCount: number;
  unfinishedTodayExcluded: boolean;
  dailyBreakdowns: DailyWinRateEntry[];
  isCompleteAllThree: boolean;
  activeCategoriesCount: number;
  totalCategoriesCount: 2 | 3;
  workout: WorkoutPerformanceResult;
  nutrition: NutritionPerformanceResult;
  hydration: HydrationPerformanceResult;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function roundWinRateScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatWinRatePercent(
  value: number | null | undefined,
  language: AppLanguage = 'id'
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const rounded = roundWinRateScore(value);
  if (Number.isInteger(rounded)) {
    return `${rounded}%`;
  }
  const fixed = rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  const localized = language === 'id' ? fixed.replace('.', ',') : fixed;
  return `${localized}%`;
}

export function shiftLocalDate(dateStr: string, deltaDays: number): string {
  return shiftCalendarDate(dateStr, deltaDays);
}

/**
 * Normalizes either a YYYY-MM-DD calendar string or a full ISO timestamp
 * into the user's local calendar date (YYYY-MM-DD).
 */
export function toLocalCalendarDate(raw: string | undefined | null): string | null {
  return resolveLocalDateString(raw);
}

export function isDateInWinRatePeriod(
  dateStr: string | undefined | null,
  period: WinRatePeriod,
  referenceDate: string
): boolean {
  if (!dateStr || !DATE_REGEX.test(dateStr)) return false;
  if (dateStr > referenceDate) return false;
  if (period === 'all') return true;
  const lookbackDays = period === '7d' ? 6 : 29;
  const startDate = shiftLocalDate(referenceDate, -lookbackDays);
  return dateStr >= startDate && dateStr <= referenceDate;
}

/**
 * Resolves the user's actual stored membership plan ('free' vs 'premium'), independent of temporary trial promo flags.
 */
export function resolveCurrentPlanTier(user: UserProfile): MembershipTier {
  if (user.subscriptionStatus === 'premium_expired') {
    return 'free';
  }
  if (user.membershipHistory && user.membershipHistory.length > 0) {
    const sorted = mergeMembershipHistories(user.membershipHistory);
    if (sorted.length > 0) {
      const latest = sorted[sorted.length - 1];
      if (!user.selectedPlanAt || (latest.effectiveAt && latest.effectiveAt >= user.selectedPlanAt)) {
        return latest.tier;
      }
    }
  }
  if (user.membershipTier === 'premium') return 'premium';
  if (user.membershipTier === 'free') return 'free';
  if (
    user.subscriptionStatus === 'premium_active' ||
    user.subscriptionStatus === 'premium_selected' ||
    user.subscriptionStatus === 'premium_pending_verification'
  ) {
    return 'premium';
  }
  if (user.assessment?.selectedPlan === 'premium') return 'premium';
  return 'free';
}

/**
 * Resolves which membership plan ('free' or 'premium') was effective on a specific calendar date (YYYY-MM-DD).
 * - Uses chronological `membershipHistory` entries when available.
 * - Backward-compatible with legacy accounts without fabricating stored history rows.
 */
export function resolveEffectivePlanForDate(
  user: UserProfile,
  dateStr: string
): MembershipTier {
  const sortedHistory: MembershipHistoryEntry[] = mergeMembershipHistories(user.membershipHistory);

  if (sortedHistory.length > 0) {
    let matched: MembershipHistoryEntry | null = null;
    for (const entry of sortedHistory) {
      if (entry.effectiveDate <= dateStr) {
        matched = entry;
      } else {
        break;
      }
    }
    if (matched) {
      return matched.tier;
    }

    // Date is earlier than earliest recorded transition entry
    const earliest = sortedHistory[0];
    if (earliest.source === 'upgrade') {
      return 'free';
    }
    if (earliest.source === 'downgrade' || earliest.source === 'expired') {
      return 'premium';
    }
    if (earliest.tier === 'premium') {
      const createdAnchor = toLocalCalendarDate(user.programStartDate || user.createdAt);
      if (createdAnchor && createdAnchor < earliest.effectiveDate) {
        return 'free';
      }
      return 'premium';
    }
    return earliest.tier;
  }

  // Legacy fallback (no membershipHistory recorded yet)
  const currentTier = resolveCurrentPlanTier(user);
  if (currentTier === 'free') {
    return 'free';
  }

  const verifiedDate = toLocalCalendarDate(user.subscriptionVerifiedAt);
  const startAnchor = toLocalCalendarDate(user.programStartDate || user.createdAt);
  if (verifiedDate && startAnchor && verifiedDate > startAnchor && dateStr < verifiedDate) {
    return 'free';
  }

  return 'premium';
}

/**
 * Scoring proximity to a target range for Calories, Carbs, and Fat.
 * - Within ±5% tolerance band of target -> 100%
 * - Below target band -> proportional (consumed / target) * 100
 * - Above target band -> penalized proportionally beyond +5% tolerance so excess never scores 100% or >100%
 */
export function calculateTargetProximityScore(consumed: number, target: number): number {
  if (target <= 0 || consumed <= 0) return 0;
  const minOptimal = target * 0.95;
  const maxOptimal = target * 1.05;
  if (consumed >= minOptimal && consumed <= maxOptimal) {
    return 100;
  }
  if (consumed < minOptimal) {
    return Math.max(0, Math.min(100, (consumed / target) * 100));
  }
  const excessRatio = (consumed - maxOptimal) / target;
  return Math.max(0, Math.min(100, 100 - excessRatio * 100));
}

/**
 * Target achievement capped at 100% max (for Protein and Dietary Fiber).
 */
export function calculateCappedTargetScore(consumed: number, target: number): number {
  if (target <= 0 || consumed <= 0) return 0;
  return Math.max(0, Math.min(100, (consumed / target) * 100));
}

interface WorkoutPeriodCollection {
  dailyScores: Map<string, number>;
  restDates: Set<string>;
  dailyEntries: WorkoutDailyEntry[];
  fullSessionsCount: number;
  partialSessionsCount: number;
}

function collectWorkoutDataInPeriod(
  user: UserProfile,
  activeProgram: WorkoutProgram,
  period: WinRatePeriod,
  referenceDate: string
): WorkoutPeriodCollection {
  type SessionBucket = {
    date: string;
    programId: string;
    dayNumber: number;
    dayMeta?: WorkoutDay;
    completedExerciseIds: Set<string>;
    hasExplicitRecord: boolean;
    isAssessmentSession: boolean;
  };

  const sessionMap = new Map<string, SessionBucket>();
  const restDates = new Set<string>();

  for (const [key, rec] of Object.entries(user.completedWorkouts || {})) {
    if (!rec) continue;
    const dateStr =
      toLocalCalendarDate(rec.completedDate) ||
      extractDatePrefix(key) ||
      toLocalCalendarDate(rec.completedAt);
    if (!dateStr || !isDateInWinRatePeriod(dateStr, period, referenceDate)) continue;

    const program =
      rec.programId === activeProgram.id
        ? activeProgram
        : getProgramById(rec.programId) || activeProgram;
    const dayMeta = program.schedule.find((d) => d.dayNumber === rec.dayNumber);

    // Rest days must NEVER be treated as workout failures or distort scheduled performance
    if ((rec as any).isRestDay || dayMeta?.isRestDay) {
      restDates.add(dateStr);
      continue;
    }

    const bucketKey = `${dateStr}__${rec.programId}__${rec.dayNumber}`;
    const existing = sessionMap.get(bucketKey);
    const ids = Array.isArray(rec.completedExercises) ? rec.completedExercises : [];
    const recIsAssessment = isAssessmentOnlyWorkoutRecord(rec) || Boolean(dayMeta?.isAssessmentDay);

    if (existing) {
      ids.forEach((id) => existing.completedExerciseIds.add(id));
      if (recIsAssessment) existing.isAssessmentSession = true;
    } else {
      sessionMap.set(bucketKey, {
        date: dateStr,
        programId: rec.programId,
        dayNumber: rec.dayNumber,
        dayMeta,
        completedExerciseIds: new Set(ids),
        hasExplicitRecord: true,
        isAssessmentSession: recIsAssessment,
      });
    }
  }

  // Fallback for Day 1 assessment if stored in latestFitnessAssessment without a matching completedWorkouts record
  const assessDate = toLocalCalendarDate(user.latestFitnessAssessment?.date);
  if (
    user.latestFitnessAssessment &&
    assessDate &&
    isDateInWinRatePeriod(assessDate, period, referenceDate)
  ) {
    const hasDay1OnDate = Array.from(sessionMap.values()).some(
      (s) => s.date === assessDate && s.dayNumber === 1
    );
    if (!hasDay1OnDate) {
      const day1Meta = activeProgram.schedule.find((d) => d.dayNumber === 1);
      if (!day1Meta?.isRestDay) {
        sessionMap.set(`${assessDate}__${activeProgram.id}__1`, {
          date: assessDate,
          programId: activeProgram.id,
          dayNumber: 1,
          dayMeta: day1Meta,
          completedExerciseIds: new Set(
            (user.latestFitnessAssessment.tests || []).map((t) => t.id).filter(Boolean)
          ),
          hasExplicitRecord: true,
          isAssessmentSession: true,
        });
      }
    }
  }

  // Fallback for Day 7 weekly evaluations if submitted without a matching completedWorkouts day 7 entry
  for (const ev of user.weeklyEvaluations || []) {
    if (!ev || ev.status !== 'submitted' || !ev.submittedAt) continue;
    const evalDate = toLocalCalendarDate(ev.submittedAt);
    if (!evalDate || !isDateInWinRatePeriod(evalDate, period, referenceDate)) continue;
    const hasDay7OnDate = Array.from(sessionMap.values()).some(
      (s) => s.date === evalDate && s.dayNumber === 7
    );
    if (!hasDay7OnDate) {
      const program =
        ev.programId === activeProgram.id
          ? activeProgram
          : getProgramById(ev.programId) || activeProgram;
      const day7Meta = program.schedule.find((d) => d.dayNumber === 7);
      if (!day7Meta?.isRestDay) {
        sessionMap.set(`${evalDate}__${ev.programId}__7`, {
          date: evalDate,
          programId: ev.programId,
          dayNumber: 7,
          dayMeta: day7Meta,
          completedExerciseIds: new Set(['weekly_evaluation']),
          hasExplicitRecord: true,
          isAssessmentSession: false,
        });
      }
    }
  }

  const dailyEntries: WorkoutDailyEntry[] = [];
  const scoresByDate = new Map<string, number[]>();
  let fullSessionsCount = 0;
  let partialSessionsCount = 0;

  for (const bucket of sessionMap.values()) {
    const isSpecialDay =
      bucket.isAssessmentSession || bucket.dayNumber === 7 || Boolean(bucket.dayMeta?.isAssessmentDay);
    const plannedExercises = bucket.dayMeta?.exercises?.length || 0;
    const completedExercises = bucket.completedExerciseIds.size;

    let sessionPercent = 0;
    if (isSpecialDay) {
      sessionPercent = completedExercises > 0 || bucket.hasExplicitRecord ? 100 : 0;
    } else if (plannedExercises > 0) {
      sessionPercent = Math.min(100, (completedExercises / plannedExercises) * 100);
    } else {
      sessionPercent = completedExercises > 0 ? 100 : 0;
    }

    const roundedSessionPercent = roundWinRateScore(sessionPercent);
    if (roundedSessionPercent >= 100) {
      fullSessionsCount += 1;
    } else if (roundedSessionPercent > 0) {
      partialSessionsCount += 1;
    }

    dailyEntries.push({
      date: bucket.date,
      dayNumber: bucket.dayNumber,
      title: bucket.dayMeta?.title || `Day ${bucket.dayNumber}`,
      percent: roundedSessionPercent,
      completedExercises,
      plannedExercises: plannedExercises > 0 ? plannedExercises : completedExercises,
    });

    const dateList = scoresByDate.get(bucket.date) || [];
    dateList.push(sessionPercent);
    scoresByDate.set(bucket.date, dateList);
  }

  dailyEntries.sort((a, b) => b.date.localeCompare(a.date));

  const dailyScores = new Map<string, number>();
  for (const [dateStr, dayScores] of scoresByDate.entries()) {
    const avgForDay = dayScores.reduce((sum, val) => sum + val, 0) / dayScores.length;
    dailyScores.set(dateStr, avgForDay);
  }

  return {
    dailyScores,
    restDates,
    dailyEntries,
    fullSessionsCount,
    partialSessionsCount,
  };
}

export function calculateWorkoutPerformance(
  user: UserProfile,
  activeProgram: WorkoutProgram,
  period: WinRatePeriod,
  referenceDate: string
): WorkoutPerformanceResult {
  const collection = collectWorkoutDataInPeriod(user, activeProgram, period, referenceDate);

  if (collection.dailyScores.size === 0) {
    return {
      score: null,
      hasData: false,
      daysLogged: 0,
      fullSessionsCount: 0,
      partialSessionsCount: 0,
      dailyEntries: [],
    };
  }

  const dailyAverages = Array.from(collection.dailyScores.values());
  const overallWorkoutAvg =
    dailyAverages.reduce((sum, val) => sum + val, 0) / dailyAverages.length;

  return {
    score: roundWinRateScore(overallWorkoutAvg),
    hasData: true,
    daysLogged: collection.dailyScores.size,
    fullSessionsCount: collection.fullSessionsCount,
    partialSessionsCount: collection.partialSessionsCount,
    dailyEntries: collection.dailyEntries,
  };
}

interface NutritionDailyMetrics {
  date: string;
  dayScore: number;
  calScore: number;
  protScore: number;
  carbScore: number;
  fatScore: number;
  fiberScore: number;
  calConsumed: number;
  protConsumed: number;
  carbConsumed: number;
  fatConsumed: number;
  fiberConsumed: number;
}

interface NutritionTargetsBundle {
  calUnit: string;
  labels: Record<NutrientIndicatorKey, string>;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetFiber: number;
  isPaused?: boolean;
}

export function buildNutritionTargets(
  user: UserProfile,
  activeProgram: WorkoutProgram,
  language: AppLanguage
): NutritionTargetsBundle {
  const isEn = language === 'en';
  const calUnit = isEn ? 'kcal' : 'kkal';

  const bundle = computeUserNutritionTargets(user, undefined, language);
  const { targets } = bundle;

  const isPaused = Boolean(targets.isPaused || targets.dailyCalories <= 0);
  const targetCalories = isPaused ? 0 : Math.round(targets.dailyCalories);
  const targetProtein = isPaused ? 0 : Math.round(targets.proteinGrams);
  const targetCarbs = isPaused ? 0 : Math.round(targets.carbGrams);
  const targetFat = isPaused ? 0 : Math.round(targets.fatGrams);
  const targetFiber = isPaused ? 0 : Math.max(25, Math.round((targetCalories / 1000) * 14));

  const labels: Record<NutrientIndicatorKey, string> = {
    calories: isEn ? 'Calories' : 'Kalori',
    protein: 'Protein',
    carbs: isEn ? 'Carbs' : 'Karbohidrat',
    fat: isEn ? 'Fat' : 'Lemak',
    fiber: isEn ? 'Fiber' : 'Serat',
  };

  return {
    calUnit,
    labels,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    targetFiber,
    isPaused,
  };
}

function collectNutritionByDateInPeriod(
  user: UserProfile,
  targets: NutritionTargetsBundle,
  period: WinRatePeriod,
  referenceDate: string
): Map<string, NutritionDailyMetrics> {
  const result = new Map<string, NutritionDailyMetrics>();
  if (targets.isPaused || targets.targetCalories <= 0) {
    return result;
  }

  for (const [rawDateKey, log] of Object.entries(user.mealLogs || {})) {
    const dateStr = extractDatePrefix(rawDateKey);
    if (!dateStr || !isDateInWinRatePeriod(dateStr, period, referenceDate)) continue;
    if (!log || !Array.isArray(log.items) || log.items.length === 0) continue;

    // Do not treat water-only entries as meal nutrition logs
    const hasNutritionalFood = log.items.some(
      (item) => !item.isWaterHydration && item.foodKey !== 'air_putih'
    );
    if (!hasNutritionalFood && (log.totalCalories || 0) <= 0) continue;

    const cal = Math.max(0, log.totalCalories || 0);
    const prot = Math.max(0, log.totalProtein || 0);
    const carbs = Math.max(0, log.totalCarbs || 0);
    const fat = Math.max(0, log.totalFat || 0);
    const fiber = Math.max(0, log.totalFiber || 0);

    const calScore = calculateTargetProximityScore(cal, targets.targetCalories);
    const protScore = calculateCappedTargetScore(prot, targets.targetProtein);
    const carbScore = calculateTargetProximityScore(carbs, targets.targetCarbs);
    const fatScore = calculateTargetProximityScore(fat, targets.targetFat);
    const fiberScore = calculateCappedTargetScore(fiber, targets.targetFiber);

    const dayScore = (calScore + protScore + carbScore + fatScore + fiberScore) / 5;

    result.set(dateStr, {
      date: dateStr,
      dayScore,
      calScore,
      protScore,
      carbScore,
      fatScore,
      fiberScore,
      calConsumed: cal,
      protConsumed: prot,
      carbConsumed: carbs,
      fatConsumed: fat,
      fiberConsumed: fiber,
    });
  }

  return result;
}

function buildNutritionPerformanceResult(
  targets: NutritionTargetsBundle,
  nutritionByDate: Map<string, NutritionDailyMetrics>,
  options: {
    evaluatedDatesForNutrition?: string[];
    isAvailableInCurrentPlan: boolean;
    hasHistoricalPremiumData: boolean;
  }
): NutritionPerformanceResult {
  const {
    evaluatedDatesForNutrition,
    isAvailableInCurrentPlan,
    hasHistoricalPremiumData,
  } = options;

  const sampleDates = evaluatedDatesForNutrition ?? [];

  if (targets.isPaused || targets.targetCalories <= 0 || sampleDates.length === 0) {
    return {
      score: null,
      hasData: false,
      daysLogged: 0,
      evaluatedDaysCount: 0,
      isAvailableInCurrentPlan,
      hasHistoricalPremiumData,
      indicators: [
        {
          key: 'calories',
          label: targets.labels.calories,
          scorePercent: null,
          averageConsumed: null,
          target: null,
          unit: targets.calUnit,
          status: 'no_data',
        },
        {
          key: 'protein',
          label: targets.labels.protein,
          scorePercent: null,
          averageConsumed: null,
          target: null,
          unit: 'g',
          status: 'no_data',
        },
        {
          key: 'carbs',
          label: targets.labels.carbs,
          scorePercent: null,
          averageConsumed: null,
          target: null,
          unit: 'g',
          status: 'no_data',
        },
        {
          key: 'fat',
          label: targets.labels.fat,
          scorePercent: null,
          averageConsumed: null,
          target: null,
          unit: 'g',
          status: 'no_data',
        },
        {
          key: 'fiber',
          label: targets.labels.fiber,
          scorePercent: null,
          averageConsumed: null,
          target: null,
          unit: 'g',
          status: 'no_data',
        },
      ],
    };
  }

  let sumCalScore = 0;
  let sumProtScore = 0;
  let sumCarbScore = 0;
  let sumFatScore = 0;
  let sumFiberScore = 0;

  let sumCalConsumed = 0;
  let sumProtConsumed = 0;
  let sumCarbConsumed = 0;
  let sumFatConsumed = 0;
  let sumFiberConsumed = 0;

  let loggedCount = 0;

  for (const dateStr of sampleDates) {
    const metrics = nutritionByDate.get(dateStr);
    if (metrics) {
      loggedCount += 1;
      sumCalScore += metrics.calScore;
      sumProtScore += metrics.protScore;
      sumCarbScore += metrics.carbScore;
      sumFatScore += metrics.fatScore;
      sumFiberScore += metrics.fiberScore;

      sumCalConsumed += metrics.calConsumed;
      sumProtConsumed += metrics.protConsumed;
      sumCarbConsumed += metrics.carbConsumed;
      sumFatConsumed += metrics.fatConsumed;
      sumFiberConsumed += metrics.fiberConsumed;
    }
    // Past evaluated days without meal logs contribute 0 consumed and 0% score
  }

  const n = sampleDates.length;
  const avgCalScore = sumCalScore / n;
  const avgProtScore = sumProtScore / n;
  const avgCarbScore = sumCarbScore / n;
  const avgFatScore = sumFatScore / n;
  const avgFiberScore = sumFiberScore / n;

  const avgCalConsumed = Math.round(sumCalConsumed / n);
  const avgProtConsumed = parseFloat((sumProtConsumed / n).toFixed(1));
  const avgCarbConsumed = parseFloat((sumCarbConsumed / n).toFixed(1));
  const avgFatConsumed = parseFloat((sumFatConsumed / n).toFixed(1));
  const avgFiberConsumed = parseFloat((sumFiberConsumed / n).toFixed(1));

  const getProximityStatus = (consumed: number, target: number): NutrientTargetStatus => {
    if (consumed > target * 1.05) return 'over';
    if (consumed < target * 0.95) return 'under';
    return 'optimal';
  };

  const getCappedStatus = (consumed: number, target: number): NutrientTargetStatus => {
    if (consumed >= target) return 'optimal';
    return 'under';
  };

  const indicators: NutrientIndicatorBreakdown[] = [
    {
      key: 'calories',
      label: targets.labels.calories,
      scorePercent: roundWinRateScore(avgCalScore),
      averageConsumed: avgCalConsumed,
      target: targets.targetCalories,
      unit: targets.calUnit,
      status: getProximityStatus(avgCalConsumed, targets.targetCalories),
    },
    {
      key: 'protein',
      label: targets.labels.protein,
      scorePercent: roundWinRateScore(avgProtScore),
      averageConsumed: avgProtConsumed,
      target: targets.targetProtein,
      unit: 'g',
      status: getCappedStatus(avgProtConsumed, targets.targetProtein),
    },
    {
      key: 'carbs',
      label: targets.labels.carbs,
      scorePercent: roundWinRateScore(avgCarbScore),
      averageConsumed: avgCarbConsumed,
      target: targets.targetCarbs,
      unit: 'g',
      status: getProximityStatus(avgCarbConsumed, targets.targetCarbs),
    },
    {
      key: 'fat',
      label: targets.labels.fat,
      scorePercent: roundWinRateScore(avgFatScore),
      averageConsumed: avgFatConsumed,
      target: targets.targetFat,
      unit: 'g',
      status: getProximityStatus(avgFatConsumed, targets.targetFat),
    },
    {
      key: 'fiber',
      label: targets.labels.fiber,
      scorePercent: roundWinRateScore(avgFiberScore),
      averageConsumed: avgFiberConsumed,
      target: targets.targetFiber,
      unit: 'g',
      status: getCappedStatus(avgFiberConsumed, targets.targetFiber),
    },
  ];

  const overallNutritionAvg =
    (avgCalScore + avgProtScore + avgCarbScore + avgFatScore + avgFiberScore) / 5;

  return {
    score: roundWinRateScore(overallNutritionAvg),
    hasData: true,
    daysLogged: loggedCount,
    evaluatedDaysCount: n,
    isAvailableInCurrentPlan,
    hasHistoricalPremiumData: hasHistoricalPremiumData || loggedCount > 0,
    indicators,
  };
}

export function calculateNutritionPerformance(
  user: UserProfile,
  activeProgram: WorkoutProgram,
  period: WinRatePeriod,
  referenceDate: string,
  language: AppLanguage = 'id'
): NutritionPerformanceResult {
  const currentPlanTier = resolveCurrentPlanTier(user);
  const targets = buildNutritionTargets(user, activeProgram, language);
  const nutritionByDate = collectNutritionByDateInPeriod(user, targets, period, referenceDate);
  const premiumDates = Array.from(nutritionByDate.keys()).filter(
    (d) => resolveEffectivePlanForDate(user, d) === 'premium'
  );
  return buildNutritionPerformanceResult(targets, nutritionByDate, {
    evaluatedDatesForNutrition: premiumDates,
    isAvailableInCurrentPlan: currentPlanTier === 'premium',
    hasHistoricalPremiumData: premiumDates.length > 0,
  });
}

interface HydrationDailyMetrics {
  date: string;
  dayScore: number;
  consumedMl: number;
}

function collectHydrationByDateInPeriod(
  user: UserProfile,
  targetMl: number,
  period: WinRatePeriod,
  referenceDate: string
): Map<string, HydrationDailyMetrics> {
  const candidateDates = new Set<string>();
  for (const rawKey of Object.keys(user.hydrationLogs || {})) {
    const d = extractDatePrefix(rawKey);
    if (d) candidateDates.add(d);
  }
  const normalizedLastWaterDate = toLocalCalendarDate(user.lastWaterDate);
  if (normalizedLastWaterDate) {
    candidateDates.add(normalizedLastWaterDate);
  }
  for (const [rawKey, log] of Object.entries(user.mealLogs || {})) {
    const d = extractDatePrefix(rawKey);
    if (d && (log?.totalWaterFromDrinksMl || 0) > 0) {
      candidateDates.add(d);
    }
  }

  const byDate = new Map<string, HydrationDailyMetrics>();

  for (const dateStr of candidateDates) {
    if (!isDateInWinRatePeriod(dateStr, period, referenceDate)) continue;

    const explicitVal = user.hydrationLogs?.[dateStr];
    const hasExplicitPastLog = dateStr < referenceDate && explicitVal !== undefined;
    const hasPositiveLoggedMl = (explicitVal ?? 0) > 0;
    const hasPositiveTodayWater =
      dateStr === normalizedLastWaterDate && (user.waterIntakeTodayMl || 0) > 0;
    const mealWaterMl = user.mealLogs?.[dateStr]?.totalWaterFromDrinksMl || 0;

    if (!hasExplicitPastLog && !hasPositiveLoggedMl && !hasPositiveTodayWater && mealWaterMl <= 0) {
      continue;
    }

    const consumedMl = Math.max(
      explicitVal ?? 0,
      dateStr === normalizedLastWaterDate ? user.waterIntakeTodayMl || 0 : 0,
      mealWaterMl
    );

    const dayScore = Math.min(100, Math.max(0, (consumedMl / targetMl) * 100));
    byDate.set(dateStr, {
      date: dateStr,
      dayScore,
      consumedMl,
    });
  }

  return byDate;
}

function buildHydrationPerformanceResult(
  targetMl: number,
  hydrationByDate: Map<string, HydrationDailyMetrics>,
  evaluatedDatesForHydration?: string[]
): HydrationPerformanceResult {
  const sampleDates =
    evaluatedDatesForHydration && evaluatedDatesForHydration.length > 0
      ? evaluatedDatesForHydration
      : Array.from(hydrationByDate.keys());

  if (sampleDates.length === 0) {
    return {
      score: null,
      hasData: false,
      daysLogged: 0,
      evaluatedDaysCount: 0,
      averageConsumedMl: null,
      targetMl,
    };
  }

  let sumScore = 0;
  let sumVolume = 0;
  let loggedCount = 0;

  for (const dateStr of sampleDates) {
    const metrics = hydrationByDate.get(dateStr);
    if (metrics) {
      loggedCount += 1;
      sumScore += metrics.dayScore;
      sumVolume += metrics.consumedMl;
    }
  }

  const n = sampleDates.length;
  return {
    score: roundWinRateScore(sumScore / n),
    hasData: true,
    daysLogged: loggedCount,
    evaluatedDaysCount: n,
    averageConsumedMl: Math.round(sumVolume / n),
    targetMl,
  };
}

export function calculateHydrationPerformance(
  user: UserProfile,
  period: WinRatePeriod,
  referenceDate: string
): HydrationPerformanceResult {
  const targetMl = user.assessment?.weightKg
    ? Math.round(user.assessment.weightKg * 35)
    : 2200;
  const hydrationByDate = collectHydrationByDateInPeriod(user, targetMl, period, referenceDate);
  return buildHydrationPerformanceResult(targetMl, hydrationByDate);
}

/**
 * Single authoritative Plan-Aware Win Rate calculator used identically by both the Sidebar widget and WinRateView.
 *
 * Historical Plan-Aware Rules:
 * - Free dates evaluate ONLY 2 categories: Daily Overall Free = (Workout + Hydration) / 2.
 *   Nutrition Performance is NEVER included in Free evaluation or divided into Free averages.
 * - Premium dates evaluate 3 categories: Daily Overall Premium = (Workout + Nutrition + Hydration) / 3.
 * - Plan changes (upgrade/downgrade) apply per-calendar-day based on `membershipHistory` / effective timestamps.
 * - Rest days never penalize Workout as 0% failed.
 * - Ongoing current day (`date === referenceDate`) with unlogged applicable categories is excluded rather than forced to 0% or 100%.
 */
export function calculateWinRateSummary(
  user: UserProfile,
  activeProgram: WorkoutProgram,
  period: WinRatePeriod = '7d',
  language: AppLanguage = 'id',
  referenceDateRaw: string = getLocalDateString()
): WinRateSummary {
  const referenceDate = toLocalCalendarDate(referenceDateRaw) || getLocalDateString();
  const currentPlanTier = resolveCurrentPlanTier(user);

  const workoutCollection = collectWorkoutDataInPeriod(
    user,
    activeProgram,
    period,
    referenceDate
  );
  const nutritionTargets = buildNutritionTargets(user, activeProgram, language);
  const nutritionByDate = collectNutritionByDateInPeriod(
    user,
    nutritionTargets,
    period,
    referenceDate
  );
  const hydrationTargetMl = user.assessment?.weightKg
    ? Math.round(user.assessment.weightKg * 35)
    : 2200;
  const hydrationByDate = collectHydrationByDateInPeriod(
    user,
    hydrationTargetMl,
    period,
    referenceDate
  );

  // Union of all dates with valid plan-applicable evaluation activity in this period.
  // Dates where user was Free and only had mealLogs (e.g. trial promo) never fabricate Free workout/hydration failures.
  const allActiveDates = new Set<string>();
  for (const d of workoutCollection.dailyScores.keys()) allActiveDates.add(d);
  for (const d of hydrationByDate.keys()) allActiveDates.add(d);
  for (const d of nutritionByDate.keys()) {
    if (resolveEffectivePlanForDate(user, d) === 'premium') {
      allActiveDates.add(d);
    }
  }

  const sortedDatesDesc = Array.from(allActiveDates).sort((a, b) => b.localeCompare(a));

  const dailyBreakdowns: DailyWinRateEntry[] = [];
  const evaluatedDays: DailyWinRateEntry[] = [];
  let unfinishedTodayExcluded = false;

  for (const dateStr of sortedDatesDesc) {
    const planTier = resolveEffectivePlanForDate(user, dateStr);
    const isPastDay = dateStr < referenceDate;
    const hasWorkout = workoutCollection.dailyScores.has(dateStr);
    const hasNutrition = planTier === 'premium' && nutritionByDate.has(dateStr);
    const hasHydration = hydrationByDate.has(dateStr);
    const isRestDay = !hasWorkout;

    const workoutRaw = hasWorkout ? workoutCollection.dailyScores.get(dateStr)! : null;
    const nutritionRaw =
      planTier === 'free'
        ? null
        : hasNutrition
        ? nutritionByDate.get(dateStr)!.dayScore
        : isPastDay
        ? 0
        : null;
    const hydrationRaw = hasHydration
      ? hydrationByDate.get(dateStr)!.dayScore
      : isPastDay
      ? 0
      : null;

    const workoutStatus: CategoryDailyStatus = hasWorkout
      ? 'evaluated'
      : isRestDay
      ? 'rest_day'
      : 'no_data';
    const nutritionStatus: CategoryDailyStatus =
      planTier === 'free'
        ? 'not_applicable'
        : hasNutrition || isPastDay
        ? 'evaluated'
        : 'pending';
    const hydrationStatus: CategoryDailyStatus =
      hasHydration || isPastDay ? 'evaluated' : 'pending';

    let dailyOverallRaw: number | null = null;
    let isEvaluated = false;

    if (planTier === 'free') {
      // FREE PLAN: Workout + Hydration ONLY (Overall Free = (Workout + Hydration) / 2)
      if (isPastDay) {
        if (hasWorkout && workoutRaw !== null) {
          dailyOverallRaw = (workoutRaw + (hydrationRaw ?? 0)) / 2;
          isEvaluated = true;
        } else if (hasHydration) {
          dailyOverallRaw = hydrationRaw ?? 0;
          isEvaluated = true;
        }
      } else if (dateStr === referenceDate) {
        const allLoggedTraining = hasWorkout && hasHydration && workoutRaw !== null;
        const allLoggedExplicitRest =
          workoutCollection.restDates.has(dateStr) && !hasWorkout && hasHydration;

        if (allLoggedTraining && workoutRaw !== null) {
          dailyOverallRaw = (workoutRaw + hydrationRaw!) / 2;
          isEvaluated = true;
        } else if (allLoggedExplicitRest) {
          dailyOverallRaw = hydrationRaw!;
          isEvaluated = true;
        } else {
          unfinishedTodayExcluded = true;
        }
      }
    } else {
      // PREMIUM PLAN: Workout + Nutrition + Hydration (Overall Premium = (W + N + H) / 3)
      if (isPastDay) {
        if (hasWorkout && workoutRaw !== null) {
          dailyOverallRaw = (workoutRaw + (nutritionRaw ?? 0) + (hydrationRaw ?? 0)) / 3;
          isEvaluated = true;
        } else if (hasNutrition || hasHydration) {
          dailyOverallRaw = ((nutritionRaw ?? 0) + (hydrationRaw ?? 0)) / 2;
          isEvaluated = true;
        }
      } else if (dateStr === referenceDate) {
        const allLoggedTraining =
          hasWorkout && hasNutrition && hasHydration && workoutRaw !== null;
        const allLoggedExplicitRest =
          workoutCollection.restDates.has(dateStr) && !hasWorkout && hasNutrition && hasHydration;

        if (allLoggedTraining && workoutRaw !== null) {
          dailyOverallRaw = (workoutRaw + nutritionRaw! + hydrationRaw!) / 3;
          isEvaluated = true;
        } else if (allLoggedExplicitRest) {
          dailyOverallRaw = (nutritionRaw! + hydrationRaw!) / 2;
          isEvaluated = true;
        } else {
          unfinishedTodayExcluded = true;
        }
      }
    }

    const entry: DailyWinRateEntry = {
      date: dateStr,
      planTier,
      isPastDay,
      isRestDay,
      workoutScore: workoutRaw !== null ? roundWinRateScore(workoutRaw) : null,
      nutritionScore: nutritionRaw !== null ? roundWinRateScore(nutritionRaw) : null,
      hydrationScore: hydrationRaw !== null ? roundWinRateScore(hydrationRaw) : null,
      workoutStatus,
      nutritionStatus,
      hydrationStatus,
      dailyOverall: dailyOverallRaw,
      isEvaluated,
    };

    dailyBreakdowns.push(entry);
    if (isEvaluated && dailyOverallRaw !== null) {
      evaluatedDays.push(entry);
    }
  }

  const evaluatedDates = evaluatedDays.map((d) => d.date);
  const evaluatedFreeDaysCount = evaluatedDays.filter((d) => d.planTier === 'free').length;
  const evaluatedPremiumDaysCount = evaluatedDays.filter((d) => d.planTier === 'premium').length;
  const hasMixedPlanHistory = evaluatedFreeDaysCount > 0 && evaluatedPremiumDaysCount > 0;
  const evaluatedPremiumDates = evaluatedDays
    .filter((d) => d.planTier === 'premium')
    .map((d) => d.date);

  const workoutResult: WorkoutPerformanceResult =
    workoutCollection.dailyScores.size > 0
      ? {
          score: roundWinRateScore(
            Array.from(workoutCollection.dailyScores.values()).reduce((s, v) => s + v, 0) /
              workoutCollection.dailyScores.size
          ),
          hasData: true,
          daysLogged: workoutCollection.dailyScores.size,
          fullSessionsCount: workoutCollection.fullSessionsCount,
          partialSessionsCount: workoutCollection.partialSessionsCount,
          dailyEntries: workoutCollection.dailyEntries,
        }
      : {
          score: null,
          hasData: false,
          daysLogged: 0,
          fullSessionsCount: 0,
          partialSessionsCount: 0,
          dailyEntries: [],
        };

  // Nutrition evaluates ONLY days where the user held Premium.
  // If user is currently Free with no evaluated Premium days in this period, Nutrition stays null (not 0%).
  const premiumLoggedNutritionDates = Array.from(nutritionByDate.keys()).filter(
    (d) => resolveEffectivePlanForDate(user, d) === 'premium'
  );
  const nutritionSampleDates =
    evaluatedPremiumDates.length > 0
      ? evaluatedPremiumDates
      : currentPlanTier === 'premium'
      ? premiumLoggedNutritionDates
      : [];

  const nutritionResult = buildNutritionPerformanceResult(nutritionTargets, nutritionByDate, {
    evaluatedDatesForNutrition: nutritionSampleDates,
    isAvailableInCurrentPlan: currentPlanTier === 'premium',
    hasHistoricalPremiumData:
      evaluatedPremiumDates.length > 0 || premiumLoggedNutritionDates.length > 0,
  });

  const hydrationResult = buildHydrationPerformanceResult(
    hydrationTargetMl,
    hydrationByDate,
    evaluatedDates.length > 0 ? evaluatedDates : undefined
  );

  const hasEnoughData = evaluatedDays.length > 0;
  const overallScore = hasEnoughData
    ? roundWinRateScore(
        evaluatedDays.reduce((sum, d) => sum + (d.dailyOverall ?? 0), 0) / evaluatedDays.length
      )
    : null;

  const totalCategoriesCount: 2 | 3 =
    currentPlanTier === 'free' && evaluatedPremiumDaysCount === 0 ? 2 : 3;
  const relevantScores =
    totalCategoriesCount === 2
      ? [workoutResult.score, hydrationResult.score]
      : [workoutResult.score, nutritionResult.score, hydrationResult.score];
  const activeCategoriesCount = relevantScores.filter((s) => s !== null).length;

  return {
    period,
    referenceDate,
    currentPlanTier,
    hasMixedPlanHistory,
    evaluatedFreeDaysCount,
    evaluatedPremiumDaysCount,
    overallScore,
    hasEnoughData,
    evaluatedDaysCount: evaluatedDays.length,
    unfinishedTodayExcluded,
    dailyBreakdowns: dailyBreakdowns.map((d) => ({
      ...d,
      dailyOverall: d.dailyOverall !== null ? roundWinRateScore(d.dailyOverall) : null,
    })),
    isCompleteAllThree: activeCategoriesCount === totalCategoriesCount,
    activeCategoriesCount,
    totalCategoriesCount,
    workout: workoutResult,
    nutrition: nutritionResult,
    hydration: hydrationResult,
  };
}
