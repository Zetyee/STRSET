import React, { useState } from 'react';
import { AppLanguage } from '../types';
import {
  formatWinRatePercent,
  NutrientIndicatorBreakdown,
  WinRatePeriod,
  WinRateSummary,
} from '../services/winRateEngine';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';

interface WinRateViewProps {
  summary: WinRateSummary;
  period: WinRatePeriod;
  onChangePeriod: (period: WinRatePeriod) => void;
  language: AppLanguage;
  onBackToWorkout?: () => void;
}

interface CircularRingProps {
  percent: number | null;
  sizePx: number;
  strokeWidth: number;
  valueClassName?: string;
  compactDecimalClassName?: string;
  language?: AppLanguage;
  subLabel?: string;
  ariaLabel: string;
}

export const WinRateCircularRing: React.FC<CircularRingProps> = ({
  percent,
  sizePx,
  strokeWidth,
  valueClassName = 'text-xl font-bold',
  compactDecimalClassName,
  language = 'id',
  subLabel,
  ariaLabel,
}) => {
  const center = sizePx / 2;
  const radius = center - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = percent !== null ? Math.max(0, Math.min(100, percent)) : 0;
  const offset = circumference * (1 - clamped / 100);
  const formattedText = percent !== null ? formatWinRatePercent(percent, language) : '—';
  const effectiveValueClass =
    compactDecimalClassName && formattedText.length >= 5
      ? compactDecimalClassName
      : valueClassName;

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: sizePx, height: sizePx }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        width={sizePx}
        height={sizePx}
        viewBox={`0 0 ${sizePx} ${sizePx}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-[#E4E8EF] dark:text-[#1C2D4F]"
        />
        {percent !== null && clamped > 0 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="text-[#2563EB] dark:text-[#3B82F6] transition-all duration-500 motion-reduce:transition-none"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
        <span className={`font-display tabular-nums leading-none text-[#111827] dark:text-[#F8FAFC] ${effectiveValueClass}`}>
          {formattedText}
        </span>
        {subLabel && (
          <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] mt-1 leading-tight">
            {subLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const WinRateView: React.FC<WinRateViewProps> = ({
  summary,
  period,
  onChangePeriod,
  language,
  onBackToWorkout,
}) => {
  const isEn = language === 'en';
  const [isNutritionBreakdownOpen, setIsNutritionBreakdownOpen] = useState(false);
  const [isNutritionTargetsExpanded, setIsNutritionTargetsExpanded] = useState(false);

  const periodOptions: Array<{ id: WinRatePeriod; label: string }> = [
    { id: '7d', label: isEn ? '7 Days' : '7 Hari' },
    { id: '30d', label: isEn ? '30 Days' : '30 Hari' },
    { id: 'all', label: isEn ? 'All Time' : 'Seluruh Riwayat' },
  ];

  const getStatusLabel = (ind: NutrientIndicatorBreakdown): string => {
    switch (ind.status) {
      case 'optimal':
        return isEn ? 'On target' : 'Sesuai target';
      case 'under':
        return isEn ? 'Below target' : 'Di bawah target';
      case 'over':
        return isEn ? 'Above target' : 'Melebihi target';
      default:
        return isEn ? 'No data' : 'Belum ada data';
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header & Period Selector */}
      <div className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06),0_10px_24px_-16px_rgba(2,6,23,0.7)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          {onBackToWorkout && (
            <button
              type="button"
              onClick={onBackToWorkout}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to Workout Program' : 'Kembali ke Program Latihan'}</span>
            </button>
          )}
          <h1 className="text-xl sm:text-3xl font-extrabold italic uppercase font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Win Rate
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#8FA2BE]">
            {isEn ? 'Workout, Nutrition & Hydration score' : 'Skor harian Workout, Gizi & Hidrasi'}
          </p>
        </div>

        {/* Period Switcher */}
        <div
          role="tablist"
          aria-label={isEn ? 'Monitoring period' : 'Periode pemantauan'}
          className="inline-flex items-center p-1 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] self-start sm:self-auto"
        >
          {periodOptions.map((opt) => {
            const isActive = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangePeriod(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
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

      {/* Top Focal Section: Overall Win Rate */}
      <section
        aria-label="Overall Win Rate"
        className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] p-6 sm:p-8 flex flex-col items-center text-center space-y-4 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06)]"
      >
        <WinRateCircularRing
          percent={summary.overallScore}
          sizePx={156}
          strokeWidth={11}
          valueClassName="text-4xl font-bold"
          compactDecimalClassName="text-3xl font-bold"
          language={language}
          subLabel="Overall Win Rate"
          ariaLabel={
            summary.overallScore !== null
              ? `Overall Win Rate ${formatWinRatePercent(summary.overallScore, language)}`
              : isEn
              ? 'Overall Win Rate: Not enough data'
              : 'Overall Win Rate: Belum cukup data'
          }
        />

        {summary.hasEnoughData ? (
          <div className="space-y-1 max-w-md">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              {isEn
                ? `${summary.evaluatedDaysCount} evaluated day${summary.evaluatedDaysCount > 1 ? 's' : ''}`
                : `${summary.evaluatedDaysCount} hari dievaluasi`}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              {summary.hasMixedPlanHistory
                ? isEn
                  ? `${summary.evaluatedFreeDaysCount} Free · ${summary.evaluatedPremiumDaysCount} Premium days`
                  : `${summary.evaluatedFreeDaysCount} hari Free · ${summary.evaluatedPremiumDaysCount} hari Premium`
                : summary.currentPlanTier === 'free'
                ? isEn
                  ? 'Workout + Hydration (Free plan)'
                  : 'Workout + Hidrasi (paket Free)'
                : isEn
                ? 'Workout + Nutrition + Hydration'
                : 'Workout + Gizi + Hidrasi'}
            </p>
          </div>
        ) : (
          <div className="space-y-1 max-w-md">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              {isEn ? 'Not enough data' : 'Belum cukup data'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              {isEn
                ? 'Log a workout, meal, or water intake to calculate Win Rate.'
                : 'Catat latihan, makan, atau air minum untuk melihat Win Rate.'}
            </p>
          </div>
        )}
      </section>

      {/* Three Performance Categories */}
      <section
        aria-label={isEn ? 'Performance categories' : 'Kategori performa'}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {/* 1. Workout Performance */}
        <div className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-5 flex flex-col items-center text-center justify-between gap-4">
          <div className="flex flex-col items-center gap-3">
            <WinRateCircularRing
              percent={summary.workout.score}
              sizePx={96}
              strokeWidth={8}
              valueClassName="text-xl font-bold"
              compactDecimalClassName="text-base font-bold"
              language={language}
              ariaLabel={
                summary.workout.score !== null
                  ? `Workout Performance ${formatWinRatePercent(summary.workout.score, language)}`
                  : 'Workout Performance: Belum cukup data'
              }
            />
            <div className="space-y-1">
              <h2 className="text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                Workout Performance
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                {summary.workout.hasData
                  ? isEn
                    ? `${summary.workout.daysLogged} training day${summary.workout.daysLogged > 1 ? 's' : ''} logged`
                    : `${summary.workout.daysLogged} hari latihan tercatat`
                  : isEn
                  ? 'Not enough data'
                  : 'Belum cukup data'}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
            {summary.workout.hasData
              ? isEn
                ? 'Rest days excluded from failure'
                : 'Hari istirahat tidak dihitung gagal'
              : isEn
              ? 'No workout session recorded in this period'
              : 'Belum ada sesi latihan pada periode ini'}
          </p>
        </div>

        {/* 2. Nutrition Performance (Clickable to inspect 5-indicator breakdown) */}
        <button
          type="button"
          onClick={() => setIsNutritionBreakdownOpen((prev) => !prev)}
          aria-expanded={isNutritionBreakdownOpen}
          className={`rounded-2xl bg-white dark:bg-[#111D35] border p-5 flex flex-col items-center text-center justify-between gap-4 transition cursor-pointer ${
            isNutritionBreakdownOpen
              ? 'border-[#2563EB] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/15 dark:ring-[#3B82F6]/20'
              : 'border-[#C8D3E2] dark:border-[#2B436B] hover:border-[#2563EB]/50 dark:hover:border-[#3B82F6]/60'
          }`}
        >
          <div className="flex flex-col items-center gap-3">
            <WinRateCircularRing
              percent={summary.nutrition.score}
              sizePx={96}
              strokeWidth={8}
              valueClassName="text-xl font-bold"
              compactDecimalClassName="text-base font-bold"
              language={language}
              ariaLabel={
                summary.nutrition.score !== null
                  ? `Nutrition Performance ${formatWinRatePercent(summary.nutrition.score, language)}`
                  : 'Nutrition Performance: Belum cukup data'
              }
            />
            <div className="space-y-1">
              <h2 className="text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                Nutrition Performance
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                {!summary.nutrition.isAvailableInCurrentPlan && !summary.nutrition.hasData
                  ? isEn
                    ? 'Premium Feature · Not counted on Free plan'
                    : 'Fitur Premium · Tidak dihitung di paket Free'
                  : summary.nutrition.hasData
                  ? !summary.nutrition.isAvailableInCurrentPlan
                    ? isEn
                      ? `${summary.nutrition.daysLogged} of ${summary.nutrition.evaluatedDaysCount} Premium days · 5 indicators`
                      : `${summary.nutrition.daysLogged} dari ${summary.nutrition.evaluatedDaysCount} hari masa Premium · 5 indikator`
                    : summary.nutrition.evaluatedDaysCount > summary.nutrition.daysLogged
                    ? isEn
                      ? `${summary.nutrition.daysLogged} of ${summary.nutrition.evaluatedDaysCount} evaluated days · 5 indicators`
                      : `${summary.nutrition.daysLogged} dari ${summary.nutrition.evaluatedDaysCount} hari dievaluasi · 5 indikator`
                    : isEn
                    ? `${summary.nutrition.daysLogged} meal day${summary.nutrition.daysLogged > 1 ? 's' : ''} · 5 indicators`
                    : `${summary.nutrition.daysLogged} hari makan · 5 indikator`
                  : isEn
                  ? 'Not enough data'
                  : 'Belum cukup data'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
            <span>
              {isNutritionBreakdownOpen
                ? isEn
                  ? 'Hide 5-Indicator Breakdown'
                  : 'Tutup Rincian 5 Indikator'
                : isEn
                ? 'View 5-Indicator Breakdown'
                : 'Lihat Rincian 5 Indikator'}
            </span>
            {isNutritionBreakdownOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </span>
        </button>

        {/* 3. Hydration Performance */}
        <div className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-5 flex flex-col items-center text-center justify-between gap-4">
          <div className="flex flex-col items-center gap-3">
            <WinRateCircularRing
              percent={summary.hydration.score}
              sizePx={96}
              strokeWidth={8}
              valueClassName="text-xl font-bold"
              compactDecimalClassName="text-base font-bold"
              language={language}
              ariaLabel={
                summary.hydration.score !== null
                  ? `Hydration Performance ${formatWinRatePercent(summary.hydration.score, language)}`
                  : 'Hydration Performance: Belum cukup data'
              }
            />
            <div className="space-y-1">
              <h2 className="text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                Hydration Performance
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                {summary.hydration.hasData
                  ? summary.hydration.evaluatedDaysCount > summary.hydration.daysLogged
                    ? isEn
                      ? `${summary.hydration.daysLogged} of ${summary.hydration.evaluatedDaysCount} evaluated days`
                      : `${summary.hydration.daysLogged} dari ${summary.hydration.evaluatedDaysCount} hari dievaluasi`
                    : isEn
                    ? `${summary.hydration.daysLogged} day${summary.hydration.daysLogged > 1 ? 's' : ''} logged`
                    : `${summary.hydration.daysLogged} hari hidrasi tercatat`
                  : isEn
                  ? 'Not enough data'
                  : 'Belum cukup data'}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
            {summary.hydration.hasData && summary.hydration.averageConsumedMl !== null
              ? isEn
                ? `Avg ${summary.hydration.averageConsumedMl} ml / ${summary.hydration.targetMl} ml`
                : `Rata-rata ${summary.hydration.averageConsumedMl} ml / ${summary.hydration.targetMl} ml`
              : isEn
              ? `Daily target ${summary.hydration.targetMl} ml`
              : `Target harian ${summary.hydration.targetMl} ml`}
          </p>
        </div>
      </section>

      {/* Expandable 5-Indicator Nutrition Breakdown */}
      {isNutritionBreakdownOpen && (
        <section
          aria-label={isEn ? 'Nutrition Performance Breakdown' : 'Rincian Nutrition Performance'}
          className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-6 sm:p-7 space-y-6 animate-in fade-in duration-200"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#C8D3E2] dark:border-[#243B61]">
            <div className="space-y-0.5">
              <h3 className="text-base sm:text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                {isEn ? '5-Indicator Breakdown' : 'Rincian 5 Indikator'}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isEn ? 'Target proximity score (max 100%)' : 'Skor kedekatan target (maks. 100%)'}
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
              <WinRateCircularRing
                percent={summary.nutrition.score}
                sizePx={88}
                strokeWidth={8}
                valueClassName="text-lg font-bold"
                compactDecimalClassName="text-sm font-bold"
                language={language}
                subLabel={isEn ? 'Average' : 'Rata-rata'}
                ariaLabel={
                  summary.nutrition.score !== null
                    ? `Nutrition Average ${formatWinRatePercent(summary.nutrition.score, language)}`
                    : 'Nutrition Average: Belum cukup data'
                }
              />
            </div>
          </div>

          {!summary.nutrition.isAvailableInCurrentPlan && !summary.nutrition.hasData ? (
            <div className="py-4 text-center space-y-1">
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                {isEn ? 'StartSehat Premium Feature' : 'Fitur StartSehat Premium'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isEn
                  ? 'Nutrition is excluded on the Free plan without penalty.'
                  : 'Kategori Gizi tidak dihitung sebagai penalti di paket Free.'}
              </p>
            </div>
          ) : !summary.nutrition.hasData ? (
            <div className="py-4 text-center space-y-1">
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                {isEn ? 'No meal records in this period' : 'Belum ada catatan makan pada periode ini'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isEn
                  ? 'Log meals in Nutrition & Meal Tracking to see real achievement scores for all 5 indicators.'
                  : 'Catat makanan melalui fitur Pantauan Gizi untuk melihat pencapaian aktual kelima indikator.'}
              </p>
            </div>
          ) : (
            <>
              {/* Five Horizontal Small Circular Progress Rings (Responsive Horizontal Scroll on narrow mobile) */}
              <div className="flex items-stretch justify-between gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
                {summary.nutrition.indicators.map((ind) => (
                  <div
                    key={ind.key}
                    className="min-w-[88px] sm:min-w-0 shrink-0 flex flex-col items-center text-center gap-2"
                  >
                    <WinRateCircularRing
                      percent={ind.scorePercent}
                      sizePx={68}
                      strokeWidth={6}
                      valueClassName="text-sm font-bold"
                      compactDecimalClassName="text-xs font-bold"
                      language={language}
                      ariaLabel={`${ind.label} ${formatWinRatePercent(ind.scorePercent, language)}`}
                    />
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                      {ind.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Further Details Toggle: Actual Consumption vs Personal Target */}
              <div className="pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-4">
                <button
                  type="button"
                  onClick={() => setIsNutritionTargetsExpanded((prev) => !prev)}
                  aria-expanded={isNutritionTargetsExpanded}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <span>
                    {isNutritionTargetsExpanded
                      ? isEn
                        ? 'Hide Actual Intake vs. Target Details'
                        : 'Sembunyikan Konsumsi Aktual & Target'
                      : isEn
                      ? 'View Actual Intake vs. Personal Targets'
                      : 'Lihat Konsumsi Aktual & Target Personal'}
                  </span>
                  {isNutritionTargetsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {isNutritionTargetsExpanded && (
                  <div className="divide-y divide-[#D2DCE9] dark:divide-[#243B61] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-[#F8FAFC] dark:bg-[#0B1426]">
                    {summary.nutrition.indicators.map((ind) => (
                      <div
                        key={ind.key}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums"
                      >
                        <div className="space-y-0.5">
                          <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block">
                            {ind.label}
                          </span>
                          <span className="text-[#64748B] dark:text-[#8FA2BE] block">
                            {getStatusLabel(ind)}
                          </span>
                        </div>
                        <div className="text-right space-y-0.5">
                          <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                            {ind.averageConsumed !== null && ind.target !== null
                              ? `${ind.averageConsumed} / ${ind.target} ${ind.unit}`
                              : '—'}
                          </span>
                          <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold block">
                            {ind.scorePercent !== null ? formatWinRatePercent(ind.scorePercent, language) : '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
