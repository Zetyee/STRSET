import React, { useState } from 'react';
import {
  getExerciseVisual,
  ExerciseVisualItem,
  ExerciseVisualLookupInput,
} from '../data/exerciseVisualRegistry';
import { getExerciseImageFromRegistry } from '../data/exerciseImageRegistry';
import { BookOpen, ImageIcon } from 'lucide-react';
import { ExerciseGuideModal } from './ExerciseGuideModal';

export interface ExerciseVisualMediaProps {
  exercise?: ExerciseVisualLookupInput | null;
  variant?: 'standard' | 'compact';
  className?: string;
  headerAction?: React.ReactNode;
}

/**
 * Reusable, responsive, uncropped exercise illustration container.
 * Resolves static illustrations exclusively from the centralized Exercise Image Registry.
 * Renders a consistent StartSehat placeholder when an exercise has no registered illustration yet.
 */
export const ExerciseVisualMedia: React.FC<ExerciseVisualMediaProps> = ({
  exercise,
  variant = 'standard',
  className = '',
  headerAction,
}) => {
  const media = getExerciseImageFromRegistry(exercise);
  const isCompact = variant === 'compact';

  if (!media) {
    const fallbackTitle =
      exercise?.name || exercise?.exerciseName || 'Gerakan Latihan';

    return (
      <div
        data-testid="exercise-illustration-placeholder"
        className={`rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#2E4873] bg-[#F8FAFC] dark:bg-[#0B1426] ${className}`}
      >
        <div
          className={`${
            isCompact ? 'px-3 py-4' : 'px-4 py-5 sm:py-6'
          } flex flex-col items-center justify-center text-center gap-2`}
        >
          <div className="w-9 h-9 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 max-w-xs">
            <p className="text-xs font-semibold text-[#1E293B] dark:text-[#F8FAFC] truncate">
              {fallbackTitle}
            </p>
            <p className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE]">
              Ilustrasi gerakan belum tersedia
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="exercise-visual-media"
      data-exercise-image-url={media.imageUrl}
      className={`rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white shadow-xs ${className}`}
    >
      <div className="px-3 py-2 rounded-t-xl border-b border-[#C8D3E2] bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-[#2563EB] truncate">
            {media.captionTitle}
          </span>
          {!isCompact && (
            <span className="text-xs font-medium text-[#64748B] truncate">
              {media.subtitle}
            </span>
          )}
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>
      <div className={`${isCompact ? 'p-2' : 'p-2.5 sm:p-3.5'} rounded-b-xl bg-white flex items-center justify-center overflow-hidden`}>
        <img
          src={media.imageUrl}
          alt={media.imageAlt}
          loading="eager"
          decoding="async"
          className={`w-full h-auto object-contain mx-auto block select-none ${
            isCompact ? 'max-h-48 sm:max-h-56' : 'max-h-64 sm:max-h-80'
          }`}
        />
      </div>
    </div>
  );
};

export interface ExerciseIllustrationProps {
  exercise: ExerciseVisualLookupInput & {
    coachingCue?: string;
    rirTarget?: string;
    intensityNote?: string;
    progressiveOverloadSuggestion?: string;
    lowImpactAlternative?: string;
    workingWeightKg?: number;
    sets?: number;
    reps?: string;
    restSeconds?: number;
    exerciseCategory?: string;
    harderVariation?: string;
    easierVariation?: string;
  };
  genderPreference?: 'male' | 'female' | 'neutral' | 'other';
  initialStep?: 1 | 2;
  mode?: 'interactive' | 'compact' | 'both_cards' | 'step_only';
  forcedStep?: 1 | 2;
  className?: string;
  onGenderChange?: (gender: 'male' | 'female' | 'neutral') => void;
  onOpenGuide?: () => void;
}

/**
 * Minimalist Exercise Visual Panel:
 * Displays clean movement illustration + target muscle/equipment summary
 * and a "Lihat Panduan" action that reveals full biomechanical form instructions.
 */
export const ExerciseIllustration: React.FC<ExerciseIllustrationProps> = ({
  exercise,
  mode = 'interactive',
  className = '',
  onOpenGuide,
}) => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const visualData: ExerciseVisualItem = getExerciseVisual(exercise);

  const muscleList = exercise.targetMuscle
    ? exercise.targetMuscle
        .split(/[,&]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [visualData.targetMuscle];

  const equipmentDisplay = exercise.equipment || visualData.equipment;

  const handleOpenGuide = () => {
    if (onOpenGuide) {
      onOpenGuide();
      return;
    }
    setIsGuideOpen(true);
  };

  if (mode === 'compact') {
    return (
      <div
        className={`p-3 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] text-xs space-y-2 ${className}`}
      >
        <ExerciseVisualMedia exercise={exercise} variant="compact" />
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="text-[#202938] dark:text-[#F8FAFC] font-semibold text-xs truncate">
              {exercise.name || visualData.exerciseName}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] truncate">
              {muscleList.slice(0, 2).join(' · ')} · {equipmentDisplay}
            </p>
          </div>
          <button
            type="button"
            data-testid="lihat-panduan-btn"
            onClick={handleOpenGuide}
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold hover:bg-[#DBEAFE] dark:hover:bg-[#1D3E7E] transition flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Lihat Panduan</span>
          </button>
        </div>

        {!onOpenGuide && (
          <ExerciseGuideModal
            isOpen={isGuideOpen}
            onClose={() => setIsGuideOpen(false)}
            exercise={exercise}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-3.5 sm:p-4 text-xs space-y-3 shadow-xs transition-colors ${className}`}
    >
      <ExerciseVisualMedia exercise={exercise} variant="standard" />

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <div className="min-w-0 text-xs text-[#64748B] dark:text-[#8FA2BE] font-medium">
          <span className="text-[#111827] dark:text-[#F8FAFC] font-semibold">
            {muscleList.slice(0, 2).join(' · ')}
          </span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{equipmentDisplay}</span>
        </div>

        <button
          type="button"
          data-testid="lihat-panduan-btn"
          onClick={handleOpenGuide}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] border border-[#BFDBFE] dark:border-[#3B82F6]/35 hover:bg-[#DBEAFE] dark:hover:bg-[#1D3E7E] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Lihat Panduan</span>
        </button>
      </div>

      {!onOpenGuide && (
        <ExerciseGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          exercise={exercise}
        />
      )}
    </div>
  );
};
