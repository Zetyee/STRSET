import React, { useState } from 'react';
import {
  UserProfile,
  WorkoutProgram,
  SpecificEquipment,
  PersonalizationInsight,
  MovementPatternProficiency,
} from '../types';
import {
  DailyMealLog,
  MacronutrientTargets,
  BmrCalculationResult,
  TdeeCalculationResult,
  NutritionSafetyGuardReport,
} from '../types/nutrition';
import { DailyNutritionProgress } from '../services/nutritionEngine';
import { StorageService } from '../services/storageService';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Dumbbell,
  Utensils,
  Shield,
  Sparkles,
  Scale,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Plus,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Activity,
  Zap,
  Check,
  AlertTriangle,
  Target,
  Flame,
  ArrowRight,
  User,
  Crown,
  Lock,
} from 'lucide-react';

export interface QuickAccessAccordionProps {
  user: UserProfile;
  activeProgram: WorkoutProgram;
  programProgress: {
    completedCount: number;
    totalWorkoutDays: number;
    percent: number;
    currentDayNumber: number;
  };
  userTools: SpecificEquipment[];
  insights: PersonalizationInsight;
  hasCompletedFitnessAssessment: boolean;
  todayMealLog: DailyMealLog;
  nutritionProgress: DailyNutritionProgress;
  macroTargets: MacronutrientTargets;
  bmrResult: BmrCalculationResult;
  tdeeResult: TdeeCalculationResult;
  safetyGuard?: NutritionSafetyGuardReport;
  bmi: number;
  bmiCategory: string;
  activeStrategy: string;
  onOpenMealTracker: () => void;
  onOpenBodyComp: () => void;
  onOpenProgressiveOverload?: () => void;
  onOpenUpgradeModal?: (featureName?: string) => void;
  onOpenProgramExplorer: () => void;
  onOpenRetakeConfirm: () => void;
  onOpenDiagnostic: () => void;
  onOpenEditProfile: () => void;
  onOpenEquipmentManager?: () => void;
  formatEquipmentToolLabel: (tool: SpecificEquipment) => string;
}

export type QuickAccessItemKey =
  | 'program'
  | 'overload'
  | 'nutrition'
  | 'audit'
  | 'body_comp'
  | 'biometrics';

