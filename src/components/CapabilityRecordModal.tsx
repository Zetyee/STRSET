import React, { useState, useEffect, useMemo } from 'react';
import {
  UserProfile,
  DumbbellLoadType,
  ResistanceExerciseCategory,
  ResistanceEquipmentType,
  DifficultyRating,
} from '../types';
import {
  ALL_CAPABILITY_EXERCISES,
  ExerciseCapabilityDefinition,
  CapabilityCategory,
} from '../data/capabilitiesRegistry';
import { recommendInitialCapabilityForExercise } from '../services/equipmentAdaptationService';
import { X, Check, Save, Dumbbell, Activity, AlertCircle, Sparkles, BookOpen } from 'lucide-react';
import { DifficultyFlameRating } from './DifficultyFlameRating';
import { ExerciseVisualMedia } from './ExerciseIllustration';
import { ExerciseGuideModal } from './ExerciseGuideModal';
import { useLanguage } from '../i18n/LanguageContext';
import { getLocalDateString } from '../services/dateService';

interface CapabilityRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  initialDefinition?: ExerciseCapabilityDefinition | null;
  initialData?: {
    isBodyweight: boolean;
    reps?: number;
    durationSeconds?: number;
    weightKg?: number;
    sets?: number;
    loadType?: DumbbellLoadType;
    variation?: string;
    difficultyRating?: DifficultyRating;
    notes?: string;
    exerciseName?: string;
    category?: CapabilityCategory;
    equipmentType?: ResistanceEquipmentType | 'bodyweight';
  };
  onSaveBodyweight: (record: {
    id: string;
    name: string;
    movementVariation?: string;
    reps?: number;
    durationSeconds?: number;
    difficultyRating?: DifficultyRating;
    notes?: string;
    measuredDate?: string;
  }) => void;
  onSaveResistance: (record: {
    id: string;
    exerciseName: string;
    customExerciseName?: string;
    loadType: DumbbellLoadType;
    weightKg: number;
    reps: number;
    sets: number;
    notes?: string;
    category?: ResistanceExerciseCategory;
    equipmentType?: ResistanceEquipmentType;
    measuredDate?: string;
  }) => void;
}

