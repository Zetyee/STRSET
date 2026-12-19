import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WorkoutDay, Exercise, ExercisePerformanceLog, WarmupExercise } from '../types';
import { ExerciseIllustration } from './ExerciseIllustration';
import { ExerciseGuideModal, ExerciseGuideInput } from './ExerciseGuideModal';
import { StorageService, getLocalDateString } from '../services/storageService';
import { classifyUnmappedExerciseReason, resolveCapabilityMapping } from '../services/capabilitySyncService';
import { getCapabilityMeasurementMode } from '../data/capabilitiesRegistry';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronLeft,
  Award,
  Target,
  TrendingUp,
  Info,
  Flame,
  Dumbbell,
  ShieldCheck,
  Check,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';

interface WorkoutPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  programTitle: string;
  programId: string;
  workoutDay: WorkoutDay;
  userId?: string;
  genderPreference?: 'male' | 'female' | 'neutral' | 'other';
  initialTab?: 'warmup' | 'workout';
  isAlreadyCompleted?: boolean;
  onCompleteSession: (
    completedExerciseIds: string[],
    durationMinutes: number,
    performanceLogs?: ExercisePerformanceLog[],
    warmupCompleted?: boolean,
    sessionInstanceId?: string
  ) => boolean | void;
}

type ExercisePerformanceDraft = {
  weightKg?: number;
  repsCompleted?: number;
  formQuality: 'good' | 'fair' | 'struggling';
  rirObserved: number;
};