export const QuickAccessAccordion: React.FC<QuickAccessAccordionProps> = ({
  user,
  activeProgram,
  programProgress,
  userTools,
  insights,
  hasCompletedFitnessAssessment,
  todayMealLog,
  nutritionProgress,
  macroTargets,
  bmrResult,
  tdeeResult,
  bmi,
  bmiCategory,
  activeStrategy,
  onOpenMealTracker,
  onOpenBodyComp,
  onOpenProgressiveOverload,
  onOpenUpgradeModal,
  onOpenProgramExplorer,
  onOpenRetakeConfirm,
  onOpenDiagnostic,
  onOpenEditProfile,
  onOpenEquipmentManager,
  formatEquipmentToolLabel,
}) => {
  const { t, language } = useLanguage();
  const [openItem, setOpenItem] = useState<QuickAccessItemKey | null>(null);
  const [isAuditDetailsOpen, setIsAuditDetailsOpen] = useState<boolean>(false);
  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremium = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;

  const handleProtectedAction = (featureName: string, action: () => void) => {
    if (isPremium) {
      action();
    } else if (onOpenUpgradeModal) {
      onOpenUpgradeModal(featureName);
    }
  };

  const toggleItem = (itemKey: QuickAccessItemKey) => {
    setOpenItem((prev) => (prev === itemKey ? null : itemKey));
  };

  const activeOverloadCount = Object.values(user.exercisePerformanceLogs || {}).filter(
    (arr) => Array.isArray(arr) && arr.length > 0
  ).length;

  return (
    <div className="divide-y divide-[#E4E8EF]/70 dark:divide-[#1E2F50]">
      {/* ========================================================
          ITEM 1: RINGKASAN PROGRAM LATIHAN
      ======================================================== */}
      <div>
        <button
          type="button"
          onClick={() => toggleItem('program')}
          className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          aria-expanded={openItem === 'program'}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Dumbbell className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
              {activeProgram.title}
            </span>
          </div>
          {openItem === 'program' ? (
            <ChevronUp className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          )}
        </button>

        {openItem === 'program' && (
          <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-[#F8FAFC]/70 dark:bg-[#0B1426]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                {activeProgram.badge}
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] capitalize">
                {t('dashboard.diffLevel', 'Level')}: {activeProgram.level}
              </span>
            </div>

            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
              {activeProgram.subtitle}
            </p>

            {/* Quick Metrics (unboxed 2-col hairline) */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
              <div>
                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                  {t('dashboard.weeklySchedule', 'Jadwal Mingguan')}
                </span>
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                  {activeProgram.recommendedDaysPerWeek} {language === 'en' ? 'Days / Week' : 'Hari / Minggu'}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                  {t('dashboard.estDuration', 'Estimasi Durasi')}
                </span>
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                  {activeProgram.recommendedDuration}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#64748B] dark:text-[#B0C0D8]">
                  {t('dashboard.sessionsCompleted', '{completed} dari {total} Sesi Selesai', {
                    completed: programProgress.completedCount,
                    total: programProgress.totalWorkoutDays,
                  })}
                </span>
                <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {programProgress.percent}%
                </span>
              </div>
              <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-[#2563EB] dark:bg-gradient-to-r dark:from-[#3B82F6] dark:to-[#60A5FA] h-full rounded-full transition-all duration-300"
                  style={{ width: `${programProgress.percent}%` }}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenProgramExplorer}
                className="flex-1 py-2 px-3 rounded-lg bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] border border-[#E4E8EF] dark:border-[#24385E] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] transition text-center cursor-pointer"
              >
                {t('dashboard.allSplits', 'Katalog Split Latihan')}
              </button>
              <button
                type="button"
                onClick={onOpenRetakeConfirm}
                className="py-2 px-3 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#2563EB] dark:hover:bg-[#2563EB] hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('dashboard.backEditQuestionnaire', 'Edit Kuesioner')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================
          ITEM 1.5: PROGRESSIVE OVERLOAD TRACKING
      ======================================================== */}
      {onOpenProgressiveOverload && (
        <div>
          <button
            type="button"
            onClick={() => handleProtectedAction('Progressive Overload Tracking', onOpenProgressiveOverload)}
            className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <TrendingUp className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
                Progressive Overload
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isPremium && <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5C451]" />}
              <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8]" />
            </div>
          </button>
        </div>
      )}

      {/* ========================================================
          ITEM 2: PANTAUAN GIZI & MAKAN
      ======================================================== */}
      <div>
        <button
          type="button"
          onClick={() => toggleItem('nutrition')}
          className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          aria-expanded={openItem === 'nutrition'}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Utensils className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
              {t('nutrition.mealTrackerCardTitle', 'Pantauan Gizi & Makan')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isPremium && <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5C451]" />}
            {openItem === 'nutrition' ? (
              <ChevronUp className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8]" />
            )}
          </div>
        </button>

        {openItem === 'nutrition' && (
          !isPremium ? (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-amber-50/40 dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438]">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-amber-600 dark:text-[#F5C451] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    {language === 'en' ? 'Nutrition & Meal Tracking (Premium)' : 'Pantauan Gizi & Makan Terkunci'}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                    {language === 'en'
                      ? 'Upgrade to StartSehat Premium to unlock daily calorie and macronutrient tracking, food database, and meal logs.'
                      : 'Tingkatkan ke StartSehat Premium untuk membuka pencatatan makanan & minuman, target kalori & makronutrien harian, serta analisis nutrisi lengkap.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenUpgradeModal?.('Pantauan Gizi & Makan')}
                className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-white dark:text-[#081020] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
              </button>
            </div>
          ) : (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-[#F8FAFC]/70 dark:bg-[#0B1426]">
              {/* Calories & Protein Summary */}
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="space-y-1">
                  <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                    {t('nutrition.calories', 'Kalori')}
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-bold text-[#2563EB] dark:text-[#60A5FA]">
                      {nutritionProgress.consumedCalories}
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                      / {nutritionProgress.targetCalories}
                    </span>
                  </div>
                  <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        nutritionProgress.isOverCalories ? 'bg-amber-500' : 'bg-[#2563EB] dark:bg-[#60A5FA]'
                      }`}
                      style={{ width: `${Math.min(100, nutritionProgress.caloriesPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                    {t('nutrition.protein', 'Protein')}
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {nutritionProgress.consumedProtein}g
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                      / {nutritionProgress.targetProtein}g
                    </span>
                  </div>
                  <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, nutritionProgress.proteinPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Carbs, Fat, Fiber compact progress bars */}
              <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] tabular-nums">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {t('nutrition.carbs', 'Karbohidrat')} ({nutritionProgress.consumedCarbs} / {nutritionProgress.targetCarbs}g)
                    </span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {nutritionProgress.carbsPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, nutritionProgress.carbsPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {t('nutrition.fat', 'Lemak')} ({nutritionProgress.consumedFat} / {nutritionProgress.targetFat}g)
                    </span>
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {nutritionProgress.fatPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, nutritionProgress.fatPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {t('nutrition.fiber', 'Serat Pangan')} ({nutritionProgress.consumedFiber} / {nutritionProgress.targetFiber}g)
                    </span>
                    <span className="font-semibold text-teal-600 dark:text-teal-400">
                      {nutritionProgress.fiberPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full h-1 overflow-hidden">
                    <div
                      className="h-full bg-teal-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, nutritionProgress.fiberPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleProtectedAction('Pantauan Gizi & Makan', onOpenMealTracker)}
                className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('nutrition.logFoodBtn', 'Catat Makanan')}</span>
              </button>
            </div>
          )
        )}
      </div>

      {/* ========================================================
          ITEM 3: STATUS AUDIT & PERSONALISASI PROGRAM
      ======================================================== */}
      <div>
        <button
          type="button"
          onClick={() => toggleItem('audit')}
          className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          aria-expanded={openItem === 'audit'}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
              {t('dashboard.statusAuditTitle', 'Status Audit & Personalisasi')}
            </span>
          </div>
          {openItem === 'audit' ? (
            <ChevronUp className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          )}
        </button>

        {openItem === 'audit' && (
          <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-[#F8FAFC]/70 dark:bg-[#0B1426]">
            {/* Hairline-divided status items */}
            <div className="divide-y divide-[#E4E8EF] dark:divide-[#1E2F50]">
              <div className="pb-2.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE]">
                    {t('dashboard.realEquipment', 'Peralatan Nyata')}
                  </span>
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                    {userTools.length} {language === 'en' ? 'Verified' : 'Terverifikasi'}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {insights.equipmentAdaptations.length > 0
                    ? language === 'en'
                      ? `${insights.equipmentAdaptations.length} safe variations adapted`
                      : `${insights.equipmentAdaptations.length} variasi disesuaikan aman`
                    : language === 'en'
                    ? 'All movements 100% matched'
                    : 'Seluruh gerakan 100% cocok'}
                </p>
                {onOpenEquipmentManager && (
                  <button
                    type="button"
                    onClick={onOpenEquipmentManager}
                    className="mt-1.5 w-full py-2 px-3 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#2563EB] dark:hover:bg-[#2563EB] hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Dumbbell className="w-3.5 h-3.5" />
                    <span>{language === 'en' ? 'Manage Equipment' : 'Kelola Peralatan'}</span>
                  </button>
                )}
              </div>

              <div className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE]">
                    {t('dashboard.day1Calibration', 'Kalibrasi Day 1')}
                  </span>
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    {hasCompletedFitnessAssessment
                      ? language === 'en'
                        ? 'Calibrated'
                        : 'Terkalibrasi'
                      : language === 'en'
                      ? 'Standard'
                      : 'Standar'}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {hasCompletedFitnessAssessment
                    ? language === 'en'
                      ? 'Loads & reps calibrated from physical performance'
                      : 'Beban & repetisi disesuaikan dari hasil fisik'
                    : language === 'en'
                    ? 'Complete Day 1 for precision calibration'
                    : 'Selesaikan Day 1 untuk kalibrasi presisi'}
                </p>
              </div>

              <div className="pt-2.5 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE]">
                    {t('dashboard.jointProtectionBadge', 'Perlindungan Sendi')}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {user.assessment?.complaints && user.assessment.complaints.length > 0 && !user.assessment.hasNoComplaints
                      ? language === 'en'
                        ? `${user.assessment.complaints.length} Protected`
                        : `${user.assessment.complaints.length} Area`
                      : language === 'en'
                      ? 'Optimal'
                      : 'Optimal'}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {insights.complaintAdaptations.length > 0
                    ? language === 'en'
                      ? `${insights.complaintAdaptations.length} low-impact variations active`
                      : `${insights.complaintAdaptations.length} variasi low-impact aktif`
                    : language === 'en'
                    ? 'Optimal joint condition for training'
                    : 'Kondisi sendi optimal untuk latihan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsAuditDetailsOpen(!isAuditDetailsOpen)}
              className="w-full py-2 px-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:dark:bg-[#1B2D52] text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>
                {isAuditDetailsOpen
                  ? language === 'en'
                    ? 'Hide Diagnostic Details'
                    : 'Sembunyikan Detail Diagnostik'
                  : language === 'en'
                  ? 'View Diagnostic Details'
                  : 'Lihat Detail Diagnostik'}
              </span>
              {isAuditDetailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {isAuditDetailsOpen && (
              <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] text-xs">
                {insights.safetyWarnings.length > 0 && (
                  <div className="space-y-1.5">
                    {insights.safetyWarnings.map((warn: string, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                        <span>{warn}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block text-xs">
                    {language === 'en' ? 'Verified Equipment:' : 'Peralatan Terverifikasi:'}
                  </span>
                  <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                    {userTools.map((tool) => formatEquipmentToolLabel(tool)).join(' · ')}
                  </p>
                </div>

                {insights.movementProficiencies && insights.movementProficiencies.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                    <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block text-xs">
                      {language === 'en' ? 'Movement Pattern Evaluation:' : 'Evaluasi Pola Gerak:'}
                    </span>
                    <div className="space-y-1 text-xs">
                      {insights.movementProficiencies.map((prof: MovementPatternProficiency, pIdx: number) => (
                        <div key={pIdx} className="flex items-center justify-between">
                          <span className="text-[#64748B] dark:text-[#B0C0D8]">{prof.patternLabel}</span>
                          <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            {prof.status === 'measured' ? (language === 'en' ? 'Measured' : 'Terukur') : 'Baseline'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenDiagnostic}
                  className="w-full py-2 px-3 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#2563EB] hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition text-center cursor-pointer"
                >
                  {language === 'en' ? 'Open Complete Diagnostic Inspection' : 'Buka Inspeksi Diagnostik Lengkap'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================
          ITEM 4: ANALISIS TUBUH MENDALAM
      ======================================================== */}
      <div>
        <button
          type="button"
          onClick={() => toggleItem('body_comp')}
          className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          aria-expanded={openItem === 'body_comp'}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
              {t('dashboard.deepBodyCompTitle', 'Analisis Tubuh Mendalam')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isPremium && <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5C451]" />}
            {openItem === 'body_comp' ? (
              <ChevronUp className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8]" />
            )}
          </div>
        </button>

        {openItem === 'body_comp' && (
          !isPremium ? (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-amber-50/40 dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438]">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-amber-600 dark:text-[#F5C451] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    {language === 'en' ? 'Deep Body Composition Analysis (Premium)' : 'Analisis Tubuh Mendalam Terkunci'}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                    {isPremiumPaused
                      ? language === 'en'
                        ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable it in Profile.'
                        : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Aktifkan kembali di Profil.'
                      : language === 'en'
                      ? 'Upgrade to StartSehat Premium to access US Navy circumference method, Caliper skinfold protocols, and BIA Fat-Free Mass analysis.'
                      : 'Tingkatkan ke StartSehat Premium untuk mengakses metode lingkar US Navy, protokol Caliper (Jackson-Pollock), dan sinkronisasi Antropometri & BIA.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenUpgradeModal?.('Analisis Tubuh Mendalam')}
                className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-white dark:text-[#081020] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>
                  {isPremiumPaused
                    ? language === 'en'
                      ? 'Manage Premium Access'
                      : 'Kelola Akses Premium'
                    : language === 'en'
                    ? 'Upgrade to Premium'
                    : 'Upgrade ke Premium'}
                </span>
              </button>
            </div>
          ) : (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-[#F8FAFC]/70 dark:bg-[#0B1426]">
              {user.latestBodyComposition ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 tabular-nums">
                    <div>
                      <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                        {language === 'en' ? 'Body Fat' : 'Lemak Tubuh'}
                      </span>
                      <span className="text-base font-bold text-[#2563EB] dark:text-[#60A5FA] block mt-0.5">
                        {user.latestBodyComposition.metrics.bodyFatPercent}%
                      </span>
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium truncate block">
                        {user.latestBodyComposition.metrics.bodyFatCategory || (language === 'en' ? 'Measured' : 'Terukur')}
                      </span>
                    </div>

                    <div>
                      <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                        Fat-Free Mass
                      </span>
                      <span className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] block mt-0.5">
                        {user.latestBodyComposition.metrics.fatFreeMassKg || '—'} kg
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block truncate">
                        {language === 'en' ? 'Fat-free mass' : 'Massa bebas lemak'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#B0C0D8] pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                    <span>{user.latestBodyComposition.metrics.methodLabel.split('(')[0]}</span>
                    <span className="tabular-nums">{user.latestBodyComposition.date}</span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleProtectedAction('Analisis Tubuh Mendalam', onOpenBodyComp)}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? 'Update' : 'Update'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProtectedAction('Analisis Tubuh Mendalam', onOpenBodyComp)}
                      className="py-2 px-3 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition cursor-pointer tabular-nums"
                    >
                      {language === 'en' ? 'History' : 'Riwayat'} ({user.bodyCompositionHistory?.length || 1})
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                    {language === 'en'
                      ? 'No body composition records yet. Record your first measurement to track estimated body fat percentage and Fat-Free Mass.'
                      : 'Belum ada catatan analisis tubuh. Catat pengukuran pertama Anda untuk mengukur estimasi persentase lemak dan Fat-Free Mass.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleProtectedAction('Analisis Tubuh Mendalam', onOpenBodyComp)}
                    className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{language === 'en' ? 'Start Body Analysis' : 'Mulai Analisis Tubuh'}</span>
                  </button>
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* ========================================================
          ITEM 5: PROFIL BIOMETRIK & NUTRISI
      ======================================================== */}
      <div>
        <button
          type="button"
          onClick={() => toggleItem('biometrics')}
          className="w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-2.5 text-left rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
          aria-expanded={openItem === 'biometrics'}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Scale className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="text-[13px] font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
              {t('dashboard.biometricProfile', 'Profil Biometrik & Nutrisi')}
            </span>
          </div>
          {openItem === 'biometrics' ? (
            <ChevronUp className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#64748B] dark:text-[#B0C0D8] shrink-0" />
          )}
        </button>

        {openItem === 'biometrics' && (
          <div className="px-3.5 pb-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs bg-[#F8FAFC]/70 dark:bg-[#0B1426]">
            {/* Unboxed 2x2 metrics */}
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div>
                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                  {language === 'en' ? 'BMI Status' : 'Status BMI'}
                </span>
                <span className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  {bmi > 0 ? bmi : '—'}
                </span>
                <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium">
                  {bmi > 0 ? bmiCategory : language === 'en' ? 'Confirm data' : 'Perlu data valid'}
                </span>
              </div>

              <div>
                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                  {language === 'en' ? 'Weight & Height' : 'Berat & Tinggi'}
                </span>
                <span className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  {user.assessment?.weightKg ? `${user.assessment.weightKg} kg` : '—'}
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {user.assessment?.heightCm ? `${user.assessment.heightCm} cm` : '—'}
                </span>
              </div>

              {isPremium && !macroTargets.isPaused && (
                <>
                  <div>
                    <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                      BMR (Basal)
                    </span>
                    <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block">
                      {bmrResult.chosenBmr}{' '}
                      <span className="text-xs font-normal text-[#64748B] dark:text-[#B0C0D8]">
                        {language === 'en' ? 'kcal' : 'kkal'}
                      </span>
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block truncate">
                      {bmrResult.formulaUsed === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                      TDEE (Total)
                    </span>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 block">
                      {tdeeResult.estimatedTdee}{' '}
                      <span className="text-xs font-normal text-[#64748B] dark:text-[#B0C0D8]">
                        {language === 'en' ? 'kcal' : 'kkal'}
                      </span>
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block truncate">
                      {tdeeResult.trainingDaysPerWeek} {language === 'en' ? 'training days' : 'hari latihan'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {!isPremium ? (
              <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5C451]" />
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    {language === 'en' ? 'BMR, TDEE & Macro Targets' : 'Target Kalori & Makronutrien'}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                  {isPremiumPaused
                    ? language === 'en'
                      ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable it in Profile.'
                      : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Aktifkan kembali di Profil.'
                    : language === 'en'
                    ? 'Upgrade to StartSehat Premium to unlock metabolic rate calculations and personalized daily calorie & macronutrient targets.'
                    : 'Tingkatkan ke StartSehat Premium untuk membuka kalkulasi BMR/TDEE dan target kalori serta makronutrien harian terverifikasi.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenUpgradeModal
                      ? onOpenUpgradeModal('Target Kalori & Makronutrien Harian (Terverifikasi)')
                      : null
                  }
                  className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-white dark:text-[#081020] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>
                    {isPremiumPaused
                      ? language === 'en'
                        ? 'Manage Premium Access'
                        : 'Kelola Akses Premium'
                      : language === 'en'
                      ? 'Upgrade to Premium'
                      : 'Upgrade ke Premium'}
                  </span>
                </button>
              </div>
            ) : macroTargets.isPaused ? (
              <div className="pt-2.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-amber-800 dark:text-amber-300">
                {macroTargets.safetyPauseReason ||
                  (language === 'en'
                    ? 'Calorie targets paused until valid biometrics are confirmed.'
                    : 'Target kalori ditahan hingga data biometrik valid dikonfirmasi.')}
              </div>
            ) : (
              <div className="pt-2.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                    {macroTargets.strategyTitle}
                    {macroTargets.isProvisional ? (language === 'en' ? ' (Provisional)' : ' (Sementara)') : ''}
                  </span>
                  <span className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums shrink-0">
                    {macroTargets.dailyCalories} {language === 'en' ? 'kcal' : 'kkal'}
                  </span>
                </div>

                <div className="grid grid-cols-3 divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-center tabular-nums">
                  <div className="px-1">
                    <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] block">Prot</span>
                    <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">{macroTargets.proteinGrams}g</span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.proteinPercentage}%</span>
                  </div>
                  <div className="px-1">
                    <span className="text-xs font-medium text-amber-600 dark:text-amber-400 block">
                      {language === 'en' ? 'Carbs' : 'Karbo'}
                    </span>
                    <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">{macroTargets.carbGrams}g</span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.carbPercentage}%</span>
                  </div>
                  <div className="px-1">
                    <span className="text-xs font-medium text-rose-600 dark:text-rose-400 block">
                      {language === 'en' ? 'Fat' : 'Lemak'}
                    </span>
                    <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">{macroTargets.fatGrams}g</span>
                    <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.fatPercentage}%</span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenEditProfile}
              className="w-full py-2 px-3 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{language === 'en' ? 'Edit Profile & Body Weight' : 'Edit Profil & Berat Badan'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
