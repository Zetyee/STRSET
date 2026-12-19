import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crown,
  Flame,
  Lock,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { AppLanguage, NutritionSafetyGuardReport, UserProfile, WorkoutProgram } from '../types';
import { DailyNutritionProgress } from '../services/nutritionEngine';
import { formatWinRatePercent, WinRatePeriod, WinRateSummary } from '../services/winRateEngine';
import { WinRateCircularRing } from './WinRateView';
import { NutritionProgressCircle } from './NutritionProgressCircle';
import { WinRateCalendarModal } from './WinRateCalendarModal';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { isAssessmentOnlyWorkoutRecord } from '../services/storageService';

export interface ProgressScheduleSlotSummary {
  dayNumber: number;
  displayTitle: string;
  isDone: boolean;
  isTodaySlot: boolean;
  isRestDay: boolean;
}

interface ProgressOverviewViewProps {
  user: UserProfile;
  activeProgram: WorkoutProgram;
  todayDateKey: string;
  language: AppLanguage;
  winRateSummary: WinRateSummary;
  winRatePeriod: WinRatePeriod;
  onChangeWinRatePeriod: (period: WinRatePeriod) => void;
  onOpenWinRateDetails: () => void;
  liveStreakDays: number;
  weeklyScheduleItems: ProgressScheduleSlotSummary[];
  programProgress: { completedCount: number; totalWorkoutDays: number; percent: number };
  todayNutritionProgress: DailyNutritionProgress;
  safetyGuard?: NutritionSafetyGuardReport;
  activeGoalLabel?: string;
  countryLabel?: string;
  halalPriorityLabel?: string;
  showProfileAction?: boolean;
  profileActionLabel?: string;
  onOpenEditProfile?: () => void;
  isPremiumActive: boolean;
  onOpenCameraScan: () => void;
  onOpenMealTracker: () => void;
  onOpenUpgradeModal: (featureFocus?: string) => void;
  onBackToWorkout: () => void;
}

const formatShortWorkoutTitle = (raw: string): string =>
  raw.replace(/^Hari\s+\d+\s*[·\-–:]\s*/i, '').trim() || raw;