export const CapabilityRecordModal: React.FC<CapabilityRecordModalProps> = ({
  isOpen,
  onClose,
  user,
  initialDefinition,
  initialData,
  onSaveBodyweight,
  onSaveResistance,
}) => {
  const { t, language } = useLanguage();
  const isEditing = Boolean(initialData);

  // Determine category mode
  const [selectedCategory, setSelectedCategory] = useState<CapabilityCategory>(() => {
    if (initialDefinition) return initialDefinition.category;
    if (initialData?.isBodyweight) return 'bodyweight';
    if (initialData?.category) return initialData.category;
    return 'bodyweight';
  });

  // Selected exercise ID from the 65-exercise official registry
  const [selectedExId, setSelectedExId] = useState<string>(() => {
    if (initialDefinition) return initialDefinition.id;
    return 'push_up';
  });

  // Dynamic category counts across all 65 main capability movements
  const categoryCounts = useMemo(() => {
    return {
      bodyweight: ALL_CAPABILITY_EXERCISES.filter((ex) => ex.category === 'bodyweight').length,
      dumbbell: ALL_CAPABILITY_EXERCISES.filter((ex) => ex.category === 'dumbbell').length,
      gym_machine: ALL_CAPABILITY_EXERCISES.filter((ex) => ex.category === 'gym_machine').length,
    };
  }, []);

  // Filter available exercises in registry for current category
  const categoryExercises = useMemo(() => {
    return ALL_CAPABILITY_EXERCISES.filter((ex) => ex.category === selectedCategory);
  }, [selectedCategory]);

  const activeDefinition: ExerciseCapabilityDefinition | undefined = useMemo(() => {
    return (
      ALL_CAPABILITY_EXERCISES.find((ex) => ex.id === selectedExId) ||
      initialDefinition ||
      undefined
    );
  }, [selectedExId, initialDefinition]);

  const isBodyweight = selectedCategory === 'bodyweight';

  // Bodyweight form fields
  const [reps, setReps] = useState<string>(
    initialData?.reps !== undefined ? String(initialData.reps) : ''
  );
  const [durationSec, setDurationSec] = useState<string>(
    initialData?.durationSeconds !== undefined ? String(initialData.durationSeconds) : ''
  );
  const [movementVariation, setMovementVariation] = useState<string>(
    initialData?.variation || activeDefinition?.defaultVariations[0] || 'Standard'
  );
  const [difficultyRating, setDifficultyRating] = useState<DifficultyRating>(
    initialData?.difficultyRating || 3
  );

  // Resistance form fields
  const [weightKg, setWeightKg] = useState<string>(
    initialData?.weightKg !== undefined ? String(initialData.weightKg) : ''
  );
  const [resReps, setResReps] = useState<string>(
    initialData?.reps !== undefined ? String(initialData.reps) : ''
  );
  const [resSets, setResSets] = useState<string>(
    initialData?.sets !== undefined ? String(initialData.sets) : ''
  );
  const [loadType, setLoadType] = useState<DumbbellLoadType>(() => {
    if (initialData?.loadType) return initialData.loadType;
    if (activeDefinition?.defaultLoadType) return activeDefinition.defaultLoadType;
    if (selectedCategory === 'dumbbell') return 'per_dumbbell';
    return 'barbell_total';
  });
  const [equipmentType, setEquipmentType] = useState<ResistanceEquipmentType>(() => {
    if (initialData?.equipmentType && initialData.equipmentType !== 'bodyweight') {
      return initialData.equipmentType as ResistanceEquipmentType;
    }
    if (activeDefinition && activeDefinition.equipmentType !== 'bodyweight') {
      return activeDefinition.equipmentType as ResistanceEquipmentType;
    }
    return selectedCategory === 'dumbbell' ? 'dumbbell' : 'barbell';
  });

  const [notes, setNotes] = useState<string>(initialData?.notes || '');
  const [measuredDate, setMeasuredDate] = useState<string>(() => {
    return getLocalDateString();
  });
  const [error, setError] = useState<string | null>(null);
  const [guideExercise, setGuideExercise] = useState<{
    id?: string;
    canonicalId?: string;
    name?: string;
    equipment?: string;
    targetMuscle?: string;
  } | null>(null);

  const loadRecommendation = useMemo(() => {
    if (!activeDefinition || isEditing) return null;
    return recommendInitialCapabilityForExercise(activeDefinition, user, undefined, language);
  }, [activeDefinition, user, isEditing, language]);

  // Re-initialize form state whenever modal opens or target definition/data changes
  useEffect(() => {
    if (!isOpen) return;

    const nextCategory: CapabilityCategory = initialDefinition
      ? initialDefinition.category
      : initialData?.isBodyweight
      ? 'bodyweight'
      : initialData?.category || 'bodyweight';

    const nextExId = initialDefinition ? initialDefinition.id : 'push_up';
    const nextDef =
      ALL_CAPABILITY_EXERCISES.find((ex) => ex.id === nextExId) ||
      initialDefinition ||
      undefined;

    setSelectedCategory(nextCategory);
    setSelectedExId(nextExId);
    setReps(initialData?.reps !== undefined ? String(initialData.reps) : '');
    setDurationSec(
      initialData?.durationSeconds !== undefined ? String(initialData.durationSeconds) : ''
    );
    setMovementVariation(initialData?.variation || nextDef?.defaultVariations[0] || 'Standard');
    setDifficultyRating(initialData?.difficultyRating || 3);
    setWeightKg(initialData?.weightKg !== undefined ? String(initialData.weightKg) : '');
    setResReps(initialData?.reps !== undefined ? String(initialData.reps) : '');
    setResSets(initialData?.sets !== undefined ? String(initialData.sets) : '');
    setLoadType(
      initialData?.loadType ||
        nextDef?.defaultLoadType ||
        (nextCategory === 'dumbbell' ? 'per_dumbbell' : 'barbell_total')
    );
    setEquipmentType(
      initialData?.equipmentType && initialData.equipmentType !== 'bodyweight'
        ? (initialData.equipmentType as ResistanceEquipmentType)
        : nextDef && nextDef.equipmentType !== 'bodyweight'
        ? (nextDef.equipmentType as ResistanceEquipmentType)
        : nextCategory === 'dumbbell'
        ? 'dumbbell'
        : 'barbell'
    );
    setNotes(initialData?.notes || '');
    setMeasuredDate(getLocalDateString());
    setError(null);
  }, [isOpen, initialDefinition, initialData]);

  // Sync variations when exercise changes inside dropdown
  useEffect(() => {
    if (activeDefinition && !initialData) {
      setMovementVariation(activeDefinition.defaultVariations[0] || 'Standard');
      if (activeDefinition.defaultLoadType) {
        setLoadType(activeDefinition.defaultLoadType);
      }
      if (activeDefinition.equipmentType !== 'bodyweight') {
        setEquipmentType(activeDefinition.equipmentType as ResistanceEquipmentType);
      }
    }
  }, [activeDefinition, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const exerciseName = activeDefinition?.name;

    if (!exerciseName || !activeDefinition) {
      setError(t('capRecord.errorSelect', 'Gerakan belum tersedia di katalog resmi StartSehat.'));
      return;
    }

    if (isBodyweight) {
      const isTime = activeDefinition?.isTimeBased || selectedExId === 'plank';
      if (isTime) {
        const sec = parseInt(durationSec, 10);
        if (isNaN(sec) || sec <= 0 || sec > 600) {
          setError(t('capRecord.errorDuration', 'Duration must be a valid number between 1 - 600 seconds.'));
          return;
        }
        onSaveBodyweight({
          id: activeDefinition?.id || 'bw_' + Date.now(),
          name: exerciseName,
          movementVariation,
          durationSeconds: sec,
          reps: undefined,
          difficultyRating,
          notes: notes.trim() || undefined,
          measuredDate,
        });
      } else {
        const r = parseInt(reps, 10);
        if (isNaN(r) || r < 0 || r > 300) {
          setError(t('capRecord.errorReps', 'Repetitions count must be a valid non-negative number.'));
          return;
        }
        onSaveBodyweight({
          id: activeDefinition?.id || 'bw_' + Date.now(),
          name: exerciseName,
          movementVariation,
          reps: r,
          durationSeconds: undefined,
          difficultyRating,
          notes: notes.trim() || undefined,
          measuredDate,
        });
      }
    } else {
      const w = parseFloat(weightKg);
      const r = parseInt(resReps, 10);
      const s = parseInt(resSets, 10);

      if (isNaN(w) || w <= 0 || w > 500) {
        setError(t('capRecord.errorWeight', 'Working weight must be a positive number in kg (e.g. 10 kg).'));
        return;
      }
      if (isNaN(r) || r <= 0 || r > 100) {
        setError(t('capRecord.errorResReps', 'Reps count must be greater than 0.'));
        return;
      }
      if (isNaN(s) || s <= 0 || s > 20) {
        setError(t('capRecord.errorResSets', 'Sets count must be between 1 and 20.'));
        return;
      }

      onSaveResistance({
        id: activeDefinition.id,
        exerciseName,
        loadType,
        weightKg: w,
        reps: r,
        sets: s,
        notes: notes.trim() || undefined,
        category: (activeDefinition.subcategory as any) || 'chest',
        equipmentType,
        measuredDate,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C8D3E2] dark:border-[#243B61] bg-[#F5F7FA] dark:bg-[#0B1426]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-athletic-heading tracking-wide text-[#202938] dark:text-[#F8FAFC]">
                {isEditing
                  ? t('capModal.editTitle', 'Edit Movement Capability')
                  : t('capModal.addTitle', 'Record Movement Capability')}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {isEditing
                  ? (language === 'en' ? 'Update capability record.' : 'Perbarui catatan kemampuan.')
                  : (language === 'en' ? 'Log capability to sync program loads.' : 'Catat kemampuan untuk sinkronisasi beban.')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#152340] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Kategori Switcher (Only if creating new or not strictly locked) */}
          {!initialDefinition && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {t('capRecord.movementCategory', 'Movement Category')}
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('bodyweight');
                    setSelectedExId('push_up');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition tabular-nums ${
                    selectedCategory === 'bodyweight'
                      ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] dark:border dark:border-[#3B82F6]/35 shadow-xs font-semibold'
                      : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {t('profile.categoryA', 'Bodyweight')} ({categoryCounts.bodyweight})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('dumbbell');
                    setSelectedExId('dumbbell_shoulder_press');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition tabular-nums ${
                    selectedCategory === 'dumbbell'
                      ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] dark:border dark:border-[#3B82F6]/35 shadow-xs font-semibold'
                      : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {t('profile.categoryB', 'Dumbbells')} ({categoryCounts.dumbbell})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('gym_machine');
                    setSelectedExId('barbell_bench_press');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition tabular-nums ${
                    selectedCategory === 'gym_machine'
                      ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] dark:border dark:border-[#3B82F6]/35 shadow-xs font-semibold'
                      : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {t('profile.categoryC', 'Gym & Machines')} ({categoryCounts.gym_machine})
                </button>
              </div>
            </div>
          )}

          {/* Pilih Gerakan */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
              {t('capModal.selectExercise', 'Select Exercise Movement')}
            </label>
            {initialDefinition ? (
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                    {initialDefinition.name}
                  </span>
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {initialDefinition.targetMuscleGroup} • {initialDefinition.equipmentLabel}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                  {initialDefinition.categoryLabel.split('.')[0]}
                </span>
              </div>
            ) : (
              <select
                value={selectedExId}
                onChange={(e) => setSelectedExId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]"
              >
                {categoryExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.targetMuscleGroup})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Dedicated movement illustration at top of capability detail */}
          <ExerciseVisualMedia
            exercise={{
              id: activeDefinition?.id || selectedExId,
              canonicalId: activeDefinition?.id || selectedExId,
              name: activeDefinition?.name || initialData?.exerciseName,
              equipment: activeDefinition?.equipmentLabel,
              targetMuscle: activeDefinition?.targetMuscleGroup,
            }}
            variant="compact"
            headerAction={
              <button
                type="button"
                data-testid="lihat-panduan-btn"
                onClick={() =>
                  setGuideExercise({
                    id: activeDefinition?.id || selectedExId,
                    canonicalId: activeDefinition?.id || selectedExId,
                    name: activeDefinition?.name || initialData?.exerciseName || 'Exercise',
                    equipment: activeDefinition?.equipmentLabel,
                    targetMuscle: activeDefinition?.targetMuscleGroup,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-[#EAF1FB] text-[#2563EB] hover:bg-[#DBEAFE] text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Lihat Panduan</span>
              </button>
            }
          />

          {/* Bodyweight fields */}
          {isBodyweight ? (
            <div className="space-y-3 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61]">
              {/* Variasi Gerakan */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                  {t('capModal.variation', 'Movement Variation / Technique')}
                </label>
                {activeDefinition?.defaultVariations && activeDefinition.defaultVariations.length > 0 ? (
                  <select
                    value={movementVariation}
                    onChange={(e) => setMovementVariation(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]"
                  >
                    {activeDefinition.defaultVariations.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-[#F5F7FA] dark:bg-[#0B1426] text-[#687386] dark:text-[#B0C0D8]">
                    {activeDefinition?.name || 'Standard'}
                  </div>
                )}
              </div>

              {/* Reps or Duration */}
              {activeDefinition?.isTimeBased || selectedExId === 'plank' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    {t('capModal.durationSeconds', 'Duration Held (Seconds)')}
                  </label>
                  <input
                    type="number"
                    value={durationSec}
                    onChange={(e) => setDurationSec(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    placeholder={t('common.durationPlaceholder', 'Durasi (detik)')}
                  />
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                    {language === 'en' ? 'Straight back & braced core.' : 'Punggung lurus & core aktif.'}
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    {t('capModal.cleanReps', 'Clean Reps Achieved (Full ROM)')}
                  </label>
                  <input
                    type="number"
                    value={reps}
                    onChange={(e) => setReps(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    placeholder={t('common.repsPlaceholder', 'Jumlah repetisi')}
                  />
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                    {language === 'en' ? 'Clean full-ROM reps only.' : 'Hitung hanya repetisi penuh & bersih.'}
                  </span>
                </div>
              )}

              {/* Difficulty Flame Rating */}
              <div className="pt-2 border-t border-[#C8D3E2] dark:border-[#243B61]">
                <DifficultyFlameRating
                  value={difficultyRating}
                  onChange={(val) => setDifficultyRating(val as DifficultyRating)}
                />
              </div>
            </div>
          ) : (
            /* Resistance / Beban fields */
            <div className="space-y-3 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61]">
              {!isEditing && loadRecommendation && loadRecommendation.weightKg !== undefined && (
                <div className="p-3 rounded-xl bg-[#EAF1FB]/70 dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border border-[#BFDBFE] dark:border-[#3B82F6]/35 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      <div className="space-y-0.5 tabular-nums">
                        <span className="font-bold text-[#202938] dark:text-[#F8FAFC] block">
                          {language === 'en'
                            ? `Suggested Starting Target: ${loadRecommendation.weightKg} kg (${loadRecommendation.sets} × ${loadRecommendation.reps})`
                            : `Saran Beban Awal StartSehat: ${loadRecommendation.weightKg} kg (${loadRecommendation.sets} × ${loadRecommendation.reps})`}
                        </span>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-snug">
                          {loadRecommendation.rationale}
                        </p>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWeightKg(String(loadRecommendation.weightKg));
                      setResReps(String(loadRecommendation.reps));
                      setResSets(String(loadRecommendation.sets));
                      setLoadType(loadRecommendation.loadType);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] text-white text-xs font-bold transition cursor-pointer"
                  >
                    {language === 'en' ? 'Fill Suggested Starting Load' : 'Isi dengan Saran Awal'}
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-xs">
                {/* Beban kg */}
                <div>
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                    {t('capModal.weightKg', 'Working Load (kg)')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    placeholder={t('common.weightLoadPlaceholder', 'Beban kerja (kg)')}
                  />
                </div>

                {/* Jenis Beban */}
                <div>
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                    {t('capModal.loadType', 'Load Type')}
                  </label>
                  <select
                    value={loadType}
                    onChange={(e) => setLoadType(e.target.value as DumbbellLoadType)}
                    className="w-full px-3 py-2 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]"
                  >
                    <option value="per_dumbbell">{t('capModal.perDumbbell', 'Per Hand / Dumbbell (kg)')}</option>
                    <option value="total_both">{t('capRecord.totalBoth', 'Total Both Dumbbells (kg)')}</option>
                    <option value="barbell_total">{t('capModal.totalLoad', 'Total Barbell + Plates (kg)')}</option>
                    <option value="machine_stack">{t('capRecord.machineStack', 'Machine Pin / Stack (kg)')}</option>
                    <option value="cable_stack">{t('capRecord.cableStack', 'Cable Pulley Stack (kg)')}</option>
                    <option value="bodyweight_plus_assist">{t('capRecord.assistedWeight', 'Counterweight Assistance (kg)')}</option>
                  </select>
                </div>

                {/* Reps */}
                <div>
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                    {t('capRecord.repsPerSet', 'Clean Reps per Set')}
                  </label>
                  <input
                    type="number"
                    value={resReps}
                    onChange={(e) => setResReps(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    placeholder={t('common.repsPerSetPlaceholder', 'Repetisi per set')}
                  />
                </div>

                {/* Sets */}
                <div>
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                    {t('capRecord.setsCount', 'Sets Completed')}
                  </label>
                  <input
                    type="number"
                    value={resSets}
                    onChange={(e) => setResSets(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    placeholder={t('common.setsPlaceholder', 'Jumlah set')}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Catatan Tambahan & Tanggal */}
          <div className="space-y-3 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61]">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {t('capModal.notes', 'Personal Notes (Optional)')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('capRecord.notesPlaceholder', 'e.g., Solid form, 1-2 RIR achieved')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {t('capRecord.dateLabel', 'Measurement / Log Date')}
              </label>
              <input
                type="date"
                value={measuredDate}
                onChange={(e) => setMeasuredDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#C8D3E2] dark:border-[#243B61]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('capModal.saveBtn', 'Save Benchmark')}</span>
            </button>
          </div>
        </form>
      </div>

      <ExerciseGuideModal
        isOpen={Boolean(guideExercise)}
        onClose={() => setGuideExercise(null)}
        exercise={guideExercise}
      />
    </div>
  );
};
