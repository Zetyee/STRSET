import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  BookOpen,
  Play,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  getExerciseVisual,
  ExerciseVisualLookupInput,
  PoseFamily,
} from '../data/exerciseVisualRegistry';
import { useLanguage } from '../i18n/LanguageContext';

export interface ExerciseGuideInput extends ExerciseVisualLookupInput {
  coachingCue?: string;
  rirTarget?: string;
  intensityNote?: string;
  progressiveOverloadSuggestion?: string;
  lowImpactAlternative?: string;
  easierVariation?: string;
  harderVariation?: string;
  sets?: number;
  reps?: string;
  workingWeightKg?: number;
  /** Warm-up specific optional fields */
  purpose?: string;
  targetArea?: string;
  breathingTip?: string;
  durationSeconds?: number;
  isWarmup?: boolean;
}

interface ExerciseGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  exercise: ExerciseGuideInput | null;
}

function getCommonMistakesForPose(
  poseFamily: PoseFamily,
  isEn: boolean,
  isWarmup?: boolean
): string[] {
  if (isWarmup) {
    return isEn
      ? [
          'Moving too fast using momentum instead of smooth joint control.',
          'Holding your breath instead of keeping steady nasal/oral breathing.',
          'Forcing range of motion into sharp joint discomfort.',
        ]
      : [
          'Menggerakkan tubuh terlalu cepat dengan momentum, bukan kontrol sendi.',
          'Menahan napas selama gerakan berlangsung.',
          'Memaksakan rentang gerak hingga menimbulkan nyeri tajam pada sendi.',
        ];
  }

  const nameId = poseFamily;
  switch (nameId) {
    case 'squat':
    case 'sumo_squat':
    case 'split_squat':
      return isEn
        ? [
            'Knees caving inward (valgus) when driving up.',
            'Heels lifting off the floor or excessive forward torso collapse.',
            'Cutting depth short without controlled descent.',
          ]
        : [
            'Lutut roboh ke arah dalam (knee valgus) saat mendorong naik.',
            'Tumit terangkat dari lantai atau punggung terlalu membungkuk.',
            'Turun terlalu cepat atau rentang gerak (ROM) terpotong.',
          ];
    case 'deadlift_hinge':
      return isEn
        ? [
            'Rounding the lower back while initiating or lowering the load.',
            'Letting weights drift far away from the shins/thighs.',
            'Hyperextending the lower back forcefully at lockout.',
          ]
        : [
            'Punggung bawah melengkung (rounded back) saat mengangkat atau menurunkan beban.',
            'Beban menjauh dari garis tulang kering sehingga membebani pinggang.',
            'Menghentak pinggang berlebihan ke belakang di posisi puncak.',
          ];
    case 'push_up':
    case 'knee_push_up':
    case 'wall_push_up':
    case 'overhead_press':
      return isEn
        ? [
            'Flaring elbows wide to 90° and shrugging shoulders toward ears.',
            'Sagging hips or arching lower back due to unbraced core.',
            'Bouncing at the bottom without pausing cleanly under tension.',
          ]
        : [
            'Siku melebar 90° ke samping atau bahu terangkat ke arah telinga.',
            'Pinggul turun (sagging) atau punggung melengkung karena core kurang aktif.',
            'Memantul di titik terbawah tanpa jeda kontrol singkat.',
          ];
    case 'pull_up':
    case 'bent_row':
    case 'seated_band_row':
    case 'floor_lat_pull':
      return isEn
        ? [
            'Using body swing or lower-back momentum to pull the weight.',
            'Pulling primarily with arms while shoulders roll forward.',
            'Skipping the controlled eccentric lowering phase.',
          ]
        : [
            'Mengayunkan badan atau memakai momentum pinggang untuk menarik beban.',
            'Bahu tertarik ke atas/depan sehingga tarikan kurang mengenai punggung.',
            'Melepas fase turun (eksentrik) terlalu cepat tanpa kontrol.',
          ];
    case 'bicep_curl':
    case 'tricep_extension':
    case 'lateral_raise':
      return isEn
        ? [
            'Swinging torso or elbows forward/backward to cheat reps.',
            'Shrugging upper traps instead of isolating the target arm/shoulder.',
            'Rushing reps with heavy momentum instead of controlled tempo.',
          ]
        : [
            'Mengayunkan tubuh atau siku maju-mundur untuk mengangkat beban.',
            'Mengangkat bahu (upper traps) berlebih sehingga target otot kurang maksimal.',
            'Mengayun terlalu cepat tanpa kontrol di fase turun.',
          ];
    case 'glute_bridge':
      return isEn
        ? [
            'Hyperextending the lower back at the top instead of squeezing glutes.',
            'Pushing off toes rather than driving through heels.',
          ]
        : [
            'Mendorong pinggul terlalu tinggi hingga punggung bawah melengkung.',
            'Bertumpu pada ujung jari kaki alih-alih tumit.',
          ];
    case 'plank':
    case 'dead_bug':
    case 'bird_dog':
    case 'mountain_climber':
      return isEn
        ? [
            'Letting the lower back arch or hips pike too high.',
            'Holding breath under tension instead of steady breathing.',
          ]
        : [
            'Pinggul turun hingga pinggang melengkung atau terangkat terlalu tinggi.',
            'Menahan napas selama menahan posisi inti (core).',
          ];
    default:
      return isEn
        ? [
            'Using momentum instead of steady muscle control across full ROM.',
            'Dropping the weight too fast on the lowering phase.',
            'Letting posture lose alignment mid-set.',
          ]
        : [
            'Menggunakan ayunan/momentum alih-alih kontrol otot penuh.',
            'Menurunkan beban terlalu cepat tanpa kendali di fase eksentrik.',
            'Postur tubuh berubah atau membungkuk di pertengahan set.',
          ];
  }
}

