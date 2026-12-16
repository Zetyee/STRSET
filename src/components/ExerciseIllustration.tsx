import React from 'react';
import {
  getExerciseVisual,
  ExerciseVisualItem,
  ExerciseVisualLookupInput,
} from '../data/exerciseVisualRegistry';
import { getExerciseImageFromRegistry } from '../data/exerciseImageRegistry';
import { Target, Shield, Clock, Info, Activity, ImageIcon } from 'lucide-react';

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
        className={`rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#24385E] bg-[#F8FAFC] dark:bg-[#0B1426] ${className}`}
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
      className={`rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white shadow-xs ${className}`}
    >
      <div className="px-3 py-2 rounded-t-xl border-b border-[#E4E8EF] bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-[#2563EB] truncate">
            Ilustrasi Gerakan · {media.captionTitle}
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
}

/**
 * ExerciseInformationPanel
 * Displays the verified visual asset (when configured for the exercise) at the top
 * above the biomechanical execution briefing panel.
 */
export const ExerciseIllustration: React.FC<ExerciseIllustrationProps> = ({
  exercise,
  mode = 'interactive',
  className = '',
}) => {
  const visualData: ExerciseVisualItem = getExerciseVisual(exercise);

  const patternLabel =
    exercise.movementPattern
      ? exercise.movementPattern.replace(/_/g, ' ').toUpperCase()
      : visualData.poseFamily.replace(/_/g, ' ').toUpperCase();

  const muscleList = exercise.targetMuscle
    ? exercise.targetMuscle
        .split(/[,&]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [visualData.targetMuscle];

  const equipmentDisplay = exercise.equipment || visualData.equipment;

  if (mode === 'compact') {
    return (
      <div
        className={`p-3 rounded-xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] text-xs space-y-2 ${className}`}
      >
        <ExerciseVisualMedia exercise={exercise} variant="compact" />
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#315B96] dark:text-[#60A5FA]">
            {patternLabel}
          </span>
          <span className="text-[#687386] dark:text-[#8FA2BE]">
            Alat: {equipmentDisplay}
          </span>
        </div>
        <p className="text-[#202938] dark:text-[#F8FAFC] font-semibold text-xs truncate">
          {exercise.name || visualData.exerciseName}
        </p>
        <p className="text-xs text-[#315B96] dark:text-[#60A5FA] font-medium truncate">
          {muscleList.slice(0, 3).join(' · ')}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] p-4 text-xs space-y-3.5 shadow-xs dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04),0_12px_28px_-12px_rgba(2,6,23,0.75)] transition-colors ${className}`}
    >
      {/* Dedicated Visual Illustration at the top before execution instructions */}
      <ExerciseVisualMedia exercise={exercise} variant="standard" />

      {/* Header Info: Pattern & Target Focus */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E8EF] dark:border-[#1E2F50] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA]">
            <Activity className="w-4 h-4" />
          </span>
          <div>
            <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
              Pola Gerak Biomekanik
            </span>
            <span className="font-semibold text-xs text-[#202938] dark:text-[#F8FAFC]">
              {patternLabel} · {visualData.exerciseName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-medium text-[#687386] dark:text-[#8FA2BE]">
          <Clock className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
          <span>Alat: {equipmentDisplay}</span>
        </div>
      </div>

      {/* Target Muscle Groups & Focus (Single Hairline Container) */}
      <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-xs">
        <div className="p-3 space-y-1">
          <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            <span>Target Otot Primer</span>
          </span>
          <p className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
            {muscleList.join(' · ')}
          </p>
        </div>

        <div className="p-3 space-y-1">
          <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Fokus & Tempo</span>
          </span>
          <p className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC] capitalize tabular-nums">
            {visualData.primaryMuscleFocus.replace(/_/g, ' ')} · Tempo 2-1-2
          </p>
        </div>
      </div>

      {/* Two-Phase Technique Breakdown (Clean Hairline Divided Container) */}
      <div className="rounded-xl bg-white dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-xs">
        {/* Phase 1: Setup & Starting Position */}
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#202938] dark:text-[#F8FAFC]">
            <span className="w-5 h-5 rounded-full bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center text-xs font-bold tabular-nums shrink-0">
              1
            </span>
            <span className="text-xs">{visualData.step1.stepName}</span>
          </div>
          <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
            {visualData.step1.bodyStance}
          </p>
          <div className="text-xs text-[#315B96] dark:text-[#60A5FA] font-medium pt-0.5">
            Kuncian: {visualData.step1.jointAlignment}
          </div>
        </div>

        {/* Phase 2: Peak Contraction & Movement Path */}
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#202938] dark:text-[#F8FAFC]">
            <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs font-bold tabular-nums shrink-0">
              2
            </span>
            <span className="text-xs">{visualData.step2.stepName}</span>
          </div>
          <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
            {visualData.step2.coachingCue}
          </p>
          <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium pt-0.5">
            Kontraksi: {visualData.step2.jointAlignment}
          </div>
        </div>
      </div>

      {/* Biomechanical note */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#687386] dark:text-[#8FA2BE] pt-1 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
          <span>Fokus pada kualitas kontraksi, rentang gerak penuh (ROM), dan tempo teratur.</span>
        </div>
        <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium shrink-0">
          StartSehat
        </span>
      </div>
    </div>
  );
};
