import React from 'react';
import {
  UserProfile,
  SpecificEquipment,
  PersonalizationInsight,
  MovementPatternProficiency,
  MuscleGrowthStrategy,
  AiPhysicalGoalRecommendation,
} from '../types';
import {
  BmrCalculationResult,
  TdeeCalculationResult,
  MacronutrientTargets,
  NutritionSafetyGuardReport,
} from '../types/nutrition';
import { PHYSICAL_GOAL_DEFINITIONS } from '../services/physicalGoalService';
import { StorageService } from '../services/storageService';
import { getCountryDisplayName, resolveUserCountryOfOrigin } from '../data/countries';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Shield,
  Dumbbell,
  Activity,
  Scale,
  AlertTriangle,
  Crown,
  Lock,
  User,
} from 'lucide-react';

interface StatusAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  userTools: SpecificEquipment[];
  insights: PersonalizationInsight;
  hasCompletedFitnessAssessment: boolean;
  formatEquipmentToolLabel: (tool: SpecificEquipment) => string;
  onOpenEquipmentManager: () => void;
  onOpenDiagnostic: () => void;
}

export const StatusAuditModal: React.FC<StatusAuditModalProps> = ({
  isOpen,
  onClose,
  user,
  userTools,
  insights,
  hasCompletedFitnessAssessment,
  formatEquipmentToolLabel,
  onOpenEquipmentManager,
  onOpenDiagnostic,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_48px_-12px_rgba(2,6,23,0.85)] p-6 space-y-5 text-[#111827] dark:text-[#F8FAFC] max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E4E8EF] dark:border-[#223457]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h3 className="text-lg font-bold font-display">
              {t('dashboard.statusAuditTitle', 'Status Audit & Personalisasi')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
            aria-label={isEn ? 'Close' : 'Tutup'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="divide-y divide-[#E4E8EF] dark:divide-[#223457] text-sm">
          {/* Equipment */}
          <div className="pb-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B] dark:text-[#B0C0D8]">
                {t('dashboard.realEquipment', 'Peralatan Nyata')}
              </span>
              <span className="font-semibold tabular-nums">
                {userTools.length} {isEn ? 'Verified' : 'Terverifikasi'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
              {userTools.map((tool) => formatEquipmentToolLabel(tool)).join(' · ')}
            </p>
            <p className="text-xs text-[#2563EB] dark:text-[#60A5FA]">
              {insights.equipmentAdaptations.length > 0
                ? isEn
                  ? `${insights.equipmentAdaptations.length} safe variations adapted`
                  : `${insights.equipmentAdaptations.length} variasi disesuaikan aman`
                : isEn
                ? 'All movements 100% matched'
                : 'Seluruh gerakan 100% cocok'}
            </p>
          </div>

          {/* Day 1 Calibration */}
          <div className="py-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B] dark:text-[#B0C0D8]">
                {t('dashboard.day1Calibration', 'Kalibrasi Day 1')}
              </span>
              <span className="font-semibold">
                {hasCompletedFitnessAssessment
                  ? isEn
                    ? 'Calibrated'
                    : 'Terkalibrasi'
                  : isEn
                  ? 'Standard'
                  : 'Standar'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
              {hasCompletedFitnessAssessment
                ? isEn
                  ? 'Loads & reps calibrated from physical performance'
                  : 'Beban & repetisi disesuaikan dari hasil fisik'
                : isEn
                ? 'Complete Day 1 for precision calibration'
                : 'Selesaikan Day 1 untuk kalibrasi presisi'}
            </p>
          </div>

          {/* Joint Protection */}
          <div className="py-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B] dark:text-[#B0C0D8]">
                {t('dashboard.jointProtectionBadge', 'Perlindungan Sendi')}
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {user.assessment?.complaints &&
                user.assessment.complaints.length > 0 &&
                !user.assessment.hasNoComplaints
                  ? isEn
                    ? `${user.assessment.complaints.length} Protected`
                    : `${user.assessment.complaints.length} Area`
                  : 'Optimal'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
              {insights.complaintAdaptations.length > 0
                ? isEn
                  ? `${insights.complaintAdaptations.length} low-impact variations active`
                  : `${insights.complaintAdaptations.length} variasi low-impact aktif`
                : isEn
                ? 'Optimal joint condition for training'
                : 'Kondisi sendi optimal untuk latihan'}
            </p>
          </div>

          {/* Movement Patterns */}
          {insights.movementProficiencies && insights.movementProficiencies.length > 0 && (
            <div className="py-4 space-y-2">
              <span className="text-xs font-semibold text-[#64748B] dark:text-[#B0C0D8] block">
                {isEn ? 'Movement Pattern Evaluation' : 'Evaluasi Pola Gerak'}
              </span>
              <div className="space-y-1.5 text-xs">
                {insights.movementProficiencies.map((prof: MovementPatternProficiency, pIdx: number) => (
                  <div key={pIdx} className="flex items-center justify-between">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">{prof.patternLabel}</span>
                    <span className="font-semibold">
                      {prof.status === 'measured' ? (isEn ? 'Measured' : 'Terukur') : 'Baseline'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {insights.safetyWarnings.length > 0 && (
          <div className="space-y-2">
            {insights.safetyWarnings.map((warn: string, idx: number) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEquipmentManager();
            }}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)]"
          >
            <Dumbbell className="w-4 h-4" />
            <span>{isEn ? 'Manage Equipment' : 'Kelola Peralatan'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDiagnostic();
            }}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Activity className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{isEn ? 'Diagnostic Inspection' : 'Inspeksi Diagnostik'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface BiometricProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  bmi: number;
  bmiCategory: string;
  bmrResult: BmrCalculationResult;
  tdeeResult: TdeeCalculationResult;
  macroTargets: MacronutrientTargets;
  safetyGuard?: NutritionSafetyGuardReport;
  activePhysicalGoal?: MuscleGrowthStrategy;
  aiGoalRecommendation?: AiPhysicalGoalRecommendation;
  onOpenEditProfile: () => void;
  onOpenUpgradeModal: (featureName: string) => void;
}

export const BiometricProfileModal: React.FC<BiometricProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  bmi,
  bmiCategory,
  bmrResult,
  tdeeResult,
  macroTargets,
  safetyGuard,
  activePhysicalGoal,
  aiGoalRecommendation,
  onOpenEditProfile,
  onOpenUpgradeModal,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';
  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremium = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_48px_-12px_rgba(2,6,23,0.85)] p-6 space-y-5 text-[#111827] dark:text-[#F8FAFC] max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E4E8EF] dark:border-[#223457]">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h3 className="text-lg font-bold font-display">
              {t('dashboard.biometricProfile', 'Profil Biometrik')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
            aria-label={isEn ? 'Close' : 'Tutup'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Core Anthropometrics (Flat Hairline Grid) */}
        <div className="grid grid-cols-2 divide-x divide-[#E4E8EF] dark:divide-[#223457] border-y border-[#E4E8EF] dark:border-[#223457] py-3.5 tabular-nums">
          <div className="pr-4">
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">
              {isEn ? 'BMI Status' : 'Status BMI'}
            </span>
            <span className="text-2xl font-bold block mt-1">{bmi > 0 ? bmi : '—'}</span>
            <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              {bmi > 0 ? bmiCategory : isEn ? 'Confirmation needed' : 'Perlu konfirmasi data'}
            </span>
          </div>

          <div className="pl-4">
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">
              {isEn ? 'Weight & Height' : 'Berat & Tinggi'}
            </span>
            {(() => {
              const rawWeight = user.assessment?.weightKg;
              const rawHeight = user.assessment?.heightCm;
              const parsedWeight =
                rawWeight !== undefined && rawWeight !== null && String(rawWeight).trim() !== ''
                  ? Number(rawWeight)
                  : NaN;
              const parsedHeight =
                rawHeight !== undefined && rawHeight !== null && String(rawHeight).trim() !== ''
                  ? Number(rawHeight)
                  : NaN;
              const hasValidWeight = Number.isFinite(parsedWeight) && parsedWeight > 0;
              const hasValidHeight = Number.isFinite(parsedHeight) && parsedHeight > 0;
              return (
                <>
                  <span className="text-2xl font-bold block mt-1">
                    {hasValidWeight ? `${parsedWeight} kg` : '—'}
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                    {hasValidHeight ? `${parsedHeight} cm` : '—'}
                  </span>
                </>
              );
            })()}
          </div>
        </div>

        {/* Energy & Macros */}
        {!isPremium ? (
          <div className="py-2 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Lock className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />
                <span>
                  {isEn ? 'BMR, TDEE & Macro Targets' : 'Target Kalori & Makronutrien'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
                <span>Premium</span>
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
              {isPremiumPaused
                ? isEn
                  ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable the toggle in Profile → Data & Capabilities to unlock metabolic targets.'
                  : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Nyalakan kembali tombol akses di Profil → Data & Kemampuan.'
                : isEn
                ? 'Upgrade to StartSehat Premium to unlock metabolic rate calculations and personalized daily calorie & macronutrient targets.'
                : 'Tingkatkan ke StartSehat Premium untuk membuka kalkulasi BMR/TDEE dan target kalori serta makronutrien harian terverifikasi.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpgradeModal('Target Kalori & Makronutrien Harian (Terverifikasi)');
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F5C451] text-[#0F172A] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>
                {isPremiumPaused
                  ? isEn
                    ? 'Manage Premium Access'
                    : 'Kelola Akses Premium'
                  : isEn
                  ? 'Upgrade to Premium'
                  : 'Upgrade ke Premium'}
              </span>
            </button>
          </div>
        ) : macroTargets.isPaused || safetyGuard?.isCalculationPaused ? (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 space-y-1.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isEn ? 'Automatic Calculation Paused' : 'Perhitungan Otomatis Dihentikan Sementara'}
              </span>
            </div>
            <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
              {safetyGuard?.pauseReason || macroTargets.safetyPauseReason}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 divide-x divide-[#E4E8EF] dark:divide-[#223457] pb-4 border-b border-[#E4E8EF] dark:border-[#223457] tabular-nums">
              <div className="pr-4">
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">BMR</span>
                <span className="text-xl font-bold block mt-1">
                  {bmrResult.chosenBmr} {isEn ? 'kcal' : 'kkal'}
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {bmrResult.formulaUsed === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}
                </span>
              </div>

              <div className="pl-4">
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">TDEE</span>
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 block mt-1">
                  {tdeeResult.estimatedTdee} {isEn ? 'kcal' : 'kkal'}
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                  {tdeeResult.trainingDaysPerWeek} {isEn ? 'training days' : 'hari latihan'}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-semibold">
                  {macroTargets.strategyTitle}
                  {(macroTargets.isProvisional || safetyGuard?.isProvisional) && (
                    <span className="ml-1.5 text-xs font-medium text-amber-600 dark:text-amber-300">
                      ({isEn ? 'Provisional' : 'Sementara'})
                    </span>
                  )}
                </span>
                <span className="font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {macroTargets.dailyCalories} {isEn ? 'kcal' : 'kkal'}
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-[#E4E8EF] dark:divide-[#223457] text-center tabular-nums py-2">
                <div>
                  <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] block">Protein</span>
                  <span className="text-base font-bold">{macroTargets.proteinGrams}g</span>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.proteinPercentage}%</span>
                </div>
                <div>
                  <span className="text-xs text-amber-600 dark:text-amber-400 block">
                    {isEn ? 'Carbs' : 'Karbo'}
                  </span>
                  <span className="text-base font-bold">{macroTargets.carbGrams}g</span>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.carbPercentage}%</span>
                </div>
                <div>
                  <span className="text-xs text-rose-600 dark:text-rose-400 block">
                    {isEn ? 'Fat' : 'Lemak'}
                  </span>
                  <span className="text-base font-bold">{macroTargets.fatGrams}g</span>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{macroTargets.fatPercentage}%</span>
                </div>
              </div>

              {aiGoalRecommendation && (
                <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#223457] text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {isEn ? 'Active Goal:' : 'Goal Aktif:'}{' '}
                      <strong className="text-[#111827] dark:text-[#F8FAFC]">
                        {activePhysicalGoal
                          ? isEn
                            ? PHYSICAL_GOAL_DEFINITIONS[activePhysicalGoal].shortTitleEn
                            : PHYSICAL_GOAL_DEFINITIONS[activePhysicalGoal].shortTitleId
                          : macroTargets.strategyTitle}
                      </strong>
                    </span>
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {isEn ? 'AI Recommendation:' : 'Rekomendasi AI:'}{' '}
                      <strong className="text-[#2563EB] dark:text-[#60A5FA]">
                        {isEn
                          ? PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleEn
                          : PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleId}
                      </strong>
                      {aiGoalRecommendation.isProvisional && (isEn ? ' (Provisional)' : ' (Sementara)')}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                    {aiGoalRecommendation.rationale}
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#223457] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B] dark:text-[#B0C0D8]">
                  {isEn ? 'Country of Origin:' : 'Negara Asal Kuliner:'}{' '}
                  <strong className="text-[#111827] dark:text-[#F8FAFC]">
                    {getCountryDisplayName(
                      resolveUserCountryOfOrigin(user),
                      isEn ? 'en' : 'id'
                    ) || (isEn ? 'International (Unset)' : 'Internasional (Belum diatur)')}
                  </strong>
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  {(user.halalPriority ?? user.assessment?.halalPriority ?? true)
                    ? isEn
                      ? 'Halal Priority Active'
                      : 'Prioritas Halal Aktif'
                    : isEn
                    ? 'Standard Filter'
                    : 'Filter Standar'}
                </span>
              </div>

              {safetyGuard && (safetyGuard.provisionalReason || safetyGuard.warnings.length > 0 || safetyGuard.requiresProfessionalGuidance) && (
                <div className="p-3 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                  {safetyGuard.provisionalReason && <p>{safetyGuard.provisionalReason}</p>}
                  {safetyGuard.warnings.slice(0, 2).map((w) => (
                    <p key={w.code}>• <strong>{w.title}:</strong> {w.message}</p>
                  ))}
                  {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                    <p className="text-[#64748B] dark:text-[#B0C0D8] pt-1 border-t border-amber-200/70 dark:border-amber-800/40">
                      {safetyGuard.medicalDisclaimer}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenEditProfile();
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)]"
          >
            <User className="w-4 h-4" />
            <span>{t('dashboard.editProfileData', 'Edit Profil & Berat Badan')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
