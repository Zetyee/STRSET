import React, { useState, useMemo } from 'react';
import {
  UserProfile,
  ExercisePerformanceLog,
  WorkoutProgram,
  Exercise,
  DumbbellLoadType,
} from '../types';
import { StorageService, getLocalDateString } from '../services/storageService';
import {
  CapabilityMappingResult,
  classifyUnmappedExerciseReason,
  getEffectiveCapabilities,
  getLogLocalTimeLabel,
  getPerformanceLogsForExercise,
  getProgressiveOverloadCatalog,
  isPerformanceLogValidForRegistry,
  ProgressiveOverloadCatalogItem,
  resolveCapabilityMapping,
  resolveEffectiveCapabilityForExercise,
} from '../services/capabilitySyncService';
import {
  CapabilityCategory,
  CapabilityMeasurementMode,
  getCapabilityMeasurementMode,
} from '../data/capabilitiesRegistry';
import { saveUserProfileToFirestoreStrict } from '../services/firebase';
import { ProgressiveOverloadChart } from './ProgressiveOverloadChart';
import { ExerciseVisualMedia } from './ExerciseIllustration';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  TrendingUp,
  Dumbbell,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Sparkles,
  Scale,
  Info,
  Crown,
  Lock,
  Trash2,
  Search,
  Award,
} from 'lucide-react';

interface ProgressiveOverloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  activeProgram: WorkoutProgram;
  onUpdateUser: (updatedUser: UserProfile) => void;
  initialExerciseId?: string;
  onOpenUpgradeModal?: () => void;
}

