import React, { useState, useEffect, useMemo } from 'react';
import {
  UserProfile,
  FitnessAssessmentSession,
  FitnessTestRecord,
  DifficultyRating,
  FitnessTestStatus,
  DumbbellExerciseRecord,
  DumbbellLoadType,
  ResistanceExerciseCategory,
  ResistanceEquipmentType,
} from '../types';
import { StorageService } from '../services/storageService';
import { getLocalDateString } from '../services/dateService';
import { resolveCapabilityMapping } from '../services/capabilitySyncService';
import { DifficultyFlameRating } from './DifficultyFlameRating';
import { useLanguage } from '../i18n/LanguageContext';
import {
  GYM_ASSESSMENT_CATEGORIES,
  GYM_ASSESSMENT_EXERCISES,
  getAvailableGymExercises,
  formatLoadDisplay,
  GymAssessmentExerciseDefinition,
} from '../data/gymAssessmentExercises';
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
  AlertTriangle,
  HelpCircle,
  Dumbbell,
  FileText,
  Activity,
  ArrowRight,
  Plus,
  Trash2,
  AlertCircle,
  FileCheck,
  Layers,
  Check,
} from 'lucide-react';

interface FitnessAssessmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onAssessmentCompleted: (session: FitnessAssessmentSession, confirmedUser?: UserProfile) => void;
}

export const DUMBBELL_MOVEMENT_OPTIONS = [
  'Dumbbell Bicep Curl',
  'Dumbbell Shoulder Press',
  'Dumbbell Bench Press',
  'One-arm Dumbbell Row',
  'Dumbbell Goblet Squat',
] as const;

const CATEGORY_NAMES_ID: Record<string, string> = {
  chest: 'A. Dada',
  shoulders: 'B. Bahu',
  triceps: 'C. Trisep',
  back: 'D. Punggung',
  biceps: 'E. Bisep',
  legs: 'F. Kaki',
  other: 'Lainnya',
};

const CATEGORY_NAMES_EN: Record<string, string> = {
  chest: 'A. Chest',
  shoulders: 'B. Shoulders',
  triceps: 'C. Triceps',
  back: 'D. Back',
  biceps: 'E. Biceps',
  legs: 'F. Legs',
  other: 'Other',
};

const CATEGORY_BADGES: Record<string, string> = {
  chest: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  shoulders: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  triceps: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  back: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  biceps: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
  legs: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  other: 'bg-slate-100 text-slate-800 dark:bg-[#152340] dark:text-[#B0C0D8] border-slate-200 dark:border-[#24385E]',
};

