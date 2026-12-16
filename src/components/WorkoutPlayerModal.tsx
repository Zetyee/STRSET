import React, { useState, useEffect } from 'react';
import { WorkoutDay, Exercise, ExercisePerformanceLog, WarmupExercise } from '../types';
import { ExerciseIllustration } from './ExerciseIllustration';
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
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Award,
  HelpCircle,
  Target,
  TrendingUp,
  Info,
  Flame,
  Dumbbell,
  ShieldCheck,
  ArrowRight,
  Check,
  AlertTriangle,
} from 'lucide-react';

interface WorkoutPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  programTitle: string;
  programId: string;
  workoutDay: WorkoutDay;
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

export const WorkoutPlayerModal: React.FC<WorkoutPlayerModalProps> = ({
  isOpen,
  onClose,
  programTitle,
  programId,
  workoutDay,
  genderPreference = 'male',
  initialTab,
  isAlreadyCompleted = false,
  onCompleteSession,
}) => {
  const { t } = useLanguage();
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
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [showCompletionDialog, setShowCompletionDialog] = useState<boolean>(false);
  const [sessionInstanceId, setSessionInstanceId] = useState<string>(() => Date.now().toString());
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [exercisePerformances, setExercisePerformances] = useState<
    Record<
      string,
      {
        weightKg?: number;
        repsCompleted?: number;
        formQuality: 'good' | 'fair' | 'struggling';
        rirObserved: number;
      }
    >
  >({});
  const [customLoadStrs, setCustomLoadStrs] = useState<Record<string, string>>({});
  const [customRepsStrs, setCustomRepsStrs] = useState<Record<string, string>>({});
  const [touchedPerformances, setTouchedPerformances] = useState<Record<string, boolean>>({});

  // Warmup state
  const [activeWarmupIndex, setActiveWarmupIndex] = useState<number>(0);
  const [completedWarmup, setCompletedWarmup] = useState<Record<string, boolean>>({});
  const [isWarmupTimerRunning, setIsWarmupTimerRunning] = useState<boolean>(false);
  const [warmupSecondsLeft, setWarmupSecondsLeft] = useState<number>(45);
  const [isWarmupFinished, setIsWarmupFinished] = useState<boolean>(false);

  const currentExercise: Exercise | undefined = exercises[activeExerciseIndex];
  const currentWarmup: WarmupExercise | undefined = warmupRoutine[activeWarmupIndex];

  // Initialize on open
  useEffect(() => {
    if (isOpen) {
      const defaultTab =
        initialTab ||
        (warmupRoutine.length > 0 && !isWarmupFinished ? 'warmup' : 'workout');
      setActiveTab(defaultTab);
      setActiveExerciseIndex(0);
      setActiveWarmupIndex(0);
      setCompletedExercises({});
      setCompletedWarmup({});
      setIsTimerRunning(false);
      setIsWarmupTimerRunning(false);
      setRestSecondsLeft(0);
      setWarmupSecondsLeft(warmupRoutine[0]?.durationSeconds || 45);
      setSessionStartTime(Date.now());
      setShowCelebration(false);
      setShowCompletionDialog(false);
      setIsSubmitting(false);

      const existingSession = StorageService.getActiveWorkoutSession();
      if (existingSession && existingSession.programId === programId && existingSession.dayNumber === workoutDay.dayNumber) {
        setSessionInstanceId(existingSession.sessionInstanceId || Date.now().toString());
      } else {
        const freshId = Date.now().toString();
        setSessionInstanceId(freshId);
        StorageService.saveActiveWorkoutSession({
          programId,
          dayNumber: workoutDay.dayNumber,
          startedAt: new Date().toISOString(),
          sessionInstanceId: freshId,
        });
      }

      setExercisePerformances({});
      setCustomLoadStrs({});
      setCustomRepsStrs({});
      setTouchedPerformances({});
      setSaveError(null);
    }
  }, [isOpen, workoutDay, initialTab]);

  const [saveError, setSaveError] = useState<string | null>(null);

  // Update warmup timer whenever active warmup exercise changes
  useEffect(() => {
    if (currentWarmup) {
      setWarmupSecondsLeft(currentWarmup.durationSeconds || 45);
      setIsWarmupTimerRunning(false);
    }
  }, [activeWarmupIndex, currentWarmup]);

  // Main Rest timer tick
  useEffect(() => {
    let interval: any = null;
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
    return () => clearInterval(interval);
  }, [isTimerRunning, restSecondsLeft]);

  // Warmup timer tick
  useEffect(() => {
    let interval: any = null;
    if (isWarmupTimerRunning && warmupSecondsLeft > 0) {
      interval = setInterval(() => {
        setWarmupSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsWarmupTimerRunning(false);
            playChimeSound();
            // Automatically mark current warmup item as completed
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
    return () => clearInterval(interval);
  }, [isWarmupTimerRunning, warmupSecondsLeft, currentWarmup]);

  // Audio chime
  const playChimeSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3); // A5
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      // Audio not supported or blocked
    }
  };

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
      // Check if all warmup items are done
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
    updates: Partial<{
      weightKg?: number;
      repsCompleted?: number;
      formQuality: 'good' | 'fair' | 'struggling';
      rirObserved: number;
    }>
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

  const handleFinishWorkout = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const duration = Math.max(5, Math.round((Date.now() - sessionStartTime) / 60000));

    // If no exercises were individually toggled, count all exercises in the workout as completed
    const checkedKeys = Object.keys(completedExercises).filter((k) => completedExercises[k]);
    const finalExercisesToLog = checkedKeys.length > 0
      ? exercises.filter((e) => completedExercises[e.id])
      : exercises;
    const finalCompletedExerciseIds = finalExercisesToLog.map((e) => e.id);

    // Synchronize UI check state if user finished via direct button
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

      // Ensure unconfirmed estimated loads are never auto-promoted to Exercise Capability Registry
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
      setSaveError(t('workout.saveError', 'Failed to save workout session to device memory. Progress was not updated.'));
      return;
    }

    setSaveError(null);
    setShowCompletionDialog(true);
  };

  const handleConfirmFinishNoRepeat = () => {
    StorageService.clearActiveWorkoutSession();
    setShowCompletionDialog(false);
    onClose();
  };

  const handleConfirmRepeatSession = () => {
    setShowCompletionDialog(false);
    // Generate fresh session instance ID to preserve previous session in history
    const newInstanceId = Date.now().toString();
    setSessionInstanceId(newInstanceId);
    setCompletedExercises({});
    setCompletedWarmup({});
    setExercisePerformances({});
    setActiveExerciseIndex(0);
    setActiveWarmupIndex(0);
    setSessionStartTime(Date.now());
    setIsTimerRunning(false);
    setIsWarmupTimerRunning(false);
    setRestSecondsLeft(0);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-5 sm:p-7 max-h-[92vh] flex flex-col text-[#202938] dark:text-[#F8FAFC] transition-colors">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-3 pr-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1.5">
            <span className="font-semibold text-[#315B96] dark:text-[#60A5FA]">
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
          <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#202938] dark:text-[#F8FAFC]">
            {workoutDay.title}
          </h2>
          <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">
            {t('workout.focus', 'Focus: {focus}', { focus: workoutDay.focus })}
          </p>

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
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-bold"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          )}

          {/* Already Completed Notification */}
          {isAlreadyCompleted && (
            <div className="mt-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-xs">
                  {t('workout.alreadyDone', 'This workout session has already been logged as completed today.')}
                </span>
              </div>
              <span className="text-xs text-emerald-700 dark:text-emerald-400">
                {t('workout.canReviewOrRepeat', 'You can review movements or repeat the workout.')}
              </span>
            </div>
          )}

          {/* Pull-Up Exclusion Rationale Info if applicable */}
          {workoutDay.pullUpExclusionRationale && (
            <div className="mt-2.5 p-3 rounded-xl bg-blue-50/70 dark:bg-[#163063]/40 border border-blue-200 dark:border-[#3B82F6]/30 text-xs text-[#202938] dark:text-[#E2EAF6] flex items-start gap-2">
              <Info className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#315B96] dark:text-[#60A5FA]">
                  {t('workout.toolRotation', 'Equipment Rotation & Recovery:')}{' '}
                </strong>
                <span>{workoutDay.pullUpExclusionRationale}</span>
              </div>
            </div>
          )}

          {/* Phase Switcher Tabs */}
          {warmupRoutine.length > 0 && (
            <div className="mt-3 flex items-center gap-2 p-1 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50]">
              <button
                type="button"
                onClick={() => setActiveTab('warmup')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'warmup'
                    ? 'bg-white dark:bg-[#152340] text-[#315B96] dark:text-[#60A5FA] shadow-xs border border-[#E4E8EF] dark:border-[#24385E]'
                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${isWarmupFullyDone ? 'text-emerald-500' : 'text-amber-500'}`} />
                <span>{t('workout.dynamicWarmup', 'Dynamic Warm-Up ({count})', { count: warmupRoutine.length })}</span>
                {isWarmupFullyDone && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('workout')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'workout'
                    ? 'bg-white dark:bg-[#152340] text-[#315B96] dark:text-[#60A5FA] shadow-xs border border-[#E4E8EF] dark:border-[#24385E]'
                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                <span>{t('workout.mainWorkoutExercises', 'Main Workout ({count})', { count: exercises.length })}</span>
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                  ({completedCount}/{exercises.length})
                </span>
              </button>
            </div>
          )}

          {/* Progress Bar (reflecting active tab) */}
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex-1 h-1.5 bg-[#E4E8EF] dark:bg-[#1E2F50] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  activeTab === 'warmup' ? 'bg-amber-500' : 'bg-[#315B96] dark:bg-[#3B82F6]'
                }`}
                style={{
                  width:
                    activeTab === 'warmup'
                      ? `${warmupRoutine.length > 0 ? Math.round((completedWarmupCount / warmupRoutine.length) * 100) : 100}%`
                      : `${progressPercent}%`,
                }}
              ></div>
            </div>
            <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] tabular-nums">
              {activeTab === 'warmup'
                ? `${completedWarmupCount}/${warmupRoutine.length} ${t('workout.warmupTab', 'Warm-up')}`
                : `${completedCount}/${exercises.length} ${t('workout.workoutTab', 'Workout')}`}
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* ========================================================================= */}
          {/* TAB 1: DYNAMIC WARM-UP & MOBILITY PHASE                                   */}
          {/* ========================================================================= */}
          {activeTab === 'warmup' && (
            <div className="space-y-4">
              {/* Educational Warm-up Notice */}
              <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                  <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {t('workout.warmupProtocolTitle', 'Integrated Dynamic Warm-Up Protocol (~{min} Min)', { min: workoutDay.warmupMinutes || 5 })}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
                  {t('workout.warmupProtocolDesc', 'These movements are designed specifically to prepare joints and muscles for {focus}. Lubricates synovial fluid and activates stabilizers without depleting core energy.', { focus: workoutDay.focus })}
                </p>
              </div>

              {/* Active Warm-up Exercise Card */}
              {currentWarmup && (
                <div className="p-4 sm:p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1 text-xs">
                        <span className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          {t('workout.warmupNumber', 'Warm-up {current} of {total}', { current: activeWarmupIndex + 1, total: warmupRoutine.length })}
                        </span>
                        <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                        <span className="font-medium text-[#315B96] dark:text-[#60A5FA]">
                          {currentWarmup.targetArea}
                        </span>
                        {currentWarmup.equipment && (
                          <>
                            <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                            <span className="text-[#687386] dark:text-[#8FA2BE]">
                              {t('workout.toolLabel', 'Equipment: {tool}', { tool: currentWarmup.equipment })}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC]">
                        {currentWarmup.name}
                      </h3>
                    </div>

                    <button
                      onClick={() => toggleWarmupCheck(currentWarmup.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 ${
                        completedWarmup[currentWarmup.id]
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#24385E] hover:border-emerald-500'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{completedWarmup[currentWarmup.id] ? t('workout.completed', 'Completed') : t('workout.mark', 'Mark')}</span>
                    </button>
                  </div>

                  {/* Purpose & Coaching Cues (Hairline-separated instead of nested cards) */}
                  <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2.5 text-xs">
                    <div>
                      <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] block mb-0.5">
                        {t('workout.physioPurpose', 'Physiological Purpose:')}
                      </span>
                      <p className="text-[#687386] dark:text-[#B0C0D8] text-xs leading-relaxed">
                        {currentWarmup.purpose}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[#E4E8EF]/70 dark:border-[#1E2F50]/70">
                      <p className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5 mb-0.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>{t('workout.executionBreathing', 'Execution & Breathing Cues:')}</span>
                      </p>
                      <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed text-xs">
                        {currentWarmup.coachingCue}
                      </p>
                    </div>
                  </div>

                  {/* Low Impact Alternative if tender */}
                  {currentWarmup.lowImpactAlternative && (
                    <div className="p-2.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063]/70 border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-xs text-[#315B96] dark:text-[#60A5FA] flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-xs">{t('workout.jointProtectionMod', 'Joint Protection Modification:')} </span>
                        <span className="text-xs">{currentWarmup.lowImpactAlternative}</span>
                      </div>
                    </div>
                  )}

                  {/* Warmup Interactive Timer & Steps Controls */}
                  <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex flex-col sm:flex-row items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#152340] rounded-lg border border-[#E4E8EF] dark:border-[#223457] text-xs">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span className="font-mono text-sm font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                          {warmupSecondsLeft}s
                        </span>
                        <span className="text-[#687386] dark:text-[#8FA2BE] text-xs">Timer</span>
                      </div>

                      <button
                        onClick={() => setIsWarmupTimerRunning(!isWarmupTimerRunning)}
                        className={`p-2 rounded-lg border text-xs font-semibold transition flex items-center gap-1 ${
                          isWarmupTimerRunning
                            ? 'bg-amber-500 text-white border-amber-600'
                            : 'bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52]'
                        }`}
                      >
                        {isWarmupTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isWarmupTimerRunning ? t('workout.pauseTimer', 'Pause') : t('workout.startTimer', 'Start')}</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsWarmupTimerRunning(false);
                          setWarmupSecondsLeft(currentWarmup.durationSeconds || 45);
                        }}
                        className="p-2 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] transition"
                        title={t('workout.resetTimer', 'Reset')}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Step navigation buttons */}
                    <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                      <button
                        disabled={activeWarmupIndex === 0}
                        onClick={() => setActiveWarmupIndex((prev) => Math.max(0, prev - 1))}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center gap-1"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>{t('workout.previous', 'Previous')}</span>
                      </button>
                      <button
                        disabled={activeWarmupIndex === warmupRoutine.length - 1}
                        onClick={() =>
                          setActiveWarmupIndex((prev) => Math.min(warmupRoutine.length - 1, prev + 1))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center gap-1"
                      >
                        <span>{t('workout.next', 'Next')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Complete Warm-up Checklist */}
              <div>
                <h4 className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] mb-2">
                  {t('workout.todayWarmupList', 'Today’s Dynamic Warm-Up List:')}
                </h4>
                <div className="space-y-1.5">
                  {warmupRoutine.map((w, idx) => {
                    const isDone = completedWarmup[w.id];
                    const isCurrent = idx === activeWarmupIndex;
                    return (
                      <div
                        key={w.id}
                        className={`p-2.5 rounded-lg border transition flex items-center justify-between ${
                          isCurrent
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600'
                            : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1E2F50]'
                        }`}
                      >
                        <button
                          onClick={() => setActiveWarmupIndex(idx)}
                          className="flex items-center gap-2.5 text-left flex-1"
                        >
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums ${
                              isDone
                                ? 'bg-emerald-600 text-white'
                                : isCurrent
                                ? 'bg-white dark:bg-[#152340] text-amber-600 dark:text-amber-400 border border-amber-500'
                                : 'bg-[#F5F7FA] dark:bg-[#152340] text-[#687386] dark:text-[#8FA2BE]'
                            }`}
                          >
                            {isDone ? '✓' : idx + 1}
                          </span>
                          <div>
                            <p
                              className={`text-xs font-medium ${
                                isDone ? 'line-through text-[#687386] dark:text-[#8FA2BE]' : 'text-[#202938] dark:text-[#F8FAFC]'
                              }`}
                            >
                              {w.name}
                            </p>
                            <p className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                              {w.targetArea} · {w.durationSeconds || 45} {t('common.seconds', 'sec')}
                            </p>
                          </div>
                        </button>

                        <button
                          onClick={() => toggleWarmupCheck(w.id)}
                          className={`p-1.5 rounded-md transition ${
                            isDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#E4E8EF] dark:text-[#24385E] hover:text-[#687386] dark:hover:text-[#8FA2BE]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action buttons inside Warmup tab */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={handleSkipWarmup}
                  className="w-full sm:w-auto px-3.5 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] dark:hover:bg-[#152340] text-xs font-medium transition"
                >
                  {t('workout.skipWarmupDirect', 'Skip Warm-up & Start Main Workout')}
                </button>

                <button
                  type="button"
                  onClick={handleCompleteAllWarmup}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{t('workout.finishWarmupStart', 'Finish Warm-up & Start Main Workout')}</span>
                </button>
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
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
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
                    <span className="text-xs leading-tight">
                      {isWarmupFullyDone
                        ? t('workout.warmupDoneReady', 'Dynamic Warm-up Completed. Muscles and joints are primed for optimal working sets.')
                        : t('workout.warmupNotDoneWarning', 'Dynamic warm-up not finished yet. Perform 1 light set before heavy working sets.')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('warmup')}
                    className="text-xs font-semibold underline shrink-0 hover:opacity-80"
                  >
                    {isWarmupFullyDone ? t('workout.viewWarmup', 'View Warm-up') : t('workout.openWarmup', 'Open Warm-up')}
                  </button>
                </div>
              )}

              {exercises.length === 0 ? (
                <div className="p-8 text-center bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50]">
                  <p className="text-[#202938] dark:text-[#F8FAFC] font-semibold mb-1">
                    {t('workout.activeRestDay', 'Today is an Active Recovery Day')}
                  </p>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {t('workout.activeRestDayDesc', 'Take a brisk 20-minute walk, perform light mobility stretches, and meet your daily hydration target.')}
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Exercise Card */}
                  {currentExercise && (
                    <div className="p-4 sm:p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50]">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1 text-xs">
                            <span className="font-semibold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                              {t('workout.exerciseNumber', 'Exercise {current} of {total}', { current: activeExerciseIndex + 1, total: exercises.length })}
                            </span>
                            {currentExercise.exerciseCategory && (
                              <>
                                <span className="text-[#687386] dark:text-[#8FA2BE]" aria-hidden="true">·</span>
                                <span className="font-medium text-[#315B96] dark:text-[#60A5FA]">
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
                          <h3 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC]">
                            {currentExercise.name}
                          </h3>
                          <p className="text-xs text-[#315B96] dark:text-[#60A5FA] font-medium">
                            {t('workout.targetMuscleLabel', 'Target Muscle: {muscle}', { muscle: currentExercise.targetMuscle })}
                          </p>
                        </div>

                        <button
                          onClick={() => toggleExerciseCheck(currentExercise.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 ${
                            completedExercises[currentExercise.id]
                              ? 'bg-[#315B96] dark:bg-[#2563EB] text-white border-[#315B96] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#24385E] hover:border-[#315B96] dark:hover:border-[#3B82F6]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{completedExercises[currentExercise.id] ? t('workout.completed', 'Completed') : t('workout.mark', 'Mark')}</span>
                        </button>
                      </div>

                      {/* Substitution banner if exercise was adapted */}
                      {currentExercise.isPersonalizedSubstitution && (
                        <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                          <span className="font-semibold block">{t('workout.verifiedSub', 'Verified Movement Substitution')}</span>
                          <span className="text-xs block mt-0.5">
                            {currentExercise.substitutionReason || t('onboarding.adaptationsApplied', 'Adjusted for your real equipment and joint safety.')}
                          </span>
                        </div>
                      )}

                      {/* Athletic Visual Demonstration (2-Step Blue Character) */}
                      <div className="mb-3.5">
                        <ExerciseIllustration
                          exercise={currentExercise}
                          genderPreference={genderPreference}
                          mode="interactive"
                        />
                      </div>

                      {/* Target Usaha (RIR) Badge & Calibration */}
                      <div className="flex flex-wrap items-center gap-2 mb-2.5">
                        <span className="px-2.5 py-1 rounded-md bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-bold text-xs border border-[#E4E8EF] dark:border-[#3B82F6]/35 flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5" />
                          <span>{t('workout.targetEffort', 'Target Effort: {rir}', { rir: currentExercise.rirTarget || '1–2 RIR' })}</span>
                        </span>
                        {currentExercise.progressionTierLabel && (
                          <span className="px-2.5 py-1 rounded-md bg-[#315B96]/10 dark:bg-[#163063]/60 text-[#315B96] dark:text-[#60A5FA] font-bold text-xs border border-[#315B96]/20 dark:border-[#3B82F6]/30">
                            {currentExercise.progressionTierLabel}
                          </span>
                        )}
                        {currentExercise.isUnderchallenging && (
                          <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t('workout.intensityMismatchCorrection', 'Intensity Mismatch Correction Applied')}</span>
                          </span>
                        )}
                        {currentExercise.workingWeightKg !== undefined && currentExercise.workingWeightKg > 0 && (
                          currentExercise.isEstimatedLoad ? (
                            <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              <span>{t('workout.initialEstimate', 'Initial Estimate: ~{weight} kg (Needs Confirmation)', { weight: currentExercise.workingWeightKg })}</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold text-xs border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{t('workout.verifiedLoad', 'Verified Load: {weight} kg', { weight: currentExercise.workingWeightKg })}</span>
                            </span>
                          )
                        )}
                      </div>

                      {/* Unfilled Weight Warning Callout */}
                      {currentExercise.unfilledWeightWarning && (
                        <div className="mb-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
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

                      {/* Intensity Instruction Note */}
                      {currentExercise.intensityNote && (
                        <div className="mb-2.5 p-2.5 rounded-lg bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] text-xs text-[#687386] dark:text-[#B0C0D8] flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            <strong className="text-[#202938] dark:text-[#F8FAFC]">
                              {t('workout.intensityInstruction', 'Intensity Instruction:')}{' '}
                            </strong>
                            {currentExercise.intensityNote}
                          </span>
                        </div>
                      )}

                      {/* Progressive Overload Suggestion */}
                      {currentExercise.progressiveOverloadSuggestion && (
                        <div
                          className={`mb-2.5 p-2.5 rounded-lg text-xs flex items-start gap-2 border ${
                            currentExercise.progressionStage === 'overload_ready'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                              : currentExercise.progressionStage === 'recovery_adjusted'
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                              : 'bg-white dark:bg-[#111D35] border-[#E4E8EF] dark:border-[#223457] text-[#687386] dark:text-[#B0C0D8]'
                          }`}
                        >
                          <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{currentExercise.progressiveOverloadSuggestion}</span>
                        </div>
                      )}

                      {/* Quick Set & Effort Performance Feedback */}
                      <div className="p-3.5 rounded-xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] space-y-2.5 mb-3">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                            {t('workout.sessionPerformanceNotes', 'Performance Notes for This Session:')}
                          </span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                            {t('workout.progOverloadBasis', 'Basis for next session progressive overload')}
                          </span>
                        </div>
                        {currentExercise.isEstimatedLoad && (
                          <div className="p-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              {t('workout.testSet1Notice', 'Set 1 Weight Test: This load is an initial estimate. Please confirm or adjust actual load below after completing set 1.')}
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
                            <div className={`grid grid-cols-1 ${showLoadInput ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2 text-xs`}>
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
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#081020] text-xs font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums"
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
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#081020] text-xs font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums"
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
                              className="w-full px-2 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#081020] text-xs font-bold text-[#315B96] dark:text-[#60A5FA]"
                            >
                              <option value={0}>{t('workout.rir0', '0 RIR (Technical Failure)')}</option>
                              <option value={1}>{t('workout.rir1', '1 RIR (1 Rep in Reserve - Hypertrophy Target)')}</option>
                              <option value={2}>{t('workout.rir2', '2 RIR (2 Reps in Reserve - Hypertrophy Target)')}</option>
                              <option value={3}>{t('workout.rir3', '3 RIR (3 Reps in Reserve - Excessive Reserve)')}</option>
                              <option value={4}>{t('workout.rir4', '4+ RIR (Too Light / Underchallenging)')}</option>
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
                                  formQuality: e.target.value as any,
                                })
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#081020] text-xs font-medium text-[#202938] dark:text-[#F8FAFC]"
                            >
                              <option value="good">{t('workout.formGood', 'Good (Ready to Progress)')}</option>
                              <option value="fair">{t('workout.formFair', 'Fair (Maintain Load)')}</option>
                              <option value="struggling">{t('workout.formStruggling', 'Shaky (Needs Deload)')}</option>
                            </select>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Underchallenging Feedback Alert */}
                        {(exercisePerformances[currentExercise.id]?.rirObserved ?? 2) >= 3 && (
                          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1.5 mt-2">
                            <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                            <span>
                              {t('workout.underchallengingDetected', 'Light Intensity Detected: Because you had ≥3 reps in reserve, the system will increase resistance or select a more demanding progression next session to stay in productive 1-2 RIR.')}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Sets, Reps, Load & Rest Strip (Clean Hairline Divided) */}
                      <div className={`grid ${currentExercise.workingWeightKg ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} my-3 bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-center`}>
                        <div className="p-2.5">
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.totalSets', 'Total Sets')}</span>
                          <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block mt-0.5 tabular-nums">
                            {currentExercise.sets} {t('common.sets', 'sets')}
                          </span>
                        </div>
                        <div className="p-2.5">
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.targetReps', 'Target Reps')}</span>
                          <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] block mt-0.5 tabular-nums">
                            {currentExercise.reps}
                          </span>
                        </div>
                        {currentExercise.workingWeightKg !== undefined && currentExercise.workingWeightKg > 0 && (
                          <div className={`p-2.5 ${
                            currentExercise.isEstimatedLoad
                              ? 'bg-amber-50/70 dark:bg-amber-950/30'
                              : 'bg-[#EAF1FB]/60 dark:bg-[#163063]/50'
                          }`}>
                            <span className={`text-xs block font-semibold ${
                              currentExercise.isEstimatedLoad
                                ? 'text-amber-800 dark:text-amber-300'
                                : 'text-[#315B96] dark:text-[#60A5FA]'
                            }`}>
                              {currentExercise.isEstimatedLoad
                                ? t('workout.initialEstimate', 'Initial Estimate')
                                : currentExercise.hasUserRecordedWeight
                                ? t('workout.verifiedLoad', 'Verified Load')
                                : t('profile.workingWeight', 'Working Load')}
                            </span>
                            <span className={`text-xs font-bold block mt-0.5 tabular-nums ${
                              currentExercise.isEstimatedLoad
                                ? 'text-amber-900 dark:text-amber-200'
                                : 'text-[#315B96] dark:text-[#60A5FA]'
                            }`}>
                              {currentExercise.isEstimatedLoad
                                ? `~${currentExercise.workingWeightKg} kg`
                                : `${currentExercise.workingWeightKg} kg`}
                            </span>
                          </div>
                        )}
                        <div className="p-2.5">
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('workout.restLabel', 'Rest')}</span>
                          <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block mt-0.5 tabular-nums">
                            {currentExercise.restSeconds} {t('common.seconds', 'sec')}
                          </span>
                        </div>
                      </div>

                      {/* Coaching Cue */}
                      <div className="p-3 rounded-lg bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] text-xs space-y-0.5 mb-2.5">
                        <p className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                          <span>{t('workout.coachingCueTitle', 'Movement Cue (Coaching Cue):')}</span>
                        </p>
                        <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed text-xs">
                          {currentExercise.coachingCue}
                        </p>
                      </div>

                      {/* Low-impact and progressions if applicable */}
                      <div className="space-y-1.5 mb-3">
                        {currentExercise.lowImpactAlternative && (
                          <div className="p-2.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063]/70 border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-xs text-[#315B96] dark:text-[#60A5FA] flex items-start gap-2">
                            <HelpCircle className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold">{t('workout.jointSafeOption', 'Joint-Safe Option:')} </span>
                              <span>{currentExercise.lowImpactAlternative}</span>
                            </div>
                          </div>
                        )}
                        {(currentExercise.easierVariation || currentExercise.harderVariation) && (
                          <div className="pt-2 text-xs text-[#687386] dark:text-[#B0C0D8] space-y-0.5">
                            {currentExercise.easierVariation && (
                              <p>
                                <strong className="text-[#202938] dark:text-[#F8FAFC]">{t('workout.easierOption', 'Lighter Option:')}</strong> {currentExercise.easierVariation}
                              </p>
                            )}
                            {currentExercise.harderVariation && (
                              <p>
                                <strong className="text-[#202938] dark:text-[#F8FAFC]">{t('workout.harderOption', 'Challenging Option:')}</strong> {currentExercise.harderVariation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Rest Timer Widget */}
                      <div className="mt-3 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex flex-col sm:flex-row items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 w-full sm:w-auto">
                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#152340] rounded-lg border border-[#E4E8EF] dark:border-[#223457] text-xs">
                            <Clock className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                            <span className="font-mono text-sm font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                              {restSecondsLeft > 0 ? `${restSecondsLeft}s` : `${currentExercise.restSeconds}s`}
                            </span>
                            <span className="text-[#687386] dark:text-[#8FA2BE] text-xs">{t('workout.restLabel', 'Rest')}</span>
                          </div>

                          {restSecondsLeft > 0 ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setIsTimerRunning(!isTimerRunning)}
                                className="p-1.5 rounded-md bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] transition"
                              >
                                {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                onClick={() => setRestSecondsLeft((prev) => prev + 15)}
                                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] text-xs font-medium text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition tabular-nums"
                              >
                                +15s
                              </button>
                              <button
                                onClick={() => {
                                  setIsTimerRunning(false);
                                  setRestSecondsLeft(0);
                                }}
                                className="p-1.5 rounded-md bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC] transition"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => startRestTimer(currentExercise.restSeconds)}
                              className="px-3 py-1.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white font-medium text-xs transition flex items-center gap-1.5 shadow-xs"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>{t('workout.startRestTimer', 'Start Rest Timer')}</span>
                            </button>
                          )}
                        </div>

                        {/* Step buttons */}
                        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                          <button
                            disabled={activeExerciseIndex === 0}
                            onClick={() => setActiveExerciseIndex((prev) => Math.max(0, prev - 1))}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center gap-1"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>{t('workout.previous', 'Previous')}</span>
                          </button>
                          <button
                            disabled={activeExerciseIndex === exercises.length - 1}
                            onClick={() =>
                              setActiveExerciseIndex((prev) => Math.min(exercises.length - 1, prev + 1))
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium disabled:opacity-40 transition flex items-center gap-1"
                          >
                            <span>{t('workout.next', 'Next')}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Complete Checklist Overview */}
                  <div>
                    <h4 className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] mb-2">
                      {t('workout.todayExerciseList', 'Today’s Exercise List:')}
                    </h4>
                    <div className="space-y-1.5">
                      {exercises.map((ex, idx) => {
                        const isDone = completedExercises[ex.id];
                        const isCurrent = idx === activeExerciseIndex;
                        return (
                          <div
                            key={ex.id}
                            className={`p-2.5 rounded-lg border transition flex items-center justify-between ${
                              isCurrent
                                ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#315B96] dark:border-[#3B82F6]'
                                : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1E2F50]'
                            }`}
                          >
                            <button
                              onClick={() => setActiveExerciseIndex(idx)}
                              className="flex items-center gap-2.5 text-left flex-1"
                            >
                              <span
                                className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums ${
                                  isDone
                                    ? 'bg-[#315B96] dark:bg-[#2563EB] text-white'
                                    : isCurrent
                                    ? 'bg-white dark:bg-[#152340] text-[#315B96] dark:text-[#60A5FA] border border-[#315B96] dark:border-[#3B82F6]'
                                    : 'bg-[#F5F7FA] dark:bg-[#152340] text-[#687386] dark:text-[#8FA2BE]'
                                }`}
                              >
                                {isDone ? '✓' : idx + 1}
                              </span>
                              <div>
                                <p
                                  className={`text-xs font-medium ${
                                    isDone ? 'line-through text-[#687386] dark:text-[#8FA2BE]' : 'text-[#202938] dark:text-[#F8FAFC]'
                                  }`}
                                >
                                  {ex.name}
                                </p>
                                <p className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                                  {ex.sets} {t('common.sets', 'sets')} · {ex.reps} · {ex.targetMuscle}
                                  {ex.workingWeightKg ? (
                                    ex.isEstimatedLoad ? ` · ~${ex.workingWeightKg} kg (est)` : ` · ${ex.workingWeightKg} kg`
                                  ) : ''}
                                </p>
                              </div>
                            </button>

                            <button
                              onClick={() => toggleExerciseCheck(ex.id)}
                              className={`p-1.5 rounded-md transition ${
                                isDone ? 'text-[#315B96] dark:text-[#60A5FA]' : 'text-[#E4E8EF] dark:text-[#4E648A] hover:text-[#687386] dark:hover:text-[#8FA2BE]'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="mt-4 pt-3.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="text-xs text-[#687386] dark:text-[#8FA2BE]">
            {activeTab === 'warmup' ? (
              <span>{t('workout.warmupHint', 'Prime your body with dynamic movements before starting working sets.')}</span>
            ) : completedCount === exercises.length && exercises.length > 0 ? (
              <span className="text-[#315B96] dark:text-[#60A5FA] font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {t('workout.allExercisesDone', 'All exercises completed. Ready to save session.')}
              </span>
            ) : (
              <span>{t('workout.doWithControl', 'Execute movements with calm and proper technique.')}</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] text-xs font-medium"
            >
              {t('workout.saveLater', 'Save & Continue Later')}
            </button>
            <button
              onClick={handleFinishWorkout}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-sm dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] transition flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{t('workout.finishTodayWorkout', 'Finish Today’s Workout')}</span>
            </button>
          </div>
        </div>

        {/* Completion Confirmation Dialog (Section J Requirements 4, 5, 6) */}
        {showCompletionDialog && (
          <div className="absolute inset-0 z-30 bg-black/60 dark:bg-black/75 backdrop-blur-xs rounded-2xl p-4 sm:p-6 flex items-center justify-center animate-in fade-in">
            <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                  {t('workout.dialogSuccessTitle', 'Workout Session Successfully Completed!')}
                </h3>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  {t('workout.dialogSuccessDesc', 'Performance notes and progressive overload metrics have been saved to your workout history.')}
                </p>
                {isWarmupFullyDone && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    {t('workout.dialogWarmupDone', '✓ Dynamic warm-up logged as completed.')}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmFinishNoRepeat}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-xs transition"
                >
                  {t('workout.dialogFinishAndClose', 'Finish & Close')}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRepeatSession}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
                >
                  {t('workout.dialogRepeatSession', 'Repeat This Session')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