export const ProgressOverviewView: React.FC<ProgressOverviewViewProps> = ({
  user,
  activeProgram,
  todayDateKey,
  language,
  winRateSummary,
  winRatePeriod,
  onChangeWinRatePeriod,
  onOpenWinRateDetails,
  liveStreakDays,
  weeklyScheduleItems,
  programProgress,
  todayNutritionProgress,
  safetyGuard,
  activeGoalLabel,
  countryLabel,
  halalPriorityLabel,
  showProfileAction = false,
  profileActionLabel,
  onOpenEditProfile,
  isPremiumActive,
  onOpenCameraScan,
  onOpenMealTracker,
  onOpenUpgradeModal,
  onBackToWorkout,
}) => {
  const isEn = language === 'en';
  const [isSafetyDetailOpen, setIsSafetyDetailOpen] = useState(false);
  const [isWinRateCalendarOpen, setIsWinRateCalendarOpen] = useState(false);

  const periodOptions: Array<{ id: WinRatePeriod; label: string }> = [
    { id: '7d', label: isEn ? '7 Days' : '7 Hari' },
    { id: '30d', label: isEn ? '30 Days' : '30 Hari' },
    { id: 'all', label: isEn ? 'All Time' : 'Semua' },
  ];

  // Reuse existing confirmed completedWorkouts records directly without recalculation
  const recentWorkoutHistory = useMemo(() => {
    return Object.entries(user.completedWorkouts || {})
      .sort(([keyA, recA], [keyB, recB]) => {
        const tsA = recA.completedAt ? Date.parse(recA.completedAt) : Date.parse(keyA.split('_day_')[0] || '');
        const tsB = recB.completedAt ? Date.parse(recB.completedAt) : Date.parse(keyB.split('_day_')[0] || '');
        if (!Number.isNaN(tsA) && !Number.isNaN(tsB) && tsA !== tsB) return tsB - tsA;
        return keyB.localeCompare(keyA);
      })
      .slice(0, 6);
  }, [user.completedWorkouts]);

  const totalCompletedSessions = Object.keys(user.completedWorkouts || {}).length;
  const scheduledRestDaysCount = weeklyScheduleItems.filter((item) => item.isRestDay).length;

  const hasSafetyNotice = Boolean(
    safetyGuard &&
      (safetyGuard.isCalculationPaused ||
        safetyGuard.isProvisional ||
        safetyGuard.warnings.length > 0 ||
        safetyGuard.requiresProfessionalGuidance)
  );

  const handleCalendarButtonClick = () => {
    if (!isPremiumActive) {
      onOpenUpgradeModal('Kalender Riwayat Win Rate');
      return;
    }
    setIsWinRateCalendarOpen(true);
  };

  return (
    <div data-testid="progress-overview-view" className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06),0_10px_24px_-16px_rgba(2,6,23,0.7)] space-y-1">
        <button
          type="button"
          onClick={onBackToWorkout}
          className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline mb-1 cursor-pointer min-h-[36px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isEn ? 'Back to Today’s Workout' : 'Kembali ke Latihan Hari Ini'}</span>
        </button>
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </span>
          <h1 className="text-xl sm:text-3xl font-extrabold italic uppercase font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Progress Overview
          </h1>
        </div>
        <p className="text-sm text-[#64748B] dark:text-[#8FA2BE]">
          {isEn ? 'Streak, Nutrition & Win Rate' : 'Ringkasan Streak, Gizi & Win Rate'}
        </p>
      </div>

      {/* ============================================================ */}
      {/* 1. DISCIPLINE STREAK (First / Top Section)                   */}
      {/* ============================================================ */}
      <section
        aria-label="Discipline Streak"
        data-testid="progress-overview-streak"
        className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-sm sm:text-lg font-extrabold uppercase tracking-tight font-display text-[#111827] dark:text-[#F8FAFC]">
              Discipline Streak
            </h2>
            <div className="flex items-baseline gap-2.5 flex-wrap tabular-nums">
              <span
                data-testid="progress-overview-streak-value"
                className="text-4xl sm:text-5xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC] leading-none"
              >
                {liveStreakDays}
              </span>
              <span className="text-base sm:text-lg font-semibold text-[#64748B] dark:text-[#8FA2BE]">
                {isEn ? (liveStreakDays === 1 ? 'day' : 'days') : 'hari'}
              </span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                ·{' '}
                {liveStreakDays > 0
                  ? isEn
                    ? 'Active'
                    : 'Aktif'
                  : isEn
                  ? 'Ready to Start'
                  : 'Siap Dimulai'}
              </span>
            </div>
          </div>

          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-orange-500 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 fill-current" />
          </div>
        </div>

        {/* Visual 7-Day Streak Rhythm */}
        <div className="space-y-2 pt-3 border-t border-[#C8D3E2] dark:border-[#243B61]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#8FA2BE]">
            <span>
              {isEn
                ? 'Rest days never break your streak.'
                : 'Hari istirahat tidak memutus streak Anda.'}
            </span>
            <span className="tabular-nums font-medium">
              {scheduledRestDaysCount} {isEn ? 'rest days' : 'rest day'}
            </span>
          </div>

          <div
            className="grid grid-cols-7 gap-2"
            aria-label={isEn ? '7-day weekly progress indicator' : 'Indikator progres 7 hari minggu ini'}
          >
            {weeklyScheduleItems.map((item) => (
              <div key={item.dayNumber} className="flex flex-col items-center gap-1">
                <span
                  title={`${isEn ? 'Day' : 'Hari'} ${item.dayNumber}: ${item.displayTitle}`}
                  className={`w-full h-2.5 rounded-full transition-colors ${
                    item.isDone
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : item.isTodaySlot
                      ? 'bg-[#2563EB] dark:bg-[#60A5FA]'
                      : item.isRestDay
                      ? 'bg-[#CBD5E1] dark:bg-[#2A3F68]'
                      : 'bg-[#E4E8EF] dark:bg-[#1C2D4F]'
                  }`}
                />
                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                  H{item.dayNumber}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. TODAY'S NUTRITION (Second Section)                        */}
      {/* ============================================================ */}
      <section
        aria-label="Today's Nutrition"
        data-testid="progress-overview-nutrition"
        className="rounded-2xl bg-white dark:bg-gradient-to-br dark:from-[#12203B] dark:via-[#111D35] dark:to-[#181F36] border border-[#D8B454]/75 dark:border-[#F5C451]/35 p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#FEF0C7] dark:bg-[#1B2742] text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-lg font-extrabold uppercase tracking-tight font-display text-[#111827] dark:text-[#F8FAFC]">
                  {isEn ? "Today's Nutrition" : 'Progres Gizi Hari Ini'}
                </h2>
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                {safetyGuard?.isProvisional && !safetyGuard.isCalculationPaused && (
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    · {isEn ? 'Provisional' : 'Sementara'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isEn ? 'Calories, Protein, Carbs & Fat' : 'Kalori, Protein, Karbo & Lemak'}
              </p>
            </div>
          </div>

          {isPremiumActive ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenCameraScan}
                data-testid="progress-overview-scan-meal-btn"
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] border border-[#BFDBFE] dark:border-[#3B82F6]/35 hover:bg-[#2563EB] hover:text-white dark:hover:bg-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>{isEn ? 'Scan Meal' : 'Scan Foto'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenMealTracker}
                data-testid="progress-overview-open-tracker-btn"
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] text-[#111827] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Open Tracker' : 'Buka Tracker'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenUpgradeModal('Pantauan Gizi & Makan')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FEF0C7] dark:bg-[#1B2742] border border-[#E6C775] dark:border-[#F5C451]/45 text-[#9A6B07] dark:text-[#F5C451] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isEn ? 'Unlock Nutrition Tracking' : 'Aktifkan Pantauan Gizi'}</span>
            </button>
          )}
        </div>

        {/* Exact Nutrition Engine Progress Visualization */}
        <NutritionProgressCircle
          progress={todayNutritionProgress}
          variant="dashboard"
          language={language}
        />

        {/* Compact Single-Line Goal / Region Metadata (Premium) */}
        {isPremiumActive && (activeGoalLabel || countryLabel || halalPriorityLabel) && (
          <div className="pt-2.5 border-t border-[#D2DCE9] dark:border-[#243B61] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#64748B] dark:text-[#B0C0D8]">
              {activeGoalLabel && (
                <span>
                  Goal:{' '}
                  <strong className="text-[#111827] dark:text-[#F8FAFC]">{activeGoalLabel}</strong>
                </span>
              )}
              {activeGoalLabel && (countryLabel || halalPriorityLabel) && (
                <span aria-hidden="true">·</span>
              )}
              {countryLabel && <span>{countryLabel}</span>}
              {countryLabel && halalPriorityLabel && <span aria-hidden="true">·</span>}
              {halalPriorityLabel && (
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {halalPriorityLabel}
                </strong>
              )}
            </div>

            {showProfileAction && onOpenEditProfile && profileActionLabel && (
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                {profileActionLabel}
              </button>
            )}
          </div>
        )}

        {/* Compact Expandable Nutrition Safety Notice (No long wall of text by default) */}
        {isPremiumActive && hasSafetyNotice && safetyGuard && (
          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setIsSafetyDetailOpen((prev) => !prev)}
              aria-expanded={isSafetyDetailOpen}
              data-testid="progress-overview-nutrition-safety-toggle"
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left text-amber-900 dark:text-amber-200 hover:bg-amber-100/50 dark:hover:bg-amber-900/20 transition cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  {safetyGuard.isCalculationPaused
                    ? isEn
                      ? 'Nutrition target paused — tap for details'
                      : 'Target gizi ditahan sementara — lihat detail'
                    : safetyGuard.isProvisional
                    ? isEn
                      ? 'Provisional nutrition target'
                      : 'Catatan target gizi sementara'
                    : safetyGuard.warnings[0]?.title ||
                      (isEn ? 'Nutrition safety notice' : 'Catatan keamanan gizi')}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                <span>{isSafetyDetailOpen ? (isEn ? 'Hide' : 'Tutup') : (isEn ? 'Details' : 'Detail')}</span>
                {isSafetyDetailOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            </button>

            {isSafetyDetailOpen && (
              <div className="px-3 pb-3 pt-1 border-t border-amber-200/70 dark:border-amber-800/40 space-y-1.5 text-amber-900 dark:text-amber-200 leading-relaxed">
                {safetyGuard.isCalculationPaused && safetyGuard.pauseReason && (
                  <p className="font-semibold">{safetyGuard.pauseReason}</p>
                )}
                {!safetyGuard.isCalculationPaused &&
                  safetyGuard.isProvisional &&
                  safetyGuard.provisionalReason && <p>{safetyGuard.provisionalReason}</p>}
                {safetyGuard.warnings.slice(0, 2).map((w) => (
                  <p key={w.code} className="text-amber-800 dark:text-amber-300">
                    <strong>{w.title}:</strong> {w.message}
                  </p>
                ))}
                {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                  <p className="text-[#64748B] dark:text-[#B0C0D8]">
                    {safetyGuard.medicalDisclaimer}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {!isPremiumActive && (
          <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
            {isEn ? 'Available on StartSehat Premium.' : 'Tersedia di StartSehat Premium.'}
          </p>
        )}
      </section>

      {/* ============================================================ */}
      {/* 3. WIN RATE (Third Section + Premium Win Rate Calendar)      */}
      {/* ============================================================ */}
      <section
        aria-label="Win Rate"
        data-testid="progress-overview-winrate"
        className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-5 sm:p-6 space-y-5"
      >
        {/* Header + Period Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-lg font-extrabold uppercase tracking-tight font-display text-[#111827] dark:text-[#F8FAFC]">
              Win Rate
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              {isEn ? 'Overall performance & workout progress' : 'Performa keseluruhan & progres latihan'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={isEn ? 'Monitoring period' : 'Periode pemantauan'}
            className="inline-flex items-center p-1 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] self-start sm:self-auto"
          >
            {periodOptions.map((opt) => {
              const isActive = winRatePeriod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChangeWinRatePeriod(opt.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                      : 'text-[#64748B] dark:text-[#8FA2BE] hover:text-[#111827] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Overall Win Rate Ring + Workout & Program Progress Summary */}
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <WinRateCircularRing
            percent={winRateSummary.overallScore}
            sizePx={124}
            strokeWidth={10}
            valueClassName="text-2xl font-bold"
            compactDecimalClassName="text-xl font-bold"
            language={language}
            subLabel="Overall"
            ariaLabel={
              winRateSummary.overallScore !== null
                ? `Overall Win Rate ${formatWinRatePercent(winRateSummary.overallScore, language)}`
                : isEn
                ? 'Overall Win Rate: Not enough data'
                : 'Overall Win Rate: Belum cukup data'
            }
          />

          <div className="flex-1 w-full grid grid-cols-2 gap-3 tabular-nums">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#DCE3ED] dark:border-[#213557] space-y-1">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] block">
                {isEn ? 'Workout Rate' : 'Keberhasilan Latihan'}
              </span>
              <span
                data-testid="progress-overview-workout-winrate-value"
                className="text-xl font-bold font-display text-[#2563EB] dark:text-[#60A5FA] block"
              >
                {winRateSummary.workout.score !== null
                  ? formatWinRatePercent(winRateSummary.workout.score, language)
                  : '—'}
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                {winRateSummary.workout.hasData
                  ? isEn
                    ? `${winRateSummary.workout.daysLogged} training days`
                    : `${winRateSummary.workout.daysLogged} hari latihan`
                  : isEn
                  ? 'No sessions yet'
                  : 'Belum ada sesi'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#DCE3ED] dark:border-[#213557] space-y-1">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] block">
                {isEn ? 'Program Progress' : 'Progres Program'}
              </span>
              <span className="text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] block">
                {programProgress.percent}%
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                {isEn
                  ? `${programProgress.completedCount}/${programProgress.totalWorkoutDays} sessions`
                  : `${programProgress.completedCount}/${programProgress.totalWorkoutDays} sesi`}
              </span>
            </div>
          </div>
        </div>

        {/* Action Row: Premium Win Rate Calendar + Full Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCalendarButtonClick}
            data-testid="winrate-calendar-btn"
            className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
              isPremiumActive
                ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#BFDBFE] dark:border-[#3B82F6]/35 text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#DCE8FA] dark:hover:bg-[#1D3E7E]'
                : 'bg-[#FEF0C7]/80 dark:bg-[#1B2742] border-[#E6C775] dark:border-[#F5C451]/45 text-[#9A6B07] dark:text-[#F5C451] hover:bg-[#FDE68A]/70 dark:hover:bg-[#233153]'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Win Rate Calendar' : 'Kalender Win Rate'}</span>
            {!isPremiumActive && (
              <Crown
                className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0"
                data-testid="winrate-calendar-crown"
                aria-label="Premium"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenWinRateDetails}
            data-testid="progress-overview-open-winrate-details"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>{isEn ? 'Full Breakdown' : 'Rincian Lengkap'}</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Workout Performance History (reusing confirmed user.completedWorkouts) */}
        <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <h3 className="text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                {isEn ? 'Workout History' : 'Riwayat Performa Latihan'}
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
              {totalCompletedSessions} {isEn ? 'sessions' : 'sesi'}
            </span>
          </div>

          {recentWorkoutHistory.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] py-1">
              {isEn
                ? 'No completed workout sessions recorded yet.'
                : 'Belum ada riwayat sesi latihan yang diselesaikan.'}
            </p>
          ) : (
            <div
              data-testid="progress-overview-workout-history"
              className="divide-y divide-[#D2DCE9] dark:divide-[#243B61]"
            >
              {recentWorkoutHistory.map(([key, record]) => {
                const datePart = key.split('_day_')[0] || key;
                const prog = WORKOUT_PROGRAMS.find((p) => p.id === record.programId);
                const matchedDay = prog?.schedule.find((d) => d.dayNumber === record.dayNumber);
                const shortDayLabel = isAssessmentOnlyWorkoutRecord(record)
                  ? 'Assessment Baseline'
                  : matchedDay
                  ? formatShortWorkoutTitle(matchedDay.title)
                  : '';
                const completedExercisesCount = Array.isArray(record.completedExercises)
                  ? record.completedExercises.length
                  : 0;

                return (
                  <div
                    key={key}
                    className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block leading-snug break-words">
                        {isEn ? `Day ${record.dayNumber}` : `Hari ${record.dayNumber}`}
                        {shortDayLabel ? ` · ${shortDayLabel}` : ''}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                        {datePart} · {record.durationMinutes}m
                        {completedExercisesCount > 0
                          ? ` · ${completedExercisesCount} ${isEn ? 'exercises' : 'gerakan'}`
                          : ''}
                      </span>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Mount Win Rate Calendar Modal ONLY for verified Premium users */}
      {isPremiumActive && isWinRateCalendarOpen && (
        <WinRateCalendarModal
          isOpen={isWinRateCalendarOpen}
          onClose={() => setIsWinRateCalendarOpen(false)}
          user={user}
          activeProgram={activeProgram}
          todayDateKey={todayDateKey}
          language={language}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />
      )}
    </div>
  );
};