export const ExerciseGuideModal: React.FC<ExerciseGuideModalProps> = ({
  isOpen,
  onClose,
  exercise,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !exercise) return null;

  const visual = getExerciseVisual(exercise);
  const title = exercise.name || exercise.exerciseName || visual.exerciseName;
  const equipmentLabel = exercise.equipment || visual.equipment;
  const targetLabel = exercise.targetArea || exercise.targetMuscle || visual.targetMuscle;

  // 1. Posisi Awal
  const startingPositionText = exercise.isWarmup
    ? isEn
      ? `Stand or sit upright with relaxed shoulders, braced core, and clear space around your ${targetLabel.toLowerCase()}.`
      : `Posisikan tubuh tegak dan stabil, bahu rileks, core aktif ringan, dan siapkan area ${targetLabel.toLowerCase()}.`
    : visual.step1.bodyStance;

  const equipmentPlacementText = exercise.isWarmup
    ? undefined
    : visual.step1.equipmentPlacement;

  // 2. Cara Melakukan Gerakan
  const executionText = exercise.isWarmup
    ? exercise.purpose ||
      exercise.coachingCue ||
      (isEn
        ? 'Move smoothly through a comfortable range of motion for the scheduled timer duration.'
        : 'Gerakkan sendi secara terukur mengikuti durasi pemanasan tanpa hentakan.')
    : visual.step2.bodyStance || visual.step2.coachingCue;

  // 3. Teknik yang Benar
  const properFormItems: string[] = exercise.isWarmup
    ? [
        isEn
          ? 'Keep joints aligned and move at a steady, controlled rhythm.'
          : 'Jaga keselarasan sendi dan lakukan gerakan dengan ritme stabil.',
        exercise.breathingTip ||
          (isEn
            ? 'Breathe steadily throughout the movement without holding your breath.'
            : 'Atur napas secara teratur dan hindari menahan napas.'),
      ]
    : [
        visual.step1.jointAlignment,
        visual.step2.jointAlignment,
        isEn
          ? 'Use controlled 2-1-2 tempo: 2s lowering, 1s peak pause, 2s press/pull.'
          : 'Gunakan tempo terkontrol 2-1-2 (turun 2 detik, tahan 1 detik, angkat 2 detik).',
      ].filter(Boolean);

  // 4. Kesalahan Umum
  const commonMistakes = getCommonMistakesForPose(
    visual.poseFamily,
    isEn,
    exercise.isWarmup
  );

  const rawTips: string[] = [
    exercise.coachingCue || (!exercise.isWarmup ? visual.step2.coachingCue : undefined),
    exercise.intensityNote,
    exercise.progressiveOverloadSuggestion,
    exercise.lowImpactAlternative
      ? `${isEn ? 'Joint-safe option' : 'Opsi ramah sendi'}: ${exercise.lowImpactAlternative}`
      : undefined,
    exercise.easierVariation
      ? `${isEn ? 'Lighter option' : 'Variasi lebih ringan'}: ${exercise.easierVariation}`
      : undefined,
    exercise.harderVariation
      ? `${isEn ? 'Progression' : 'Variasi lebih menantang'}: ${exercise.harderVariation}`
      : undefined,
  ].filter((item): item is string => Boolean(item && item.trim()));

  const importantTips: string[] =
    rawTips.length > 0
      ? rawTips
      : [
          isEn
            ? 'Exhale during exertion and stop immediately if you feel sharp joint pain.'
            : 'Hembuskan napas saat mendorong/menarik beban dan hentikan segera jika muncul nyeri sendi tajam.',
        ];

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-guide-title"
      data-testid="exercise-guide-modal"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/65 dark:bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] shadow-2xl flex flex-col overflow-hidden text-[#111827] dark:text-[#F8FAFC]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#C8D3E2] dark:border-[#243B61] bg-[#F8FAFC] dark:bg-[#0B1426] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Exercise Guide' : 'Panduan Gerakan'}</span>
            </div>
            <h2
              id="exercise-guide-title"
              className="text-lg sm:text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-snug break-words"
            >
              {title}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              {targetLabel}
              {!exercise.isWarmup && equipmentLabel ? ` · ${equipmentLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close guide' : 'Tutup panduan'}
            className="min-w-[44px] min-h-[44px] rounded-xl text-[#64748B] dark:text-[#B0C0D8] hover:text-[#111827] dark:hover:text-white hover:bg-[#E4E8EF]/60 dark:hover:bg-[#152340] flex items-center justify-center transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {/* 1. Posisi Awal */}
          <section
            data-testid="guide-section-posisi-awal"
            className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-1.5"
          >
            <h3 className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#EAF1FB] dark:bg-[#163063] flex items-center justify-center text-xs font-bold shrink-0">
                1
              </span>
              <span>{isEn ? 'Starting Position' : 'Posisi Awal'}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
              {startingPositionText}
            </p>
            {equipmentPlacementText && (
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] leading-relaxed">
                {equipmentPlacementText}
              </p>
            )}
          </section>

          {/* 2. Cara Melakukan Gerakan */}
          <section
            data-testid="guide-section-cara-gerakan"
            className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-1.5"
          >
            <h3 className="text-xs sm:text-sm font-bold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
              <Play className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span>{isEn ? 'How to Perform' : 'Cara Melakukan Gerakan'}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
              {executionText}
            </p>
          </section>

          {/* 3. Teknik yang Benar */}
          <section
            data-testid="guide-section-teknik-benar"
            className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/50 space-y-2"
          >
            <h3 className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Proper Form' : 'Teknik yang Benar'}</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#1E293B] dark:text-[#E2EAF6]">
              {properFormItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 4. Kesalahan Umum */}
          <section
            data-testid="guide-section-kesalahan-umum"
            className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 space-y-2"
          >
            <h3 className="text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Common Mistakes' : 'Kesalahan Umum'}</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#334155] dark:text-[#E2EAF6] list-disc pl-5">
              {commonMistakes.map((mistake, idx) => (
                <li key={idx} className="leading-relaxed">
                  {mistake}
                </li>
              ))}
            </ul>
          </section>

          {/* 5. Tips Penting */}
          {importantTips.length > 0 && (
            <section
              data-testid="guide-section-tips-penting"
              className="p-4 rounded-xl bg-[#EAF1FB]/50 dark:bg-[#163063]/35 border border-[#BFDBFE] dark:border-[#3B82F6]/30 space-y-2"
            >
              <h3 className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Important Tips' : 'Tips Penting'}</span>
              </h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] list-disc pl-5">
                {importantTips.map((tip, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-[#C8D3E2] dark:border-[#243B61] bg-[#F8FAFC] dark:bg-[#0B1426] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};