export const WorkoutPlayerModal: React.FC<WorkoutPlayerModalProps> = ({
  isOpen,
  onClose,
  programTitle,
  programId,
  workoutDay,
  userId,
  genderPreference = 'male',
  initialTab,
  isAlreadyCompleted = false,
  onCompleteSession,
}) => {
  const { language, t } = useLanguage();
  const warmupRoutine: WarmupExercise[] = workoutDay.warmupRoutine || [];
  const exercises: Exercise[] = workoutDay.exercises || [];

  // Tab: 'warmup' | 'workout'
  const [activeTab, setActiveTab] = useState<'warmup' | 'workout'>('warmup');

  // Main exercise state
  const [activeExerciseIndex, setActiveExerciseIndex] = useState<number>(0);
  const [completedExercises, setCompletedExercises] = useState<Record<string, boolean>>({});
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [sessionStartTime, setSessionStartTime] = useState<number>(Date.now());
  const [sessionStartedAtIso, setSessionStartedAtIso] = useState<string>(() => new Date().toISOString());
  const [showCompletionDialog, setShowCompletionDialog] = useState<boolean>(false);
  const [sessionInstanceId, setSessionInstanceId] = useState<string>(() => Date.now().toString());
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [exercisePerformances, setExercisePerformances] = useState<Record<string, ExercisePerformanceDraft>>({});
  const [customLoadStrs, setCustomLoadStrs] = useState<Record<string, string>>({});
  const [customRepsStrs, setCustomRepsStrs] = useState<Record<string, string>>({});
  const [touchedPerformances, setTouchedPerformances] = useState<Record<string, boolean>>({});

  // Warmup state
  const [activeWarmupIndex, setActiveWarmupIndex] = useState<number>(0);
  const [completedWarmup, setCompletedWarmup] = useState<Record<string, boolean>>({});
  const [isWarmupTimerRunning, setIsWarmupTimerRunning] = useState<boolean>(false);
  const [warmupSecondsLeft, setWarmupSecondsLeft] = useState<number>(45);
  const [isWarmupFinished, setIsWarmupFinished] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [guideExercise, setGuideExercise] = useState<ExerciseGuideInput | null>(null);

  const hydratedSessionKeyRef = useRef<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const currentExercise: Exercise | undefined = exercises[activeExerciseIndex];
  const currentWarmup: WarmupExercise | undefined = warmupRoutine[activeWarmupIndex];
  const currentExerciseVideoUrl =
    currentExercise && typeof (currentExercise as Exercise & { videoUrl?: string }).videoUrl === 'string'
      ? (currentExercise as Exercise & { videoUrl?: string }).videoUrl
      : undefined;

  const sessionScopeKey = `${userId || 'default'}_${programId}_${workoutDay.dayNumber}`;

  // Hydrate or initialize active session on open (preserves unfinished progress across exits and ignores reference refreshes)
  useEffect(() => {
    if (!isOpen) {
      hydratedSessionKeyRef.current = null;
      return;
    }
    if (hydratedSessionKeyRef.current === sessionScopeKey) {
      return;
    }

    const existingSession = StorageService.getActiveWorkoutSession(userId);
    const matchesSameSession = Boolean(
      existingSession &&
        existingSession.programId === programId &&
        existingSession.dayNumber === workoutDay.dayNumber
    );

    const draft = matchesSameSession ? existingSession?.draftProgress : undefined;
    const restoredWarmupDone = Boolean(draft?.isWarmupFinished);
    const fallbackTab =
      initialTab || (warmupRoutine.length > 0 && !restoredWarmupDone ? 'warmup' : 'workout');
    const resolvedTab: 'warmup' | 'workout' =
      draft?.activeTab === 'warmup' || draft?.activeTab === 'workout'
        ? draft.activeTab
        : fallbackTab;

    const maxExIdx = Math.max(0, exercises.length - 1);
    const maxWarmupIdx = Math.max(0, warmupRoutine.length - 1);
    const restoredExIdx = Math.min(maxExIdx, Math.max(0, draft?.activeExerciseIndex ?? 0));
    const restoredWarmupIdx = Math.min(maxWarmupIdx, Math.max(0, draft?.activeWarmupIndex ?? 0));

    setActiveTab(resolvedTab);
    setActiveExerciseIndex(restoredExIdx);
    setActiveWarmupIndex(restoredWarmupIdx);
    setCompletedExercises(draft?.completedExercises || {});
    setCompletedWarmup(draft?.completedWarmup || {});
    setIsWarmupFinished(restoredWarmupDone);
    setExercisePerformances(draft?.exercisePerformances || {});
    setCustomLoadStrs(draft?.customLoadStrs || {});
    setCustomRepsStrs(draft?.customRepsStrs || {});
    setTouchedPerformances(draft?.touchedPerformances || {});

    setIsTimerRunning(false);
    setIsWarmupTimerRunning(false);
    setRestSecondsLeft(0);
    setWarmupSecondsLeft(warmupRoutine[restoredWarmupIdx]?.durationSeconds || 45);
    setShowCompletionDialog(false);
    setIsSubmitting(false);
    setSaveError(null);

    if (matchesSameSession && existingSession) {
      const parsedStart = Date.parse(existingSession.startedAt);
      setSessionStartTime(Number.isFinite(parsedStart) ? parsedStart : Date.now());
      setSessionStartedAtIso(existingSession.startedAt || new Date().toISOString());
      setSessionInstanceId(existingSession.sessionInstanceId || Date.now().toString());
    } else {
      const freshId = Date.now().toString();
      const startedIso = new Date().toISOString();
      setSessionStartTime(Date.now());
      setSessionStartedAtIso(startedIso);
      setSessionInstanceId(freshId);
      StorageService.saveActiveWorkoutSession(
        {
          programId,
          dayNumber: workoutDay.dayNumber,
          startedAt: startedIso,
          sessionInstanceId: freshId,
          draftProgress: {
            activeTab: resolvedTab,
            activeExerciseIndex: 0,
            activeWarmupIndex: 0,
            completedExercises: {},
            completedWarmup: {},
            isWarmupFinished: false,
            exercisePerformances: {},
            customLoadStrs: {},
            customRepsStrs: {},
            touchedPerformances: {},
          },
        },
        userId
      );
    }

    hydratedSessionKeyRef.current = sessionScopeKey;
  }, [isOpen, sessionScopeKey, programId, workoutDay.dayNumber, userId, initialTab, exercises.length, warmupRoutine]);

  // Persist draft progress automatically whenever player state changes while open and active
  const persistDraftNow = useCallback(() => {
    if (!isOpen || !hydratedSessionKeyRef.current || showCompletionDialog) return;
    StorageService.saveActiveWorkoutSession(
      {
        programId,
        dayNumber: workoutDay.dayNumber,
        startedAt: sessionStartedAtIso,
        sessionInstanceId,
        draftProgress: {
          activeTab,
          activeExerciseIndex,
          activeWarmupIndex,
          completedExercises,
          completedWarmup,
          isWarmupFinished,
          exercisePerformances,
          customLoadStrs,
          customRepsStrs,
          touchedPerformances,
        },
      },
      userId
    );
  }, [
    isOpen,
    showCompletionDialog,
    programId,
    workoutDay.dayNumber,
    sessionStartedAtIso,
    sessionInstanceId,
    activeTab,
    activeExerciseIndex,
    activeWarmupIndex,
    completedExercises,
    completedWarmup,
    isWarmupFinished,
    exercisePerformances,
    customLoadStrs,
    customRepsStrs,
    touchedPerformances,
    userId,
  ]);

  useEffect(() => {
    persistDraftNow();
  }, [persistDraftNow]);

  // Prevent background page scroll while Full Screen Workout Player is mounted
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Update warmup timer whenever active warmup exercise changes
  useEffect(() => {
    if (currentWarmup) {
      setWarmupSecondsLeft(currentWarmup.durationSeconds || 45);
      setIsWarmupTimerRunning(false);
    }
  }, [activeWarmupIndex, currentWarmup]);

  // Audio chime
  const playChimeSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch {
      // Audio not supported or blocked
    }
  };

  // Main Rest timer tick
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isTimerRunning && restSecondsLeft > 0) {
      interval = setInterval(() => {
        setRestSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            playChimeSound();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (restSecondsLeft === 0) {
      setIsTimerRunning(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, restSecondsLeft]);

  // Warmup timer tick
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isWarmupTimerRunning && warmupSecondsLeft > 0) {
      interval = setInterval(() => {
        setWarmupSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsWarmupTimerRunning(false);
            playChimeSound();
            if (currentWarmup) {
              setCompletedWarmup((c) => ({ ...c, [currentWarmup.id]: true }));
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (warmupSecondsLeft === 0) {
      setIsWarmupTimerRunning(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isWarmupTimerRunning, warmupSecondsLeft, currentWarmup]);

  const startRestTimer = (seconds: number) => {
    setRestSecondsLeft(seconds);
    setIsTimerRunning(true);
  };

  const toggleExerciseCheck = (id: string) => {
    setCompletedExercises((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const toggleWarmupCheck = (id: string) => {
    setCompletedWarmup((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const allDone = warmupRoutine.every((w) => next[w.id]);
      if (allDone) {
        setIsWarmupFinished(true);
      }
      return next;
    });
  };

  const handleCompleteAllWarmup = () => {
    const allDone: Record<string, boolean> = {};
    warmupRoutine.forEach((w) => {
      allDone[w.id] = true;
    });
    setCompletedWarmup(allDone);
    setIsWarmupFinished(true);
    setIsWarmupTimerRunning(false);
    setActiveTab('workout');
  };

  const handleSkipWarmup = () => {
    setIsWarmupTimerRunning(false);
    setActiveTab('workout');
  };

  const handleUpdateExercisePerformance = (
    exerciseId: string,
    updates: Partial<ExercisePerformanceDraft>
  ) => {
    setTouchedPerformances((prev) => ({
      ...prev,
      [exerciseId]: true,
    }));
    setExercisePerformances((prev) => {
      const existing = prev[exerciseId] || {
        formQuality: 'good' as const,
        rirObserved: 2,
      };
      return {
        ...prev,
        [exerciseId]: {
          ...existing,
          ...updates,
        },
      };
    });
  };

  const completedCount = Object.values(completedExercises).filter(Boolean).length;
  const progressPercent = exercises.length > 0 ? Math.round((completedCount / exercises.length) * 100) : 0;

  const completedWarmupCount = Object.values(completedWarmup).filter(Boolean).length;
  const isWarmupFullyDone =
    isWarmupFinished ||
    (warmupRoutine.length > 0 && completedWarmupCount >= warmupRoutine.length);

  const handleSaveAndContinueLater = () => {
    persistDraftNow();
    onClose();
  };

  const handleFinishWorkout = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const duration = Math.max(5, Math.round((Date.now() - sessionStartTime) / 60000));

    // If no exercises were individually toggled, count all exercises in the workout as completed
    const checkedKeys = Object.keys(completedExercises).filter((k) => completedExercises[k]);
    const finalExercisesToLog =
      checkedKeys.length > 0
        ? exercises.filter((e) => completedExercises[e.id])
        : exercises;
    const finalCompletedExerciseIds = finalExercisesToLog.map((e) => e.id);

    if (checkedKeys.length === 0) {
      const allDoneMap: Record<string, boolean> = {};
      exercises.forEach((e) => {
        allDoneMap[e.id] = true;
      });
      setCompletedExercises(allDoneMap);
    }

    const performanceLogs: ExercisePerformanceLog[] = [];
    const todayKey = getLocalDateString();
    const baseMs = Date.now();

    finalExercisesToLog.forEach((ex, idx) => {
      const perf = exercisePerformances[ex.id];
      const rawWeight = perf?.weightKg !== undefined ? perf.weightKg : ex.workingWeightKg;
      const finalReps = perf?.repsCompleted || parseInt(ex.reps, 10) || 10;
      const wasCheckedOrTouched = Boolean(completedExercises[ex.id] || touchedPerformances[ex.id]);

      const mapping = resolveCapabilityMapping({
        exerciseId: ex.id,
        exerciseName: ex.name,
        equipment: ex.equipment,
        weightKg: rawWeight,
      });

      const mode = getCapabilityMeasurementMode(mapping?.definition);
      const supportsWeight =
        mode === 'load_reps' ||
        mode === 'assisted_load_reps' ||
        mode === 'bodyweight_optional_load';
      const finalWeight = supportsWeight ? rawWeight : undefined;

      const isResistanceMovement =
        mode === 'load_reps' || mode === 'assisted_load_reps';

      const isLoadConfirmed =
        !isResistanceMovement ||
        (typeof finalWeight === 'number' &&
          finalWeight > 0 &&
          (!ex.isEstimatedLoad || Boolean(touchedPerformances[ex.id])));

      const isValidated = wasCheckedOrTouched && isLoadConfirmed;
      const isTimeBased = mode === 'duration' || Boolean(mapping?.definition.isTimeBased);
      const auditReason = mapping ? undefined : classifyUnmappedExerciseReason(ex.name);

      performanceLogs.push({
        id: `perf-${baseMs + idx}-${ex.id}`,
        exerciseId: ex.id,
        exerciseName: ex.name,
        capabilityExerciseId: mapping?.capabilityExerciseId,
        movementVariation: mapping?.movementVariation,
        loadType: mapping?.loadType,
        durationSeconds: isTimeBased ? finalReps : undefined,
        date: todayKey,
        recordedAt: new Date(baseMs + idx).toISOString(),
        weightKg: finalWeight,
        repsCompleted: finalReps,
        setsCompleted: ex.sets,
        rpeRating: perf?.formQuality === 'struggling' ? 5 : perf?.formQuality === 'fair' ? 4 : 3,
        rirObserved: perf?.rirObserved !== undefined ? perf.rirObserved : 2,
        formQuality: perf?.formQuality || 'good',
        notes: `Selesai ${ex.sets} set. RIR aktual: ${perf?.rirObserved !== undefined ? perf.rirObserved : 2}.`,
        source: 'workout_player',
        isValidated,
        programId,
        capabilitySyncStatus: mapping ? 'mapped' : 'audit_required',
        ...(auditReason ? { capabilityAuditReason: auditReason } : {}),
      });
    });

    const result = onCompleteSession(
      finalCompletedExerciseIds,
      duration,
      performanceLogs,
      isWarmupFullyDone,
      sessionInstanceId
    );

    setIsSubmitting(false);

    if (result === false) {
      setSaveError(
        t(
          'workout.saveError',
          'Failed to save workout session to device memory. Progress was not updated.'
        )
      );
      return;
    }

    setSaveError(null);
    setShowCompletionDialog(true);
  };

  const handleConfirmFinishNoRepeat = () => {
    StorageService.clearActiveWorkoutSession(userId);
    setShowCompletionDialog(false);
    onClose();
  };

  const handleConfirmRepeatSession = () => {
    setShowCompletionDialog(false);
    const newInstanceId = Date.now().toString();
    const freshStartedIso = new Date().toISOString();
    setSessionInstanceId(newInstanceId);
    setSessionStartedAtIso(freshStartedIso);
    setCompletedExercises({});
    setCompletedWarmup({});
    setIsWarmupFinished(false);
    setExercisePerformances({});
    setCustomLoadStrs({});
    setCustomRepsStrs({});
    setTouchedPerformances({});
    setActiveExerciseIndex(0);
    setActiveWarmupIndex(0);
    setSessionStartTime(Date.now());
    setIsTimerRunning(false);
    setIsWarmupTimerRunning(false);
    setRestSecondsLeft(0);
    StorageService.saveActiveWorkoutSession(
      {
        programId,
        dayNumber: workoutDay.dayNumber,
        startedAt: freshStartedIso,
        sessionInstanceId: newInstanceId,
        draftProgress: {
          activeTab: 'workout',
          activeExerciseIndex: 0,
          activeWarmupIndex: 0,
          completedExercises: {},
          completedWarmup: {},
          isWarmupFinished: false,
          exercisePerformances: {},
          customLoadStrs: {},
          customRepsStrs: {},
          touchedPerformances: {},
        },
      },
      userId
    );
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={workoutDay.title}
      data-testid="workout-player-fullscreen"
      className="fixed inset-0 z-50 w-full h-[100dvh] flex flex-col bg-[#F8FAFC] dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] overflow-hidden transition-colors"
    >
      {/* Single Unified Vertical Scroll Container */}
      <div
        ref={scrollContainerRef}
        data-testid="workout-player-scroll-container"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
      >
        {/* Full Workout Header inside single scroll flow */}
        <header className="bg-white dark:bg-[#0B1426] border-b border-[#C8D3E2] dark:border-[#243B61] pt-[env(safe-area-inset-top)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {t(`program.${programId}.title`, programTitle)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {t('workout.warmupMin', 'Warm-Up: {min}m', { min: workoutDay.warmupMinutes || 5 })}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {t('workout.cooldownMin', 'Cooldown: {min}m', { min: workoutDay.cooldownMinutes || 5 })}
                </span>
              </div>
              <h2 className="text-base sm:text-2xl font-extrabold uppercase font-display tracking-tight text-[#111827] dark:text-[#F8FAFC] leading-snug break-words">
                {workoutDay.title}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">
                {t('workout.focus', 'Focus: {focus}', { focus: workoutDay.focus })}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSaveAndContinueLater}
              aria-label={t('common.close', 'Close')}
              data-testid="workout-player-close-btn"
              className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center text-[#687386] dark:text-[#8FA2BE] hover:text-[#111827] dark:hover:text-[#F8FAFC] rounded-xl border border-[#C8D3E2] dark:border-[#243B61] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Save Failure Alert */}
          {saveError && (
            <div className="mt-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="font-semibold">{saveError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveError(null)}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-bold cursor-pointer"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          )}

          {/* Already Completed Notification */}
          {isAlreadyCompleted && (
            <div className="mt-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold">
                {language === 'en' ? 'Completed Today · Review or repeat session' : 'Selesai Hari Ini · Tinjau atau ulangi'}
              </span>
            </div>
          )}

          {/* Pull-Up Exclusion Rationale Info if applicable */}
          {workoutDay.pullUpExclusionRationale && (
            <div className="mt-2 px-3 py-2 rounded-xl bg-blue-50/70 dark:bg-[#163063]/40 border border-blue-200 dark:border-[#3B82F6]/30 text-xs text-[#202938] dark:text-[#E2EAF6] flex items-center gap-2">
              <Info className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span className="line-clamp-2">{workoutDay.pullUpExclusionRationale}</span>
            </div>
          )}

          {/* Phase Switcher Tabs */}
          {warmupRoutine.length > 0 && (
            <div className="mt-3 flex items-center gap-2 p-1 bg-[#F5F7FA] dark:bg-[#111D35] rounded-xl border border-[#C8D3E2] dark:border-[#243B61]">
              <button
                type="button"
                onClick={() => setActiveTab('warmup')}
                className={`flex-1 min-h-[40px] py-1.5 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'warmup'
                    ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs border border-[#C8D3E2] dark:border-[#2E4873]'
                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${isWarmupFullyDone ? 'text-emerald-500' : 'text-amber-500'}`} />
                <span>{t('workout.dynamicWarmup', 'Dynamic Warm-Up ({count})', { count: warmupRoutine.length })}</span>
                {isWarmupFullyDone && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('workout')}
                className={`flex-1 min-h-[40px] py-1.5 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'workout'
                    ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs border border-[#C8D3E2] dark:border-[#2E4873]'
                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>{t('workout.mainWorkoutExercises', 'Main Workout ({count})', { count: exercises.length })}</span>
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                  ({completedCount}/{exercises.length})
                </span>
              </button>
            </div>
          )}

          {/* Session Progress Bar */}
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex-1 h-2 bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  activeTab === 'warmup' ? 'bg-amber-500' : 'bg-[#2563EB] dark:bg-[#3B82F6]'
                }`}
                style={{
                  width:
                    activeTab === 'warmup'
                      ? `${warmupRoutine.length > 0 ? Math.round((completedWarmupCount / warmupRoutine.length) * 100) : 100}%`
                      : `${progressPercent}%`,
                }}
              ></div>
            </div>
            <span
              data-testid="workout-player-progress-label"
              className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] tabular-nums shrink-0"
            >
              {activeTab === 'warmup'
                ? `${completedWarmupCount}/${warmupRoutine.length} ${t('workout.warmupTab', 'Warm-up')}`
                : `${completedCount}/${exercises.length} ${t('workout.workoutTab', 'Workout')}`}
            </span>
          </div>
          </div>
        </header>

        {/* Main Workout Content inside same single scroll container */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-[calc(8.5rem+env(safe-area-inset-bottom))] sm:pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-5">
          {/* ========================================================================= */}
          {/* TAB 1: DYNAMIC WARM-UP & MOBILITY PHASE                                   */}
          {/* ========================================================================= */}
          {activeTab === 'warmup' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Active Warm-up Exercise Card */}
                <div className="lg:col-span-8 space-y-4">
                  {currentWarmup && (
                    <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1 text-xs">
                            <span className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                              {t('workout.warmupNumber', 'Warm-up {current} of {total}', { current: activeWarmupIndex + 1, total: warmupRoutine.length })}
                            </span>
                            <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                            <span className="font-medium text-[#2563EB] dark:text-[#60A5FA]">
                              {currentWarmup.targetArea}
                            </span>
                            {currentWarmup.equipment && (
                              <>
                                <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                                <span className="text-[#687386] dark:text-[#8FA2BE]">
                                  {currentWarmup.equipment}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base sm:text-xl font-extrabold uppercase font-display text-[#111827] dark:text-[#F8FAFC]">
                            {currentWarmup.name}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid="lihat-panduan-btn"
                            onClick={() =>
                              setGuideExercise({
                                id: currentWarmup.id,
                                name: currentWarmup.name,
                                targetMuscle: currentWarmup.targetArea,
                                targetArea: currentWarmup.targetArea,
                                equipment: currentWarmup.equipment,
                                purpose: currentWarmup.purpose,
                                coachingCue: currentWarmup.coachingCue,
                                lowImpactAlternative: currentWarmup.lowImpactAlternative,
                                durationSeconds: currentWarmup.durationSeconds,
                                isWarmup: true,
                              })
                            }
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] border border-[#BFDBFE] dark:border-[#3B82F6]/35 hover:bg-[#DBEAFE] dark:hover:bg-[#1D3E7E] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <BookOpen className="w-4 h-4 shrink-0" />
                            <span>Lihat Panduan</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleWarmupCheck(currentWarmup.id)}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                              completedWarmup[currentWarmup.id]
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-[#F8FAFC] dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] border-[#C8D3E2] dark:border-[#2E4873] hover:border-emerald-500'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{completedWarmup[currentWarmup.id] ? t('workout.completed', 'Completed') : t('workout.mark', 'Mark')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Warmup Interactive Timer & Step Controls */}
                      <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <div className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 bg-[#F8FAFC] dark:bg-[#0B1426] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs">
                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                            <span className="font-mono text-sm font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                              {warmupSecondsLeft}s
                            </span>
                            <span className="text-[#687386] dark:text-[#8FA2BE] text-xs">Timer</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsWarmupTimerRunning(!isWarmupTimerRunning)}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                              isWarmupTimerRunning
                                ? 'bg-amber-500 text-white border-amber-600'
                                : 'bg-white dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52]'
                            }`}
                          >
                            {isWarmupTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>{isWarmupTimerRunning ? t('workout.pauseTimer', 'Pause') : t('workout.startTimer', 'Start')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsWarmupTimerRunning(false);
                              setWarmupSecondsLeft(currentWarmup.durationSeconds || 45);
                            }}
                            className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] flex items-center justify-center transition cursor-pointer"
                            title={t('workout.resetTimer', 'Reset')}
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:flex items-center gap-2">
                          <button
                            type="button"
                            disabled={activeWarmupIndex === 0}
                            onClick={() => setActiveWarmupIndex((prev) => Math.max(0, prev - 1))}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            <span>{t('workout.previous', 'Previous')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={activeWarmupIndex === warmupRoutine.length - 1}
                            onClick={() =>
                              setActiveWarmupIndex((prev) => Math.min(warmupRoutine.length - 1, prev + 1))
                            }
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>{t('workout.next', 'Next')}</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action buttons inside Warmup tab */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={handleSkipWarmup}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#111D35] text-[#687386] dark:text-[#B0C0D8] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] text-xs font-semibold transition cursor-pointer"
                    >
                      {t('workout.skipWarmupDirect', 'Skip Warm-up & Start Main Workout')}
                    </button>

                    <button
                      type="button"
                      onClick={handleCompleteAllWarmup}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{t('workout.finishWarmupStart', 'Finish Warm-up & Start Main Workout')}</span>
                    </button>
                  </div>
                </div>

                {/* Complete Warm-up Checklist */}
                <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-4 sm:p-5 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#687386] dark:text-[#8FA2BE]">
                    {t('workout.todayWarmupList', 'Today’s Dynamic Warm-Up List:')}
                  </h4>
                  <div className="space-y-1.5">
                    {warmupRoutine.map((w, idx) => {
                      const isDone = completedWarmup[w.id];
                      const isCurrent = idx === activeWarmupIndex;
                      return (
                        <div
                          key={w.id}
                          className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                            isCurrent
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600'
                              : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveWarmupIndex(idx)}
                            className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <span
                              className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                                isDone
                                  ? 'bg-emerald-600 text-white'
                                  : isCurrent
                                  ? 'bg-white dark:bg-[#152340] text-amber-600 dark:text-amber-400 border border-amber-500'
                                  : 'bg-white dark:bg-[#152340] text-[#687386] dark:text-[#8FA2BE]'
                              }`}
                            >
                              {isDone ? '✓' : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-semibold truncate ${
                                  isDone ? 'line-through text-[#687386] dark:text-[#8FA2BE]' : 'text-[#111827] dark:text-[#F8FAFC]'
                                }`}
                              >
                                {w.name}
                              </p>
                              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums truncate">
                                {w.targetArea} · {w.durationSeconds || 45} {t('common.seconds', 'sec')}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleWarmupCheck(w.id)}
                            aria-label={`Toggle ${w.name}`}
                            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition cursor-pointer ${
                              isDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#CBD5E1] dark:text-[#4E648A] hover:text-[#687386] dark:hover:text-[#8FA2BE]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: MAIN WORKOUT RESISTANCE EXERCISES                                  */}
          {/* ========================================================================= */}
          {activeTab === 'workout' && (
            <>
              {/* Warm-up Status Banner */}
              {warmupRoutine.length > 0 && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    isWarmupFullyDone
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isWarmupFullyDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span className="text-xs font-medium">
                      {isWarmupFullyDone
                        ? (language === 'en' ? 'Warm-up complete' : 'Pemanasan selesai')
                        : (language === 'en' ? 'Warm-up pending · Start with 1 light set' : 'Belum pemanasan · Mulai 1 set ringan')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('warmup')}
                    className="text-xs font-semibold underline shrink-0 hover:opacity-80 cursor-pointer"
                  >
                    {isWarmupFullyDone ? t('workout.viewWarmup', 'View Warm-up') : t('workout.openWarmup', 'Open Warm-up')}
                  </button>
                </div>
              )}

              {exercises.length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-[#111D35] rounded-2xl border border-[#C8D3E2] dark:border-[#2B436B]">
                  <p className="text-[#111827] dark:text-[#F8FAFC] font-semibold mb-1">
                    {t('workout.activeRestDay', 'Active Recovery Day')}
                  </p>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {language === 'en' ? '20m light walk · Stretching · Hydration' : 'Jalan santai 20 menit · Peregangan · Hidrasi'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                  {/* Left / Primary Active Exercise Column */}
                  <div className="lg:col-span-8 min-w-0 space-y-4">
                    {currentExercise && (
                      <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#2563EB]/30 dark:border-[#3B82F6]/45 space-y-4 shadow-[inset_0_1px_0_0_rgba(37,99,235,0.05),0_2px_10px_-4px_rgba(37,99,235,0.08)]">
                        {/* Exercise Header & Complete Set Button */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1 text-xs">
                              <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                                {t('workout.exerciseNumber', 'Exercise {current} of {total}', { current: activeExerciseIndex + 1, total: exercises.length })}
                              </span>
                              {currentExercise.exerciseCategory && (
                                <>
                                  <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                                  <span className="font-medium text-[#2563EB] dark:text-[#60A5FA]">
                                    {currentExercise.exerciseCategory === 'main_compound'
                                      ? 'Main Compound'
                                      : currentExercise.exerciseCategory === 'core'
                                      ? 'Core & Stability'
                                      : 'Accessory'}
                                  </span>
                                </>
                              )}
                              <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                              <span className="text-[#687386] dark:text-[#8FA2BE]">
                                {t('workout.toolLabel', 'Equipment: {tool}', { tool: currentExercise.equipment })}
                              </span>
                            </div>
                            <h3
                              data-testid="workout-player-exercise-name"
                              className="text-base sm:text-2xl font-extrabold uppercase font-display text-[#111827] dark:text-[#F8FAFC] leading-snug break-words"
                            >
                              {currentExercise.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#2563EB] dark:text-[#60A5FA] font-medium mt-0.5">
                              {t('workout.targetMuscleLabel', 'Target Muscle: {muscle}', { muscle: currentExercise.targetMuscle })}
                            </p>
                          </div>

                          <button
                            type="button"
                            data-testid="workout-player-complete-set-btn"
                            onClick={() => toggleExerciseCheck(currentExercise.id)}
                            className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                              completedExercises[currentExercise.id]
                                ? 'bg-[#2563EB] text-white border-[#2563EB] dark:border-[#3B82F6]'
                                : 'bg-[#F8FAFC] dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] border-[#C8D3E2] dark:border-[#2E4873] hover:border-[#2563EB] dark:hover:border-[#3B82F6]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {completedExercises[currentExercise.id]
                                ? t('workout.completed', 'Completed')
                                : t('workout.mark', 'Mark')}
                            </span>
                          </button>
                        </div>

                        {/* Substitution banner if exercise was adapted */}
                        {currentExercise.isPersonalizedSubstitution && (
                          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                            <span className="font-semibold">
                              {currentExercise.substitutionReason || (language === 'en' ? 'Adapted for your equipment & joints' : 'Disesuaikan untuk alat & keamanan sendi Anda')}
                            </span>
                          </div>
                        )}

                        {/* Athletic Visual Demonstration (Single Source of Truth) */}
                        <div>
                          <ExerciseIllustration
                            exercise={currentExercise}
                            genderPreference={genderPreference}
                            mode="interactive"
                            onOpenGuide={() =>
                              setGuideExercise({
                                ...currentExercise,
                                workingWeightKg: currentExercise.workingWeightKg,
                              })
                            }
                          />
                        </div>

                        {/* Optional Video Demonstration if present on exercise */}
                        {currentExerciseVideoUrl && (
                          <div className="rounded-xl overflow-hidden border border-[#C8D3E2] dark:border-[#2B436B] bg-black">
                            <video
                              src={currentExerciseVideoUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full max-h-72 object-contain"
                            />
                          </div>
                        )}

                        {/* Sets, Reps, Load & Rest Strip */}
                        <div
                          className={`grid ${
                            currentExercise.workingWeightKg ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                          } bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#D2DCE9] dark:divide-[#243B61] text-center`}
                        >
                          <div className="p-3">
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.totalSets', 'Total Sets')}</span>
                            <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block mt-0.5 tabular-nums">
                              {currentExercise.sets} {t('common.sets', 'sets')}
                            </span>
                          </div>
                          <div className="p-3">
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.targetReps', 'Target Reps')}</span>
                            <span className="text-sm font-bold text-[#2563EB] dark:text-[#60A5FA] block mt-0.5 tabular-nums">
                              {currentExercise.reps}
                            </span>
                          </div>
                          {currentExercise.workingWeightKg !== undefined && currentExercise.workingWeightKg > 0 && (
                            <div
                              className={`p-3 ${
                                currentExercise.isEstimatedLoad
                                  ? 'bg-amber-50/70 dark:bg-amber-950/30'
                                  : 'bg-[#EAF1FB]/60 dark:bg-[#163063]/50'
                              }`}
                            >
                              <span
                                className={`text-xs block font-semibold ${
                                  currentExercise.isEstimatedLoad
                                    ? 'text-amber-800 dark:text-amber-300'
                                    : 'text-[#2563EB] dark:text-[#60A5FA]'
                                }`}
                              >
                                {currentExercise.isEstimatedLoad
                                  ? language === 'en'
                                    ? 'Initial Estimate'
                                    : 'Estimasi Awal'
                                  : currentExercise.hasUserRecordedWeight
                                  ? language === 'en'
                                    ? 'Verified Load'
                                    : 'Beban Terverifikasi'
                                  : language === 'en'
                                  ? 'Working Load'
                                  : 'Beban Kerja'}
                              </span>
                              <span
                                className={`text-sm font-bold block mt-0.5 tabular-nums ${
                                  currentExercise.isEstimatedLoad
                                    ? 'text-amber-900 dark:text-amber-200'
                                    : 'text-[#2563EB] dark:text-[#60A5FA]'
                                }`}
                              >
                                {currentExercise.isEstimatedLoad
                                  ? `~${currentExercise.workingWeightKg} kg`
                                  : `${currentExercise.workingWeightKg} kg`}
                              </span>
                            </div>
                          )}
                          <div className="p-3">
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.restLabel', 'Rest')}</span>
                            <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block mt-0.5 tabular-nums">
                              {currentExercise.restSeconds} {t('common.seconds', 'sec')}
                            </span>
                          </div>
                        </div>

                        {/* Target Usaha (RIR) Badge & Calibration */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] font-bold text-xs border border-[#C8D3E2] dark:border-[#3B82F6]/35 flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5" />
                            <span>{t('workout.targetEffort', 'Target: {rir}', { rir: currentExercise.rirTarget || '1–2 RIR' })}</span>
                          </span>
                          {currentExercise.isUnderchallenging && (
                            <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                              <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                              <span>{language === 'en' ? 'Intensity Adjusted' : 'Intensitas Disesuaikan'}</span>
                            </span>
                          )}
                          {currentExercise.workingWeightKg !== undefined &&
                            currentExercise.workingWeightKg > 0 &&
                            (currentExercise.isEstimatedLoad ? (
                              <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                <span>~{currentExercise.workingWeightKg} kg ({language === 'en' ? 'Est.' : 'Estimasi'})</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold text-xs border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{currentExercise.workingWeightKg} kg · {language === 'en' ? 'Verified' : 'Terverifikasi'}</span>
                              </span>
                            ))}
                        </div>

                        {/* Unfilled Weight Warning Callout */}
                        {currentExercise.unfilledWeightWarning && (
                          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-semibold text-amber-950 dark:text-amber-100">
                                  {currentExercise.unfilledWeightWarning}
                                </p>
                                {currentExercise.firstSetConfirmationPrompt && (
                                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 font-medium">
                                    {currentExercise.firstSetConfirmationPrompt}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Quick Set & Effort Performance Feedback */}
                        <div className="p-3.5 sm:p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                              {language === 'en' ? 'Session Log' : 'Catat Performa'}
                            </span>
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                              {language === 'en' ? 'Syncs to Overload' : 'Tersinkron ke Overload'}
                            </span>
                          </div>
                          {currentExercise.isEstimatedLoad && (
                            <div className="p-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>
                                {language === 'en' ? 'Estimated load — confirm actual weight after Set 1.' : 'Beban estimasi — sesuaikan beban nyata setelah Set 1.'}
                              </span>
                            </div>
                          )}
                          {(() => {
                            const currentMapping = resolveCapabilityMapping({
                              exerciseId: currentExercise.id,
                              exerciseName: currentExercise.name,
                              equipment: currentExercise.equipment,
                              weightKg:
                                exercisePerformances[currentExercise.id]?.weightKg ??
                                currentExercise.workingWeightKg,
                            });
                            const currentMode = getCapabilityMeasurementMode(currentMapping?.definition);
                            const showLoadInput =
                              currentMode === 'load_reps' ||
                              currentMode === 'assisted_load_reps' ||
                              currentMode === 'bodyweight_optional_load';
                            const isDurationMode =
                              currentMode === 'duration' ||
                              Boolean(currentMapping?.definition.isTimeBased);

                            return (
                              <div className={`grid grid-cols-1 ${showLoadInput ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5 text-xs`}>
                                {showLoadInput && (
                                  <div>
                                    <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">
                                      {currentMode === 'assisted_load_reps'
                                        ? t('workout.assistLoad', 'Bantuan Mesin (kg):')
                                        : currentMode === 'bodyweight_optional_load'
                                        ? t('workout.optionalExtraLoad', 'Beban Tambahan (kg, opsional):')
                                        : t('workout.actualLoad', 'Actual Load (kg):')}
                                    </label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0"
                                      data-testid="workout-player-load-input"
                                      placeholder={currentMode === 'bodyweight_optional_load' ? '0 (opsional)' : '0'}
                                      value={
                                        customLoadStrs[currentExercise.id] !== undefined
                                          ? customLoadStrs[currentExercise.id]
                                          : exercisePerformances[currentExercise.id]?.weightKg !== undefined
                                          ? String(exercisePerformances[currentExercise.id]?.weightKg)
                                          : currentExercise.workingWeightKg !== undefined
                                          ? String(currentExercise.workingWeightKg)
                                          : currentMode === 'bodyweight_optional_load'
                                          ? ''
                                          : '0'
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setCustomLoadStrs((prev) => ({ ...prev, [currentExercise.id]: val }));
                                        handleUpdateExercisePerformance(currentExercise.id, {
                                          weightKg:
                                            val === ''
                                              ? currentMode === 'bodyweight_optional_load'
                                                ? undefined
                                                : 0
                                              : parseFloat(val) || 0,
                                        });
                                      }}
                                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] text-xs font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums"
                                    />
                                  </div>
                                )}
                                <div>
                                  <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">
                                    {isDurationMode
                                      ? t('workout.durationPerSet', 'Durasi / Set (Detik):')
                                      : t('workout.repsPerSet', 'Reps per Set:')}
                                  </label>
                                  <input
                                    type="number"
                                    data-testid="workout-player-reps-input"
                                    placeholder={isDurationMode ? '30' : '10'}
                                    value={
                                      customRepsStrs[currentExercise.id] !== undefined
                                        ? customRepsStrs[currentExercise.id]
                                        : exercisePerformances[currentExercise.id]?.repsCompleted !== undefined
                                        ? String(exercisePerformances[currentExercise.id]?.repsCompleted)
                                        : String(parseInt(currentExercise.reps) || (isDurationMode ? 30 : 10))
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setCustomRepsStrs((prev) => ({ ...prev, [currentExercise.id]: val }));
                                      handleUpdateExercisePerformance(currentExercise.id, {
                                        repsCompleted: val === '' ? undefined : parseInt(val, 10) || undefined,
                                      });
                                    }}
                                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] text-xs font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">
                                    {t('workout.actualRir', 'Actual RIR:')}
                                  </label>
                                  <select
                                    value={
                                      exercisePerformances[currentExercise.id]?.rirObserved !== undefined
                                        ? exercisePerformances[currentExercise.id]?.rirObserved
                                        : 2
                                    }
                                    onChange={(e) =>
                                      handleUpdateExercisePerformance(currentExercise.id, {
                                        rirObserved: parseInt(e.target.value) || 0,
                                      })
                                    }
                                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] text-xs font-bold text-[#2563EB] dark:text-[#60A5FA]"
                                  >
                                    <option value={0}>0 RIR (Max)</option>
                                    <option value={1}>1 RIR</option>
                                    <option value={2}>2 RIR</option>
                                    <option value={3}>3 RIR</option>
                                    <option value={4}>4+ RIR</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">
                                    {t('workout.formTechnique', 'Form Quality:')}
                                  </label>
                                  <select
                                    value={exercisePerformances[currentExercise.id]?.formQuality || 'good'}
                                    onChange={(e) =>
                                      handleUpdateExercisePerformance(currentExercise.id, {
                                        formQuality: e.target.value as 'good' | 'fair' | 'struggling',
                                      })
                                    }
                                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] text-xs font-medium text-[#111827] dark:text-[#F8FAFC]"
                                  >
                                    <option value="good">{language === 'en' ? 'Clean' : 'Bersih'}</option>
                                    <option value="fair">{language === 'en' ? 'Fair' : 'Cukup'}</option>
                                    <option value="struggling">{language === 'en' ? 'Shaky' : 'Berat'}</option>
                                  </select>
                                </div>
                              </div>
                            );
                          })()}

                          {(exercisePerformances[currentExercise.id]?.rirObserved ?? 2) >= 3 && (
                            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mt-2">
                              <TrendingUp className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                              <span>
                                {language === 'en' ? 'Light load (≥3 RIR) — increase weight next session.' : 'Beban ringan (≥3 RIR) — tingkatkan di sesi berikutnya.'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Rest Timer Widget & Prev/Next Exercise Navigation */}
                        <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              data-testid="workout-player-rest-display"
                              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 bg-[#F8FAFC] dark:bg-[#0B1426] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                              <span className="font-mono text-sm font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                                {restSecondsLeft > 0 ? `${restSecondsLeft}s` : `${currentExercise.restSeconds}s`}
                              </span>
                              <span className="text-[#687386] dark:text-[#8FA2BE] text-xs">{t('workout.restLabel', 'Rest')}</span>
                            </div>

                            {restSecondsLeft > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  data-testid="workout-player-rest-pause-btn"
                                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                                  className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center transition cursor-pointer"
                                >
                                  {isTimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                                </button>
                                <button
                                  type="button"
                                  data-testid="workout-player-rest-plus15-btn"
                                  onClick={() => setRestSecondsLeft((prev) => prev + 15)}
                                  className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition tabular-nums cursor-pointer"
                                >
                                  +15s
                                </button>
                                <button
                                  type="button"
                                  data-testid="workout-player-rest-reset-btn"
                                  onClick={() => {
                                    setIsTimerRunning(false);
                                    setRestSecondsLeft(0);
                                  }}
                                  className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] hover:text-[#111827] dark:hover:text-[#F8FAFC] flex items-center justify-center transition cursor-pointer"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                data-testid="workout-player-start-rest-btn"
                                onClick={() => startRestTimer(currentExercise.restSeconds)}
                                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>{t('workout.startRestTimer', 'Start Rest Timer')}</span>
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:flex items-center gap-2">
                            <button
                              type="button"
                              disabled={activeExerciseIndex === 0}
                              data-testid="workout-player-prev-ex-btn"
                              onClick={() => {
                                setActiveExerciseIndex((prev) => Math.max(0, prev - 1));
                                scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                              }}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-semibold disabled:opacity-40 transition flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              <span>{t('workout.previous', 'Previous')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={activeExerciseIndex === exercises.length - 1}
                              data-testid="workout-player-next-ex-btn"
                              onClick={() => {
                                setActiveExerciseIndex((prev) => Math.min(exercises.length - 1, prev + 1));
                                scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                              }}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-semibold disabled:opacity-40 transition flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>{t('workout.next', 'Next')}</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Full coaching cues & safety alternatives are accessible via Lihat Panduan */}
                      </div>
                    )}
                  </div>

                  {/* Right / Bottom Exercise List Column (unified flow, no independent sticky split) */}
                  <aside className="lg:col-span-4 min-w-0 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] p-4 sm:p-5 space-y-3">
                    <h4 className="text-xs font-bold text-[#687386] dark:text-[#8FA2BE]">
                      {t('workout.todayExerciseList', 'Today’s Exercise List:')}
                    </h4>
                    <div className="space-y-2">
                      {exercises.map((ex, idx) => {
                        const isDone = completedExercises[ex.id];
                        const isCurrent = idx === activeExerciseIndex;
                        return (
                          <div
                            key={ex.id}
                            className={`p-3 rounded-xl border transition flex items-center justify-between gap-2 ${
                              isCurrent
                                ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6]'
                                : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveExerciseIndex(idx);
                                scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                              }}
                              className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <span
                                className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                                  isDone
                                    ? 'bg-[#2563EB] text-white'
                                    : isCurrent
                                    ? 'bg-white dark:bg-[#152340] text-[#2563EB] dark:text-[#60A5FA] border border-[#2563EB] dark:border-[#3B82F6]'
                                    : 'bg-white dark:bg-[#152340] text-[#687386] dark:text-[#8FA2BE]'
                                }`}
                              >
                                {isDone ? '✓' : idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    isDone ? 'line-through text-[#687386] dark:text-[#8FA2BE]' : 'text-[#111827] dark:text-[#F8FAFC]'
                                  }`}
                                >
                                  {ex.name}
                                </p>
                                <p className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums truncate">
                                  {ex.sets} {t('common.sets', 'sets')} · {ex.reps} · {ex.targetMuscle}
                                  {ex.workingWeightKg
                                    ? ex.isEstimatedLoad
                                      ? ` · ~${ex.workingWeightKg} kg (est)`
                                      : ` · ${ex.workingWeightKg} kg`
                                    : ''}
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleExerciseCheck(ex.id)}
                              aria-label={`Toggle ${ex.name}`}
                              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition cursor-pointer shrink-0 ${
                                isDone
                                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                  : 'text-[#CBD5E1] dark:text-[#4E648A] hover:text-[#687386] dark:hover:text-[#8FA2BE]'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </aside>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Full-Width Sticky/Docked Bottom Action Footer (outside scroll container) */}
      <footer
        data-testid="workout-player-footer"
        className="flex-none z-20 bg-white/95 dark:bg-[#0B1426]/95 backdrop-blur-md border-t border-[#C8D3E2] dark:border-[#243B61] pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="text-xs text-[#687386] dark:text-[#8FA2BE] hidden sm:block">
            {activeTab === 'warmup' ? (
              <span>{language === 'en' ? 'Dynamic mobility warm-up' : 'Pemanasan mobilitas dinamis'}</span>
            ) : completedCount === exercises.length && exercises.length > 0 ? (
              <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {language === 'en' ? 'Ready to finish' : 'Siap menyelesaikan sesi'}
              </span>
            ) : (
              <span>{language === 'en' ? 'Controlled reps & form' : 'Fokus kontrol & teknik'}</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSaveAndContinueLater}
              data-testid="workout-player-save-later-btn"
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-semibold transition cursor-pointer"
            >
              {t('workout.saveLater', 'Save & Continue Later')}
            </button>
            <button
              type="button"
              onClick={handleFinishWorkout}
              disabled={isSubmitting}
              data-testid="workout-player-finish-btn"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-sm dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Award className="w-4 h-4 shrink-0" />
              <span>{t('workout.finishTodayWorkout', 'Finish Today’s Workout')}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Completion Confirmation Dialog */}
      {showCompletionDialog && (
        <div className="fixed inset-0 z-[60] bg-black/60 dark:bg-black/75 backdrop-blur-xs p-4 sm:p-6 flex items-center justify-center animate-in fade-in">
          <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                {language === 'en' ? 'Workout Completed' : 'Latihan Selesai'}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {language === 'en' ? 'Progress and metrics saved.' : 'Progres dan metrik latihan tersimpan.'}
              </p>
              {isWarmupFullyDone && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {language === 'en' ? '✓ Warm-up logged' : '✓ Pemanasan tercatat'}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                data-testid="workout-player-finish-close-btn"
                onClick={handleConfirmFinishNoRepeat}
                className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                {t('workout.dialogFinishAndClose', 'Finish & Close')}
              </button>
              <button
                type="button"
                data-testid="workout-player-repeat-session-btn"
                onClick={handleConfirmRepeatSession}
                className="min-h-[44px] w-full py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition cursor-pointer"
              >
                {t('workout.dialogRepeatSession', 'Repeat This Session')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Form & Technique Guide Modal */}
      <ExerciseGuideModal
        isOpen={Boolean(guideExercise)}
        onClose={() => setGuideExercise(null)}
        exercise={guideExercise}
      />
    </div>
  );
};
