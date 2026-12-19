import React from 'react';
import {
  ChevronRight,
  Crown,
  Droplets,
  Lock,
  Plus,
  RotateCcw,
  Utensils,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { DailyNutritionProgress } from '../services/nutritionEngine';
import { TodayVisualAsset } from './TodayVisualAsset';

interface TodayHydrationNutritionCardProps {
  language: AppLanguage;
  currentWaterMl: number;
  targetWaterMl: number;
  waterPercent: number;
  onAddWater: (ml: number, e?: React.MouseEvent<HTMLButtonElement>) => void;
  onResetWater: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  nutritionProgress: DailyNutritionProgress;
  mealsLoggedCount: number;
  isPremiumActive: boolean;
  onOpenNutritionTracker: () => void;
  onOpenUpgrade: () => void;
}

export const TodayHydrationNutritionCard: React.FC<TodayHydrationNutritionCardProps> = ({
  language,
  currentWaterMl,
  targetWaterMl,
  waterPercent,
  onAddWater,
  onResetWater,
  nutritionProgress,
  mealsLoggedCount,
  isPremiumActive,
  onOpenNutritionTracker,
  onOpenUpgrade,
}) => {
  const isEn = language === 'en';
  const hasMeals = mealsLoggedCount > 0 || nutritionProgress.consumedCalories > 0;
  const isPaused = Boolean(nutritionProgress.isPaused) || nutritionProgress.targetCalories <= 0;
  const calorieFillPct = isPaused
    ? 0
    : Math.min(100, Math.max(0, Math.round(nutritionProgress.caloriesPercent || 0)));

  const calorieBarColor = nutritionProgress.isOverCalories
    ? 'bg-rose-500 dark:bg-rose-400'
    : 'bg-[#E5AD24] dark:bg-gradient-to-r dark:from-[#E5AD24] dark:to-[#F5C451]';

  const macroLabels = isEn
    ? { p: 'P', c: 'C', f: 'F' }
    : { p: 'P', c: 'K', f: 'L' };

  return (
    <section
      aria-label={isEn ? "Hydration & Today's Nutrition" : 'Hidrasi & Nutrisi Hari Ini'}
      data-testid="hydration-nutrition-split-card"
      className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] grid grid-cols-2 divide-x divide-[#D2DCE9] dark:divide-[#243B61] overflow-hidden shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06)]"
    >
      {/* LEFT COLUMN — HYDRATION */}
      <div
        data-testid="today-hydration-column"
        className="p-3 sm:p-4 flex flex-col justify-between gap-2 min-w-0 relative overflow-hidden"
      >
        <div className="space-y-1.5 min-w-0 relative z-10">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Droplets className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate">
                {isEn ? 'Hydration' : 'Hidrasi'}
              </h3>
            </div>
            <button
              type="button"
              onClick={(e) => onResetWater(e)}
              title={isEn ? 'Reset today' : 'Reset hari ini'}
              aria-label={isEn ? 'Reset today' : 'Reset hari ini'}
              data-testid="hydration-reset-btn"
              className="w-7 h-7 sm:w-8 sm:h-8 inline-flex items-center justify-center text-[#64748B] dark:text-[#8FA2BE] hover:text-[#111827] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] active:scale-95 transition cursor-pointer touch-manipulation select-none shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 pointer-events-none" />
            </button>
          </div>

          <div className="space-y-1 min-w-0 tabular-nums">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="min-w-0 truncate flex-1">
                <span className="text-base sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-none">
                  {currentWaterMl}
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] ml-0.5">
                  /{targetWaterMl}ml
                </span>
              </div>

              <TodayVisualAsset
                variant="hydration"
                className="w-8 h-8 sm:w-11 sm:h-11 shrink-0"
              />
            </div>

            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] leading-tight">
              <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                {waterPercent}%
              </span>
              <span className="font-sans text-[#64748B] dark:text-[#8FA2BE] truncate">
                {currentWaterMl >= targetWaterMl
                  ? isEn
                    ? 'Goal reached'
                    : 'Target tercapai'
                  : isEn
                  ? `${Math.max(0, targetWaterMl - currentWaterMl)} ml left`
                  : `Sisa ${Math.max(0, targetWaterMl - currentWaterMl)} ml`}
              </span>
            </div>

            <div className="w-full h-1.5 bg-[#DCE3ED] dark:bg-[#0B1426] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] dark:bg-gradient-to-r dark:from-[#3B82F6] dark:to-[#60A5FA] rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, waterPercent))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 relative z-10">
          <button
            type="button"
            onClick={(e) => onAddWater(250, e)}
            aria-label={isEn ? 'Add 250 ml water' : 'Tambah 250 ml air'}
            data-testid="hydration-add-250-btn"
            className="min-h-[34px] sm:min-h-[38px] px-1.5 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] active:scale-[0.98] border border-[#C8D3E2] dark:border-[#2E4873] text-[11px] sm:text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] transition flex items-center justify-center gap-0.5 cursor-pointer tabular-nums touch-manipulation select-none"
          >
            <Plus className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA] pointer-events-none shrink-0" />
            <span className="pointer-events-none">250</span>
          </button>
          <button
            type="button"
            onClick={(e) => onAddWater(500, e)}
            aria-label={isEn ? 'Add 500 ml water' : 'Tambah 500 ml air'}
            data-testid="hydration-add-500-btn"
            className="min-h-[34px] sm:min-h-[38px] px-1.5 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] active:scale-[0.98] border border-[#C8D3E2] dark:border-[#2E4873] text-[11px] sm:text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] transition flex items-center justify-center gap-0.5 cursor-pointer tabular-nums touch-manipulation select-none"
          >
            <Plus className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA] pointer-events-none shrink-0" />
            <span className="pointer-events-none">500</span>
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN — TODAY'S NUTRITION */}
      <div
        data-testid="today-nutrition-column"
        className="p-3 sm:p-4 flex flex-col justify-between gap-2 min-w-0 relative overflow-hidden"
      >
        <div className="space-y-1.5 min-w-0 relative z-10">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Utensils className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate">
                {isEn ? 'Nutrition' : 'Nutrisi'}
              </h3>
            </div>
            <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
          </div>

          <div className="space-y-1 min-w-0 tabular-nums">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="min-w-0 truncate flex-1">
                <span className="text-base sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-none">
                  {Math.round(nutritionProgress.consumedCalories)}
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] ml-0.5">
                  /{isPaused ? '—' : Math.round(nutritionProgress.targetCalories)}{' '}
                  <span className="text-[10px] sm:text-[11px] font-semibold text-[#92600A] dark:text-[#F5C451]">
                    {isEn ? 'kcal' : 'kkal'}
                  </span>
                </span>
              </div>

              <TodayVisualAsset
                variant="nutrition"
                className="w-8 h-8 sm:w-11 sm:h-11 shrink-0"
              />
            </div>

            {hasMeals ? (
              <div
                data-testid="today-nutrition-macros"
                className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-medium text-[#475569] dark:text-[#B0C0D8] tabular-nums leading-tight"
              >
                <span className="truncate">
                  <strong className="text-[#111827] dark:text-[#F8FAFC]">{macroLabels.p}</strong>{' '}
                  {Math.round(nutritionProgress.consumedProtein)}g
                </span>
                <span className="truncate">
                  <strong className="text-[#111827] dark:text-[#F8FAFC]">{macroLabels.c}</strong>{' '}
                  {Math.round(nutritionProgress.consumedCarbs)}g
                </span>
                <span className="truncate">
                  <strong className="text-[#111827] dark:text-[#F8FAFC]">{macroLabels.f}</strong>{' '}
                  {Math.round(nutritionProgress.consumedFat)}g
                </span>
              </div>
            ) : (
              <p
                data-testid="today-nutrition-empty"
                className="font-sans text-[10px] sm:text-[11px] text-[#64748B] dark:text-[#8FA2BE] truncate leading-tight"
                title={isEn ? 'No meals logged yet' : 'Belum ada makanan tercatat'}
              >
                {isEn ? 'No meals logged yet' : 'Belum ada makanan tercatat'}
              </p>
            )}

            <div className="w-full h-1.5 bg-[#DCE3ED] dark:bg-[#0B1426] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${calorieBarColor}`}
                style={{ width: `${calorieFillPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="relative z-10">
          {isPremiumActive ? (
            <button
              type="button"
              onClick={onOpenNutritionTracker}
              data-testid="today-open-nutrition-btn"
              className="min-h-[34px] sm:min-h-[38px] w-full px-2 py-1.5 rounded-xl bg-[#FDF8EA] dark:bg-[#1A243C] hover:bg-[#FEF0C7] dark:hover:bg-[#222F4D] border border-[#D8B454]/65 dark:border-[#F5C451]/35 text-[11px] sm:text-xs font-semibold text-[#92600A] dark:text-[#F5C451] transition flex items-center justify-center gap-1 cursor-pointer truncate"
            >
              <span className="truncate">
                {isEn ? 'Nutrition Tracker' : 'Catat Makan'}
              </span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenUpgrade}
              data-testid="today-open-nutrition-btn"
              className="min-h-[34px] sm:min-h-[38px] w-full px-2 py-1.5 rounded-xl bg-[#FDF8EA] dark:bg-[#1A243C] hover:bg-[#FEF0C7] dark:hover:bg-[#222F4D] border border-[#D8B454]/65 dark:border-[#F5C451]/35 text-[11px] sm:text-xs font-semibold text-[#92600A] dark:text-[#F5C451] transition flex items-center justify-center gap-1 cursor-pointer truncate"
            >
              <Lock className="w-3 h-3 shrink-0" />
              <span className="truncate">{isEn ? 'Open Nutrition' : 'Buka Nutrisi'}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