export const FitnessAssessmentModal: React.FC<FitnessAssessmentModalProps> = ({
  isOpen,
  onClose,
  user,
  onAssessmentCompleted,
}) => {
  const { language, t } = useLanguage();
  const getCatName = (cat: string) =>
    language === 'en'
      ? CATEGORY_NAMES_EN[cat] || cat
      : CATEGORY_NAMES_ID[cat] || cat;

  const draft = user.draftAssessmentState;

  // Mode: 'select_path' | 'manual_entry' | 'guided_test' | 'summary'
  const [activeMode, setActiveMode] = useState<'select_path' | 'manual_entry' | 'guided_test' | 'summary'>(
    draft?.entryType || 'select_path'
  );

  // User parameters from assessment
  const equipment = user.assessment?.equipment || 'bodyweight_only';
  const isFullGym = equipment === 'full_gym';
  const hasDumbbells = Boolean(
    user.assessment?.hasDumbbells ||
    equipment === 'home_dumbbells' ||
    isFullGym ||
    user.assessment?.specificEquipment?.includes('dumbbells')
  );
  const hasBarbell = Boolean(
    user.assessment?.hasBarbell ||
    isFullGym ||
    user.assessment?.specificEquipment?.includes('barbell')
  );
  const hasBench = Boolean(
    user.assessment?.hasBench ||
    isFullGym ||
    user.assessment?.specificEquipment?.includes('bench')
  );
  const limitation = user.assessment?.physicalLimitation || 'none';
  const hasPullUpBar = Boolean(
    user.assessment?.hasPullUpBarAccess ||
    user.assessment?.specificEquipment?.includes('pull_up_bar') ||
    isFullGym ||
    user.latestFitnessAssessment?.tests.some((t) => t.id === 'pull_up' && (t.reps || 0) > 0)
  );

  // Available exercises filtered by confirmed user equipment
  const availableExercises = useMemo(() => {
    return getAvailableGymExercises(equipment, {
      hasDumbbells,
      hasBench,
      hasPullUpBarAccess: hasPullUpBar,
      hasBarbell,
      specificEquipment: user.assessment?.specificEquipment,
    });
  }, [equipment, hasDumbbells, hasBench, hasPullUpBar, hasBarbell, user.assessment?.specificEquipment]);

  // Categories that have at least one exercise
  const availableCategories = useMemo(() => {
    return GYM_ASSESSMENT_CATEGORIES.filter((cat) =>
      availableExercises.some((ex) => ex.category === cat.id)
    );
  }, [availableExercises]);

  // Manual entry form state with draft prefilling
  const [manualPushUps, setManualPushUps] = useState<string>(draft?.manualPushUps ?? '');
  const [manualPlankSec, setManualPlankSec] = useState<string>(draft?.manualPlankSec ?? '');
  const [manualSquats, setManualSquats] = useState<string>(draft?.manualSquats ?? '');
  const [manualPullUps, setManualPullUps] = useState<string>(draft?.manualPullUps ?? '');
  const [manualLastMeasured, setManualLastMeasured] = useState<string>(
    draft?.manualLastMeasured ?? getLocalDateString()
  );
  const [manualDifficulty, setManualDifficulty] = useState<DifficultyRating | undefined>(
    draft?.manualDifficulty ?? 3
  );
  const [manualNotes, setManualNotes] = useState<string>(draft?.manualNotes ?? '');

  // Validation state
  const [plankValidationError, setPlankValidationError] = useState<string | null>(null);
  const [formGeneralError, setFormGeneralError] = useState<string | null>(null);

  // Capability records (gym exercises + dumbbell movements)
  const [dumbbellRecords, setDumbbellRecords] = useState<DumbbellExerciseRecord[]>(() => {
    return draft?.dumbbellRecords || user.latestFitnessAssessment?.dumbbellRecords || [];
  });

  // State for adding a resistance/gym exercise record
  const [selectedMuscleCategory, setSelectedMuscleCategory] = useState<'all' | ResistanceExerciseCategory>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(() => {
    return availableExercises[0]?.id || '';
  });

  const selectedDef = useMemo(() => {
    return (
      availableExercises.find((ex) => ex.id === selectedExerciseId) ||
      GYM_ASSESSMENT_EXERCISES.find((ex) => ex.id === selectedExerciseId)
    );
  }, [availableExercises, selectedExerciseId]);

  const [dbLoadType, setDbLoadType] = useState<DumbbellLoadType>(() => {
    return selectedDef?.defaultLoadType || (isFullGym ? 'barbell_total' : 'per_dumbbell');
  });
  const [dbWeightKg, setDbWeightKg] = useState<string>('');
  const [dbReps, setDbReps] = useState<string>('');
  const [dbSets, setDbSets] = useState<string>('');
  const [dbNotes, setDbNotes] = useState<string>('');
  const [dbInputError, setDbInputError] = useState<string | null>(null);

  // Handle selecting an exercise definition
  const handleSelectExercise = (id: string) => {
    setSelectedExerciseId(id);
    setDbInputError(null);
    const def =
      availableExercises.find((ex) => ex.id === id) ||
      GYM_ASSESSMENT_EXERCISES.find((ex) => ex.id === id);
    if (def) {
      setDbLoadType(def.defaultLoadType);
    }
  };

  // Guided test state with draft prefilling
  const [currentTestIndex, setCurrentTestIndex] = useState(draft?.currentTestIndex ?? 0);
  const [guidedResults, setGuidedResults] = useState<Record<string, Partial<FitnessTestRecord>>>(
    draft?.guidedResults ?? {}
  );

  // Guided test live timer
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [guidedRepsStr, setGuidedRepsStr] = useState<string>('0');
  const [durationInputStr, setDurationInputStr] = useState<string>('0');
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'countdown_60'>('stopwatch');

  useEffect(() => {
    setGuidedRepsStr('0');
    setDurationInputStr('0');
    setTimerSeconds(0);
    setIsTimerRunning(false);
  }, [currentTestIndex]);

  // Define standardized test items based on equipment and user choices
  const testItems = useMemo(() => {
    const list: {
      id: string;
      name: string;
      category: 'upper_body' | 'core' | 'lower_body' | 'pull';
      description: string;
      formInstructions: string;
      jointAlternative?: string;
      targetSeconds?: number;
      type: 'reps_count' | 'duration_timer' | 'dumbbell_section';
    }[] = [];

    // Test 1: Push-up (60 Detik)
    list.push({
      id: 'push_up',
      name: 'Jumlah Push-up Bersih dalam 60 Detik',
      category: 'upper_body',
      description: 'Ukur jumlah repetisi push-up bersih dalam 60 detik. Hanya repetisi dengan teknik penuh dan terkontrol yang dihitung.',
      formInstructions: 'Tangan sedikit lebih lebar dari bahu, turunkan dada hingga 5-10 cm dari lantai, jaga punggung dan pinggul membentuk satu garis lurus tanpa melorot. Hitung hanya repetisi dengan teknik yang memenuhi instruksi.',
      jointAlternative: limitation === 'shoulder_neck_tension' ? 'Push-Up dengan tempo ringan & rentang nyaman (atau lewati tes bila nyeri)' : undefined,
      type: 'reps_count',
      targetSeconds: 60,
    });

    // Test 2: Plank (Maksimal 60 Detik)
    list.push({
      id: 'plank',
      name: 'Durasi Plank (Maksimal 60 Detik)',
      category: 'core',
      description: 'Uji daya tahan otot inti dengan batas maksimal 60 detik. Hentikan segera saat teknik mulai goyah atau pinggul melorot.',
      formInstructions: 'Tumpu pada lengan bawah dan ujung kaki. Kunci perut dan bokong membentuk garis lurus netral. Catat hasil aktual (contoh: 37 detik dicatat 37 detik, target penuh dicatat 60 detik). Pencapaian 60 detik tidak otomatis berarti mudah (rating kesulitan dinilai terpisah).',
      jointAlternative: limitation === 'lower_back_pain' ? 'Plank durasi pendek dengan jeda istirahat (atau lewati bila punggung nyeri)' : undefined,
      type: 'duration_timer',
      targetSeconds: 60,
    });

    // Test 3: Bodyweight Squat (60 Detik)
    list.push({
      id: 'bodyweight_squat',
      name: 'Jumlah Bodyweight Squat Bersih dalam 60 Detik',
      category: 'lower_body',
      description: 'Ukur kekuatan kaki dan mobilitas dalam 60 detik dengan standar kedalaman yang konsisten.',
      formInstructions: 'Buka kaki selebar bahu, turunkan pinggul terkontrol hingga paha sejajar lantai, dada tetap tegak, tumit menapak kuat ke lantai. Hanya hitung repetisi yang memenuhi standar kedalaman ini.',
      jointAlternative: limitation === 'knee_pain' ? 'Bodyweight Squat dengan kedalaman nyaman (atau fokus Glute Bridge di Profil Kapabilitas)' : undefined,
      type: 'reps_count',
      targetSeconds: 60,
    });

    // Test 4: Pull-up (Only if user has pull-up bar access or gym)
    if (hasPullUpBar) {
      list.push({
        id: 'pull_up',
        name: 'Jumlah Pull-up Bersih dalam 60 Detik',
        category: 'pull',
        description: 'Tersedia karena Anda memiliki akses ke palang pull-up. Anda boleh berhenti lebih awal atau melewati tes ini kapan saja.',
        formInstructions: 'Cengkeram bar dengan overhand atau underhand grip, tarik tubuh hingga dagu melampaui bar tanpa ayunan (kipping), turunkan terkontrol. Boleh berhenti kapan saja atau dilewati jika belum mampu.',
        type: 'reps_count',
        targetSeconds: 60,
      });
    }

    // Test 5: Gym / Resistance Section (if user has gym access or home dumbbells)
    if (isFullGym || hasDumbbells || availableExercises.length > 0) {
      list.push({
        id: 'dumbbell_working_records',
        name: isFullGym
          ? 'Riwayat Kemampuan Latihan Beban & Gym (Fitness Center Lengkap)'
          : 'Riwayat Kemampuan Gerakan Dumbbell',
        category: 'upper_body',
        description: isFullGym
          ? 'Catat beban kerja dan repetisi latihan gym yang sudah Anda kuasai per kelompok otot (Dada, Bahu, Trisep, Punggung, Bisep, Kaki). Kosongkan jika belum berpengalaman.'
          : 'Catat beban kerja yang sudah Anda kuasai per gerakan spesifik (bukan beban 1RM maksimal). Kosongkan jika belum berpengalaman dengan dumbbell.',
        formInstructions: isFullGym
          ? 'Pilih gerakan gym berdasarkan kelompok otot dan masukkan beban aktual (total barbel, pin mesin, kabel, atau dumbbell) serta repetisi bersih.'
          : 'Beban kerja harus dicatat berdasarkan gerakan tertentu (misal: Bicep Curl berbeda dengan Shoulder Press atau Goblet Squat). Jika menggunakan dumbbell adjustable, bedakan beban aktual dari kapasitas maksimal alat.',
        type: 'dumbbell_section',
      });
    }

    return list;
  }, [equipment, hasPullUpBar, limitation, isFullGym, hasDumbbells, availableExercises.length]);

  const activeTest = testItems[currentTestIndex];

  // Live timer tick logic for guided test (strictly capped at 60 seconds)
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          let nextSec = 0;
          if (timerMode === 'countdown_60') {
            if (prev <= 1) {
              setIsTimerRunning(false);
              nextSec = 0;
            } else {
              nextSec = prev - 1;
            }
          } else {
            // Stopwatch counting up - Strictly cap at 60 seconds
            if (prev >= 60) {
              setIsTimerRunning(false);
              nextSec = 60;
            } else {
              nextSec = prev + 1;
            }
          }
          setDurationInputStr(String(nextSec));
          return nextSec;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerMode]);

  // Handle plank input change with real-time validation
  const handlePlankInputChange = (val: string) => {
    setManualPlankSec(val);
    if (val.trim() === '') {
      setPlankValidationError(null);
      return;
    }
    const num = Number(val);
    if (isNaN(num)) {
      setPlankValidationError('Masukkan angka detik yang valid.');
    } else if (num < 0) {
      setPlankValidationError('Durasi plank tidak boleh bernilai negatif.');
    } else if (num > 60) {
      setPlankValidationError(`Durasi plank maksimal adalah 60 detik. Nilai saat ini: ${num} detik.`);
    } else {
      setPlankValidationError(null);
    }
  };

  // Add an exercise record to capability list
  const handleAddDumbbellRecord = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setDbInputError(null);

    const def =
      availableExercises.find((ex) => ex.id === selectedExerciseId) ||
      GYM_ASSESSMENT_EXERCISES.find((ex) => ex.id === selectedExerciseId);
    if (!def) {
      setDbInputError('Silakan pilih gerakan latihan dari daftar resmi.');
      return;
    }
    const finalName = def.name;
    const category: ResistanceExerciseCategory = def.category;
    const equipmentType: ResistanceEquipmentType = def.equipmentType;

    // Weight validation: bodyweight allows 0 kg, others require weight > 0
    let weight = 0;
    if (dbLoadType === 'bodyweight') {
      weight = parseFloat(dbWeightKg) || 0;
    } else {
      weight = parseFloat(dbWeightKg);
      if (isNaN(weight) || weight <= 0) {
        setDbInputError('Masukkan berat beban yang valid dalam kg (misal: 10, 40, atau 60).');
        return;
      }
    }

    const reps = parseInt(dbReps, 10);
    if (isNaN(reps) || reps <= 0) {
      setDbInputError('Masukkan jumlah repetisi yang valid per set (misal: 8 atau 10).');
      return;
    }

    const sets = parseInt(dbSets, 10);
    if (isNaN(sets) || sets <= 0) {
      setDbInputError('Masukkan jumlah set yang valid (misal: 3 atau 4).');
      return;
    }

    const resolvedMapping = resolveCapabilityMapping({
      exerciseId: selectedExerciseId,
      exerciseName: finalName,
      equipment: equipmentType,
      weightKg: weight,
      loadType: dbLoadType,
    });

    const newRecord: DumbbellExerciseRecord = {
      id: 'rec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      capabilityExerciseId:
        def.capabilityExerciseId ||
        resolvedMapping?.capabilityExerciseId,
      exerciseName: finalName,
      loadType: dbLoadType,
      weightKg: weight,
      reps,
      sets,
      category,
      equipmentType,
      notes: dbNotes.trim() || undefined,
      measuredDate: getLocalDateString(),
      source: 'initial_assessment',
    };

    setDumbbellRecords((prev) => [...prev, newRecord]);

    // Reset inputs for next entry
    setDbWeightKg('');
    setDbNotes('');
    setDbInputError(null);
  };

  const handleRemoveDumbbellRecord = (id: string) => {
    setDumbbellRecords((prev) => prev.filter((r) => r.id !== id));
  };

  if (!isOpen) return null;

  // Handle Manual Entry Submission (Jalur A)
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormGeneralError(null);

    // Strict Plank Validation: 0 to 60 seconds
    if (manualPlankSec.trim() !== '') {
      const plankVal = Number(manualPlankSec);
      if (isNaN(plankVal) || plankVal < 0 || plankVal > 60) {
        setPlankValidationError(
          `Durasi plank maksimal adalah 60 detik. Nilai ${manualPlankSec} detik tidak dapat disimpan. Mohon masukkan nilai antara 0 hingga 60 detik.`
        );
        setFormGeneralError('Harap perbaiki durasi plank sebelum menyimpan (maksimal 60 detik).');
        return;
      }
    }

    const tests: FitnessTestRecord[] = [];

    // Push-up (60 Detik)
    if (manualPushUps.trim() !== '') {
      const reps = Math.max(0, parseInt(manualPushUps, 10) || 0);
      tests.push({
        id: 'push_up',
        capabilityExerciseId: 'push_up',
        name: 'Jumlah Push-up Bersih dalam 60 Detik',
        category: 'upper_body',
        movementVariation: 'Standard / Clean Form',
        reps,
        difficultyRating: manualDifficulty,
        status: 'completed',
        measuredDate: manualLastMeasured,
        source: 'initial_assessment',
        notes: 'Repetisi bersih dengan rentang gerak penuh memenuhi instruksi.',
      });
    }

    // Plank (Maksimal 60 Detik)
    if (manualPlankSec.trim() !== '') {
      const sec = Math.min(60, Math.max(0, parseInt(manualPlankSec, 10) || 0));
      tests.push({
        id: 'plank',
        capabilityExerciseId: 'plank',
        name: 'Durasi Plank (Maksimal 60 Detik)',
        category: 'core',
        movementVariation: 'Forearm Plank',
        durationSeconds: sec,
        difficultyRating: manualDifficulty,
        status: 'completed',
        measuredDate: manualLastMeasured,
        source: 'initial_assessment',
        notes: `Durasi aktual: ${sec} detik (maksimal 60 detik).`,
      });
    }

    // Squat (60 Detik)
    if (manualSquats.trim() !== '') {
      const reps = Math.max(0, parseInt(manualSquats, 10) || 0);
      tests.push({
        id: 'bodyweight_squat',
        capabilityExerciseId: 'bodyweight_squat',
        name: 'Jumlah Bodyweight Squat Bersih dalam 60 Detik',
        category: 'lower_body',
        movementVariation: 'Air Squat (Paha Sejajar Lantai)',
        reps,
        difficultyRating: manualDifficulty,
        status: 'completed',
        measuredDate: manualLastMeasured,
        source: 'initial_assessment',
        notes: 'Kedalaman paha konsisten sejajar lantai, tumit menapak.',
      });
    }

    // Pull-up (if provided and available)
    if (hasPullUpBar && manualPullUps.trim() !== '') {
      const reps = Math.max(0, parseInt(manualPullUps, 10) || 0);
      tests.push({
        id: 'pull_up',
        capabilityExerciseId: 'pull_up',
        name: 'Jumlah Pull-up Bersih dalam 60 Detik',
        category: 'pull',
        movementVariation: 'Overhand / Neutral Grip',
        reps,
        difficultyRating: manualDifficulty,
        status: 'completed',
        measuredDate: manualLastMeasured,
        source: 'initial_assessment',
        notes: 'Dagu melampaui bar tanpa ayunan tubuh berlebih.',
      });
    }

    // Build session with differentiated tests & resistance records
    const session: FitnessAssessmentSession = {
      id: 'assess_' + Date.now(),
      date: manualLastMeasured,
      entryType: 'manual_entry',
      tests,
      dumbbellRecords: dumbbellRecords.length > 0 ? dumbbellRecords : undefined,
      notes: manualNotes.trim() || 'Data riwayat kemampuan dimasukkan secara mandiri oleh pengguna.',
      summaryBaseline: `Tercatat ${tests.length} tolok ukur tes kebugaran${
        dumbbellRecords.length > 0
          ? ` dan ${dumbbellRecords.length} riwayat gerakan ${isFullGym ? 'latihan beban gym' : 'dumbbell'}`
          : ''
      }.`,
    };

    const outcome = StorageService.validateAndCompleteAssessment(session);
    if (!outcome.success) {
      setFormGeneralError(outcome.error || 'Gagal memvalidasi atau menyimpan data asesmen Day 1.');
      return;
    }
    onAssessmentCompleted(session, outcome.user);
    onClose();
  };

  // Record a guided test step (Jalur B)
  const handleRecordGuidedStep = (
    status: FitnessTestStatus,
    actualValue?: number,
    difficulty?: DifficultyRating,
    terminationReason?: string
  ) => {
    if (!activeTest) return;

    if (activeTest.type !== 'dumbbell_section') {
      const currentRecord: Partial<FitnessTestRecord> = {
        id: activeTest.id,
        capabilityExerciseId: activeTest.id,
        name: activeTest.name,
        category: activeTest.category,
        movementVariation: activeTest.jointAlternative || 'Standar',
        status,
        measuredDate: getLocalDateString(),
        source: 'initial_assessment',
        terminationReason,
      };

      if (activeTest.type === 'duration_timer') {
        const sec = actualValue !== undefined ? actualValue : timerSeconds;
        currentRecord.durationSeconds = Math.min(60, Math.max(0, sec));
      } else if (activeTest.type === 'reps_count') {
        currentRecord.reps = Math.max(0, actualValue !== undefined ? actualValue : timerSeconds);
      }

      if (status !== 'stopped_pain' && difficulty) {
        currentRecord.difficultyRating = difficulty;
      }

      setGuidedResults((prev) => ({
        ...prev,
        [activeTest.id]: currentRecord,
      }));
    }

    // Reset timer
    setIsTimerRunning(false);
    setTimerSeconds(0);

    // Advance to next test or summary
    if (currentTestIndex < testItems.length - 1) {
      setCurrentTestIndex(currentTestIndex + 1);
    } else {
      setActiveMode('summary');
    }
  };

  // Final save for guided assessment
  const handleSaveGuidedSession = () => {
    const tests: FitnessTestRecord[] = testItems
      .filter((item) => item.type !== 'dumbbell_section')
      .map((item) => {
        const res = guidedResults[item.id] || {};
        return {
          id: item.id,
          capabilityExerciseId: item.id,
          name: item.name,
          category: item.category,
          movementVariation: res.movementVariation || 'Standar',
          reps: res.reps,
          durationSeconds: res.durationSeconds !== undefined ? Math.min(60, res.durationSeconds) : undefined,
          difficultyRating: res.difficultyRating,
          status: res.status || 'skipped',
          terminationReason: res.terminationReason,
          measuredDate: res.measuredDate || getLocalDateString(),
          source: 'initial_assessment',
        };
      });

    const completedCount = tests.filter((t) => t.status === 'completed').length;

    const session: FitnessAssessmentSession = {
      id: 'assess_' + Date.now(),
      date: getLocalDateString(),
      entryType: 'guided_test',
      tests,
      dumbbellRecords: dumbbellRecords.length > 0 ? dumbbellRecords : undefined,
      summaryBaseline: `${completedCount} dari ${tests.length} tolok ukur kemampuan awal terukur${
        dumbbellRecords.length > 0
          ? ` serta ${dumbbellRecords.length} riwayat gerakan ${isFullGym ? 'latihan beban gym' : 'dumbbell'}`
          : ''
      }.`,
    };

    const outcome = StorageService.validateAndCompleteAssessment(session);
    if (!outcome.success) {
      setFormGeneralError(outcome.error || 'Gagal memvalidasi atau menyimpan hasil asesmen terpandu Day 1.');
      return;
    }
    onAssessmentCompleted(session, outcome.user);
    onClose();
  };

  const handleSaveDraftAndClose = () => {
    StorageService.saveAssessmentDraft({
      entryType: activeMode === 'guided_test' || activeMode === 'summary' ? 'guided_test' : 'manual_entry',
      manualPushUps,
      manualPlankSec,
      manualSquats,
      manualPullUps,
      manualLastMeasured,
      manualDifficulty,
      manualNotes,
      dumbbellRecords,
      guidedResults,
      currentTestIndex,
    });
    onClose();
  };

  // Shared Sub-component: Resistance / Gym Movement Logger
  const renderResistanceExerciseSection = (isGuided: boolean = false) => {
    if (!isFullGym && !hasDumbbells && availableExercises.length === 0) {
      return (
        <div className="p-3.5 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#687386] dark:text-[#B0C0D8] flex items-start gap-2">
          <HelpCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <span>
            {language === 'en'
              ? <>You selected <strong>Bodyweight Only</strong>. Your fitness evaluation is focused on the standardized 60-second bodyweight tests above (Push-up, Plank, Squats{hasPullUpBar ? ', and Pull-up' : ''}). Machine, barbell, cable, and dumbbell movements are omitted.</>
              : <>Anda memilih profil <strong>Tanpa Alat (Murni Berat Tubuh)</strong>. Seluruh evaluasi kebugaran Anda terfokus pada tes terstandarisasi 60 detik di atas (Push-up, Plank, Squat{hasPullUpBar ? ', dan Pull-up' : ''}). Gerakan mesin, kabel, barbell, dan dumbbell tidak ditampilkan.</>}
          </span>
        </div>
      );
    }

    return (
      <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5 font-athletic-heading">
            <Dumbbell className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
            <span>
              {isFullGym
                ? t('assessment.resistanceHeadingGym', 'Resistance & Gym Movement History (Full Gym Access)')
                : t('assessment.resistanceHeadingDb', 'Dumbbell Movement History')}
            </span>
          </h4>
          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
            {isFullGym
              ? t('assessment.resistanceSubGym', 'Select gym movements you are proficient in (optional)')
              : t('assessment.resistanceSubDb', 'Leave blank if you have not trained with dumbbells before')}
          </span>
        </div>

        {/* Guidance Information */}
        <div className="p-3 bg-[#EAF1FB]/60 dark:bg-[#163063]/35 dark:border dark:border-[#3B82F6]/20 rounded-xl text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed space-y-1.5">
          <p>
            <strong>{language === 'en' ? 'Evaluation Principle:' : 'Prinsip Penilaian:'}</strong> {t('assessment.resistanceGuidance', 'Record working weight and reps for movements you master per muscle group (Chest, Shoulders, Triceps, Back, Biceps, Legs). You do not need to fill out every movement.')}
          </p>
          <p className="text-xs">
            {isFullGym
              ? t('assessment.gymLoadOptions', 'Barbell (total bar + plates), Dumbbells (per dumbbell or total), Pin Machine, Cable Pulley, and Assisted Pull-Up (counterweight) are supported.')
              : t('assessment.adjustableDbLoadHint', 'For adjustable dumbbells, enter the actual weight lifted, not the maximum capacity of the set.')}
          </p>
        </div>

        {/* List of currently added capability records */}
        {dumbbellRecords.length > 0 ? (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
              Daftar Gerakan Tercatat ({dumbbellRecords.length}):
            </span>
            <div className="divide-y divide-[#E4E8EF] dark:divide-[#1E2F50] rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50]">
              {dumbbellRecords.map((rec) => {
                const cat =
                  rec.category ||
                  GYM_ASSESSMENT_EXERCISES.find(
                    (e) => e.name.toLowerCase() === rec.exerciseName.toLowerCase()
                  )?.category ||
                  'other';
                const catName = getCatName(cat);
                const badgeClass = CATEGORY_BADGES[cat] || CATEGORY_BADGES.other;
                const loadStr = formatLoadDisplay(rec.loadType, rec.weightKg, rec.reps, rec.sets);

                return (
                  <div
                    key={rec.id}
                    className="p-3.5 flex items-center justify-between text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${badgeClass}`}>
                          {catName}
                        </span>
                        <span className="font-bold text-[#202938] dark:text-[#F8FAFC]">
                          {rec.exerciseName}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                        <span className="font-semibold text-[#315B96] dark:text-[#60A5FA]">
                          {loadStr}
                        </span>
                        <span>•</span>
                        <span>{rec.sets} Set × {rec.reps} Repetisi</span>
                        {rec.notes && (
                          <>
                            <span>•</span>
                            <span className="italic">"{rec.notes}"</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveDumbbellRecord(rec.id)}
                      className="p-1.5 text-[#687386] dark:text-[#8FA2BE] hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-white dark:hover:bg-[#152340] transition"
                      title="Hapus gerakan ini"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-3 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-dashed border-[#E4E8EF] dark:border-[#24385E] text-center text-xs text-[#687386] dark:text-[#B0C0D8]">
            Belum ada gerakan latihan beban yang ditambahkan. Gunakan formulir di bawah untuk menambahkan gerakan yang sudah dikuasai, atau lewati jika belum pernah.
          </div>
        )}

        {/* Input Form for adding a new gym / dumbbell record */}
        <div className="p-4 bg-white dark:bg-[#111D35] rounded-xl border border-[#E4E8EF] dark:border-[#223457] space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Entri Gerakan {isFullGym ? 'Gym / Latihan Beban' : 'Dumbbell'}</span>
            </span>
            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
              {availableExercises.length} gerakan sesuai peralatan Anda
            </span>
          </div>

          {/* Muscle Category Filter Tabs */}
          {availableCategories.length > 1 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                Filter Kelompok Otot:
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMuscleCategory('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition tabular-nums ${
                    selectedMuscleCategory === 'all'
                      ? 'bg-[#315B96] dark:bg-[#2563EB] text-white shadow-xs'
                      : 'bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  Semua ({availableExercises.length})
                </button>
                {availableCategories.map((cat) => {
                  const count = availableExercises.filter((e) => e.category === cat.id).length;
                  const isSelected = selectedMuscleCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedMuscleCategory(cat.id);
                        const firstInCat = availableExercises.find((e) => e.category === cat.id);
                        if (firstInCat) {
                          handleSelectExercise(firstInCat.id);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 tabular-nums ${
                        isSelected
                          ? 'bg-[#315B96] dark:bg-[#2563EB] text-white shadow-xs'
                          : 'bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      <span>{cat.shortLabel}</span>
                      <span className={isSelected ? 'text-white/80' : 'text-[#687386] dark:text-[#8FA2BE]'}>
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exercise Dropdown & Load Type */}
          <div className="grid sm:grid-cols-2 gap-3">
            {/* Movement Choice */}
            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                Pilih Gerakan Latihan
              </label>
              <select
                value={selectedExerciseId}
                onChange={(e) => handleSelectExercise(e.target.value)}
                className="w-full px-2.5 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96]"
              >
                {selectedMuscleCategory === 'all' ? (
                  availableCategories.map((cat) => {
                    const catExercises = availableExercises.filter((e) => e.category === cat.id);
                    if (catExercises.length === 0) return null;
                    return (
                      <optgroup key={cat.id} label={cat.label}>
                        {catExercises.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name} ({ex.equipmentLabel})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })
                ) : (
                  availableExercises
                    .filter((e) => e.category === selectedMuscleCategory)
                    .map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.equipmentLabel})
                      </option>
                    ))
                )}
              </select>
            </div>

            {/* Load Type Specification tailored to exercise */}
            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                Jenis Beban / Format Pencatatan
              </label>
              <select
                value={dbLoadType}
                onChange={(e) => setDbLoadType(e.target.value as DumbbellLoadType)}
                className="w-full px-2.5 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96]"
              >
                {selectedDef?.allowedLoadTypes && selectedDef.allowedLoadTypes.length > 0 ? (
                  selectedDef.allowedLoadTypes.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="per_dumbbell">Beban per Dumbbell / per Sisi (kg)</option>
                    <option value="total_both">Total Kedua Dumbbell (kg)</option>
                    <option value="barbell_total">Total Barbel + Beban (kg)</option>
                    <option value="machine_stack">Beban Pin / Plat Mesin (kg)</option>
                    <option value="cable_stack">Beban Pin Tumpukan Kabel (kg)</option>
                    <option value="bodyweight_plus_assist">Beban Bantuan Counterweight (kg)</option>
                    <option value="bodyweight">Beban Tubuh Sendiri (Bodyweight)</option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Exercise Specific Context & Hint */}
          {selectedDef && (
            <div className="p-2.5 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-lg border border-[#E4E8EF] dark:border-[#1E2F50] text-xs space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#315B96] dark:text-[#60A5FA]">
                  {selectedDef.muscleGroup}
                </span>
                <span className="text-[#687386] dark:text-[#8FA2BE]">•</span>
                <span className="text-[#687386] dark:text-[#8FA2BE]">
                  Alat: {selectedDef.equipmentLabel}
                </span>
              </div>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {selectedDef.hint}
              </p>
            </div>
          )}

          {/* Weight, Reps, and Sets inputs */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                {dbLoadType === 'bodyweight_plus_assist'
                  ? (language === 'en' ? 'Assistance Load (kg)' : 'Beban Bantuan (kg)')
                  : dbLoadType === 'bodyweight'
                  ? (language === 'en' ? 'Added Load (kg)' : 'Beban Ekstra (kg)')
                  : dbLoadType === 'barbell_total'
                  ? (language === 'en' ? 'Total Barbell (kg)' : 'Total Barbel (kg)')
                  : dbLoadType === 'machine_stack' || dbLoadType === 'cable_stack'
                  ? (language === 'en' ? 'Pin Load (kg)' : 'Beban Pin (kg)')
                  : (language === 'en' ? 'Actual Load (kg)' : 'Beban Aktual (kg)')}
              </label>
              <input
                type="number"
                step="any"
                placeholder={
                  dbLoadType === 'bodyweight'
                    ? (language === 'en' ? '0 (Unweighted)' : '0 (Murni)')
                    : t('common.weightLoadPlaceholder', 'Beban kerja (kg)')
                }
                value={dbWeightKg}
                onChange={(e) => setDbWeightKg(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                {t('capRecord.repsPerSet', 'Repetisi Bersih / Set')}
              </label>
              <input
                type="number"
                placeholder={t('common.repsPlaceholder', 'Jumlah repetisi')}
                value={dbReps}
                onChange={(e) => setDbReps(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                {t('capRecord.setsCount', 'Jumlah Set')}
              </label>
              <input
                type="number"
                placeholder={t('common.setsPlaceholder', 'Jumlah set')}
                value={dbSets}
                onChange={(e) => setDbSets(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] tabular-nums"
              />
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
              {t('assessment.variationNotes', 'Catatan Variasi / Teknik (Opsional)')}
            </label>
            <input
              type="text"
              placeholder={language === 'en' ? 'e.g. Incline 30°; controlled 2-sec eccentric tempo' : 'Contoh: Incline 30°; form terkontrol dengan tempo 2 detik turun'}
              value={dbNotes}
              onChange={(e) => setDbNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96]"
            />
          </div>

          {dbInputError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{dbInputError}</span>
            </p>
          )}

          <button
            type="button"
            onClick={() => handleAddDumbbellRecord()}
            className="w-full py-2 px-3 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#dbe7f7] dark:hover:bg-[#1C3D7A] text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold border border-[#E4E8EF] dark:border-[#3B82F6]/35 transition flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              Tambahkan Gerakan {isFullGym ? 'Gym' : 'Dumbbell'} Ini ke Daftar Riwayat
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-5 sm:p-8 my-6 text-[#202938] dark:text-[#F8FAFC] max-h-[92vh] flex flex-col transition-colors">
        {/* Header Right Actions */}
        <div className="absolute top-5 right-5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveDraftAndClose}
            className="px-2.5 py-1 text-xs font-medium text-[#315B96] dark:text-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#315B96] hover:text-white dark:hover:bg-[#2563EB] dark:hover:text-white rounded-lg border border-[#E4E8EF] dark:border-[#3B82F6]/35 transition"
            title={t('assessment.saveDraftAndClose', 'Save Draft & Exit')}
          >
            {t('assessment.saveDraftAndClose', 'Save Draft & Exit')}
          </button>
          <button
            onClick={handleSaveDraftAndClose}
            className="p-1.5 text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
            title={t('assessment.closeTitle', 'Close & Save Draft')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Header */}
        <div className="mb-4 pr-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold mb-1.5 border border-[#E4E8EF] dark:border-[#3B82F6]/35">
            <Activity className="w-3.5 h-3.5" />
            <span>{t('assessment.day1Badge', 'Day 1 — Baseline Fitness Evaluation')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-athletic-heading text-[#202938] dark:text-[#F8FAFC]">
            {t('assessment.modalTitle', 'Baseline Fitness Evaluation')}
          </h2>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#8FA2BE] mt-0.5">
            {t('assessment.modalSubtitle', 'Standardized 60-second baseline benchmarks and accurate resistance/gym movement logging.')}
          </p>
        </div>

        {/* Global Error Banner if any */}
        {formGeneralError && (
          <div className="mb-3 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-rose-700 dark:text-rose-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formGeneralError}</span>
          </div>
        )}

        {/* PATH SELECTION SCREEN */}
        {activeMode === 'select_path' && (
          <div className="space-y-4 my-auto py-2">
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
              {t('assessment.pathTitle', 'Choose the baseline evaluation method that best matches your current fitness experience:')}
            </p>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {/* Path A: Manual Entry */}
              <button
                onClick={() => setActiveMode('manual_entry')}
                className="p-5 rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#152340] hover:border-[#315B96] dark:hover:border-[#3B82F6] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-left transition group flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] mb-1 font-athletic-heading">
                    {t('assessment.pathATitle', 'Track A: Log Existing Training Capacity')}
                  </h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {t('assessment.pathADesc', 'Input movements and numbers you already know (60s push-up, 60s max plank, squats, pull-ups, and gym resistance records) without re-testing from scratch.')}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                  <span>{t('assessment.pathABtn', 'Choose Manual Entry Track')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>

              {/* Path B: Guided Test */}
              <button
                onClick={() => {
                  setCurrentTestIndex(0);
                  setActiveMode('guided_test');
                }}
                className="p-5 rounded-xl border-2 border-[#315B96] dark:border-[#3B82F6] bg-[#EAF1FB]/40 dark:bg-gradient-to-br dark:from-[#163063]/60 dark:to-[#11244A]/60 hover:bg-[#EAF1FB] dark:hover:from-[#163063]/80 dark:hover:to-[#11244A]/80 text-left transition group flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-[#315B96] dark:bg-[#2563EB] text-white flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                      {t('assessment.pathBTitle', 'Track B: Guided Assessment Session')}
                    </h3>
                    <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                      {t('onboarding.recommended', 'Recommended')}
                    </span>
                  </div>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {t('assessment.pathBDesc', 'Follow standardized 60-second tests with active timers, clean form cueing, pain-stop safety triggers, and 1–5 flame difficulty ratings.')}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                  <span>{t('assessment.pathBBtn', 'Start Live Guided Test')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>

            <div className="p-3 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#687386] dark:text-[#B0C0D8] flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <span>
                {t('assessment.pathNotice', 'Day 1 Assessment is not an everyday hypertrophy workout; it establishes your baseline to calculate realistic, safe starting loads.')}
              </span>
            </div>
          </div>
        )}

        {/* JALUR A: MANUAL ENTRY FORM */}
        {activeMode === 'manual_entry' && (
          <form onSubmit={handleManualSubmit} className="flex-1 overflow-y-auto space-y-5 pr-1">
            <div className="flex items-center justify-between pb-2 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
              <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                {t('assessment.manualFormTitle', 'Manual Fitness Capacity Entry (Track A)')}
              </span>
              <button
                type="button"
                onClick={() => setActiveMode('select_path')}
                className="text-xs text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]"
              >
                {t('assessment.changeTrack', 'Switch Track')}
              </button>
            </div>

            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {t('assessment.manualHint', 'Enter benchmarks you know. Leave fields empty if unmeasured (empty fields are not scored as zero or fabricated).')}
            </p>

            {/* Core Bodyweight Tests (Standardized 60s) */}
            <div className="space-y-3.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5 font-athletic-heading">
                <Activity className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                <span>{t('assessment.standardizedHeading', 'Standardized Fitness Tests (60 Seconds)')}</span>
              </h4>

              <div className="grid sm:grid-cols-2 gap-3.5">
                {/* 1. Push-up */}
                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-0.5">
                    {t('assessment.pushupLabel', 'Clean Push-ups in 60 Seconds')}
                  </label>
                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1.5">
                    {t('assessment.pushupHint', 'Only count reps meeting form standards (chest near floor, straight neutral torso).')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    placeholder={t('assessment.pushupPlaceholder', 'e.g. 15 (Leave blank if unsure)')}
                    value={manualPushUps}
                    onChange={(e) => setManualPushUps(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] tabular-nums"
                  />
                </div>

                {/* 2. Plank (Strictly Max 60 Seconds) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                      {t('assessment.plankLabel', 'Standard Plank Duration')}
                    </label>
                    <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                      Maks. 60s
                    </span>
                  </div>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1.5">
                      {t('assessment.plankHint', 'Max 60s standardized ceiling. Hold neutral torso on forearms.')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      placeholder={t('assessment.plankPlaceholder', 'Value between 0 and 60 seconds')}
                      value={manualPlankSec}
                      onChange={(e) => handlePlankInputChange(e.target.value)}
                      className={`w-full px-3 py-2 bg-white dark:bg-[#081020] border rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none tabular-nums ${
                        plankValidationError
                          ? 'border-rose-500 focus:border-rose-600 bg-rose-50/20'
                          : 'border-[#E4E8EF] dark:border-[#24385E] focus:border-[#315B96] dark:focus:border-[#3B82F6]'
                      }`}
                    />
                    {plankValidationError && (
                      <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{plankValidationError}</span>
                      </p>
                    )}
                  </div>

                  {/* 3. Bodyweight Squat */}
                  <div>
                    <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-0.5">
                      {t('assessment.squatLabel', 'Bodyweight Squats in 60 Seconds')}
                    </label>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1.5">
                      {t('assessment.squatHint', 'Thighs parallel to ground without knee collapse.')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      placeholder={t('assessment.squatPlaceholder', 'e.g. 25')}
                      value={manualSquats}
                      onChange={(e) => setManualSquats(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] tabular-nums"
                    />
                  </div>

                  {/* 4. Pull-up (Only if user has pull-up bar access or gym) */}
                  {hasPullUpBar ? (
                    <div>
                      <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-0.5">
                        {t('assessment.pullupLabel', 'Strict Pull-ups in 60 Seconds')}
                      </label>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1.5">
                        {t('assessment.pullupHint', 'Full chin clearance above bar; controlled eccentric descent.')}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        placeholder={t('assessment.pullupPlaceholder', 'e.g. 6')}
                        value={manualPullUps}
                        onChange={(e) => setManualPullUps(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] tabular-nums"
                      />
                    </div>
                  ) : (
                    <div className="p-3 bg-[#F5F7FA] dark:bg-[#081020] rounded-lg border border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between text-xs text-[#687386] dark:text-[#8FA2BE]">
                      <span>{t('assessment.pullupNoticeNoBar', 'Pull-up test hidden (no access to pull-up bar recorded).')}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* RESISTANCE & GYM MOVEMENTS SECTION */}
              {renderResistanceExerciseSection(false)}

              {/* General Metadata */}
              <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                    {t('assessment.lastMeasured', 'Last Measured / Practiced:')}
                  </label>
                  <input
                    type="date"
                    value={manualLastMeasured}
                    onChange={(e) => setManualLastMeasured(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                    {t('assessment.manualNotesLabel', 'Personal Notes / Physical Sensations (Optional):')}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'en' ? 'e.g. Regular training for the past 2 months' : 'Contoh: Hasil latihan rutin 2 bulan terakhir'}
                    value={manualNotes}
                    onChange={(e) => setManualNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>
            </div>

            {/* Difficulty Flame Rating */}
            <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
              <DifficultyFlameRating
                value={manualDifficulty}
                onChange={(rating) => setManualDifficulty(rating)}
              />
            </div>

            <div className="pt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveMode('select_path')}
                className="px-4 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] text-xs font-medium transition"
              >
                {t('common.back', 'Back')}
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold shadow-sm transition"
              >
                {t('assessment.submitManualBtn', 'Save Baseline & Complete Day 1')}
              </button>
            </div>
          </form>
        )}

        {/* JALUR B: GUIDED ASSESSMENT INTERACTIVE STEP */}
        {activeMode === 'guided_test' && activeTest && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Progress indicators */}
            <div className="flex items-center justify-between text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] pb-2 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
              <span>
                {t('assessment.testOf', `Test ${currentTestIndex + 1} of ${testItems.length}`, { current: currentTestIndex + 1, total: testItems.length })}
              </span>
              <span className="text-[#315B96] dark:text-[#60A5FA]">
                {activeTest.category === 'upper_body'
                  ? (language === 'en' ? 'Upper Body' : 'Tubuh Bagian Atas')
                  : activeTest.category === 'core'
                  ? (language === 'en' ? 'Core' : 'Otot Inti (Core)')
                  : activeTest.category === 'lower_body'
                  ? (language === 'en' ? 'Lower Body' : 'Tubuh Bagian Bawah')
                  : (language === 'en' ? 'Pulling Strength' : 'Kekuatan Tarikan')}
              </span>
            </div>

            {/* Test Card Details */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                  {activeTest.name}
                </h3>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                  {activeTest.description}
                </p>
              </div>

              {/* Form instructions cue */}
              <div className="p-3 bg-white dark:bg-[#111D35] rounded-lg border border-[#E4E8EF] dark:border-[#223457] text-xs space-y-1">
                <p className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{language === 'en' ? 'Form Guidance & Evaluation Standards:' : 'Petunjuk Posisi & Standar Penilaian:'}</span>
                </p>
                <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed text-xs">
                  {activeTest.formInstructions}
                </p>
              </div>

              {/* Joint-safe alternative if applicable */}
              {activeTest.jointAlternative && (
                <div className="p-2.5 rounded-lg bg-[#EAF1FB] dark:bg-[#163063]/60 border border-[#E4E8EF] dark:border-[#3B82F6]/30 text-xs text-[#315B96] dark:text-[#93C5FD] flex items-start gap-2">
                  <HelpCircle className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">{language === 'en' ? 'Joint-Friendly Option: ' : 'Opsi Ramah Sendi: '}</span>
                    <span>{activeTest.jointAlternative}</span>
                  </div>
                </div>
              )}

              {/* INTERACTIVE COMPONENT PER TEST TYPE */}
              {activeTest.type === 'duration_timer' ? (
                /* PLANK TEST: Stopwatch capped strictly at 60 seconds */
                <div className="p-4 bg-white dark:bg-[#111D35] rounded-xl border border-[#E4E8EF] dark:border-[#223457] text-center space-y-3">
                  <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                    {language === 'en' ? 'Plank Duration Stopwatch (Max 60 Seconds)' : 'Penghitung Durasi Plank (Maksimal 60 Detik)'}
                  </span>

                  {/* Timer display */}
                  <div className="inline-flex items-center justify-center p-3 px-6 rounded-2xl bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] tabular-nums">
                    <Clock className="w-5 h-5 text-[#315B96] dark:text-[#60A5FA] mr-2" />
                    <span className="font-mono text-3xl font-extrabold text-[#202938] dark:text-[#F8FAFC]">
                      {timerSeconds}
                    </span>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] ml-1.5 font-bold">
                      {language === 'en' ? '/ 60 Seconds' : '/ 60 Detik'}
                    </span>
                  </div>

                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] max-w-sm mx-auto">
                    {language === 'en' ? (
                      timerSeconds === 60
                        ? 'Maximum 60-second target reached! Result recorded at 60s. Evaluate flame rating below.'
                        : 'Stop timer when form starts breaking down. Record your actual duration.'
                    ) : (
                      timerSeconds === 60
                        ? 'Target maksimal 60 detik tercapai! Hasil dicatat 60 detik. Evaluasi rating kesulitan api di bawah.'
                        : 'Hentikan timer saat teknik mulai goyah. Catat durasi aktual Anda.'
                    )}
                  </p>

                  {/* Timer control buttons */}
                  <div className="flex items-center justify-center gap-2">
                    {!isTimerRunning && timerSeconds === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setTimerMode('stopwatch');
                          setIsTimerRunning(true);
                        }}
                        className="px-5 py-2.5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{t('assessment.startTimer', 'Start Plank Test')}</span>
                      </button>
                    )}

                    {isTimerRunning && (
                      <button
                        type="button"
                        onClick={() => setIsTimerRunning(false)}
                        className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-sm tabular-nums"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>{language === 'en' ? `Stop at Current Second (${timerSeconds}s)` : `Hentikan di Detik Ini (${timerSeconds}s)`}</span>
                      </button>
                    )}

                    {!isTimerRunning && timerSeconds > 0 && (
                      <div className="flex items-center gap-2">
                        {timerSeconds < 60 && (
                          <button
                            type="button"
                            onClick={() => setIsTimerRunning(true)}
                            className="px-3.5 py-2 rounded-xl bg-[#315B96] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] text-white text-xs font-semibold transition"
                          >
                            {language === 'en' ? 'Resume' : 'Lanjutkan'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setIsTimerRunning(false);
                            setTimerSeconds(0);
                          }}
                          className="p-2 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52]"
                          title={language === 'en' ? 'Reset to 0' : 'Ulangi dari 0'}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Manual fine-tune strictly bounded 0 to 60 */}
                  <div className="pt-2 text-xs text-[#687386] dark:text-[#8FA2BE] flex items-center justify-center gap-2 tabular-nums">
                    <span>{language === 'en' ? 'Or fine-tune actual seconds:' : 'Atau sesuaikan detik aktual:'}</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={timerSeconds}
                      onChange={(e) => {
                        const val = Math.min(60, Math.max(0, parseInt(e.target.value, 10) || 0));
                        setTimerSeconds(val);
                      }}
                      className="w-16 px-2 py-1 text-center bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-md font-mono text-xs font-bold text-[#202938] dark:text-[#F8FAFC]"
                    />
                    <span>{language === 'en' ? 'seconds (max 60)' : 'detik (maks. 60)'}</span>
                  </div>
                </div>
              ) : activeTest.type === 'reps_count' ? (
                /* REPS TEST: Rep counter for 60s Clean Reps */
                <div className="p-4 bg-white dark:bg-[#111D35] rounded-xl border border-[#E4E8EF] dark:border-[#223457] space-y-3">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-center sm:text-left">
                      <span className="text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] block">
                        {t('assessment.cleanReps', 'Clean Reps Achieved:')}
                      </span>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                        {language === 'en' ? 'Count only repetitions meeting movement standards within 60 seconds.' : 'Hitung hanya repetisi yang memenuhi instruksi posisi tubuh dalam batas 60 detik.'}
                      </span>
                    </div>

                    {/* Reps stepper */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const current = parseInt(guidedRepsStr, 10) || 0;
                          const next = Math.max(0, current - 1);
                          setGuidedRepsStr(String(next));
                          setTimerSeconds(next);
                        }}
                        className="w-8 h-8 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] font-bold text-base hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC]"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        placeholder="0"
                        value={guidedRepsStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGuidedRepsStr(val);
                          const parsed = parseInt(val, 10);
                          setTimerSeconds(isNaN(parsed) ? 0 : parsed);
                        }}
                        className="w-20 px-2 py-1.5 text-center font-mono text-xl font-bold rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const current = parseInt(guidedRepsStr, 10) || 0;
                          const next = current + 1;
                          setGuidedRepsStr(String(next));
                          setTimerSeconds(next);
                        }}
                        className="w-8 h-8 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] font-bold text-base hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* RESISTANCE / GYM SECTION IN GUIDED TEST */
                renderResistanceExerciseSection(true)
              )}

              {/* RPE DIFFICULTY FLAME RATING (1 to 5) - Evaluated independently */}
              <div className="pt-2">
                <DifficultyFlameRating
                  value={guidedResults[activeTest.id]?.difficultyRating || 3}
                  onChange={(rating) => {
                    setGuidedResults((prev) => ({
                      ...prev,
                      [activeTest.id]: {
                        ...prev[activeTest.id],
                        difficultyRating: rating,
                      },
                    }));
                  }}
                />
              </div>

              {/* Safety & Termination buttons */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    handleRecordGuidedStep(
                      'stopped_pain',
                      timerSeconds,
                      undefined,
                      language === 'en' ? 'Stopped due to joint pain or discomfort threshold.' : 'Dihentikan karena rasa nyeri atau batas kenyamanan fisik.'
                    );
                  }}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{t('assessment.stopPainBtn', 'Stop: Joint Pain / Discomfort')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleRecordGuidedStep('skipped');
                  }}
                  className="text-xs text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]"
                >
                  {t('assessment.skipTestBtn', 'Skip this test')}
                </button>
              </div>
            </div>

            {/* Navigation buttons */}
            <div className="pt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentTestIndex === 0}
                onClick={() => setCurrentTestIndex((prev) => Math.max(0, prev - 1))}
                className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#687386] dark:text-[#B0C0D8] disabled:opacity-40 transition"
              >
                {language === 'en' ? 'Previous Test' : 'Tes Sebelumnya'}
              </button>

              <button
                type="button"
                onClick={() => {
                  handleRecordGuidedStep(
                    'completed',
                    timerSeconds,
                    guidedResults[activeTest.id]?.difficultyRating || 3
                  );
                }}
                className="px-5 py-2.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
              >
                <span>
                  {currentTestIndex === testItems.length - 1
                    ? t('assessment.finishTestBtn', 'Complete & See Summary')
                    : t('common.next', 'Save & Next Test')}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* SUMMARY REVIEW SCREEN */}
        {activeMode === 'summary' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="text-center my-2">
              <div className="w-12 h-12 rounded-full bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center mx-auto mb-2">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('assessment.summaryHeading', 'Day 1 Baseline Evaluation Summary')}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                {t('assessment.summarySubtitle', 'This data will calibrate your training volume, loads, and starting progression tiers.')}
              </p>
            </div>

            {/* Fitness Tests Summary */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block font-athletic-heading">
                {language === 'en' ? 'Standardized Benchmark Movements:' : 'Tolok Ukur Gerakan Terstandarisasi:'}
              </span>
              {testItems
                .filter((item) => item.type !== 'dumbbell_section')
                .map((item) => {
                  const res = guidedResults[item.id];
                  const status = res?.status || 'skipped';
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] bg-[#F5F7FA] dark:bg-[#0B1426] flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                          {item.name}
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                          {t('common.status', 'Status')}:{' '}
                          {status === 'completed'
                            ? (language === 'en' ? 'Completed' : 'Selesai')
                            : status === 'stopped_pain'
                            ? (language === 'en' ? 'Stopped due to physical complaint' : 'Dihentikan karena keluhan fisik')
                            : (language === 'en' ? 'Skipped' : 'Dilewati')}
                        </span>
                      </div>

                      <div className="text-right tabular-nums">
                        {status === 'completed' ? (
                          <>
                            <span className="font-bold text-[#315B96] dark:text-[#60A5FA] block">
                              {res?.durationSeconds !== undefined
                                ? `${res.durationSeconds} ${language === 'en' ? 'Seconds (Max 60)' : 'Detik (Maks 60)'}`
                                : `${res?.reps || 0} ${language === 'en' ? 'Clean Reps' : 'Repetisi Bersih'}`}
                            </span>
                            {res?.difficultyRating && (
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                {t('common.level', 'Level')}: {res.difficultyRating}/5 🔥
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[#687386] dark:text-[#8FA2BE] italic text-xs">
                            {status === 'stopped_pain' ? (language === 'en' ? 'Pain Warning' : 'Peringatan Nyeri') : (language === 'en' ? 'No Score' : 'Tanpa Skor')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Resistance / Gym Records Summary (if any) */}
            {dumbbellRecords.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block font-athletic-heading">
                  {language === 'en' ? `Resistance Capacity History (${dumbbellRecords.length} Exercises):` : `Riwayat Kemampuan ${isFullGym ? 'Latihan Beban Gym' : 'Dumbbell'} (${dumbbellRecords.length} Gerakan):`}
                </span>
                <div className="grid sm:grid-cols-2 gap-2">
                  {dumbbellRecords.map((rec) => {
                    const cat =
                      rec.category ||
                      GYM_ASSESSMENT_EXERCISES.find(
                        (e) => e.name.toLowerCase() === rec.exerciseName.toLowerCase()
                      )?.category ||
                      'other';
                    const catName = getCatName(cat);
                    const badgeClass = CATEGORY_BADGES[cat] || CATEGORY_BADGES.other;
                    const loadStr = formatLoadDisplay(rec.loadType, rec.weightKg, rec.reps, rec.sets);

                    return (
                      <div
                        key={rec.id}
                        className="p-3 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] text-xs space-y-1 tabular-nums"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${badgeClass}`}>
                            {catName}
                          </span>
                          <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] truncate">
                            {rec.exerciseName}
                          </span>
                        </div>
                        <span className="text-[#315B96] dark:text-[#60A5FA] font-bold block text-xs">
                          {loadStr}
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                          {rec.sets} set × {rec.reps} reps
                          {rec.notes ? ` • ${rec.notes}` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setCurrentTestIndex(0);
                  setActiveMode('guided_test');
                }}
                className="px-4 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#B0C0D8] text-xs font-medium transition"
              >
                {t('common.reset', 'Re-test')}
              </button>

              <button
                type="button"
                onClick={handleSaveGuidedSession}
                className="px-5 py-2.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('assessment.finishAssessmentBtn', 'Save Baseline & Complete Day 1')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
