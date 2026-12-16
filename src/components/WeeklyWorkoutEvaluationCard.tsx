import React, { useState, useEffect, useRef } from 'react';
import {
  Flame,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
  History,
  Info,
  Lock,
  Crown,
} from 'lucide-react';
import { UserProfile, WorkoutProgram, DifficultyRating, WeeklyEvaluationRecord } from '../types';
import { StorageService } from '../services/storageService';
import { useLanguage } from '../i18n/LanguageContext';

interface WeeklyWorkoutEvaluationCardProps {
  user: UserProfile;
  activeProgram: WorkoutProgram;
  todayDateKey?: string;
  weeklyAdaptationSummary?: string;
  onUpdateUser: (updatedUser: UserProfile) => void;
  onSelectDay?: (dayNumber: number) => void;
  onOpenUpgradeModal?: () => void;
}

export const WeeklyWorkoutEvaluationCard: React.FC<WeeklyWorkoutEvaluationCardProps> = ({
  user,
  activeProgram,
  todayDateKey,
  weeklyAdaptationSummary,
  onUpdateUser,
  onSelectDay,
  onOpenUpgradeModal,
}) => {
  const { t, language } = useLanguage();
  const lifecycle = StorageService.resolveWeeklyEvaluationLifecycle(
    activeProgram,
    user,
    todayDateKey
  );
  const currentWeek = lifecycle.evaluationWeek;
  const completionStatus = lifecycle.completionStatus;
  const isSubmittedPhase = lifecycle.phase === 'submitted';
  const isNotYetDuePhase = lifecycle.phase === 'not_yet_due';
  const isAvailablePhase = lifecycle.phase === 'available';

  // Existing evaluation record to display when in 'submitted' (or previous submitted in 'not_yet_due')
  const existingEvaluation: WeeklyEvaluationRecord | undefined =
    lifecycle.submittedEvaluation ||
    StorageService.getWeeklyEvaluation(activeProgram.id, currentWeek, user);
  const isSubmitted = Boolean(isSubmittedPhase && existingEvaluation && existingEvaluation.status === 'submitted');

  const [selectedRating, setSelectedRating] = useState<DifficultyRating>(() => {
    if (existingEvaluation?.difficultyRating) {
      return existingEvaluation.difficultyRating;
    }
    return user.draftWeeklyRating || 3;
  });

  useEffect(() => {
    if (existingEvaluation?.difficultyRating) {
      setSelectedRating(existingEvaluation.difficultyRating);
    } else if (user.draftWeeklyRating) {
      setSelectedRating(user.draftWeeklyRating);
    } else {
      setSelectedRating(3);
    }
  }, [existingEvaluation, user.draftWeeklyRating, currentWeek]);

  // Submission feedback states + synchronous ref lock to prevent double-click submissions
  const [validationAlert, setValidationAlert] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [showHistory, setShowHistory] = useState(false);

  const flameLevels: {
    rating: DifficultyRating;
    label: string;
    shortLabel: string;
    sublabel: string;
    sizePx: number;
    colorClasses: string;
    description: string;
  }[] = [
    {
      rating: 1,
      label: t('weeklyEvaluation.flame1Label', 'Sangat mudah'),
      shortLabel: t('weeklyEvaluation.flame1Short', 'Sgt Mudah'),
      sublabel: 'RPE 1/5',
      sizePx: 18,
      colorClasses: 'text-sky-500 fill-sky-500',
      description: t('weeklyEvaluation.flame1Desc', 'Latihan terasa sangat enteng tanpa tantangan berarti.'),
    },
    {
      rating: 2,
      label: t('weeklyEvaluation.flame2Label', 'Agak mudah'),
      shortLabel: t('weeklyEvaluation.flame2Short', 'Mudah'),
      sublabel: 'RPE 2/5',
      sizePx: 21,
      colorClasses: 'text-teal-500 fill-teal-500',
      description: t('weeklyEvaluation.flame2Desc', 'Dapat menyelesaikan seluruh repetisi dengan mudah dan napas teratur.'),
    },
    {
      rating: 3,
      label: t('weeklyEvaluation.flame3Label', 'Pas atau sesuai kemampuan'),
      shortLabel: t('weeklyEvaluation.flame3Short', 'Pas / Ideal'),
      sublabel: 'RPE 3/5',
      sizePx: 25,
      colorClasses: 'text-amber-500 fill-amber-500',
      description: t('weeklyEvaluation.flame3Desc', 'Cukup menantang, 1–2 repetisi tersisa di akhir set (Sweet Spot).'),
    },
    {
      rating: 4,
      label: t('weeklyEvaluation.flame4Label', 'Berat'),
      shortLabel: t('weeklyEvaluation.flame4Short', 'Berat'),
      sublabel: 'RPE 4/5',
      sizePx: 29,
      colorClasses: 'text-orange-500 fill-orange-500',
      description: t('weeklyEvaluation.flame4Desc', 'Sangat melelahkan, mendekati batas maksimal repetisi.'),
    },
    {
      rating: 5,
      label: t('weeklyEvaluation.flame5Label', 'Sangat berat'),
      shortLabel: t('weeklyEvaluation.flame5Short', 'Sgt Berat'),
      sublabel: 'RPE 5/5',
      sizePx: 33,
      colorClasses: 'text-rose-500 fill-rose-500',
      description: t('weeklyEvaluation.flame5Desc', 'Kelelahan ekstrem, teknik sulit dipertahankan atau butuh istirahat lebih lama.'),
    },
  ];

  const currentLevelInfo = flameLevels.find((l) => l.rating === selectedRating) || flameLevels[2];

  const handleSelectRating = (rating: DifficultyRating) => {
    if (!isAvailablePhase || isSubmitted) return;
    setSelectedRating(rating);
    setValidationAlert(null);
    StorageService.saveDraftWeeklyRating(rating, user);
  };

  const handleSubmitEvaluation = () => {
    if (submittingRef.current || isSubmitting) return;
    setValidationAlert(null);

    if (isSubmitted || !isAvailablePhase) {
      if (isSubmitted) {
        setValidationAlert(
          `${t('weeklyEvaluation.alreadySubmitted', 'Anda sudah mengisi evaluasi Minggu')} ${currentWeek}.`
        );
      } else {
        setValidationAlert(
          t('weeklyEvaluation.completeWeekFirst', 'Selesaikan program latihan minggu ini terlebih dahulu.')
        );
      }
      return;
    }

    if (!completionStatus.isComplete) {
      setValidationAlert(t('weeklyEvaluation.completeWeekFirst', 'Selesaikan program latihan minggu ini terlebih dahulu.'));
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = StorageService.submitWeeklyEvaluation(selectedRating, undefined, todayDateKey);
      if (result.success && result.updatedUser) {
        onUpdateUser(result.updatedUser);
      } else {
        setValidationAlert(result.message || t('weeklyEvaluation.completeWeekFirst', 'Selesaikan program latihan minggu ini terlebih dahulu.'));
      }
    } catch (err) {
      console.error('Error submitting evaluation:', err);
      setValidationAlert(t('weeklyEvaluation.saveError', 'Terjadi kendala saat menyimpan evaluasi. Silakan coba kembali.'));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const allPreviousEvaluations = [...(user.weeklyEvaluations || [])]
    .filter((e) => e.programId === activeProgram.id)
    .sort((a, b) => b.weekNumber - a.weekNumber);

  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremiumActive = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;
  const isEn = language === 'en';

  const formatEvalDateTime = (isoStr: string) =>
    new Date(isoStr).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const renderSubmittedConfirmationBlock = (evalRec: WeeklyEvaluationRecord, showNextWeekNotice: boolean) => {
    const lvl = flameLevels.find((l) => l.rating === evalRec.difficultyRating);
    const adaptationText = evalRec.adaptationSummary || (evalRec.weekNumber === (lifecycle.previousSubmittedEvaluation?.weekNumber) ? weeklyAdaptationSummary : undefined);

    return (
      <div className="space-y-4">
        <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-sm font-bold">
                {isEn
                  ? `You have already submitted the Week ${evalRec.weekNumber} evaluation.`
                  : `Anda sudah mengisi evaluasi Minggu ${evalRec.weekNumber}.`}
              </span>
            </div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {isEn ? 'Evaluation completed' : 'Evaluasi selesai'}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
            {isEn
              ? 'Thank you! Your rating has been saved and will be used by StartSehat to calibrate next week’s workout program.'
              : 'Terima kasih! Penilaian Anda telah disimpan dan akan digunakan StartSehat untuk menyesuaikan program latihan minggu berikutnya.'}
          </p>

          <div className="grid sm:grid-cols-3 gap-3 pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/50 text-xs">
            <div>
              <span className="text-emerald-700/90 dark:text-emerald-400 block">
                {isEn ? 'Submitted Rating' : 'Rating Dikirim'}
              </span>
              <span className="font-semibold text-emerald-950 dark:text-emerald-100 flex items-center gap-1 mt-0.5">
                <Flame className={`w-3.5 h-3.5 shrink-0 ${lvl?.colorClasses || 'text-orange-500'}`} />
                <span>
                  {evalRec.difficultyRating} {t('weeklyEvaluation.flame', 'Api')} — {lvl?.label}
                </span>
              </span>
            </div>

            <div>
              <span className="text-emerald-700/90 dark:text-emerald-400 block">
                {isEn ? 'Submitted On' : 'Tanggal Dikirim'}
              </span>
              <span className="font-semibold text-emerald-950 dark:text-emerald-100 tabular-nums mt-0.5 block">
                {formatEvalDateTime(evalRec.submittedAt)}
              </span>
            </div>

            <div>
              <span className="text-emerald-700/90 dark:text-emerald-400 block">
                {isEn ? 'Status' : 'Status'}
              </span>
              <span className="font-semibold text-emerald-950 dark:text-emerald-100 mt-0.5 block tabular-nums">
                {isEn ? 'Evaluation completed' : 'Evaluasi selesai'} ({evalRec.completedWorkoutsCount}/{evalRec.totalRequiredSessions})
              </span>
            </div>
          </div>

          {adaptationText && (
            <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/50 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
              <span className="font-semibold">
                {isEn ? `Week ${evalRec.weekNumber + 1} Calibration Applied: ` : `Kalibrasi Program Minggu ${evalRec.weekNumber + 1}: `}
              </span>
              <span>{adaptationText}</span>
            </div>
          )}
        </div>

        {showNextWeekNotice && (
          <div className="flex items-start gap-2.5 text-xs text-[#687386] dark:text-[#B0C0D8] pt-1">
            <Clock className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isEn
                ? `Week ${evalRec.weekNumber + 1} evaluation will unlock automatically once Week ${evalRec.weekNumber + 1} begins and all mandatory sessions are completed.`
                : `Evaluasi Minggu ${evalRec.weekNumber + 1} akan tersedia setelah minggu latihan berikutnya dimulai dan seluruh sesi wajibnya selesai.`}
            </p>
          </div>
        )}
      </div>
    );
  };

  if (!isPremiumActive) {
    return (
      <div className="rounded-2xl border border-[#E6C775]/60 dark:border-[#F5C451]/35 bg-white dark:bg-gradient-to-br dark:from-[#121D35] dark:via-[#141F38] dark:to-[#192136] p-5 sm:p-6 space-y-5 transition-all dark:shadow-[inset_0_1px_0_0_rgba(245,196,81,0.12),0_12px_28px_-12px_rgba(2,6,23,0.75)]">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E4E8EF] dark:border-[#223457] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold font-display text-[#0F172A] dark:text-[#F8FAFC]">
                {t('weeklyEvaluation.lockedTitle', 'Evaluasi dan Survei Performa Mingguan')}
              </h3>
              <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
                <span>Premium</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed max-w-xl">
              {t('weeklyEvaluation.lockedDesc', 'Survei 5 tingkat kesulitan api mingguan, audit kelelahan otot, serta penyesuaian otomatis program latihan berdasarkan perkembangan nyata Anda.')}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8820D] dark:text-[#F5C451] shrink-0">
            <Lock className="w-4 h-4" />
            <span>
              {isPremiumPaused
                ? isEn
                  ? 'Temporarily Paused'
                  : 'Dinonaktifkan Sementara'
                : t('weeklyEvaluation.lockedBadge', 'Fitur Terkunci (Reguler)')}
            </span>
          </span>
        </div>

        {/* Locked Feature Explanation & Flame Preview (Flat hairline section) */}
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/50 dark:border-[#F5C451]/30 flex items-center justify-center text-[#B8820D] dark:text-[#F5C451] shrink-0 mt-0.5">
              <Flame className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-xs">
              <span className="font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC] block">
                {t('weeklyEvaluation.lockedExplanationTitle', 'Kalibrasi Kurikulum Otomatis Berdasarkan 5 Tingkat Kesulitan Api')}
              </span>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t('weeklyEvaluation.lockedExplanationDesc', 'Di paket StartSehat Premium, penilaian mingguan Anda langsung memprogram penyesuaian repetisi, beban kerja, dan volume latihan minggu berikutnya agar hipertrofi berjalan optimal tanpa overtraining.')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 divide-x divide-[#E4E8EF] dark:divide-[#223457] border-y border-[#E4E8EF] dark:border-[#223457] py-3 opacity-60 pointer-events-none select-none">
            {flameLevels.map((lvl) => (
              <div
                key={lvl.rating}
                className="px-1 text-center flex flex-col items-center justify-center gap-1"
              >
                <Flame className={`w-5 h-5 ${lvl.colorClasses}`} />
                <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                  {lvl.rating} {t('weeklyEvaluation.flame', 'Api')}
                </span>
                <span className="text-xs text-[#687386] dark:text-[#B0C0D8] truncate w-full">
                  {lvl.shortLabel}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Upgrade Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
            {isPremiumPaused
              ? isEn
                ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable it anytime in Profile → Data & Capabilities.'
                : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Aktifkan kembali di Profil → Data & Kemampuan.'
              : t('weeklyEvaluation.upgradeNotice', 'Buka seluruh keuntungan evaluasi mingguan dengan paket StartSehat Premium.')}
          </span>
          <button
            type="button"
            onClick={onOpenUpgradeModal}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F5C451] text-[#0F172A] font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>
              {isPremiumPaused
                ? isEn
                  ? 'Manage Premium Access'
                  : 'Kelola Akses Premium'
                : t('weeklyEvaluation.upgradeBtn', 'Upgrade ke Premium')}
            </span>
          </button>
        </div>
      </div>
    );
  }

  const headerWeekNumber =
    isSubmittedPhase && existingEvaluation
      ? existingEvaluation.weekNumber
      : isNotYetDuePhase && lifecycle.previousSubmittedEvaluation
      ? lifecycle.previousSubmittedEvaluation.weekNumber
      : currentWeek;

  return (
    <div className="rounded-2xl border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#111D35] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_28px_-12px_rgba(2,6,23,0.75)] p-5 sm:p-6 space-y-5 transition-all">
      {/* Header Area */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E4E8EF] dark:border-[#223457] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              {t('weeklyEvaluation.weekLabel', 'Minggu')} {headerWeekNumber}
            </span>
            <span className="text-[#E4E8EF] dark:text-[#223457]">·</span>
            <h3 className="text-base sm:text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
              {isSubmitted
                ? `${t('weeklyEvaluation.evalWeekHeading', 'Evaluasi Minggu')} ${headerWeekNumber}`
                : isNotYetDuePhase && lifecycle.previousSubmittedEvaluation
                ? `${t('weeklyEvaluation.evalWeekHeading', 'Evaluasi Minggu')} ${lifecycle.previousSubmittedEvaluation.weekNumber}`
                : t('weeklyEvaluation.title', 'Evaluasi Latihan Minggu Ini')}
            </h3>
          </div>
          {!isSubmitted && isAvailablePhase && (
            <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed max-w-xl">
              {t('weeklyEvaluation.subtitle', 'Seberapa berat atau mudah program latihan minggu ini bagi Anda? Penilaian Anda akan membantu StartSehat menyesuaikan program minggu depan.')}
            </p>
          )}
        </div>

        {/* Dynamic Status Indicator */}
        <div className="shrink-0">
          {isSubmitted ? (
            <div className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEn ? 'Evaluation completed' : 'Evaluasi selesai'}</span>
            </div>
          ) : isAvailablePhase ? (
            <div className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>{t('weeklyEvaluation.ready', 'Seluruh Sesi Selesai · Siap Dikirim')}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-[#687386] dark:text-[#B0C0D8] text-xs font-medium">
              <Clock className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>
                {isEn
                  ? `Week ${currentWeek} evaluation not due yet`
                  : `Evaluasi Minggu ${currentWeek} belum waktunya`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* PHASE 1: SUBMITTED CONFIRMATION (Replaces form completely) */}
      {isSubmitted && existingEvaluation && (
        renderSubmittedConfirmationBlock(existingEvaluation, true)
      )}

      {/* PHASE 2: NOT YET DUE (Previous evaluation confirmation + calm upcoming notice, NO form!) */}
      {isNotYetDuePhase && (
        <div className="space-y-4">
          {lifecycle.previousSubmittedEvaluation &&
            renderSubmittedConfirmationBlock(lifecycle.previousSubmittedEvaluation, false)}

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2.5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <span>
                    {isEn
                      ? `Week ${currentWeek} Evaluation Not Available Yet`
                      : `Evaluasi Minggu ${currentWeek} Belum Tersedia`}
                  </span>
                </span>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  {isEn
                    ? `The next evaluation will be available once all mandatory Week ${currentWeek} workout sessions are completed.`
                    : `Evaluasi berikutnya akan tersedia setelah seluruh sesi latihan wajib Minggu ${currentWeek} selesai dan jadwal evaluasinya tiba.`}
                </p>
              </div>
              {onSelectDay && completionStatus.missingDays.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectDay(completionStatus.missingDays[0])}
                  className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline self-start sm:self-center cursor-pointer shrink-0"
                >
                  {t('weeklyEvaluation.openSessionDay', 'Buka Sesi Hari')} {completionStatus.missingDays[0]} &rarr;
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex flex-wrap items-center justify-between gap-2 text-xs text-[#687386] dark:text-[#B0C0D8] tabular-nums">
              <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {t('weeklyEvaluation.requiredSessionsStatus', 'Status Sesi Wajib Minggu')} {currentWeek}: {completionStatus.completedCount} {t('weeklyEvaluation.sessionsCountOf', 'dari')} {completionStatus.totalRequired} {t('weeklyEvaluation.workoutSessions', 'Sesi Latihan')}
              </span>
              {completionStatus.missingDays.length > 0 && (
                <span>
                  {t('weeklyEvaluation.stillNeedSessions', 'Masih membutuhkan sesi: Hari')} {completionStatus.missingDays.join(', ')}.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: AVAILABLE (All mandatory sessions for currentWeek finished -> show rating form!) */}
      {isAvailablePhase && (
        <>
          <div className="pb-4 border-b border-[#E4E8EF] dark:border-[#223457] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                {t('weeklyEvaluation.requiredSessionsStatus', 'Status Sesi Wajib Minggu')} {currentWeek}: {completionStatus.completedCount} {t('weeklyEvaluation.sessionsCountOf', 'dari')} {completionStatus.totalRequired} {t('weeklyEvaluation.workoutSessions', 'Sesi Latihan')}
              </span>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {t('weeklyEvaluation.allSessionsComplete', 'Semua jadwal latihan telah diselesaikan dengan bukti sesi tersimpan.')}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-medium text-[#687386] dark:text-[#B0C0D8]">
              <span>{t('weeklyEvaluation.chooseRating', 'Pilih Rating Beban & Intensitas:')}</span>
              <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                {currentLevelInfo.rating} {t('weeklyEvaluation.flame', 'Api')} — {currentLevelInfo.label}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
              {flameLevels.map((item) => {
                const isSelected = selectedRating === item.rating;
                return (
                  <button
                    key={item.rating}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSelectRating(item.rating)}
                    className={`p-2 sm:p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-between min-h-[86px] sm:min-h-[104px] ${
                      isSelected
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-b dark:from-[#18346B] dark:to-[#12264E] border-[#2563EB] dark:border-[#3B82F6] ring-2 ring-[#2563EB] dark:ring-[#3B82F6] cursor-pointer'
                        : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] hover:border-[#2563EB]/50 hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] cursor-pointer'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isSelected ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#687386] dark:text-[#B0C0D8]'
                      }`}
                    >
                      {item.rating}
                    </span>

                    <div className="my-1 flex items-center justify-center h-8 sm:h-9">
                      <Flame
                        style={{ width: `${Math.max(16, item.sizePx - 2)}px`, height: `${Math.max(16, item.sizePx - 2)}px` }}
                        className={`transition-transform duration-200 ${
                          isSelected
                            ? `${item.colorClasses} scale-110`
                            : 'text-slate-300 dark:text-[#4E648A]'
                        }`}
                      />
                    </div>

                    <span
                      className={`text-xs leading-tight text-center font-medium w-full ${
                        isSelected ? 'text-[#202938] dark:text-[#F8FAFC] font-semibold' : 'text-[#687386] dark:text-[#B0C0D8]'
                      }`}
                    >
                      <span className="hidden sm:inline line-clamp-2">{item.label}</span>
                      <span className="sm:hidden truncate block">{item.shortLabel}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 text-xs text-[#64748B] dark:text-[#CBD5E1] flex items-center gap-2">
              <Info className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <p className="text-xs leading-relaxed">
                <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">{currentLevelInfo.rating} {t('weeklyEvaluation.flame', 'Api')} ({currentLevelInfo.label}):</span>{' '}
                {currentLevelInfo.description}
              </p>
            </div>
          </div>

          {validationAlert && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span className="font-semibold block">{validationAlert}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {t('weeklyEvaluation.readyToSubmitHelp', 'Semua sesi terpenuhi. Tekan tombol untuk menyimpan evaluasi mingguan.')}
            </span>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitEvaluation}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(37,99,235,0.5)]"
            >
              {isSubmitting ? (
                <span>{t('weeklyEvaluation.submitting', 'Mengirim...')}</span>
              ) : (
                <>
                  <Flame className="w-4 h-4 text-orange-500" />
                  <span>{t('weeklyEvaluation.submitBtn', 'Kirim Evaluasi')}</span>
                </>
              )}
            </button>
          </div>
        </>
      )}

      {/* Expandable History of Past Weekly Evaluations */}
      {allPreviousEvaluations.length > 0 && (
        <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#223457]">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="flex items-center justify-between w-full text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] py-1.5 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              {t('weeklyEvaluation.history', 'Riwayat Evaluasi Mingguan')} ({allPreviousEvaluations.length})
            </span>
            {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHistory && (
            <div className="mt-2 divide-y divide-[#E4E8EF] dark:divide-[#223457] border-t border-[#E4E8EF] dark:border-[#223457]">
              {allPreviousEvaluations.map((item) => {
                const lvl = flameLevels.find((l) => l.rating === item.difficultyRating);
                return (
                  <div
                    key={item.id}
                    className="py-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                            {t('weeklyEvaluation.weekLabel', 'Minggu')} {item.weekNumber}
                          </span>
                          <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium">
                            · {item.difficultyRating} {t('weeklyEvaluation.flame', 'Api')} — {lvl?.label}
                          </span>
                        </div>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] tabular-nums">
                          {t('weeklyEvaluation.submittedAt', 'Diserahkan pada')} {formatEvalDateTime(item.submittedAt)} · {item.completedWorkoutsCount}/{item.totalRequiredSessions} {t('weeklyEvaluation.sessionsCompleted', 'sesi selesai')}
                        </p>
                      </div>
                      <Flame className={`w-4 h-4 shrink-0 ${lvl?.colorClasses || 'text-orange-500'}`} />
                    </div>
                    {item.adaptationSummary && (
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {item.adaptationSummary}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