export const ProgressiveOverloadModal: React.FC<ProgressiveOverloadModalProps> = ({
  isOpen,
  onClose,
  user,
  activeProgram,
  onUpdateUser,
  initialExerciseId,
  onOpenUpgradeModal,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [catalogFilter, setCatalogFilter] = useState<
    'all' | 'active_program' | 'matching_equipment' | CapabilityCategory
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Single Source of Truth catalog: integrates Registry (Bodyweight, Dumbbell, Gym/Machines), Day 1 Assessment, Active Program & Historical Logs
  const effectiveCapabilities = useMemo(() => getEffectiveCapabilities(user), [user]);
  const catalogItems: ProgressiveOverloadCatalogItem[] = useMemo(
    () => getProgressiveOverloadCatalog(user, activeProgram),
    [user, activeProgram]
  );

  const filteredCatalogItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (catalogFilter === 'active_program' && !item.inActiveProgram) return false;
      if (catalogFilter === 'matching_equipment' && !item.matchesUserEquipment) return false;
      if (
        catalogFilter !== 'all' &&
        catalogFilter !== 'active_program' &&
        catalogFilter !== 'matching_equipment' &&
        item.category !== catalogFilter
      ) {
        return false;
      }
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.targetMuscle.toLowerCase().includes(q) ||
          item.equipment.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalogItems, catalogFilter, searchQuery]);

  // Resolve initialExerciseId whether passed as a program slot ID or canonical capability ID
  const resolveInitialSelection = (targetId?: string): string => {
    if (!targetId) return catalogItems[0]?.id || '';
    const direct = catalogItems.find((it) => it.id === targetId);
    if (direct) return direct.id;
    const bySlot = catalogItems.find((it) => it.activeProgramExerciseIds.includes(targetId));
    if (bySlot) return bySlot.id;
    return catalogItems[0]?.id || '';
  };

  // Selected exercise for analysis
  const [selectedExId, setSelectedExId] = useState<string>(() =>
    resolveInitialSelection(initialExerciseId)
  );

  // Manual logging form toggle
  const [showLogForm, setShowLogForm] = useState(false);
  const [formWeightKg, setFormWeightKg] = useState<string>('');
  const [formReps, setFormReps] = useState<string>('8');
  const [formSets, setFormSets] = useState<string>('3');
  const [formRir, setFormRir] = useState<number>(2);
  const [formQuality, setFormQuality] = useState<'good' | 'fair' | 'struggling'>('good');
  const [formVariation, setFormVariation] = useState<string>('');
  const [formLoadType, setFormLoadType] = useState<DumbbellLoadType | ''>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSavingLog, setIsSavingLog] = useState<boolean>(false);
  const [deleteConfirmLog, setDeleteConfirmLog] = useState<ExercisePerformanceLog | null>(null);
  const [isDeletingLog, setIsDeletingLog] = useState<boolean>(false);

  const selectedCatalogItem = useMemo(
    () => catalogItems.find((e) => e.id === selectedExId) || catalogItems[0],
    [catalogItems, selectedExId]
  );

  const selectedCapabilityMapping: CapabilityMappingResult | null = useMemo(() => {
    if (!selectedCatalogItem) return null;
    if (selectedCatalogItem.definition) {
      return {
        definition: selectedCatalogItem.definition,
        capabilityExerciseId: selectedCatalogItem.definition.id,
        movementVariation: formVariation || selectedCatalogItem.definition.defaultVariations[0],
        loadType: (formLoadType || selectedCatalogItem.definition.defaultLoadType) as DumbbellLoadType | undefined,
      };
    }
    const numericWeight = formWeightKg.trim() ? parseFloat(formWeightKg) : selectedCatalogItem.defaultWeightKg;
    return resolveCapabilityMapping({
      exerciseId: selectedCatalogItem.id,
      exerciseName: selectedCatalogItem.name,
      equipment: selectedCatalogItem.equipment,
      weightKg: typeof numericWeight === 'number' && !Number.isNaN(numericWeight) ? numericWeight : undefined,
      loadType: formLoadType || undefined,
      movementVariation: formVariation || undefined,
    });
  }, [selectedCatalogItem, formWeightKg, formLoadType, formVariation]);

  const currentMeasurementMode: CapabilityMeasurementMode = useMemo(() => {
    if (selectedCatalogItem) return selectedCatalogItem.measurementMode;
    if (selectedCapabilityMapping) return getCapabilityMeasurementMode(selectedCapabilityMapping.definition);
    return 'load_reps';
  }, [selectedCatalogItem, selectedCapabilityMapping]);

  const resolvedEffectiveCapability = useMemo(() => {
    if (!selectedCatalogItem) return null;
    return resolveEffectiveCapabilityForExercise(
      {
        id: selectedCatalogItem.id,
        name: selectedCatalogItem.name,
        equipment: selectedCatalogItem.equipment,
      },
      user,
      effectiveCapabilities
    );
  }, [selectedCatalogItem, user, effectiveCapabilities]);

  // Keep selectedExId valid when catalog/initialExerciseId updates
  React.useEffect(() => {
    if (catalogItems.length > 0 && !catalogItems.some((e) => e.id === selectedExId)) {
      setSelectedExId(resolveInitialSelection(initialExerciseId));
    }
  }, [catalogItems, selectedExId, initialExerciseId]);

  React.useEffect(() => {
    if (initialExerciseId) {
      const resolved = resolveInitialSelection(initialExerciseId);
      if (resolved) setSelectedExId(resolved);
    }
  }, [initialExerciseId]);

  // Reset form defaults & variation cleanly when switching exercise
  React.useEffect(() => {
    if (!selectedCatalogItem) return;
    const baseMapping = selectedCatalogItem.definition
      ? {
          definition: selectedCatalogItem.definition,
          capabilityExerciseId: selectedCatalogItem.definition.id,
          movementVariation: selectedCatalogItem.definition.defaultVariations[0],
          loadType: selectedCatalogItem.definition.defaultLoadType,
        }
      : resolveCapabilityMapping({
          exerciseId: selectedCatalogItem.id,
          exerciseName: selectedCatalogItem.name,
          equipment: selectedCatalogItem.equipment,
          weightKg: selectedCatalogItem.defaultWeightKg,
        });

    setFormVariation(baseMapping?.movementVariation || '');
    setFormLoadType(baseMapping?.loadType || '');

    const mode = selectedCatalogItem.measurementMode;
    if (mode === 'duration') {
      const parsedSec = parseInt(selectedCatalogItem.defaultReps, 10);
      setFormReps(String(!isNaN(parsedSec) && parsedSec > 0 ? parsedSec : 30));
      setFormWeightKg('');
    } else {
      const parsedReps = parseInt(selectedCatalogItem.defaultReps, 10);
      setFormReps(String(!isNaN(parsedReps) && parsedReps > 0 ? parsedReps : 10));
      if (mode === 'load_reps' || mode === 'assisted_load_reps') {
        setFormWeightKg(
          selectedCatalogItem.defaultWeightKg && selectedCatalogItem.defaultWeightKg > 0
            ? String(selectedCatalogItem.defaultWeightKg)
            : ''
        );
      } else if (mode === 'bodyweight_optional_load') {
        setFormWeightKg(
          selectedCatalogItem.defaultWeightKg && selectedCatalogItem.defaultWeightKg > 0
            ? String(selectedCatalogItem.defaultWeightKg)
            : ''
        );
      } else {
        setFormWeightKg('');
      }
    }
    setFormSets(String(selectedCatalogItem.defaultSets || 3));
    setFormError(null);
    setDeleteConfirmLog(null);
  }, [selectedExId]);

  // Retrieve unified actual historical performance logs (merges canonical ID & all program slot IDs)
  const logsForSelectedEx: ExercisePerformanceLog[] = useMemo(() => {
    if (!selectedCatalogItem) return [];
    const { logs } = getPerformanceLogsForExercise(
      {
        id: selectedCatalogItem.id,
        name: selectedCatalogItem.name,
        equipment: selectedCatalogItem.equipment,
      },
      user
    );
    return logs;
  }, [user, selectedCatalogItem]);

  // Comparison metrics between the latest session and the previous session
  const latestLog = logsForSelectedEx[0];
  const previousLog = logsForSelectedEx[1];

  const hasPositiveWeightInLogs = useMemo(
    () => logsForSelectedEx.some((l) => typeof l.weightKg === 'number' && l.weightKg > 0),
    [logsForSelectedEx]
  );

  // Helper to get effective reps or duration seconds from a log
  const getLogPrimaryCount = (log: ExercisePerformanceLog): number => {
    if (currentMeasurementMode === 'duration') {
      return log.durationSeconds !== undefined ? log.durationSeconds : log.repsCompleted;
    }
    return log.repsCompleted;
  };

  // Helper to calculate estimated 1RM using Epley formula: weight * (1 + reps/30)
  const calcEst1RM = (weightKg: number | undefined, reps: number): number | null => {
    if (currentMeasurementMode !== 'load_reps') return null;
    const load = weightKg && weightKg > 0 ? weightKg : 0;
    if (load <= 0 || reps <= 0) return null;
    return parseFloat((load * (1 + reps / 30)).toFixed(1));
  };

  // Helper to calculate total volume load: sets * reps * load
  const calcVolumeLoad = (log: ExercisePerformanceLog): number => {
    const load = log.weightKg || 0;
    return Math.round(log.setsCompleted * log.repsCompleted * load);
  };

  const calcTotalRepsOrSec = (log: ExercisePerformanceLog): number => {
    return Math.round(log.setsCompleted * getLogPrimaryCount(log));
  };

  // Generate actionable, rule-based progressive overload recommendation based strictly on actual logs & measurement mode
  const progressionRecommendation = useMemo(() => {
    if (!latestLog) return null;

    const currentWeight = latestLog.weightKg || 0;
    const currentCount = getLogPrimaryCount(latestLog);
    const rir = latestLog.rirObserved !== undefined ? latestLog.rirObserved : 2;
    const quality = latestLog.formQuality;
    const exName = selectedCatalogItem?.name || (isEn ? 'this exercise' : 'gerakan ini');

    if (currentMeasurementMode === 'duration') {
      if (!previousLog) {
        return {
          status: 'baseline',
          title: isEn ? 'Duration Baseline Established' : 'Baseline Durasi Tercatat',
          suggestion: isEn
            ? `On your next session with ${exName}, aim to hold ${currentCount + 5} seconds per set with controlled breathing and clean posture.`
            : `Pada sesi berikutnya untuk ${exName}, targetkan menambah durasi menjadi ${currentCount + 5} detik per set dengan kontrol napas dan postur bersih.`,
          actionType: 'increase_duration',
        };
      }
      const prevSec = getLogPrimaryCount(previousLog);
      if (currentCount > prevSec && quality !== 'struggling') {
        return {
          status: 'increased_reps',
          title: isEn ? 'Duration Progression Achieved (+Seconds)!' : 'Peningkatan Durasi Berhasil!',
          suggestion: isEn
            ? `Hold duration increased from ${prevSec}s to ${currentCount}s. Once you reach your target hold time cleanly, add +1 working set or progress to a harder lever variation.`
            : `Durasi tahanan naik dari ${prevSec} dtk menjadi ${currentCount} dtk. Pertahankan konsistensi ini atau tambah +1 set / naikkan variasi lebih menantang.`,
          actionType: 'increase_duration',
        };
      }
      if (quality === 'struggling' || rir === 0) {
        return {
          status: 'fatigued',
          title: isEn ? 'Posture Stabilization Needed' : 'Stabilisasi Postur & Teknik Diperlukan',
          suggestion: isEn
            ? `Form felt demanding. Repeat ${currentCount}s per set next session and focus on strict core bracing rather than extending hold time.`
            : `Teknik terasa berat di sesi terakhir. Ulangi target ${currentCount} detik di sesi berikutnya sambil menjaga kualitas postur sebelum menambah durasi.`,
          actionType: 'stabilize',
        };
      }
      if (currentCount < prevSec) {
        return {
          status: 'decreased',
          title: isEn ? 'Temporary Endurance Dip' : 'Penurunan Daya Tahan Sementara',
          suggestion: isEn
            ? `Duration dipped from ${prevSec}s to ${currentCount}s. Ensure adequate core/muscle recovery and repeat ${currentCount}–${prevSec}s next session.`
            : `Durasi turun dari ${prevSec} dtk menjadi ${currentCount} dtk. Pastikan pemulihan cukup dan ulangi rentang ${currentCount}–${prevSec} detik pada sesi berikutnya.`,
          actionType: 'recovery',
        };
      }
      return {
        status: 'consistent',
        title: isEn ? 'Consistent Isometric / Endurance Output' : 'Performa Durasi Stabil',
        suggestion: isEn
          ? `Solid output at ${currentCount}s. Aim for +5 seconds next session to drive progressive endurance adaptation.`
          : `Performa stabil pada ${currentCount} detik. Targetkan +5 detik pada sesi berikutnya untuk memicu progresi daya tahan.`,
        actionType: 'increase_duration',
      };
    }

    if (currentMeasurementMode === 'assisted_load_reps') {
      if (!previousLog) {
        return {
          status: 'baseline',
          title: isEn ? 'Assisted Pull-Up Baseline Established' : 'Baseline Assisted Pull-Up Tercatat',
          suggestion: isEn
            ? `Aim to increase reps from ${currentCount} to ${currentCount + 1} with ${currentWeight} kg counterweight, or reduce assistance by 2.5–5 kg once reps reach 10–12.`
            : `Targetkan menambah repetisi ke ${currentCount + 1} reps pada counterweight ${currentWeight} kg, lalu kurangi beban bantuan 2.5–5 kg jika sudah mencapai 10–12 reps bersih.`,
          actionType: 'increase_reps',
        };
      }
      const prevAssist = previousLog.weightKg || 0;
      const prevReps = getLogPrimaryCount(previousLog);
      if (currentWeight < prevAssist && quality !== 'struggling') {
        return {
          status: 'increased_weight',
          title: isEn ? 'Progression Achieved (-Counterweight)!' : 'Progres Hebat (-Beban Bantuan)!',
          suggestion: isEn
            ? `You reduced assistance from ${prevAssist} kg down to ${currentWeight} kg! Consolidate at ${currentWeight} kg until you hit ${currentCount + 1}–${currentCount + 2} reps.`
            : `Anda berhasil mengurangi beban bantuan dari ${prevAssist} kg menjadi ${currentWeight} kg! Pertahankan level bantuan ini hingga mencapai ${currentCount + 1}–${currentCount + 2} repetisi bersih.`,
          actionType: 'consolidate',
        };
      }
      if (currentCount > prevReps && currentWeight <= prevAssist && quality !== 'struggling') {
        const nextAssist = Math.max(0, currentWeight - 5);
        return {
          status: 'increased_reps',
          title: isEn ? 'Rep Progression Achieved (+Reps)!' : 'Peningkatan Repetisi Berhasil!',
          suggestion: isEn
            ? `Reps rose from ${prevReps} to ${currentCount} at ${currentWeight} kg assist. You are ready to reduce assistance toward ${nextAssist} kg.`
            : `Repetisi naik dari ${prevReps} ke ${currentCount} pada bantuan ${currentWeight} kg. Anda siap menurunkan counterweight menuju ${nextAssist} kg.`,
          actionType: 'decrease_assist',
        };
      }
    }

    if (!previousLog) {
      return {
        status: 'baseline',
        title: isEn ? 'Baseline Session Established' : 'Sesi Baseline Tercatat',
        suggestion: isEn
          ? `On your next session with ${exName}, aim to achieve ${currentCount + 1} reps${currentWeight > 0 ? ` with ${currentWeight} kg` : ''}, maintaining clean form.`
          : `Pada sesi berikutnya untuk ${exName}, targetkan mencapai ${currentCount + 1} repetisi${currentWeight > 0 ? ` dengan beban ${currentWeight} kg` : ''} sambil menjaga tempo dan teknik bersih.`,
        actionType: 'increase_reps',
      };
    }

    const prevWeight = previousLog.weightKg || 0;
    const prevReps = getLogPrimaryCount(previousLog);

    // Case 1: Increased load successfully
    if (currentWeight > prevWeight && quality !== 'struggling') {
      return {
        status: 'increased_weight',
        title: isEn ? 'Progressive Overload Achieved (+Load)!' : 'Peningkatan Beban Berhasil!',
        suggestion: isEn
          ? `Great progress! You advanced load from ${prevWeight > 0 ? `${prevWeight} kg` : 'Bodyweight'} to ${currentWeight} kg. Consolidate this weight next session until you comfortably reach ${currentCount + 1}–${currentCount + 2} reps.`
          : `Progres hebat! Beban berhasil ditingkatkan dari ${prevWeight > 0 ? `${prevWeight} kg` : 'Bodyweight'} ke ${currentWeight} kg. Pertahankan beban ${currentWeight} kg ini di sesi berikutnya hingga mencapai ${currentCount + 1}–${currentCount + 2} repetisi dengan RIR 1-2.`,
        actionType: 'consolidate',
      };
    }

    // Case 2: Increased reps with same or higher load
    if (currentCount > prevReps && currentWeight >= prevWeight && quality !== 'struggling') {
      const suggestedWeight = currentWeight > 0 ? currentWeight + 2.5 : 0;
      const isPureBodyweight = currentMeasurementMode === 'reps' || (currentMeasurementMode === 'bodyweight_optional_load' && currentWeight === 0);
      return {
        status: 'increased_reps',
        title: isEn ? 'Volume Progression Achieved (+Reps)!' : 'Peningkatan Repetisi Berhasil!',
        suggestion: isEn
          ? !isPureBodyweight && currentWeight > 0
            ? `You completed ${currentCount} reps (up from ${prevReps} reps). You are now ready to increase load to ${suggestedWeight} kg (microloading) or add 1 additional working set.`
            : `You completed ${currentCount} reps (up from ${prevReps} reps). Next step: add +1 working set${currentMeasurementMode === 'bodyweight_optional_load' ? ', add light external load,' : ''} or switch to a harder movement variation.`
          : !isPureBodyweight && currentWeight > 0
          ? `Anda berhasil menyelesaikan ${currentCount} repetisi (naik dari ${prevReps} repetisi). Anda kini siap mencoba kenaikan beban bertahap menjadi ${suggestedWeight} kg atau menambah 1 set kerja.`
          : `Anda berhasil menyelesaikan ${currentCount} repetisi (naik dari ${prevReps} repetisi). Langkah berikutnya: tambah 1 set kerja${currentMeasurementMode === 'bodyweight_optional_load' ? ', tambahkan beban ringan,' : ''} atau pilih variasi gerakan yang lebih menantang.`,
        actionType: !isPureBodyweight && currentWeight > 0 ? 'increase_load' : 'increase_sets',
      };
    }

    // Case 3: Form struggling or severe fatigue
    if (quality === 'struggling' || rir === 0) {
      return {
        status: 'fatigued',
        title: isEn ? 'Load Ceiling / Form Stabilization Needed' : 'Stabilisasi Beban & Teknik Diperlukan',
        suggestion: isEn
          ? `Form was marked as struggling (RIR 0). Do not raise intensity next session. Focus on 2–3 second eccentric tempo${currentWeight > 0 ? ` with ${currentWeight} kg` : ''} to build joint stability.`
          : `Kualitas form terindikasi berat / RIR 0. Jangan menaikkan intensitas pada sesi berikutnya. Fokus pada kontrol tempo negatif 2–3 detik${currentWeight > 0 ? ` pada beban ${currentWeight} kg` : ''} demi keselamatan sendi.`,
        actionType: 'stabilize',
      };
    }

    // Case 4: Performance drop / lower reps
    if (currentCount < prevReps && currentWeight <= prevWeight) {
      return {
        status: 'decreased',
        title: isEn ? 'Temporary Performance Dip' : 'Penurunan Performa Sementara',
        suggestion: isEn
          ? `Reps dropped from ${prevReps} to ${currentCount}. This often indicates accumulated fatigue or insufficient sleep/nutrition. Maintain your current target and prioritize recovery.`
          : `Repetisi turun dari ${prevReps} ke ${currentCount}. Ini indikasi umum kelelahan otot atau kurang istirahat/asupan. Pertahankan target saat ini di sesi berikutnya setelah pemulihan cukup.`,
        actionType: 'recovery',
      };
    }

    // Default consistent performance
    return {
      status: 'consistent',
      title: isEn ? 'Consistent Output' : 'Performa Stabil',
      suggestion: isEn
        ? `Output is solid and consistent. Push for +1 clean rep on your first set next session to trigger progressive overload.`
        : `Performa stabil dan konsisten. Pada set pertama sesi berikutnya, cobalah menambah +1 repetisi bersih untuk memicu progressive overload.`,
      actionType: 'increase_reps',
    };
  }, [latestLog, previousLog, selectedCatalogItem, currentMeasurementMode, isEn]);

  if (!isOpen) return null;

  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremiumActive = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;

  if (!isPremiumActive) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 dark:bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#E6C775]/60 dark:border-[#F5C451]/35 rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-auto p-6 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/30 text-[#B8820D] dark:text-[#F5C451] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B8820D] dark:text-[#F5C451] inline-flex items-center gap-1.5 font-sport">
              <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
              <span>StartSehat PREMIUM</span>
            </span>
            <h2 className="text-xl font-black text-[#0F172A] dark:text-white tracking-tight">
              Progressive Overload Tracking
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#B0C0D8] leading-relaxed max-w-md mx-auto">
              {isPremiumPaused
                ? isEn
                  ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable the toggle in Profile → Data & Capabilities to unlock this feature.'
                  : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Aktifkan kembali tombol akses di Profil → Data & Kemampuan untuk membuka fitur ini.'
                : isEn
                ? 'Exclusive StartSehat Premium feature. Compare actual loads across sessions, track work volume, calculate estimated 1RM, and receive guided weight/rep progression targets.'
                : 'Fitur eksklusif StartSehat Premium. Bandingkan beban aktual antar sesi, pantau volume kerja dan kalkulasi estimasi 1RM, serta dapatkan rekomendasi target peningkatan beban/repetisi secara terarah.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 text-left space-y-2 text-xs">
            <span className="font-bold text-[#92600A] dark:text-[#F5C451] block">
              {isEn ? 'Progressive Overload Tracking Benefits:' : 'Keuntungan Progressive Overload Tracking:'}
            </span>
            <ul className="space-y-1 text-xs text-[#475569] dark:text-[#CBD5E1] pl-4 list-disc">
              <li>{isEn ? 'Record and compare actual weights (kg), sets, and completed reps.' : 'Pencatatan dan perbandingan beban (kg), set, serta repetisi riil.'}</li>
              <li>{isEn ? 'Automatic 1RM estimation calculation using the Epley formula.' : 'Kalkulasi estimasi 1RM otomatis menggunakan formula Epley.'}</li>
              <li>{isEn ? 'Target weight or rep progression recommendations tailored to RPE/RIR thresholds.' : 'Rekomendasi penambahan beban atau repetisi sesuai ambang RPE/RIR.'}</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-slate-600 dark:text-[#E2EAF6] hover:bg-slate-100 dark:hover:bg-[#1B2D52] transition cursor-pointer"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenUpgradeModal) onOpenUpgradeModal();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition"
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
        </div>
      </div>
    );
  }



  // Handle manual set logging with canonical Registry mapping, strict validation & anti-double-submit guard
  const handleSavePerformanceLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingLog) return;
    setFormError(null);

    const reps = parseInt(formReps, 10);
    const sets = parseInt(formSets, 10);
    const supportsWeightInput =
      currentMeasurementMode === 'load_reps' ||
      currentMeasurementMode === 'assisted_load_reps' ||
      currentMeasurementMode === 'bodyweight_optional_load';
    const rawWeight = supportsWeightInput && formWeightKg.trim() ? parseFloat(formWeightKg) : undefined;
    const weight =
      currentMeasurementMode === 'bodyweight_optional_load' && (rawWeight === undefined || rawWeight === 0)
        ? undefined
        : rawWeight;

    if (isNaN(reps) || reps <= 0) {
      setFormError(
        currentMeasurementMode === 'duration'
          ? isEn
            ? 'Please enter valid duration seconds (greater than 0).'
            : 'Masukkan durasi detik yang valid (> 0).'
          : isEn
          ? 'Please enter valid reps (greater than 0).'
          : 'Masukkan jumlah repetisi yang valid (> 0).'
      );
      return;
    }
    if (isNaN(sets) || sets <= 0) {
      setFormError(isEn ? 'Please enter valid sets (greater than 0).' : 'Masukkan jumlah set yang valid (> 0).');
      return;
    }
    if (rawWeight !== undefined && (isNaN(rawWeight) || rawWeight < 0)) {
      setFormError(isEn ? 'Weight cannot be negative.' : 'Beban tidak boleh negatif.');
      return;
    }

    const mapping = selectedCatalogItem
      ? resolveCapabilityMapping({
          exerciseId: selectedCatalogItem.id,
          exerciseName: selectedCatalogItem.name,
          equipment: selectedCatalogItem.equipment,
          weightKg: weight,
          loadType: formLoadType || undefined,
          movementVariation: formVariation || undefined,
          capabilityExerciseId: selectedCatalogItem.definition?.id,
        })
      : null;

    if (
      (currentMeasurementMode === 'load_reps' || currentMeasurementMode === 'assisted_load_reps') &&
      (weight === undefined || weight <= 0)
    ) {
      setFormError(
        currentMeasurementMode === 'assisted_load_reps'
          ? isEn
            ? 'Please enter the counterweight assistance load (> 0 kg).'
            : 'Masukkan beban counterweight bantuan (> 0 kg).'
          : isEn
          ? `Please enter a valid load (> 0 kg) for "${selectedCatalogItem?.name || 'this exercise'}".`
          : `Masukkan beban kerja yang valid (> 0 kg) untuk "${selectedCatalogItem?.name || 'gerakan ini'}".`
      );
      return;
    }

    setIsSavingLog(true);
    try {
      const nowIso = new Date().toISOString();
      const isTimeBased = currentMeasurementMode === 'duration';
      const uniqueSuffix = Math.random().toString(36).slice(2, 7);
      const auditReason = mapping
        ? undefined
        : classifyUnmappedExerciseReason(selectedCatalogItem?.name);

      const resolvedLoadType =
        currentMeasurementMode === 'reps' || currentMeasurementMode === 'duration'
          ? ('bodyweight' as DumbbellLoadType)
          : currentMeasurementMode === 'bodyweight_optional_load' && !weight
          ? ('bodyweight' as DumbbellLoadType)
          : ((formLoadType || mapping?.loadType) as DumbbellLoadType | undefined);

      const newLog: ExercisePerformanceLog = {
        id: `log_${Date.now()}_${uniqueSuffix}`,
        exerciseId: selectedCatalogItem?.id || selectedExId,
        userId: user.id,
        exerciseName: selectedCatalogItem?.name,
        capabilityExerciseId: mapping?.capabilityExerciseId,
        movementVariation: formVariation.trim() || mapping?.movementVariation,
        loadType: resolvedLoadType,
        durationSeconds: isTimeBased ? reps : undefined,
        date: getLocalDateString(),
        recordedAt: nowIso,
        weightKg: weight,
        repsCompleted: reps,
        setsCompleted: sets,
        rirObserved: formRir,
        formQuality,
        notes: formNotes.trim() || undefined,
        source: 'progressive_overload_modal',
        isValidated: true,
        programId: activeProgram.id,
        capabilitySyncStatus: mapping ? 'mapped' : 'audit_required',
        ...(auditReason ? { capabilityAuditReason: auditReason } : {}),
      };

      const updatedUser = StorageService.recordExercisePerformance(newLog);
      if (updatedUser) {
        onUpdateUser(updatedUser);
        setShowLogForm(false);
        setFormNotes('');

        const willSyncToRegistry = Boolean(
          mapping && isPerformanceLogValidForRegistry(newLog, mapping.definition, user.id)
        );
        setStatusBanner({
          type: 'success',
          text: willSyncToRegistry
            ? isEn
              ? `Set logged & "${mapping!.definition.name}" synced to Exercise Capability Registry!`
              : `Performa set dicatat & "${mapping!.definition.name}" otomatis diperbarui di Exercise Capability Registry!`
            : isEn
            ? 'Set performance logged successfully!'
            : 'Performa set berhasil dicatat!',
        });
        setTimeout(() => setStatusBanner(null), 4500);
      } else {
        setFormError(isEn ? 'Failed to save log.' : 'Gagal menyimpan catatan performa.');
      }
    } finally {
      setIsSavingLog(false);
    }
  };

  // Handle verified deletion of a single Progressive Overload performance log
  const handleConfirmDeleteLog = async () => {
    if (!deleteConfirmLog || isDeletingLog) return;

    if (deleteConfirmLog.userId && deleteConfirmLog.userId !== user.id) {
      setStatusBanner({
        type: 'error',
        text: isEn
          ? 'You can only delete your own workout logs.'
          : 'Anda hanya dapat menghapus catatan latihan milik Anda sendiri.',
      });
      setDeleteConfirmLog(null);
      return;
    }

    setIsDeletingLog(true);
    const previousUserSnapshot: UserProfile = JSON.parse(JSON.stringify(user));

    try {
      const outcome = StorageService.deleteExercisePerformanceLog(selectedExId, deleteConfirmLog.id);
      if (!outcome.deleted || !outcome.user) {
        setStatusBanner({
          type: 'error',
          text: outcome.error || (isEn ? 'Failed to delete workout log.' : 'Gagal menghapus catatan latihan.'),
        });
        setDeleteConfirmLog(null);
        return;
      }

      // Persist immediately to Firestore for authenticated accounts so server & other devices reflect deletion
      const isFirestoreUser = !outcome.user.isGuest && !outcome.user.id.startsWith('demo-');
      if (isFirestoreUser) {
        try {
          await saveUserProfileToFirestoreStrict(outcome.user);
        } catch (firestoreErr) {
          console.error('[ProgressiveOverloadModal] Firestore delete sync failed:', firestoreErr);
          // Rollback local state so UI, localStorage, and Firestore never diverge on failure
          StorageService.saveCurrentUser(previousUserSnapshot);
          onUpdateUser(previousUserSnapshot);
          setStatusBanner({
            type: 'error',
            text: isEn
              ? 'Failed to delete log from Firebase/Firestore. Please check your connection or permissions and try again.'
              : 'Gagal menghapus catatan dari Firebase/Firestore. Periksa koneksi atau izin akses akun lalu coba lagi.',
          });
          setDeleteConfirmLog(null);
          return;
        }
      }

      onUpdateUser(outcome.user);
      setDeleteConfirmLog(null);
      setStatusBanner({
        type: 'success',
        text: outcome.restoredFromBaseline
          ? isEn
            ? 'Log deleted from history & Firestore. Exercise Capability Registry reverted to Day 1 initial assessment baseline.'
            : 'Catatan berhasil dihapus dari riwayat & Firestore. Exercise Capability Registry dikembalikan ke baseline assessment awal.'
          : isEn
          ? 'Log deleted from history & Firestore. Metrics, chart, and Exercise Capability Registry recalculated automatically.'
          : 'Catatan berhasil dihapus dari riwayat & Firestore. Grafik, metrik, dan Exercise Capability Registry diperbarui otomatis.',
      });
      setTimeout(() => setStatusBanner(null), 5000);
    } finally {
      setIsDeletingLog(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#111D35] border border-slate-200 dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-[#1E2F50] dark:bg-[#0B1426]/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-[#F8FAFC] tracking-tight leading-snug truncate">
                {isEn ? 'Progressive Overload Tracking' : 'Pelacakan Progressive Overload'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8FA2BE] truncate">
                {isEn ? 'Track working weights, reps, RIR & progression curves' : 'Pantau beban kerja, repetisi, RIR & kurva progres latihan'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 text-slate-400 dark:text-[#8FA2BE] hover:text-slate-600 dark:hover:text-[#F8FAFC] rounded-xl bg-slate-50 dark:bg-[#152340] dark:border dark:border-[#24385E] hover:bg-slate-100 dark:hover:bg-[#1B2D52] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Exercise Selector & Single Source of Truth Catalog Filters */}
        <div className="p-4 sm:px-6 bg-slate-50 dark:bg-[#0B1426]/70 border-b border-slate-200 dark:border-[#1E2F50] space-y-3">
          {/* Category Filter Pills & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isEn ? `All (${catalogItems.length})` : `Semua (${catalogItems.length})` },
                  { id: 'matching_equipment', label: isEn ? 'My Equipment' : 'Alat Saya' },
                  { id: 'active_program', label: isEn ? 'Active Program' : 'Program Aktif' },
                  { id: 'bodyweight', label: 'Bodyweight' },
                  { id: 'dumbbell', label: 'Dumbbell & KB' },
                  { id: 'gym_machine', label: isEn ? 'Gym & Machines' : 'Gym & Mesin' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatalogFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    catalogFilter === tab.id
                      ? 'bg-[#2563EB] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] border-[#2563EB] dark:border-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#152340] border-slate-200 dark:border-[#24385E] text-slate-600 dark:text-[#B0C0D8] hover:bg-slate-100 dark:hover:bg-[#1B2D52]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-56">
              <Search className="w-4 h-4 text-slate-400 dark:text-[#8FA2BE] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search Push-Up, Squat, DB...' : 'Cari Push-Up, Pull-Up, Squat...'}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#24385E] bg-white dark:bg-[#081020] text-slate-800 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] mb-1">
                {isEn ? 'Select Exercise (All Catalog & Active Program)' : 'Pilih Gerakan (Katalog Terpadu, Day 1 & Program)'}
              </label>
              <select
                value={selectedCatalogItem?.id || selectedExId}
                onChange={(e) => setSelectedExId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {filteredCatalogItems.length === 0 ? (
                  <option value={selectedCatalogItem?.id || ''}>
                    {selectedCatalogItem
                      ? `${selectedCatalogItem.name} (${selectedCatalogItem.targetMuscle})`
                      : isEn
                      ? 'No matching exercise found'
                      : 'Tidak ada gerakan yang cocok'}
                  </option>
                ) : (
                  <>
                    {selectedCatalogItem &&
                      !filteredCatalogItems.some((it) => it.id === selectedCatalogItem.id) && (
                        <option value={selectedCatalogItem.id}>
                          ★ {selectedCatalogItem.name} ({selectedCatalogItem.targetMuscle})
                        </option>
                      )}
                    {filteredCatalogItems.map((ex) => {
                      const tagParts: string[] = [];
                      if (ex.inActiveProgram) tagParts.push(isEn ? 'Program' : 'Program');
                      if (ex.matchesUserEquipment && !ex.inActiveProgram) {
                        tagParts.push(isEn ? 'My Gear' : 'Alat Saya');
                      } else if (!ex.matchesUserEquipment && ex.hasLogs) {
                        tagParts.push(isEn ? 'Past Gear Log' : 'Riwayat');
                      }
                      if (ex.hasDay1Baseline) tagParts.push('Day 1');
                      if (ex.logsCount > 0) tagParts.push(`${ex.logsCount} sesi`);
                      const tagSuffix = tagParts.length > 0 ? ` [${tagParts.join(' · ')}]` : '';
                      return (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.targetMuscle}){tagSuffix}
                        </option>
                      );
                    })}
                  </>
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowLogForm((prev) => !prev)}
              className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showLogForm ? (isEn ? 'Close Form' : 'Tutup Form') : (isEn ? 'Log New Set' : 'Catat Set Baru')}</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 text-slate-700 dark:text-[#CBD5E1] text-sm">
          {statusBanner && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                statusBanner.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {statusBanner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                )}
                <span>{statusBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Dedicated movement illustration at top of performance info (Dumbbell Chest Press only) */}
          {selectedCatalogItem && (
            <ExerciseVisualMedia
              exercise={{
                id: selectedCatalogItem.id,
                canonicalId:
                  selectedCatalogItem.definition?.id ||
                  selectedCapabilityMapping?.capabilityExerciseId,
                capabilityExerciseId: selectedCapabilityMapping?.capabilityExerciseId,
                name: selectedCatalogItem.name,
                equipment: selectedCatalogItem.equipment,
              }}
              variant="standard"
            />
          )}

          {/* Capability Registry & Day 1 Baseline Context Strip */}
          {selectedCatalogItem && (resolvedEffectiveCapability || selectedCatalogItem.hasDay1Baseline) && (
            <div className="pb-3.5 border-b border-slate-200 dark:border-[#1E2F50] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <Award className="w-4 h-4 text-[#F5C451] shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {isEn ? 'Exercise Capability Registry' : 'Exercise Capability Registry'}
                    </span>
                    <span className="text-slate-300 dark:text-[#24385E]">·</span>
                    <span className="text-xs font-semibold text-amber-600 dark:text-[#F5C451]">
                      {resolvedEffectiveCapability?.source === 'progressive_overload'
                        ? isEn
                          ? 'Synced from PO'
                          : 'Tersinkron PO'
                        : resolvedEffectiveCapability?.source === 'manual_capability'
                        ? isEn
                          ? 'Manual Profile'
                          : 'Update Manual'
                        : isEn
                        ? 'Day 1 Assessment Baseline'
                        : 'Baseline Assessment Day 1'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#B0C0D8] tabular-nums">
                    {resolvedEffectiveCapability?.kind === 'bodyweight' && resolvedEffectiveCapability.bodyweight ? (
                      <>
                        {isEn ? 'Current capability:' : 'Kemampuan terkini:'}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {resolvedEffectiveCapability.bodyweight.record.durationSeconds !== undefined
                            ? `${resolvedEffectiveCapability.bodyweight.record.durationSeconds} ${isEn ? 'sec' : 'detik'}`
                            : `${resolvedEffectiveCapability.bodyweight.record.reps ?? 0} reps`}
                          {resolvedEffectiveCapability.bodyweight.record.workingWeightKg
                            ? ` (+${resolvedEffectiveCapability.bodyweight.record.workingWeightKg} kg)`
                            : ''}
                        </strong>
                        {resolvedEffectiveCapability.bodyweight.baseline && (
                          <span className="ml-2 text-slate-500 dark:text-[#8FA2BE]">
                            · Day 1:{' '}
                            {resolvedEffectiveCapability.bodyweight.baseline.durationSeconds !== undefined
                              ? `${resolvedEffectiveCapability.bodyweight.baseline.durationSeconds} ${isEn ? 'sec' : 'dtk'}`
                              : `${resolvedEffectiveCapability.bodyweight.baseline.reps ?? 0} reps`}
                          </span>
                        )}
                      </>
                    ) : resolvedEffectiveCapability?.kind === 'resistance' && resolvedEffectiveCapability.resistance ? (
                      <>
                        {isEn ? 'Current capability:' : 'Kemampuan terkini:'}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {resolvedEffectiveCapability.resistance.record.weightKg} kg ×{' '}
                          {resolvedEffectiveCapability.resistance.record.reps} reps (
                          {resolvedEffectiveCapability.resistance.record.sets} set)
                        </strong>
                        {resolvedEffectiveCapability.resistance.baseline && (
                          <span className="ml-2 text-slate-500 dark:text-[#8FA2BE]">
                            · Day 1: {resolvedEffectiveCapability.resistance.baseline.weightKg} kg ×{' '}
                            {resolvedEffectiveCapability.resistance.baseline.reps} reps
                          </span>
                        )}
                      </>
                    ) : null}
                  </p>
                </div>
              </div>
              {logsForSelectedEx.length === 0 && (
                <span className="text-xs text-slate-500 dark:text-[#8FA2BE] shrink-0">
                  {isEn
                    ? 'Day 1 baseline does not create PO history'
                    : 'Day 1 bukan sesi PO palsu'}
                </span>
              )}
            </div>
          )}

          {/* Manual Set Logging Form */}
          {showLogForm && (
            <form onSubmit={handleSavePerformanceLog} className="p-4 sm:p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {isEn ? 'Record Performance Set' : 'Catat Performa Set Aktual'}
                </span>
                <span className="text-xs text-slate-500 dark:text-[#8FA2BE] font-medium">{selectedCatalogItem?.name}</span>
              </div>

              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {selectedCapabilityMapping ? (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    {isEn
                      ? `Automatically syncs latest validated session to Registry: "${selectedCapabilityMapping.definition.name}".`
                      : `Otomatis memperbarui Exercise Capability Registry: "${selectedCapabilityMapping.definition.name}" (baseline Day 1 & seluruh riwayat tetap terjaga).`}
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                  <Info className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>
                    {isEn
                      ? 'Movement unavailable in the 65 official capability catalog.'
                      : 'Gerakan belum tersedia pada katalog resmi 65 gerakan.'}
                  </span>
                </div>
              )}

              <div
                className={`grid gap-3 ${
                  currentMeasurementMode === 'reps' || currentMeasurementMode === 'duration'
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {(currentMeasurementMode === 'load_reps' ||
                  currentMeasurementMode === 'assisted_load_reps' ||
                  currentMeasurementMode === 'bodyweight_optional_load') && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                      {currentMeasurementMode === 'assisted_load_reps'
                        ? isEn
                          ? 'Assistance (Kg)'
                          : 'Bantuan Counterweight (Kg)'
                        : currentMeasurementMode === 'bodyweight_optional_load'
                        ? isEn
                          ? 'Added Load (Kg, Opt.)'
                          : 'Beban Tambahan (Kg, Opsional)'
                        : isEn
                        ? 'Load (Kg)'
                        : 'Beban (Kg)'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder={
                        currentMeasurementMode === 'bodyweight_optional_load'
                          ? '0 (Bodyweight)'
                          : currentMeasurementMode === 'assisted_load_reps'
                          ? '15'
                          : '10'
                      }
                      value={formWeightKg}
                      onChange={(e) => setFormWeightKg(e.target.value)}
                      required={
                        currentMeasurementMode === 'load_reps' ||
                        currentMeasurementMode === 'assisted_load_reps'
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-sm font-semibold tabular-nums"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                    {currentMeasurementMode === 'duration'
                      ? isEn
                        ? 'Duration (Sec)'
                        : 'Durasi (Detik)'
                      : isEn
                      ? 'Reps Done'
                      : 'Repetisi'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formReps}
                    onChange={(e) => setFormReps(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-sm font-semibold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                    {isEn ? 'Sets Done' : 'Jumlah Set'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formSets}
                    onChange={(e) => setFormSets(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-sm font-semibold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                    RIR (Reps in Reserve)
                  </label>
                  <select
                    value={formRir}
                    onChange={(e) => setFormRir(parseInt(e.target.value, 10))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-sm font-semibold"
                  >
                    <option value={0}>0 (Gagal / Maksimal)</option>
                    <option value={1}>1 Repetisi Tersisa</option>
                    <option value={2}>2 Repetisi Tersisa</option>
                    <option value={3}>3 Repetisi Tersisa</option>
                    <option value={4}>4+ Repetisi Tersisa</option>
                  </select>
                </div>
              </div>

              {selectedCapabilityMapping &&
                (selectedCapabilityMapping.definition.defaultVariations.length > 0 ||
                  (selectedCapabilityMapping.definition.supportedLoadTypes &&
                    selectedCapabilityMapping.definition.supportedLoadTypes.length > 0 &&
                    (currentMeasurementMode === 'load_reps' ||
                      currentMeasurementMode === 'assisted_load_reps' ||
                      (currentMeasurementMode === 'bodyweight_optional_load' &&
                        parseFloat(formWeightKg || '0') > 0)))) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedCapabilityMapping.definition.defaultVariations.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                          {isEn ? 'Movement Variation' : 'Variasi Gerakan'}
                        </label>
                        <select
                          value={formVariation}
                          onChange={(e) => setFormVariation(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-xs font-semibold"
                        >
                          {selectedCapabilityMapping.definition.defaultVariations.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {selectedCapabilityMapping.definition.supportedLoadTypes &&
                      selectedCapabilityMapping.definition.supportedLoadTypes.length > 0 &&
                      (currentMeasurementMode === 'load_reps' ||
                        currentMeasurementMode === 'assisted_load_reps' ||
                        (currentMeasurementMode === 'bodyweight_optional_load' &&
                          parseFloat(formWeightKg || '0') > 0)) && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                            {isEn ? 'Load Unit Convention' : 'Satuan Beban'}
                          </label>
                          <select
                            value={formLoadType}
                            onChange={(e) => setFormLoadType(e.target.value as DumbbellLoadType)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-xs font-semibold"
                          >
                            {selectedCapabilityMapping.definition.supportedLoadTypes.map((lt) => (
                              <option key={lt.value} value={lt.value}>
                                {lt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                  </div>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                    {isEn ? 'Form & Execution Quality' : 'Kualitas Teknik / Form'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['good', 'fair', 'struggling'] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setFormQuality(q)}
                        className={`min-h-[42px] py-2 px-2 text-xs font-bold rounded-lg border text-center uppercase tracking-wider transition-all ${
                          formQuality === q
                            ? q === 'good'
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : q === 'fair'
                              ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-300'
                            : 'border-slate-200 dark:border-[#24385E] text-slate-500 dark:text-[#8FA2BE] dark:hover:bg-[#152340]'
                        }`}
                      >
                        {q === 'good' ? (isEn ? 'Clean' : 'Bersih') : q === 'fair' ? (isEn ? 'Fair' : 'Cukup') : (isEn ? 'Shaky' : 'Goyah')}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mb-1.5">
                    {isEn ? 'Notes (Optional)' : 'Catatan (Opsional)'}
                  </label>
                  <input
                    type="text"
                    placeholder={isEn ? 'e.g., Neutral grip, 3-1-1 tempo' : 'Contoh: Pegangan netral, tempo 3-1-1'}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] dark:text-[#F8FAFC] text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogForm(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-[#24385E] text-slate-600 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#152340]"
                >
                  {isEn ? 'Cancel' : 'Batal'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingLog}
                  className="min-h-[44px] px-5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 dark:text-[#081020] uppercase tracking-wider shadow-sm"
                >
                  {isSavingLog
                    ? isEn
                      ? 'Saving...'
                      : 'Menyimpan...'
                    : isEn
                    ? 'Save Log'
                    : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          )}

          {/* State 1: Zero logs recorded yet */}
          {logsForSelectedEx.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-4 border-t border-slate-200 dark:border-[#1E2F50]">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                <Dumbbell className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {isEn ? 'No Workout History for This Exercise Yet' : 'Belum Ada Riwayat Latihan untuk Gerakan Ini'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#8FA2BE] leading-relaxed">
                  {isEn
                    ? 'Progress and comparative metrics will appear once you record your first real sets. Complete a workout session in the Workout Player or click "Log New Set" above to record your baseline.'
                    : 'Data progres dan perbandingan sesi akan otomatis tampil setelah Anda mencatat sesi nyata pertama. Lakukan latihan di Workout Player atau klik "Catat Set Baru" di atas untuk menetapkan baseline Anda.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Dynamic Recommendation Strip based strictly on actual logs */}
              {progressionRecommendation && (
                <div className="p-4 rounded-xl bg-amber-500/5 border-t border-amber-500/20 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-semibold">
                      {isEn ? 'Progressive Overload Recommendation' : 'Rekomendasi Progresif Sesi Berikutnya'}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {progressionRecommendation.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                    {progressionRecommendation.suggestion}
                  </p>
                </div>
              )}

              {/* Comparative Analysis: Latest Session vs Previous Session */}
              {latestLog && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE]">
                    {isEn ? 'Session Performance Comparison' : 'Perbandingan Performa Sesi'}
                  </h3>
                  <div className="border-y border-slate-200 dark:border-[#1E2F50] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#1E2F50]">
                    {/* Metric 1: Weight / Sets / Mode-aware primary anchor */}
                    {currentMeasurementMode === 'reps' || currentMeasurementMode === 'duration' ? (
                      <div className="p-4 space-y-1">
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] block">
                          {isEn ? 'Working Sets' : 'Jumlah Set'}
                        </span>
                        <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {latestLog.setsCompleted} set
                        </div>
                        {previousLog && (
                          <div className="text-xs text-slate-500 dark:text-[#8FA2BE] tabular-nums">
                            {isEn ? 'Prev:' : 'Sesi lalu:'} {previousLog.setsCompleted} set
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 space-y-1">
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] block">
                          {currentMeasurementMode === 'assisted_load_reps'
                            ? isEn
                              ? 'Counterweight Assist'
                              : 'Bantuan Counterweight'
                            : currentMeasurementMode === 'bodyweight_optional_load'
                            ? isEn
                              ? 'Load Mode'
                              : 'Beban Tambahan'
                            : isEn
                            ? 'Working Weight'
                            : 'Beban Kerja'}
                        </span>
                        <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {latestLog.weightKg && latestLog.weightKg > 0
                            ? currentMeasurementMode === 'assisted_load_reps'
                              ? `${latestLog.weightKg} kg (bantuan)`
                              : `${latestLog.weightKg} kg`
                            : 'Bodyweight'}
                        </div>
                        {previousLog && (
                          <div className="text-xs flex items-center gap-1.5 font-semibold tabular-nums">
                            <span className="text-slate-500 dark:text-[#8FA2BE] font-normal">
                              {isEn ? 'Prev:' : 'Sesi lalu:'} {previousLog.weightKg ? `${previousLog.weightKg} kg` : 'BW'}
                            </span>
                            {(latestLog.weightKg || 0) !== (previousLog.weightKg || 0) && (
                              <span
                                className={
                                  currentMeasurementMode === 'assisted_load_reps'
                                    ? (latestLog.weightKg || 0) < (previousLog.weightKg || 0)
                                      ? 'text-emerald-500 inline-flex items-center'
                                      : 'text-amber-500 inline-flex items-center'
                                    : (latestLog.weightKg || 0) > (previousLog.weightKg || 0)
                                    ? 'text-emerald-500 inline-flex items-center'
                                    : 'text-rose-500 inline-flex items-center'
                                }
                              >
                                {(latestLog.weightKg || 0) > (previousLog.weightKg || 0)
                                  ? `+${(latestLog.weightKg || 0) - (previousLog.weightKg || 0)} kg`
                                  : `${(latestLog.weightKg || 0) - (previousLog.weightKg || 0)} kg`}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Metric 2: Repetitions or Duration */}
                    <div className="p-4 space-y-1">
                      <span className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] block">
                        {currentMeasurementMode === 'duration'
                          ? isEn
                            ? 'Duration'
                            : 'Durasi'
                          : isEn
                          ? 'Repetitions'
                          : 'Repetisi'}
                      </span>
                      <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {getLogPrimaryCount(latestLog)}{' '}
                        {currentMeasurementMode === 'duration'
                          ? isEn
                            ? 'sec'
                            : 'detik'
                          : 'reps'}
                      </div>
                      {previousLog && (
                        <div className="text-xs flex items-center gap-1.5 font-semibold tabular-nums">
                          <span className="text-slate-500 dark:text-[#8FA2BE] font-normal">
                            {isEn ? 'Prev:' : 'Sesi lalu:'} {getLogPrimaryCount(previousLog)}
                          </span>
                          {getLogPrimaryCount(latestLog) > getLogPrimaryCount(previousLog) ? (
                            <span className="text-emerald-500 inline-flex items-center">
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              +{getLogPrimaryCount(latestLog) - getLogPrimaryCount(previousLog)}
                            </span>
                          ) : getLogPrimaryCount(latestLog) < getLogPrimaryCount(previousLog) ? (
                            <span className="text-rose-500 inline-flex items-center">
                              <ArrowDownRight className="w-3.5 h-3.5" />
                              {getLogPrimaryCount(latestLog) - getLogPrimaryCount(previousLog)}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-[#8FA2BE] inline-flex items-center gap-0.5">
                              <Minus className="w-3 h-3" />
                              {isEn ? 'Same' : 'Sama'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Metric 3: Volume Load or Total Work Reps/Duration */}
                    <div className="p-4 space-y-1">
                      <span className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] block">
                        {currentMeasurementMode === 'duration'
                          ? isEn
                            ? 'Total Time'
                            : 'Total Durasi Kerja'
                          : currentMeasurementMode === 'reps' ||
                            (currentMeasurementMode === 'bodyweight_optional_load' && !hasPositiveWeightInLogs)
                          ? isEn
                            ? 'Total Reps'
                            : 'Total Repetisi'
                          : isEn
                          ? 'Total Volume Load'
                          : 'Total Volume Load'}
                      </span>
                      <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {currentMeasurementMode === 'duration' ||
                        currentMeasurementMode === 'reps' ||
                        (currentMeasurementMode === 'bodyweight_optional_load' &&
                          !(latestLog.weightKg || 0)) ? (
                          <>
                            {calcTotalRepsOrSec(latestLog)}{' '}
                            <span className="text-xs font-normal text-slate-400 dark:text-[#8FA2BE]">
                              {currentMeasurementMode === 'duration' ? (isEn ? 'sec' : 'dtk') : 'reps'}
                            </span>
                          </>
                        ) : (
                          <>
                            {calcVolumeLoad(latestLog)}{' '}
                            <span className="text-xs font-normal text-slate-400 dark:text-[#8FA2BE]">kg</span>
                          </>
                        )}
                      </div>
                      {previousLog && (
                        <div className="text-xs text-slate-500 dark:text-[#8FA2BE] tabular-nums">
                          {isEn ? 'Prev:' : 'Sesi lalu:'}{' '}
                          {currentMeasurementMode === 'duration' ||
                          currentMeasurementMode === 'reps' ||
                          (currentMeasurementMode === 'bodyweight_optional_load' &&
                            !(previousLog.weightKg || 0))
                            ? `${calcTotalRepsOrSec(previousLog)} ${
                                currentMeasurementMode === 'duration'
                                  ? isEn
                                    ? 'sec'
                                    : 'dtk'
                                  : 'reps'
                              }`
                            : `${calcVolumeLoad(previousLog)} kg`}
                        </div>
                      )}
                    </div>

                    {/* Metric 4: Est 1RM (load_reps) OR RIR & Variation */}
                    <div className="p-4 space-y-1">
                      <span className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE] block">
                        {calcEst1RM(latestLog.weightKg, latestLog.repsCompleted) !== null
                          ? isEn
                            ? 'Estimated 1RM'
                            : 'Estimasi 1RM (Epley)'
                          : isEn
                          ? 'Reserve & Form'
                          : 'Intensitas (RIR & Form)'}
                      </span>
                      <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {calcEst1RM(latestLog.weightKg, latestLog.repsCompleted) !== null
                          ? `${calcEst1RM(latestLog.weightKg, latestLog.repsCompleted)} kg`
                          : latestLog.rirObserved !== undefined
                          ? `RIR ${latestLog.rirObserved}`
                          : latestLog.formQuality === 'good'
                          ? (isEn ? 'Clean' : 'Bersih')
                          : (isEn ? 'Controlled' : 'Terkontrol')}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#8FA2BE] truncate">
                        {latestLog.movementVariation ||
                          (latestLog.rirObserved !== undefined ? `${latestLog.rirObserved} ${isEn ? 'left' : 'sisa'}` : '—')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Date-Based Interactive Progress Curve Chart */}
              <ProgressiveOverloadChart
                logs={logsForSelectedEx}
                exerciseName={selectedCatalogItem?.name || selectedExId}
                isTimeBased={currentMeasurementMode === 'duration'}
                isBodyweightOnly={
                  currentMeasurementMode === 'reps' ||
                  currentMeasurementMode === 'duration' ||
                  (currentMeasurementMode === 'bodyweight_optional_load' && !hasPositiveWeightInLogs)
                }
                measurementMode={currentMeasurementMode}
                isEn={isEn}
              />

              {/* Historical Logs Table */}
              <div className="pt-2 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-[#8FA2BE]">
                  {isEn ? 'Chronological Performance History' : 'Riwayat Latihan Aktual'}
                </h3>
                <div className="border-t border-slate-200 dark:border-[#1E2F50] overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1E2F50] text-xs font-semibold text-slate-500 dark:text-[#8FA2BE]">
                        <th className="py-2.5 px-3">{isEn ? 'Date' : 'Tanggal'}</th>
                        <th className="py-2.5 px-3">
                          {currentMeasurementMode === 'duration'
                            ? isEn
                              ? 'Sets × Duration'
                              : 'Set × Durasi'
                            : isEn
                            ? 'Sets × Reps'
                            : 'Set × Repetisi'}
                        </th>
                        {(currentMeasurementMode === 'load_reps' ||
                          currentMeasurementMode === 'assisted_load_reps' ||
                          (currentMeasurementMode === 'bodyweight_optional_load' &&
                            hasPositiveWeightInLogs)) && (
                          <th className="py-2.5 px-3">
                            {currentMeasurementMode === 'assisted_load_reps'
                              ? isEn
                                ? 'Assist (Kg)'
                                : 'Bantuan (Kg)'
                              : isEn
                              ? 'Weight (Kg)'
                              : 'Beban (Kg)'}
                          </th>
                        )}
                        <th className="py-2.5 px-3">RIR</th>
                        <th className="py-2.5 px-3">{isEn ? 'Form' : 'Form'}</th>
                        <th className="py-2.5 px-3">
                          {currentMeasurementMode === 'duration'
                            ? isEn
                              ? 'Total Sec'
                              : 'Total Durasi'
                            : currentMeasurementMode === 'reps' ||
                              (currentMeasurementMode === 'bodyweight_optional_load' &&
                                !hasPositiveWeightInLogs)
                            ? isEn
                              ? 'Total Reps'
                              : 'Total Reps'
                            : isEn
                            ? 'Volume Load'
                            : 'Volume'}
                        </th>
                        <th className="py-2.5 px-3 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1E2F50] tabular-nums">
                      {logsForSelectedEx.map((log) => {
                        const timeStr = getLogLocalTimeLabel(log);
                        const isOwnedByCurrentUser = !log.userId || log.userId === user.id;
                        const countVal = getLogPrimaryCount(log);
                        const showWeightColumn =
                          currentMeasurementMode === 'load_reps' ||
                          currentMeasurementMode === 'assisted_load_reps' ||
                          (currentMeasurementMode === 'bodyweight_optional_load' &&
                            hasPositiveWeightInLogs);
                        return (
                          <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-[#152340]/60">
                            <td className="py-3 px-3 font-medium text-slate-700 dark:text-[#CBD5E1]">
                              <div>{log.date}</div>
                              {timeStr && (
                                <span className="text-xs text-slate-400 dark:text-[#8FA2BE] font-normal block">
                                  {timeStr}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900 dark:text-[#F8FAFC]">
                              <div>
                                {log.setsCompleted} × {countVal}
                                {currentMeasurementMode === 'duration'
                                  ? isEn
                                    ? 's'
                                    : ' dtk'
                                  : ''}
                              </div>
                              {log.movementVariation && (
                                <span className="text-xs text-slate-400 dark:text-[#8FA2BE] font-normal block max-w-[160px] truncate">
                                  {log.movementVariation}
                                </span>
                              )}
                            </td>
                            {showWeightColumn && (
                              <td className="py-3 px-3 font-semibold text-amber-600 dark:text-amber-400">
                                {log.weightKg && log.weightKg > 0 ? `${log.weightKg} kg` : 'Bodyweight'}
                              </td>
                            )}
                            <td className="py-3 px-3 text-slate-500 dark:text-[#8FA2BE]">
                              {log.rirObserved !== undefined ? `${log.rirObserved}` : '—'}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`text-xs font-semibold ${
                                  log.formQuality === 'good'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : log.formQuality === 'fair'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {log.formQuality === 'good'
                                  ? isEn ? 'Clean' : 'Bersih'
                                  : log.formQuality === 'fair'
                                  ? isEn ? 'Fair' : 'Cukup'
                                  : isEn ? 'Shaky' : 'Berat'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-[#CBD5E1] font-medium">
                              {currentMeasurementMode === 'duration'
                                ? `${calcTotalRepsOrSec(log)} ${isEn ? 'sec' : 'dtk'}`
                                : currentMeasurementMode === 'reps' ||
                                  (currentMeasurementMode === 'bodyweight_optional_load' &&
                                    !(log.weightKg || 0))
                                ? `${calcTotalRepsOrSec(log)} reps`
                                : `${calcVolumeLoad(log)} kg`}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {isOwnedByCurrentUser && (
                                <button
                                  type="button"
                                  disabled={isDeletingLog}
                                  onClick={() => setDeleteConfirmLog(log)}
                                  className="p-2 rounded-lg text-slate-400 dark:text-[#8FA2BE] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-40"
                                  title={isEn ? 'Delete this log' : 'Hapus catatan ini'}
                                  aria-label={isEn ? 'Delete log' : 'Hapus catatan'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-[#1E2F50] bg-slate-50 dark:bg-[#0B1426]/90 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-[#8FA2BE] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn
                ? 'RPE & RIR calibrated against standard ACSM / Schoenfeld hypertrophy guidelines.'
                : 'RPE & RIR dikalibrasi sesuai panduan hipertrofi ACSM & Brad Schoenfeld.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 text-xs font-bold rounded-xl bg-slate-200 dark:bg-[#152340] dark:border dark:border-[#24385E] text-slate-800 dark:text-[#F8FAFC] hover:bg-slate-300 dark:hover:bg-[#1B2D52] transition-colors shrink-0"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>

        {/* Delete Confirmation Dialog */}
        {deleteConfirmLog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/65 dark:bg-black/75 backdrop-blur-xs animate-fade-in">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111D35] border border-rose-500/30 shadow-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-slate-900 dark:text-[#F8FAFC]">
                    {isEn ? 'Delete Workout Performance Log?' : 'Hapus Catatan Progressive Overload?'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                    {isEn
                      ? 'This selected entry will be permanently removed from your workout history and Firestore. Metrics, progress chart, and Exercise Capability Registry will be recalculated automatically.'
                      : 'Catatan yang dipilih akan dihapus permanen dari riwayat latihan Anda dan Firestore. Metrik, grafik kurva, serta Exercise Capability Registry akan dihitung ulang otomatis (dan kembali ke baseline awal jika tidak ada catatan tersisa).'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1426] border border-slate-200 dark:border-[#1E2F50] text-xs space-y-1">
                <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {deleteConfirmLog.exerciseName || selectedCatalogItem?.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#8FA2BE] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                  <span>{isEn ? 'Date:' : 'Tanggal:'} {deleteConfirmLog.date}</span>
                  <span>
                    {deleteConfirmLog.setsCompleted} × {getLogPrimaryCount(deleteConfirmLog)}
                    {currentMeasurementMode === 'duration' ? (isEn ? 's' : ' dtk') : ' reps'}
                  </span>
                  {deleteConfirmLog.weightKg && deleteConfirmLog.weightKg > 0 ? (
                    <span>{deleteConfirmLog.weightKg} kg</span>
                  ) : (
                    <span>Bodyweight</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isDeletingLog}
                  onClick={() => setDeleteConfirmLog(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#24385E] text-xs font-bold text-slate-600 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#152340] transition cursor-pointer disabled:opacity-50"
                >
                  {isEn ? 'Cancel' : 'Batal'}
                </button>
                <button
                  type="button"
                  disabled={isDeletingLog}
                  onClick={handleConfirmDeleteLog}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isDeletingLog
                      ? isEn
                        ? 'Deleting...'
                        : 'Menghapus...'
                      : isEn
                      ? 'Confirm Delete'
                      : 'Ya, Hapus Catatan'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
