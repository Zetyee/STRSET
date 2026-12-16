import React from 'react';
import { DailyNutritionProgress } from '../services/nutritionEngine';

export interface NutritionProgressCircleProps {
  progress: DailyNutritionProgress;
  variant?: 'dashboard' | 'modal';
  language?: 'id' | 'en';
  showFiber?: boolean;
}

interface RingItemProps {
  label: string;
  percent: number;
  consumedText: string;
  targetText: string;
  strokeClassName: string;
  valueClassName: string;
}

const MacroMiniRing: React.FC<RingItemProps> = ({
  label,
  percent,
  consumedText,
  targetText,
  strokeClassName,
  valueClassName,
}) => {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference * (1 - clampedPercent / 100);

  return (
    <div className="flex flex-col items-center text-center min-w-0">
      <div className="relative w-13 h-13 flex items-center justify-center shrink-0">
        <svg className="w-13 h-13 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
          <circle
            cx="24"
            cy="24"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            className="text-[#E4E8EF] dark:text-[#1C2D4F]"
          />
          {clampedPercent > 0 && (
            <circle
              cx="24"
              cy="24"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`${strokeClassName} transition-all duration-500`}
            />
          )}
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums ${valueClassName}`}
        >
          {percent}%
        </span>
      </div>
      <span className="mt-1.5 text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] truncate max-w-full">
        {label}
      </span>
      <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums truncate max-w-full">
        {consumedText}/{targetText}
      </span>
    </div>
  );
};

export const NutritionProgressCircle: React.FC<NutritionProgressCircleProps> = ({
  progress,
  variant = 'dashboard',
  language = 'id',
  showFiber = false,
}) => {
  const isEn = language === 'en';
  const calUnit = isEn ? 'kcal' : 'kkal';

  if (progress.isPaused) {
    return (
      <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs space-y-1.5 tabular-nums">
        <div className="font-bold text-amber-900 dark:text-amber-200">
          {isEn
            ? 'Calorie & Macro Calculation Paused'
            : 'Perhitungan Kalori & Makro Ditahan Sementara'}
        </div>
        <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
          {isEn
            ? 'Confirm valid height, weight, and age in Edit Profile before daily calorie and macronutrient targets are shown.'
            : 'Konfirmasi tinggi, berat badan, dan usia yang valid di Edit Profil sebelum target kalori dan makronutrien harian ditampilkan.'}
        </p>
        {progress.consumedCalories > 0 && (
          <p className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
            {isEn ? 'Logged intake today:' : 'Asupan tercatat hari ini:'}{' '}
            {progress.consumedCalories} {calUnit} · P {progress.consumedProtein}g · C{' '}
            {progress.consumedCarbs}g · F {progress.consumedFat}g
          </p>
        )}
      </div>
    );
  }

  const mainRadius = 35;
  const mainCircumference = 2 * Math.PI * mainRadius;
  const clampedCaloriesPercent = Math.max(0, Math.min(100, progress.caloriesPercent));
  const mainStrokeDashoffset = mainCircumference * (1 - clampedCaloriesPercent / 100);

  const macroItems: RingItemProps[] = [
    {
      label: 'Protein',
      percent: progress.proteinPercent,
      consumedText: `${progress.consumedProtein}g`,
      targetText: `${progress.targetProtein}g`,
      strokeClassName: 'text-emerald-500 dark:text-emerald-400',
      valueClassName: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: isEn ? 'Carbs' : 'Karbo',
      percent: progress.carbsPercent,
      consumedText: `${progress.consumedCarbs}g`,
      targetText: `${progress.targetCarbs}g`,
      strokeClassName: 'text-amber-500 dark:text-amber-400',
      valueClassName: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: isEn ? 'Fat' : 'Lemak',
      percent: progress.fatPercent,
      consumedText: `${progress.consumedFat}g`,
      targetText: `${progress.targetFat}g`,
      strokeClassName: 'text-indigo-500 dark:text-indigo-400',
      valueClassName: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  if (showFiber) {
    macroItems.push({
      label: isEn ? 'Fiber' : 'Serat',
      percent: progress.fiberPercent,
      consumedText: `${progress.consumedFiber}g`,
      targetText: `${progress.targetFiber}g`,
      strokeClassName: 'text-teal-500 dark:text-teal-400',
      valueClassName: 'text-teal-600 dark:text-teal-400',
    });
  }

  return (
    <div
      className={`flex flex-col ${
        variant === 'modal' ? 'md:flex-row md:items-center' : 'sm:flex-row sm:items-center'
      } justify-between gap-4 sm:gap-6 tabular-nums`}
    >
      {/* Main Calorie Circular Progress Ring */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="relative w-[84px] h-[84px] flex items-center justify-center shrink-0">
          <svg className="w-[84px] h-[84px] -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
            <circle
              cx="42"
              cy="42"
              r={mainRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              className="text-[#E4E8EF] dark:text-[#1C2D4F]"
            />
            {clampedCaloriesPercent > 0 && (
              <circle
                cx="42"
                cy="42"
                r={mainRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={mainCircumference}
                strokeDashoffset={mainStrokeDashoffset}
                className={`${
                  progress.isOverCalories
                    ? 'text-amber-500 dark:text-amber-400'
                    : 'text-[#2563EB] dark:text-[#3B82F6]'
                } transition-all duration-500`}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-none">
              {progress.caloriesPercent}%
            </span>
            <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] mt-0.5">
              {calUnit}
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-0.5">
          <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] block">
            {isEn ? 'Daily Calories' : 'Kalori Harian'}
          </span>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
              {progress.consumedCalories}
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              / {progress.targetCalories} {calUnit}
            </span>
          </div>
          <span
            className={`text-xs font-semibold block ${
              progress.isOverCalories
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-[#2563EB] dark:text-[#60A5FA]'
            }`}
          >
            {progress.isOverCalories
              ? isEn
                ? `+${progress.overCaloriesAmount} ${calUnit} over`
                : `+${progress.overCaloriesAmount} ${calUnit} terlampaui`
              : isEn
              ? `${progress.remainingCalories} ${calUnit} left`
              : `Sisa ${progress.remainingCalories} ${calUnit}`}
          </span>
        </div>
      </div>

      {/* Macronutrient Circular Rings */}
      <div
        className={`grid ${
          showFiber ? 'grid-cols-4' : 'grid-cols-3'
        } gap-3 sm:gap-4 pt-3 ${
          variant === 'modal' ? 'md:pt-0 md:pl-5 md:border-l' : 'sm:pt-0 sm:pl-5 sm:border-l'
        } border-t sm:border-t-0 border-[#E4E8EF] dark:border-[#1E2F50] flex-1`}
      >
        {macroItems.map((item) => (
          <MacroMiniRing key={item.label} {...item} />
        ))}
      </div>
    </div>
  );
};
