import {
  UserAssessment,
  WorkoutProgram,
  WorkoutDay,
  Exercise,
  UserProfile,
  SpecificEquipment,
  BodyComplaintLocation,
  PersonalizationInsight,
  MovementPattern,
  MovementPatternProficiency,
  ExercisePerformanceLog,
  FitnessGoal,
  ExerciseSelectionDiagnostic,
  FitnessAssessmentSession,
  DataFlowDiagnosticReport,
  DumbbellEquipmentConfig,
  DumbbellType,
  WorkoutSplitType,
  MuscleGrowthStrategy,
  MuscleStrategyRecommendation,
  SplitOptionInfo,
  HypertrophyCatalogItem,
  WeeklyEvaluationRecord,
  DifficultyRating,
  WarmupExercise,
  WorkoutDuration,
} from '../types';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { resolveRegisteredExerciseImageId } from '../data/exerciseImageRegistry';
import { generateWarmupRoutine } from './warmupEngine';
import {
  CapabilityRecordSource,
  getEffectiveCapabilities,
  getPerformanceLogsForExercise,
  getPerformanceLogTimestampMs,
  hasForbiddenOutOfCatalogKeyword,
  isOfficialCapabilityExerciseId,
  resolveCapabilityMapping,
  resolveEffectiveCapabilityForExercise,
  sortAndDeduplicatePerformanceLogs,
} from './capabilitySyncService';
import {
  PHYSICAL_GOAL_DEFINITIONS,
  resolveActivePhysicalGoal,
  evaluateAiRecommendedPhysicalGoal,
  computeUserNutritionTargets,
  normalizePhysicalGoal,
} from './physicalGoalService';

export interface MatchingResult {
  primaryProgram: WorkoutProgram;
  matchScore: number;
  matchReasons: string[];
  alternativePrograms: WorkoutProgram[];
  healthMetrics?: {
    bmi: number;
    bmiCategory: string;
    bmr: number;
    estimatedTdee: number;
    recommendedWaterMl: number;
    dailyCalorieTarget: number;
    proteinGrams?: number;
    carbGrams?: number;
    fatGrams?: number;
  };
  strategyRecommendation?: MuscleStrategyRecommendation;
  aiRecommendedSplit?: WorkoutSplitType;
  splitOptions?: SplitOptionInfo[];
}

// -------------------------------------------------------------
// VETTED SUBSTITUTION EXERCISE LIBRARY
// Provides clean, furniture-free, equipment-strict, and joint-safe alternatives
// -------------------------------------------------------------
export const SUBSTITUTION_EXERCISES: Record<string, Exercise[]> = {
  // Horizontal Push (Chest / Triceps)
  horizontal_push: [
    {
      id: 'sub-machine-chest-press',
      capabilityExerciseId: 'machine_chest_press',
      name: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)',
      targetMuscle: 'Pectoralis Major & Triceps',
      equipment: 'Mesin Chest Press',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Dada & Lengan',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi terkontrol',
      restSeconds: 75,
      coachingCue: 'Atur posisi jok hingga handle setinggi pertengahan dada. Dorong ke depan tanpa mengunci siku keras, tahan kontraksi 1 detik di depan.',
      lowImpactAlternative: 'Machine Chest Press beban ringan',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-pec-deck-fly',
      capabilityExerciseId: 'pec_deck_fly',
      name: 'Pec Deck Machine Chest Fly',
      targetMuscle: 'Pectoralis Major (Isolasi Dada Murni)',
      equipment: 'Mesin Pec Deck Fly',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-14 repetisi',
      restSeconds: 60,
      coachingCue: 'Duduk tegak merapat bantalan. Satukan kedua handle di depan dada dengan siku sedikit rileks tertekuk, remas dada di puncak kontraksi.',
      lowImpactAlternative: 'Standing Cable Chest Fly',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-barbell-bench-press',
      capabilityExerciseId: 'barbell_bench_press',
      name: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)',
      targetMuscle: 'Pectoralis Major, Anterior Deltoids, Triceps',
      equipment: 'Barbell & Flat Bench',
      requiredEquipment: ['barbell', 'bench'],
      targetMuscleGroup: 'Dada & Lengan',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-10 repetisi',
      restSeconds: 90,
      coachingCue: 'Tarik bahu ke belakang dan ke bawah (retraksi skapula). Turunkan bar ke dada bawah terkontrol, dorong naik kuat tanpa mengangkat pantat dari bench.',
      lowImpactAlternative: 'Flat Dumbbell Bench Press',
      contraindicatedBodyParts: ['bahu', 'pergelangan_tangan'],
    },
    {
      id: 'sub-incline-barbell-press',
      capabilityExerciseId: 'incline_bench_press',
      name: 'Incline Barbell Bench Press (Dada Atas)',
      targetMuscle: 'Clavicular Head Pectoralis (Dada Atas) & Triceps',
      equipment: 'Barbell & Incline Bench',
      requiredEquipment: ['barbell', 'bench'],
      targetMuscleGroup: 'Dada Atas & Bahu',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '8-10 repetisi',
      restSeconds: 75,
      coachingCue: 'Atur bangku pada kemiringan 30 derajat. Turunkan bar terkontrol ke dada atas tepat di bawah tulang selangka, lalu dorong naik bertenaga.',
      lowImpactAlternative: 'Flat Dumbbell Bench Press',
      contraindicatedBodyParts: ['bahu', 'pergelangan_tangan'],
    },
    {
      id: 'sub-flat-db-bench-press',
      capabilityExerciseId: 'dumbbell_bench_press',
      name: 'Flat Dumbbell Bench Press di Bench (Full ROM)',
      targetMuscle: 'Pectoralis Major & Triceps',
      equipment: 'Dumbbells & Flat Bench',
      requiredEquipment: ['dumbbells', 'bench'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi',
      restSeconds: 75,
      coachingCue: 'Gunakan bench untuk rentang gerak penuh (full ROM) di bawah garis dada. Rasakan regangan otot dada di bawah, dorong naik terkontrol.',
      lowImpactAlternative: 'Dumbbell Floor Press di Lantai',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-tempo-pushup',
      capabilityExerciseId: 'push_up',
      name: 'Tempo Push-Up 3-1-1 (Time Under Tension)',
      targetMuscle: 'Dada, Bahu Depan, Core',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Turunkan badan selama 3 detik penuh, tahan 1 detik di posisi terbawah tanpa menempel lantai, lalu dorong naik eksplosif 1 detik.',
      lowImpactAlternative: 'Standard Floor Push-Up Terkontrol',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-floor-press',
      capabilityExerciseId: 'dumbbell_bench_press',
      name: 'Dumbbell Floor Press di Lantai',
      targetMuscle: 'Pectoralis Major & Triceps',
      equipment: 'Dumbbells & Matras',
      requiredEquipment: ['dumbbells', 'mat'],
      targetMuscleGroup: 'Dada & Lengan',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-10 repetisi',
      restSeconds: 60,
      coachingCue: 'Berbaring telentang di lantai, tekuk lutut. Turunkan siku perlahan hingga menyentuh lantai tanpa hentakan, lalu dorong ke atas.',
      lowImpactAlternative: 'Standard Floor Push-Up Terkontrol',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-cable-chest-fly',
      capabilityExerciseId: 'cable_chest_fly',
      name: 'Standing Cable Chest Fly (Isolasi Dada Konstan)',
      targetMuscle: 'Pectoralis Major (Sternal & Clavicular)',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-14 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Berdiri stabil dengan satu kaki sedikit di depan, satukan kedua pegangan kabel di depan dada dengan siku sedikit tertekuk konstan.',
      lowImpactAlternative: 'Pec Deck Machine Chest Fly',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-db-chest-fly-bench',
      capabilityExerciseId: 'dumbbell_floor_fly',
      name: 'Flat Bench Dumbbell Fly (Rentang Penuh)',
      targetMuscle: 'Pectoralis Major (Dada Tengah & Luar)',
      equipment: 'Dumbbells & Flat Bench',
      requiredEquipment: ['dumbbells', 'bench'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-14 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Berbaring di bench datar, buka kedua lengan perlahan membentuk busur lebar dengan siku sedikit ditekuk hingga terasa regangan dada, lalu remas ke tengah atas.',
      lowImpactAlternative: 'Dumbbell Floor Press di Lantai',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-standard-floor-pushup',
      capabilityExerciseId: 'push_up',
      name: 'Standard Floor Push-Up Terkontrol',
      targetMuscle: 'Dada, Bahu Depan, Core',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-15 repetisi',
      restSeconds: 60,
      coachingCue: 'Jaga tulang belakang lurus, kunci perut dan bokong. Turunkan dada hingga 5-10 cm dari lantai.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-incline-db-bench-press',
      capabilityExerciseId: 'dumbbell_bench_press',
      name: 'Incline Dumbbell Bench Press di Bench',
      targetMuscle: 'Dada Atas (Clavicular Pectoralis), Bahu Depan, Triceps',
      equipment: 'Dumbbells & Bench Incline',
      requiredEquipment: ['dumbbells', 'bench'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-12 repetisi',
      restSeconds: 75,
      coachingCue: 'Atur sandaran bench 30-45 derajat. Dorong kedua dumbbell ke atas dada atas secara stabil dan turunkan perlahan.',
      lowImpactAlternative: 'Dumbbell Floor Press di Lantai',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-db-floor-fly',
      capabilityExerciseId: 'dumbbell_floor_fly',
      name: 'Dumbbell Floor Fly di Lantai',
      targetMuscle: 'Pektoralis (Dada Tengah) & Bahu Depan',
      equipment: 'Dumbbells & Matras',
      requiredEquipment: ['dumbbells', 'mat'],
      targetMuscleGroup: 'Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Berbaring di lantai, buka kedua lengan perlahan hingga siku belakang menyentuh matras dengan lembut lalu remas dada kembali ke atas.',
      contraindicatedBodyParts: ['bahu'],
    },
  ],

  // Horizontal Pull (Back / Rows)
  horizontal_pull: [
    {
      id: 'sub-deficit-elevated-row',
      capabilityExerciseId: 'inverted_row',
      name: 'Feet-Elevated Inverted Deficit Row (Tempo 3-1-2)',
      targetMuscle: 'Rhomboids, Middle Trapezius, Latissimus Dorsi, Posterior Deltoid, Biceps',
      equipment: 'Palang Rendah & Balok Elevasi Kaki',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Punggung & Belikat',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '8-10 repetisi bersih',
      restSeconds: 75,
      coachingCue: 'Letakkan tumit pada balok stabil, tarik dada hingga menyentuh palang tumpuan dan remas belikat selama 2 detik di puncak.',
      lowImpactAlternative: 'Inverted Horizontal Bodyweight Row',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-heavy-db-row',
      capabilityExerciseId: 'one_arm_dumbbell_row',
      name: 'One-Arm Heavy Dumbbell Row',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '8-10 per sisi',
      restSeconds: 75,
      coachingCue: 'Tumpu satu tangan pada paha atau permukaan stabil. Tarik dumbbell ke arah saku celana belakang dengan siku merapat, remas lats 2 detik di puncak kontraksi.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-barbell-row',
      capabilityExerciseId: 'barbell_row',
      name: 'Barbell Bent-Over Row (Overhand Grip)',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, Trapezius, Biceps',
      equipment: 'Barbell',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-10 repetisi',
      restSeconds: 75,
      coachingCue: 'Engsel pinggul ke belakang dengan punggung netral 45 derajat. Tarik bar ke arah pusar dengan siku merapat, remas belikat di puncak kontraksi.',
      lowImpactAlternative: 'Machine Chest-Supported Row',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-cable-seated-row',
      capabilityExerciseId: 'seated_cable_row',
      name: 'Seated Cable Row V-Bar',
      targetMuscle: 'Latissimus Dorsi & Rhomboids',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Duduk tegak dengan dada membusung, tarik pegangan ke arah perut bawah, tahan 1 detik kontraksi puncak tanpa mengayunkan pinggang.',
      lowImpactAlternative: 'Machine Chest-Supported Row',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-chest-supported-machine-row',
      capabilityExerciseId: 'chest_supported_row',
      name: 'Machine Chest-Supported Row (Bebas Beban Pinggang Bawah)',
      targetMuscle: 'Punggung Tengah & Lats',
      equipment: 'Mesin Chest-Supported Row',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Dada bersandar stabil pada bantalan mesin, tarik kedua handle ke arah pinggul dengan siku terkontrol.',
      lowImpactAlternative: 'Seated Cable Row V-Bar',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-one-arm-db-row',
      capabilityExerciseId: 'one_arm_dumbbell_row',
      name: 'One-Arm Dumbbell Row Terkontrol',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, & Biceps',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 per sisi',
      restSeconds: 60,
      coachingCue: 'Satu tangan dan lutut bertumpu stabil atau satu tangan di paha depan. Tarik dumbbell ke arah pinggul dengan jalur melengkung halus tanpa memutar panggul.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-reverse-pec-deck',
      capabilityExerciseId: 'reverse_pec_deck',
      name: 'Reverse Pec Deck Rear Delt Fly',
      targetMuscle: 'Posterior Deltoids, Rhomboids, Mid Trapezius',
      equipment: 'Mesin Reverse Pec Deck',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Bahu Belakang & Belikat',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi terkontrol',
      restSeconds: 45,
      coachingCue: 'Dada menempel stabil pada bantalan, sapukan kedua lengan ke belakang setinggi bahu dengan kendali penuh tanpa mengangkat bahu ke telinga.',
      lowImpactAlternative: 'Dumbbell Bent-Over Rear Delt Fly',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-db-rear-delt-fly',
      capabilityExerciseId: 'dumbbell_rear_delt_fly',
      name: 'Dumbbell Bent-Over Rear Delt Fly',
      targetMuscle: 'Posterior Deltoid, Rhomboids, Trapezius',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Bahu Belakang & Belikat',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Engsel pinggul ke belakang dengan punggung netral lurus. Angkat kedua dumbbell ke samping setinggi bahu dengan siku sedikit ditekuk, remas bahu belakang di puncak.',
      contraindicatedBodyParts: ['punggung_bawah', 'bahu'],
    },
    {
      id: 'sub-inverted-row-horizontal',
      capabilityExerciseId: 'inverted_row',
      name: 'Inverted Horizontal Bodyweight Row',
      targetMuscle: 'Punggung Tengah, Belikat, & Bisep',
      equipment: 'Palang Rendah',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Punggung & Belikat',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Tubuh lurus seperti plank terbalik, tarik dada ke arah pegangan dengan siku ditarik ke belakang sambil menjepit kedua belikat kuat-kuat.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-band-row',
      capabilityExerciseId: 'resistance_band_row',
      name: 'Resistance Band Row',
      targetMuscle: 'Punggung Tengah & Lats',
      equipment: 'Resistance Band & Matras',
      requiredEquipment: ['resistance_bands', 'mat'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12 repetisi',
      restSeconds: 45,
      coachingCue: 'Tarik kedua pegangan resistance band ke arah perut dengan dada tegak dan belikat saling merapat.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-standing-hinge-row',
      capabilityExerciseId: 'one_arm_dumbbell_row',
      name: 'One-Arm Dumbbell Row (Penopang Kokoh)',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, Posterior Deltoid',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 per sisi',
      restSeconds: 60,
      coachingCue: 'Tumpukan satu tangan pada penyangga kokoh, jaga punggung rata dan tarik dumbbell ke arah pinggul.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-cable-rear-delt-fly',
      capabilityExerciseId: 'reverse_pec_deck',
      name: 'Cable Rear Delt Fly (Bahu Belakang)',
      targetMuscle: 'Posterior Deltoid, Rhomboids, Middle Trapezius',
      equipment: 'Mesin Cable',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Bahu Belakang & Punggung Atas',
      movementPattern: 'horizontal_pull',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Tarik silang kedua kabel setinggi bahu membentuk busur lebar dengan bahu tetap rileks turun jauh dari telinga.',
      contraindicatedBodyParts: ['bahu'],
    },
  ],

  // Vertical Pull (Pull-up / Lat Pulldown)
  vertical_pull: [
    {
      id: 'sub-c2b-lsit-pullup',
      capabilityExerciseId: 'pull_up',
      name: 'Chest-to-Bar L-Sit Pull-Up di Palang',
      targetMuscle: 'Latissimus Dorsi, Biceps Brachii, Core (Rectus Abdominis), Rhomboids',
      equipment: 'Palang Tarik (Pull-up Bar)',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-8 repetisi bersih (Tempo 2-1-2)',
      restSeconds: 90,
      coachingCue: 'Kaki diangkat lurus ke depan membentuk sudut 90 derajat (L-sit). Tarik tubuh eksplosif hingga tulang selangka menyentuh palang tanpa ayunan kipping.',
      lowImpactAlternative: 'Pull-Up Bersih di Palang',
      harderVariation: 'Weighted Pull-Up di Palang',
      easierVariation: 'Pull-Up Bersih di Palang',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-weighted-pullup',
      capabilityExerciseId: 'pull_up',
      name: 'Weighted Pull-Up di Palang',
      targetMuscle: 'Latissimus Dorsi, Biceps, Brachialis',
      equipment: 'Palang Tarik & Dumbbell',
      requiredEquipment: ['pull_up_bar', 'dumbbells'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-8 repetisi',
      restSeconds: 90,
      coachingCue: 'Jepit dumbbell stabil di antara kedua telapak kaki atau gantungkan beban pada belt. Tarik dagu melampaui bar dari posisi dead-hang netral penuh.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-lat-pulldown',
      capabilityExerciseId: 'lat_pulldown',
      name: 'Lat Pulldown Cable Machine',
      targetMuscle: 'Latissimus Dorsi, Biceps, Rhomboids',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi',
      restSeconds: 75,
      coachingCue: 'Tarik palang ke arah dada bagian atas dengan siku mengarah ke bawah panggul. Kontrol gerakan naik selama 2-3 detik untuk stimulus hipertrofi optimal.',
      lowImpactAlternative: 'Seated Cable Row V-Bar',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-assisted-pull-up-machine',
      capabilityExerciseId: 'assisted_pull_up',
      name: 'Assisted Pull-Up (Mesin Counterweight)',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps',
      equipment: 'Mesin Assisted Pull-Up',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '8-12 repetisi bersih',
      restSeconds: 75,
      coachingCue: 'Berlutut atau berdiri di platform penyeimbang mesin, tarik tubuh naik hingga dagu melampaui palang lalu turunkan terkontrol.',
      lowImpactAlternative: 'Lat Pulldown Cable Machine',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-pullup-clean',
      capabilityExerciseId: 'pull_up',
      name: 'Pull-Up Bersih di Palang',
      targetMuscle: 'Latissimus Dorsi, Biceps, Rhomboids',
      equipment: 'Palang Tarik (Pull-up Bar)',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 3,
      reps: '8-12 repetisi bersih',
      restSeconds: 75,
      coachingCue: 'Gantung pada palang dengan genggaman overhand, tarik dada ke atas hingga dagu melampaui bar tanpa ayunan kaki. Turunkan perlahan 2-3 detik.',
      lowImpactAlternative: 'Inverted Horizontal Bodyweight Row',
      easierVariation: 'Strict Pull-Up + 2 Negative Dropset di Palang',
      harderVariation: 'Chest-to-Bar L-Sit Pull-Up di Palang',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-negative-pullup',
      capabilityExerciseId: 'pull_up',
      name: 'Strict Pull-Up + 2 Negative Dropset di Palang',
      targetMuscle: 'Latissimus Dorsi & Biceps',
      equipment: 'Palang Tarik (Pull-up Bar)',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Punggung & Lengan',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '3-5 reps + 2 negative dropset',
      restSeconds: 75,
      coachingCue: 'Lakukan repetisi bersih semampu Anda, lalu lanjutkan dengan 2 repetisi negatif (lompat naik, tahan turun terkontrol 4 detik).',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-band-lat-pulldown',
      capabilityExerciseId: 'resistance_band_lat_pulldown',
      name: 'Kneeling Resistance Band Lat Pulldown',
      targetMuscle: 'Latissimus Dorsi',
      equipment: 'Resistance Band',
      requiredEquipment: ['resistance_bands'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'accessory',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12 repetisi',
      restSeconds: 45,
      coachingCue: 'Pegang band di atas kepala, tarik tangan ke samping bawah membentuk huruf W dan kencangkan otot punggung bawah belikat.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-db-pullover',
      capabilityExerciseId: 'dumbbell_pullover',
      name: 'Dumbbell Pullover di Matras',
      targetMuscle: 'Lats & Pectoralis Minor',
      equipment: 'Dumbbells & Matras',
      requiredEquipment: ['dumbbells', 'mat'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Berbaring telentang, pegang satu dumbbell dengan kedua tangan di atas dada. Turunkan dumbbell ke belakang kepala terkontrol sambil merasakan regangan lats.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-assisted-pullup',
      capabilityExerciseId: 'pull_up',
      name: 'Assisted / Negative Pull-Up di Palang',
      targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps',
      equipment: 'Palang Tarik (Pull-up Bar)',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Punggung',
      movementPattern: 'vertical_pull',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '5-8 repetisi terkontrol',
      restSeconds: 75,
      coachingCue: 'Gunakan bantuan tolakan kaki ringan atau band untuk naik, lalu turunkan tubuh sangat perlahan selama 3-4 detik.',
      contraindicatedBodyParts: ['bahu'],
    },
  ],

  // Vertical Push (Shoulders / Overhead)
  vertical_push: [
    {
      id: 'sub-machine-shoulder-press',
      capabilityExerciseId: 'machine_shoulder_press',
      name: 'Shoulder Press Machine (Mesin Terpandu)',
      targetMuscle: 'Anterior & Lateral Deltoids, Triceps',
      equipment: 'Mesin Shoulder Press',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi terkontrol',
      restSeconds: 75,
      coachingCue: 'Duduk tegak merapat bantalan, pegang handle setinggi telinga, dorong ke atas secara halus tanpa mengunci siku keras di puncak.',
      lowImpactAlternative: 'Seated Dumbbell Shoulder Press di Bench',
      contraindicatedBodyParts: ['bahu', 'leher'],
    },
    {
      id: 'sub-seated-shoulder-press',
      capabilityExerciseId: 'seated_shoulder_press',
      name: 'Seated Barbell Shoulder Press',
      targetMuscle: 'Anterior & Lateral Deltoids, Triceps',
      equipment: 'Barbell & Bench',
      requiredEquipment: ['barbell', 'bench'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-10 repetisi',
      restSeconds: 90,
      coachingCue: 'Duduk tegak di bench bersandaran, dorong barbell dari setinggi tulang selangka tegak lurus ke atas kepala dengan punggung stabil.',
      lowImpactAlternative: 'Shoulder Press Machine (Mesin Terpandu)',
      contraindicatedBodyParts: ['bahu', 'leher'],
    },
    {
      id: 'sub-barbell-ohp',
      capabilityExerciseId: 'seated_shoulder_press',
      name: 'Standing Barbell Overhead Press',
      targetMuscle: 'Anterior & Lateral Deltoids, Clavicular Pectoral, Triceps, Core',
      equipment: 'Barbell',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-8 repetisi',
      restSeconds: 90,
      coachingCue: 'Kunci glutes dan perut, dorong bar dari tinggi tulang selangka tegak lurus ke atas kepala tanpa menekuk lutut.',
      lowImpactAlternative: 'Seated Dumbbell Shoulder Press di Bench',
      contraindicatedBodyParts: ['bahu', 'leher', 'punggung_bawah'],
    },
    {
      id: 'sub-seated-db-shoulder-press',
      capabilityExerciseId: 'dumbbell_shoulder_press',
      name: 'Seated Dumbbell Shoulder Press di Bench',
      targetMuscle: 'Anterior & Lateral Deltoids, Triceps',
      equipment: 'Dumbbells & Bench',
      requiredEquipment: ['dumbbells', 'bench'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-10 repetisi',
      restSeconds: 75,
      coachingCue: 'Duduk dengan sandaran tegak 80-85 derajat, dorong dumbbell ke atas kepala secara sinkron terkontrol.',
      lowImpactAlternative: 'Standing Dumbbell Overhead Press',
      contraindicatedBodyParts: ['bahu', 'leher'],
    },
    {
      id: 'sub-db-standing-press',
      capabilityExerciseId: 'dumbbell_shoulder_press',
      name: 'Standing Dumbbell Overhead Press',
      targetMuscle: 'Anterior & Lateral Deltoids, Triceps',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10 repetisi',
      restSeconds: 60,
      coachingCue: 'Dorong kedua dumbbell ke atas hingga lengan lurus netral, kunci otot perut.',
      contraindicatedBodyParts: ['bahu', 'leher'],
    },
    {
      id: 'sub-floor-pike-pushup',
      capabilityExerciseId: 'pike_push_up',
      name: 'Pike Push-Up di Lantai',
      targetMuscle: 'Bahu Depan & Triceps',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'vertical_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-10 repetisi',
      restSeconds: 60,
      coachingCue: 'Bentuk huruf V terbalik, turunkan kepala pelan ke arah depan tangan membentuk sudut segitiga siku.',
      contraindicatedBodyParts: ['bahu', 'pergelangan_tangan'],
    },
  ],

  // Lunges / Single Leg
  lunge: [
    {
      id: 'sub-forward-bodyweight-lunge',
      capabilityExerciseId: 'bodyweight_lunge',
      name: 'Forward Bodyweight Lunge di Lantai',
      targetMuscle: 'Quadriceps, Glutes, Hamstrings, Keseimbangan',
      equipment: 'Lantai Rata',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Paha & Bokong',
      movementPattern: 'lunge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10 per kaki',
      restSeconds: 60,
      coachingCue: 'Langkahkan satu kaki ke depan, turunkan pinggul vertikal dengan torso tegak hingga lutut depan sekitar 90 derajat lalu dorong kembali.',
      contraindicatedBodyParts: ['lutut', 'pergelangan_kaki'],
    },
    {
      id: 'sub-glute-bridge-lunge-alt',
      capabilityExerciseId: 'glute_bridge',
      name: 'Glute Bridge di Matras (Bebas Tekanan Lutut)',
      targetMuscle: 'Glutes, Hamstrings, Pelvic Stabilizer',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'accessory',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12 repetisi',
      restSeconds: 45,
      coachingCue: 'Angkat pinggul melalui dorongan tumit dalam posisi glute bridge, 100% bebas tekanan pada sendi lutut depan.',
      contraindicatedBodyParts: [],
    },
  ],

  // Hinge / Posterior Chain
  hinge: [
    {
      id: 'sub-barbell-deadlift',
      capabilityExerciseId: 'barbell_conventional_deadlift',
      name: 'Barbell Conventional Deadlift',
      targetMuscle: 'Hamstrings, Glutes, Erector Spinae, Trapezius, Core',
      equipment: 'Barbell',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Paha Belakang & Punggung',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '5-8 repetisi',
      restSeconds: 90,
      coachingCue: 'Kaki selebar panggul, genggam bar tepat di luar paha. Kunci punggung lurus netral, dorong lantai menjauh melalui tumit hingga berdiri tegak.',
      lowImpactAlternative: 'Barbell Romanian Deadlift',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-barbell-rdl',
      capabilityExerciseId: 'romanian_deadlift',
      name: 'Barbell Romanian Deadlift',
      targetMuscle: 'Hamstrings & Gluteus Maximus',
      equipment: 'Barbell',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Paha Belakang & Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '8-10 repetisi',
      restSeconds: 75,
      coachingCue: 'Luncurkan bar menempel pada paha saat mendorong panggul ke belakang. Lutut sedikit tertekuk diam, rasakan tarikan hamstring di bawah lutut.',
      lowImpactAlternative: 'Dumbbell Romanian Deadlift',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-seated-leg-curl',
      capabilityExerciseId: 'seated_leg_curl',
      name: 'Seated Leg Curl Machine',
      targetMuscle: 'Hamstrings (Fleksi Lutut Terisolasi)',
      equipment: 'Mesin Seated Leg Curl',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Paha Belakang',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '10-12 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Duduk tegak merapat bantalan kursi. Tekuk lutut menarik bantalan ke arah bawah bokong, tahan kontraksi 1 detik di posisi puncak regangan.',
      lowImpactAlternative: 'Floor Glute Bridge',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-db-rdl-floor',
      capabilityExerciseId: 'dumbbell_romanian_deadlift',
      name: 'Dumbbell Romanian Deadlift',
      targetMuscle: 'Hamstrings & Glutes',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Paha Belakang & Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Luncurkan dumbbell dekat kaki saat mendorong pantat ke belakang dengan punggung lurus.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-db-sumo-deadlift',
      capabilityExerciseId: 'dumbbell_sumo_deadlift',
      name: 'Dumbbell Sumo Deadlift',
      targetMuscle: 'Glutes, Hamstrings, Adductors, Core',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Paha Belakang & Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Buka kaki lebih lebar dari bahu dengan ujung kaki mengarah serong keluar, angkat dumbbell dari tengah dengan dada tegak dan dorongan tumit.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-single-leg-rdl',
      capabilityExerciseId: 'bodyweight_rdl_hinge',
      name: 'Single-Leg Romanian Deadlift Bodyweight',
      targetMuscle: 'Hamstrings, Gluteus Medius, Stabilizer Panggul',
      equipment: 'Lantai Rata',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Paha Belakang & Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-10 per kaki',
      restSeconds: 60,
      coachingCue: 'Engsel pinggul ke belakang dengan satu kaki terangkat lurus ke belakang. Punggung lurus netral, rasakan kontraksi penuh pada hamstring penopang.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-sliding-leg-curl',
      capabilityExerciseId: 'sliding_hamstring_curl',
      name: 'Sliding Floor Hamstring Curl di Matras',
      targetMuscle: 'Hamstrings & Glutes',
      equipment: 'Matras & Slider Lantai',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Paha Belakang',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Berbaring telentang dalam posisi glute bridge, geser tumit menjauh lalu tarik kembali ke arah pantat dengan meremas hamstring.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-glute-bridge-hinge',
      capabilityExerciseId: 'glute_bridge',
      name: 'Floor Glute Bridge',
      targetMuscle: 'Glutes & Hamstrings',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Bokong',
      movementPattern: 'hinge',
      exerciseCategory: 'accessory',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12 repetisi',
      restSeconds: 45,
      coachingCue: 'Dorong pinggul naik melalui tumit, kunci bokong 1 detik di puncak tanpa melengkungkan pinggang.',
      contraindicatedBodyParts: [],
    },
  ],

  // Squats / Lower Body Push
  squat: [
    {
      id: 'sub-barbell-back-squat',
      capabilityExerciseId: 'barbell_back_squat',
      name: 'Barbell Back Squat',
      targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors, Core',
      equipment: 'Barbell & Squat Rack',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Kaki & Paha',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'advanced',
      sets: 4,
      reps: '6-10 repetisi',
      restSeconds: 90,
      coachingCue: 'Posisikan bar di bahu atas. Tarik nafas ke dalam diafragma (bracing), turunkan panggul hingga lipatan paha sejajar lutut, dorong naik kuat.',
      lowImpactAlternative: 'Leg Press Machine',
      contraindicatedBodyParts: ['lutut', 'punggung_bawah'],
    },
    {
      id: 'sub-leg-press',
      capabilityExerciseId: 'leg_press',
      name: 'Leg Press Machine',
      targetMuscle: 'Quadriceps & Gluteus Maximus',
      equipment: 'Mesin Leg Press 45°',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Kaki & Paha',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '10-12 repetisi',
      restSeconds: 75,
      coachingCue: 'Punggung dan bokong menempel rapat pada bantalan kursi. Turunkan platform beban hingga lutut 90 derajat, dorong melalui tumit tanpa mengunci lutut keras.',
      lowImpactAlternative: 'Bodyweight Squat Terkontrol',
      contraindicatedBodyParts: ['lutut'],
    },
    {
      id: 'sub-smith-squat',
      capabilityExerciseId: 'smith_machine_squat',
      name: 'Smith Machine Squat',
      targetMuscle: 'Quadriceps & Gluteus Maximus',
      equipment: 'Smith Machine',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Kaki & Paha',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '8-12 repetisi',
      restSeconds: 75,
      coachingCue: 'Posisikan kaki sedikit di depan garis bar Smith Machine. Turunkan panggul hingga paha paralel dengan lantai dan dorong naik melalui tumit secara stabil.',
      lowImpactAlternative: 'Leg Press Machine',
      contraindicatedBodyParts: ['lutut'],
    },
    {
      id: 'sub-leg-extension',
      capabilityExerciseId: 'leg_extension',
      name: 'Seated Leg Extension Machine',
      targetMuscle: 'Quadriceps (Rectus Femoris)',
      equipment: 'Mesin Seated Leg Extension',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Paha Depan',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Duduk tegak merapat bantalan kursi. Ekstensi lutut mengangkat bantalan kaki, tahan 1 detik di puncak kontraksi, turunkan terkontrol 3 detik.',
      lowImpactAlternative: 'Bodyweight Squat Terkontrol',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-db-goblet-squat',
      capabilityExerciseId: 'dumbbell_goblet_squat',
      name: 'Dumbbell Goblet Squat',
      targetMuscle: 'Quads, Glutes, Core',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Kaki & Paha',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Pegang satu dumbbell vertikal di depan dada, turunkan pinggul terkontrol hingga paha sejajar lantai tanpa membulatkan punggung.',
      contraindicatedBodyParts: ['lutut', 'punggung_bawah'],
    },
    {
      id: 'sub-tempo-squat',
      capabilityExerciseId: 'bodyweight_squat',
      name: 'Tempo Squat 3-1-1 di Lantai',
      targetMuscle: 'Quads & Glutes',
      equipment: 'Lantai Rata',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Kaki',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 60,
      coachingCue: 'Turun perlahan 3 detik penuh, jeda 1 detik di posisi paralel, dorong naik kuat tanpa menghentak lutut.',
      contraindicatedBodyParts: ['lutut'],
    },
    {
      id: 'sub-bodyweight-squat',
      capabilityExerciseId: 'bodyweight_squat',
      name: 'Bodyweight Squat Terkontrol',
      targetMuscle: 'Quads & Glutes',
      equipment: 'Lantai Rata',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Kaki',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Buka kaki selebar bahu, turunkan pinggul seperti hendak duduk, dada tetap tegak dan tumit menapak kuat.',
      contraindicatedBodyParts: ['lutut'],
    },
    {
      id: 'sub-bodyweight-thruster',
      capabilityExerciseId: 'bodyweight_thruster',
      name: 'Bodyweight Thruster (Squat to Reach)',
      targetMuscle: 'Quadriceps, Glutes, Bahu, Sistem Kardiorespirasi',
      equipment: 'Lantai Rata',
      requiredEquipment: ['bodyweight'],
      targetMuscleGroup: 'Seluruh Tubuh',
      movementPattern: 'squat',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Turun ke posisi squat penuh lalu dorong tubuh berdiri sambil meraih kedua tangan lurus ke atas kepala secara terkontrol.',
      contraindicatedBodyParts: ['lutut', 'bahu'],
    },
    {
      id: 'sub-glute-bridge',
      capabilityExerciseId: 'glute_bridge',
      name: 'Floor Glute Bridge (Ramah Sendi Lutut)',
      targetMuscle: 'Glutes & Hamstrings',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Bokong & Paha Belakang',
      movementPattern: 'hinge',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Berbaring telentang di lantai, tekuk lutut, tekan tumit ke lantai dan angkat pinggul ke atas tanpa membebani tempurung lutut.',
      contraindicatedBodyParts: [],
    },
  ],

  // Core / Abdominals
  core: [
    {
      id: 'sub-hanging-toes-bar',
      capabilityExerciseId: 'hanging_leg_raise',
      name: 'Hanging Leg Raise di Palang',
      targetMuscle: 'Rectus Abdominis Bawah, Transverse Abdominis, Hip Flexors, Grip Forearm',
      equipment: 'Palang Tarik',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'advanced',
      sets: 3,
      reps: '12-15 repetisi bersih',
      restSeconds: 60,
      coachingCue: 'Gantung stabil di palang tanpa mengayunkan panggul. Angkat tungkai ke arah depan atas, turunkan eksentrik terkontrol 3 detik tanpa hentakan.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-forearm-plank',
      capabilityExerciseId: 'plank',
      name: 'Forearm Plank di Matras',
      targetMuscle: 'Anterior Core & Shoulder Stability',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '30-45 detik hold',
      restSeconds: 45,
      coachingCue: 'Tumpu beban pada lengan bawah bukan telapak tangan. Kunci perut dan bokong membentuk satu garis lurus netral.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-weighted-crunch',
      capabilityExerciseId: 'weighted_crunch',
      name: 'Abdominal Crunch di Matras',
      targetMuscle: 'Rectus Abdominis (Otot Perut Depan)',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      optionalEquipment: ['dumbbells'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '12-15 repetisi terkontrol',
      restSeconds: 45,
      coachingCue: 'Tekuk tulang belakang atas mengangkat bahu dari matras dengan kontraksi otot perut, tahan 1 detik di puncak lalu turunkan perlahan.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-mountain-climbers',
      capabilityExerciseId: 'mountain_climbers',
      name: 'Mountain Climbers',
      targetMuscle: 'Core Anterior, Hip Flexors, Bahu, Kardio',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '30-45 detik',
      restSeconds: 45,
      coachingCue: 'Mulai dari posisi high plank stabil, tarik lutut bergantian ke arah dada dengan pinggul sejajar bahu.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-bicycle-crunches',
      capabilityExerciseId: 'bicycle_crunches',
      name: 'Bicycle Crunches di Matras',
      targetMuscle: 'Obliques & Rectus Abdominis',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '16-20 repetisi total',
      restSeconds: 45,
      coachingCue: 'Putar bahu menuju lutut berlawanan secara terkontrol tanpa menarik leher dengan tangan.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-russian-twist',
      capabilityExerciseId: 'russian_twist',
      name: 'Russian Twists di Matras',
      targetMuscle: 'Obliques, Transversus Abdominis, Rotasi Core',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      optionalEquipment: ['dumbbells'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '16-20 repetisi total',
      restSeconds: 45,
      coachingCue: 'Duduk dengan punggung netral sedikit condong, putar batang tubuh ke kiri dan kanan secara stabil melalui otot perut.',
      contraindicatedBodyParts: ['punggung_bawah'],
    },
    {
      id: 'sub-pallof-press',
      capabilityExerciseId: 'pallof_press',
      name: 'Pallof Press Anti-Rotasi Core',
      targetMuscle: 'Deep Core, Obliques, Penstabil Tulang Belakang',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      optionalEquipment: ['resistance_bands', 'cable_machine'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '10-12 per sisi',
      restSeconds: 45,
      coachingCue: 'Dorong tangan lurus ke depan dada sambil mengunci panggul dan rusuk tetap netral tanpa terpuntir.',
      contraindicatedBodyParts: [],
    },
    {
      id: 'sub-hanging-knee-raise',
      capabilityExerciseId: 'hanging_leg_raise',
      name: 'Hanging Knee Raise di Palang',
      targetMuscle: 'Rectus Abdominis Bawah, Core, Grip',
      equipment: 'Palang Tarik',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-14 repetisi',
      restSeconds: 60,
      coachingCue: 'Menggantung stabil tanpa mengayun, tekuk dan angkat kedua lutut tinggi ke arah dada sambil menggulung panggul.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-straight-leg-raise',
      capabilityExerciseId: 'lying_leg_raise',
      name: 'Lying Straight Leg Raise di Matras',
      targetMuscle: 'Rectus Abdominis Bawah, Core',
      equipment: 'Matras',
      requiredEquipment: ['bodyweight', 'mat'],
      targetMuscleGroup: 'Otot Inti',
      movementPattern: 'core',
      exerciseCategory: 'core',
      difficultyLevel: 'beginner',
      sets: 3,
      reps: '10-14 repetisi',
      restSeconds: 45,
      coachingCue: 'Tekan punggung bawah rata menempel ke matras, angkat kedua kaki lurus ke atas lalu turunkan perlahan.',
      contraindicatedBodyParts: [],
    },
  ],

  // Calves & Targeted Accessories
  isolation: [
    {
      id: 'sub-barbell-bicep-curl',
      capabilityExerciseId: 'barbell_ez_biceps_curl',
      name: 'Barbell Standing Biceps Curl',
      targetMuscle: 'Biceps Brachii & Forearms',
      equipment: 'Barbell',
      requiredEquipment: ['barbell'],
      targetMuscleGroup: 'Lengan',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-12 repetisi',
      restSeconds: 60,
      coachingCue: 'Berdiri tegak, kunci siku di samping tubuh, angkat bar dengan kontraksi bisep tanpa mengayunkan pinggang.',
      contraindicatedBodyParts: ['pergelangan_tangan', 'siku'],
    },
    {
      id: 'sub-cable-lateral-raise',
      capabilityExerciseId: 'cable_lateral_raise',
      name: 'Cable Lateral Raise',
      targetMuscle: 'Lateral Deltoids (Tegangan Konstan)',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Atur pulley kabel setinggi paha. Tarik kabel ke samping setinggi bahu dengan kendali penuh melawan tahanan kontinu kabel.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-cable-tricep-pushdown',
      capabilityExerciseId: 'cable_triceps_pushdown',
      name: 'Cable Triceps Pushdown',
      targetMuscle: 'Triceps Brachii (Lateral & Medial Head)',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Lengan Belakang (Triceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-14 repetisi',
      restSeconds: 45,
      coachingCue: 'Kunci kedua siku di samping rusuk, dorong kabel ke bawah hingga lengan lurus netral, remas trisep 1 detik di bawah.',
      contraindicatedBodyParts: ['siku'],
    },
    {
      id: 'sub-overhead-cable-tricep-ext',
      capabilityExerciseId: 'overhead_cable_triceps_extension',
      name: 'Overhead Cable Triceps Extension',
      targetMuscle: 'Triceps Brachii (Long Head Stretch)',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Lengan Belakang (Triceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 45,
      coachingCue: 'Berdiri membelakangi mesin kabel, condongkan torso sedikit ke depan, luruskan kedua siku ke depan atas hingga trisep berkontraksi penuh.',
      contraindicatedBodyParts: ['siku', 'bahu'],
    },
    {
      id: 'sub-skull-crusher',
      capabilityExerciseId: 'skull_crusher',
      name: 'Skull Crusher EZ-Bar Triceps Extension',
      targetMuscle: 'Triceps Brachii (Long & Medial Head)',
      equipment: 'Barbell & Bench',
      requiredEquipment: ['barbell', 'bench'],
      targetMuscleGroup: 'Lengan Belakang (Triceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-12 repetisi terkontrol',
      restSeconds: 60,
      coachingCue: 'Berbaring stabil di flat bench, arahkan lengan atas sedikit miring ke belakang. Tekuk siku menurunkan bar ke atas kepala, dorong naik dengan kontraksi trisep.',
      lowImpactAlternative: 'Cable Triceps Pushdown',
      contraindicatedBodyParts: ['siku'],
    },
    {
      id: 'sub-parallel-bar-dips',
      capabilityExerciseId: 'bodyweight_dips',
      name: 'Parallel Bar Dips',
      targetMuscle: 'Triceps, Dada Bawah, Bahu Depan',
      equipment: 'Parallel Bars',
      requiredEquipment: ['pull_up_bar'],
      targetMuscleGroup: 'Lengan Belakang & Dada',
      movementPattern: 'horizontal_push',
      exerciseCategory: 'main_compound',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '8-12 repetisi bersih',
      restSeconds: 60,
      coachingCue: 'Turunkan tubuh secara terkontrol hingga lengan atas sejajar lantai lalu dorong kuat kembali ke atas dengan bahu turun stabil.',
      contraindicatedBodyParts: ['bahu', 'siku'],
    },
    {
      id: 'sub-cable-bicep-curl',
      capabilityExerciseId: 'cable_biceps_curl',
      name: 'Cable Biceps Curl',
      targetMuscle: 'Biceps Brachii (Tegangan Penuh di Titik Puncak)',
      equipment: 'Cable Machine',
      requiredEquipment: ['cable_machine'],
      targetMuscleGroup: 'Lengan Depan (Biceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 45,
      coachingCue: 'Berdiri tegak, kunci siku di samping tubuh, tekuk lengan menarik kabel ke arah dada atas dengan kontraksi puncak tanpa mengayunkan pinggang.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-preacher-curl-machine',
      capabilityExerciseId: 'preacher_curl',
      name: 'Preacher Curl Machine',
      targetMuscle: 'Biceps Brachii (Short Head)',
      equipment: 'Mesin Preacher Curl',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Lengan Depan (Biceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi terkontrol',
      restSeconds: 45,
      coachingCue: 'Sandarkan lengan atas penuh pada bantalan miring. Angkat handle tanpa mengangkat siku dari bantalan, turunkan eksentrik 3 detik.',
      contraindicatedBodyParts: ['siku', 'pergelangan_tangan'],
    },
    {
      id: 'sub-db-lateral-raises',
      capabilityExerciseId: 'dumbbell_lateral_raise',
      name: 'Dumbbell Lateral Raises Terkontrol',
      targetMuscle: 'Lateral Deltoids',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Bahu',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Angkat lengan ke samping setinggi bahu dengan siku sedikit lunak, jangan mengayunkan torso.',
      contraindicatedBodyParts: ['bahu'],
    },
    {
      id: 'sub-db-hammer-curls',
      capabilityExerciseId: 'hammer_curl',
      name: 'Dumbbell Hammer Curls',
      targetMuscle: 'Brachialis, Biceps, Forearms',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Lengan',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 45,
      coachingCue: 'Telapak tangan saling berhadapan sepanjang gerakan, perkuat cengkeraman lengan tanpa mengayunkan siku.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-db-bicep-curl',
      capabilityExerciseId: 'dumbbell_biceps_curl',
      name: 'Dumbbell Standing Biceps Curl',
      targetMuscle: 'Biceps Brachii (Short & Long Head)',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Lengan Depan (Biceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 45,
      coachingCue: 'Berdiri tegak, kunci siku di samping rusuk. Angkat dumbbell dengan memutar telapak tangan menghadap dada (supinasi penuh), tahan 1 detik di puncak.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-db-concentration-curl',
      capabilityExerciseId: 'dumbbell_biceps_curl',
      name: 'Dumbbell Biceps Curl Duduk',
      targetMuscle: 'Biceps Brachii Peak',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Lengan Depan (Biceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 per sisi',
      restSeconds: 45,
      coachingCue: 'Sandarkan siku pada paha bagian dalam. Lakukan curl tanpa momentum tubuh untuk mengisolasi puncak bisep secara maksimal.',
      contraindicatedBodyParts: ['pergelangan_tangan'],
    },
    {
      id: 'sub-overhead-db-tricep-ext',
      capabilityExerciseId: 'overhead_dumbbell_triceps_extension',
      name: 'Overhead Dumbbell Triceps Extension',
      targetMuscle: 'Triceps Brachii (Long Head)',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Lengan Belakang (Triceps)',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '10-12 repetisi',
      restSeconds: 45,
      coachingCue: 'Pegang satu dumbbell dengan kedua tangan di atas kepala. Tekuk siku menurunkan beban ke belakang kepala secara terkontrol, dorong kembali ke atas.',
      contraindicatedBodyParts: ['siku', 'bahu'],
    },
    {
      id: 'sub-machine-calf-raise',
      capabilityExerciseId: 'standing_calf_raise',
      name: 'Standing Calf Raise Machine',
      targetMuscle: 'Betis (Gastrocnemius & Soleus)',
      equipment: 'Mesin Calf Raise',
      requiredEquipment: ['gym_machine'],
      targetMuscleGroup: 'Betis',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 4,
      reps: '12-16 repetisi terkontrol',
      restSeconds: 45,
      coachingCue: 'Tempatkan bantalan bahu secara stabil, turunkan tumit penuh di platform untuk regangan maksimal lalu jinjit tinggi dan tahan 1-2 detik di puncak.',
      contraindicatedBodyParts: ['pergelangan_kaki', 'telapak_kaki'],
    },
    {
      id: 'sub-db-tricep-kickback',
      capabilityExerciseId: 'dumbbell_triceps_kickback',
      name: 'Dumbbell Triceps Kickback',
      targetMuscle: 'Triceps Brachii',
      equipment: 'Dumbbells',
      requiredEquipment: ['dumbbells'],
      targetMuscleGroup: 'Lengan',
      movementPattern: 'isolation',
      exerciseCategory: 'accessory',
      difficultyLevel: 'intermediate',
      sets: 3,
      reps: '12-15 repetisi',
      restSeconds: 45,
      coachingCue: 'Condongkan badan dengan punggung netral, kunci siku atas diam sejajar torso lalu luruskan lengan bawah ke belakang hingga triceps berkontraksi penuh.',
      contraindicatedBodyParts: ['siku'],
    },
  ],
};

// -------------------------------------------------------------
// HELPER: Extract User's Verified Equipment Set
// -------------------------------------------------------------
export function getUserEquippedTools(assessment?: UserAssessment, user?: UserProfile): SpecificEquipment[] {
  if (!assessment && !user) return ['bodyweight', 'mat'];

  const userAssessment = assessment || user?.assessment;

  // 1. STRICT BODYWEIGHT ONLY: Absolutely NO dumbbells, barbells, benches, cables, or gym machines
  if (
    userAssessment?.equipment === 'bodyweight_only' ||
    (user as any)?.equipment === 'bodyweight_only'
  ) {
    const bwTools: SpecificEquipment[] = ['bodyweight', 'mat'];
    // Pull-up bar ONLY if explicitly confirmed by user
    if (userAssessment?.hasPullUpBarAccess === true || (user as any)?.hasPullUpBarAccess === true) {
      bwTools.push('pull_up_bar');
    }
    return bwTools;
  }

  // 2. FULL GYM ACCESS: Complete gym equipment suite (machines, cables, barbells, dumbbells, bench, bars)
  if (
    userAssessment?.equipment === 'full_gym' ||
    (userAssessment as any)?.environment === 'gym' ||
    (user as any)?.equipment === 'full_gym' ||
    (user as any)?.equipmentInventory?.environment === 'gym' ||
    (user as any)?.hasGymAccess === true
  ) {
    const fullTools: SpecificEquipment[] = [
      'bodyweight',
      'bench',
      'pull_up_bar',
      'resistance_bands',
      'mat',
      'barbell',
      'cable_machine',
      'gym_machine',
      'dumbbells',
    ];
    return fullTools;
  }

  const tools: SpecificEquipment[] = ['bodyweight', 'mat'];

  // Check dumbbell ownership strictly (if hasDumbbells is false, NEVER add dumbbells)
  const explicitNoDb = userAssessment
    ? userAssessment.hasDumbbells === false
    : (user as any)?.hasDumbbells === false;
  const rawDirectEqList: string[] =
    !userAssessment && Array.isArray((user as any)?.equipment) ? (user as any).equipment : [];
  const userHasDumbbells =
    !explicitNoDb &&
    (userAssessment
      ? userAssessment.hasDumbbells === true || userAssessment.equipment === 'home_dumbbells'
      : (user as any)?.hasDumbbells === true ||
        (user as any)?.equipmentAccess === 'home_dumbbell' ||
        rawDirectEqList.includes('dumbbells'));

  if (userHasDumbbells) {
    if (!tools.includes('dumbbells')) tools.push('dumbbells');
  }

  if (
    userAssessment
      ? userAssessment.equipment === 'resistance_bands' || userAssessment.hasResistanceBands
      : (user as any)?.hasResistanceBands || rawDirectEqList.includes('resistance_bands')
  ) {
    if (!tools.includes('resistance_bands')) tools.push('resistance_bands');
  }

  if (
    userAssessment
      ? userAssessment.hasBench
      : (user as any)?.hasBench || rawDirectEqList.includes('bench')
  ) {
    if (!tools.includes('bench')) tools.push('bench');
  }

  if (
    userAssessment
      ? userAssessment.hasPullUpBarAccess
      : (user as any)?.hasPullUpBarAccess || rawDirectEqList.includes('pull_up_bar')
  ) {
    if (!tools.includes('pull_up_bar')) tools.push('pull_up_bar');
  }

  if (
    userAssessment
      ? userAssessment.hasBarbell
      : (user as any)?.hasBarbell || rawDirectEqList.includes('barbell')
  ) {
    if (!tools.includes('barbell')) tools.push('barbell');
  }

  if (userAssessment?.specificEquipment && userAssessment.specificEquipment.length > 0) {
    userAssessment.specificEquipment.forEach((item) => {
      // Ignore deprecated legacy kettlebell entries safely
      if ((item as string) === 'kettlebell') return;
      // Strictly exclude dumbbells if user explicitly unchecked hasDumbbells
      if (item === 'dumbbells' && userAssessment?.hasDumbbells === false) return;
      if (!tools.includes(item)) tools.push(item);
    });
  }

  // Double check: if hasDumbbells is explicitly false, strip out dumbbells completely
  if (explicitNoDb) {
    const dIdx = tools.indexOf('dumbbells');
    if (dIdx !== -1) tools.splice(dIdx, 1);
  }

  // If user completed pull up test with >0 reps, they demonstrably have a pull up bar or bar access,
  // UNLESS they explicitly indicated they do not have access in their latest assessment
  if (
    userAssessment?.hasPullUpBarAccess !== false &&
    user?.latestFitnessAssessment?.tests.some(
      (t) => t.id === 'pull_up' && t.status === 'completed' && (t.reps || 0) > 0
    )
  ) {
    if (!tools.includes('pull_up_bar')) tools.push('pull_up_bar');
  }

  // Double check: if hasPullUpBarAccess is explicitly false, strip out pull_up_bar
  if (userAssessment?.hasPullUpBarAccess === false) {
    const pIdx = tools.indexOf('pull_up_bar');
    if (pIdx !== -1) tools.splice(pIdx, 1);
  }

  return tools;
}

// -------------------------------------------------------------
// HELPER: Resolve Precise Dumbbell Load & Prescription
// -------------------------------------------------------------
export interface DumbbellLoadResolution {
  workingWeightKg: number;
  repsAdjustment?: string;
  coachingCue: string;
  harderVariation?: string;
  easierVariation?: string;
  nextSessionRule?: string;
  rationale: string;
}

export function resolveDumbbellLoad(
  exerciseName: string,
  desiredWeightKg: number,
  assessment?: UserAssessment,
  userTools: SpecificEquipment[] = []
): DumbbellLoadResolution | null {
  // If user does not have dumbbells or hasDumbbells is explicitly false (outside full_gym), do not use dumbbell data
  const isFullGym =
    assessment?.equipment === 'full_gym' ||
    userTools.includes('gym_machine') ||
    userTools.includes('cable_machine');
  const hasDumbbells =
    userTools.includes('dumbbells') && (isFullGym || assessment?.hasDumbbells !== false);
  if (!hasDumbbells) {
    return null;
  }

  // Full gym access provides complete dumbbell rack (2 kg to 40+ kg)
  if (isFullGym) {
    return {
      workingWeightKg: desiredWeightKg,
      coachingCue: `[Dumbbell Gym: ${desiredWeightKg} kg per dumbbell].`,
      rationale: `Peralatan gym lengkap menyediakan variasi beban dumbbell lengkap.`,
    };
  }

  const dbConfig = assessment?.dumbbellConfig || (assessment as any);
  const dbType: DumbbellType =
    assessment?.dumbbellType ||
    dbConfig?.dumbbellType ||
    ((dbConfig as any)?.dumbbellType === 'adjustable' || dbConfig?.minWeightKg !== undefined ? 'adjustable' : 'fixed');

  // -------------------------------------------------------------
  // CASE A: ADJUSTABLE DUMBBELLS
  // -------------------------------------------------------------
  if (dbType === 'adjustable') {
    const minKg = Number(
      assessment?.dumbbellMinWeightKg ??
        dbConfig?.adjustableMinWeightKg ??
        dbConfig?.minWeightKg ??
        (dbConfig as any)?.minWeight ??
        2
    );
    const maxKg = Number(
      assessment?.dumbbellMaxWeightKg ??
        dbConfig?.adjustableMaxWeightKg ??
        dbConfig?.maxWeightKg ??
        (dbConfig as any)?.maxWeight ??
        20
    );
    const stepKg =
      assessment?.dumbbellStepKg ??
      dbConfig?.adjustableStepKg ??
      dbConfig?.weightStepKg ??
      (dbConfig as any)?.stepKg;

    // Never recommend below minKg or above maxKg per dumbbell
    let resolvedKg = Math.min(Math.max(desiredWeightKg, minKg), maxKg);

    // If step is defined and > 0, snap to nearest step starting from minKg
    if (stepKg && stepKg > 0) {
      const stepsCount = Math.round((resolvedKg - minKg) / stepKg);
      resolvedKg = Math.min(
        maxKg,
        Math.max(minKg, Number((minKg + stepsCount * stepKg).toFixed(1)))
      );
    }

    const stepInfo = stepKg ? `, kelipatan ${stepKg} kg` : '';
    const coachingCue = `[Dumbbell Adjustable: Rekomendasi beban ${resolvedKg} kg per dumbbell (rentang tersedia ${minKg}–${maxKg} kg${stepInfo})].`;
    const rationale = `Dumbbell adjustable dikalibrasi ke ${resolvedKg} kg per dumbbell (dalam batas rentang pengguna ${minKg}–${maxKg} kg).`;

    let harderVariation: string;
    let nextSessionRule: string;

    const nextWeight = stepKg ? resolvedKg + stepKg : resolvedKg + 2;
    if (nextWeight <= maxKg) {
      harderVariation = `${exerciseName} +${stepKg || 2} kg (${nextWeight} kg per dumbbell)`;
      nextSessionRule = `Jika mencapai repetisi target pada semua set dengan 1–2 RIR bersih, naikkan beban menjadi ${nextWeight} kg per dumbbell pada sesi berikutnya.`;
    } else {
      harderVariation = 'Tempo Eksentrik 4 Detik + Jeda Isometrik 2 Detik di Puncak Kontraksi';
      nextSessionRule = `Beban saat ini (${resolvedKg} kg) telah mencapai batas kapasitas maksimum dumbbell Anda (${maxKg} kg). Progresi berikutnya difokuskan pada penambahan repetisi atau perlambatan tempo eksentrik.`;
    }

    const easierVariation =
      resolvedKg > minKg
        ? `${exerciseName} -${stepKg || 2} kg (${Math.max(minKg, stepKg ? resolvedKg - stepKg : resolvedKg - 2)} kg)`
        : 'Variasi Gerakan Tanpa Beban / Tempo Reguler';

    return {
      workingWeightKg: resolvedKg,
      coachingCue,
      harderVariation,
      easierVariation,
      nextSessionRule,
      rationale,
    };
  }

  // -------------------------------------------------------------
  // CASE B: FIXED / NON-ADJUSTABLE DUMBBELLS
  // -------------------------------------------------------------
  const hasDifferent =
    assessment?.dumbbellHasDifferentWeights ||
    dbConfig?.hasDifferentWeights ||
    false;

  if (hasDifferent) {
    const leftKg = Number(
      assessment?.dumbbellWeightLeftKg ??
        dbConfig?.fixedWeightLeftKg ??
        dbConfig?.leftWeightKg ??
        10
    );
    const rightKg = Number(
      assessment?.dumbbellWeightRightKg ??
        dbConfig?.fixedWeightRightKg ??
        dbConfig?.rightWeightKg ??
        10
    );
    const primaryKg = Math.min(leftKg, rightKg);

    return {
      workingWeightKg: primaryKg,
      coachingCue: `[Dumbbell Fixed Asimetris: Kiri ${leftKg} kg, Kanan ${rightKg} kg. Untuk gerakan bilateral, prioritaskan beban seimbang ${primaryKg} kg atau lakukan gerakan unilateral bergantian per sisi].`,
      harderVariation: 'Tempo Eksentrik 4 Detik + Squeeze Kontraksi 2 Detik',
      easierVariation: 'Gerakan Unilateral Satu Sisi dengan Waktu Istirahat Ekstra',
      nextSessionRule: `Karena beban dumbbell fixed pada ${leftKg} kg (kiri) dan ${rightKg} kg (kanan), progresi dilakukan dengan menambah 2 repetisi per sisi atau memperlambat tempo, bukan menambah beban plat.`,
      rationale: `Dumbbell fixed dengan berat berbeda (${leftKg} kg / ${rightKg} kg) dikelola dengan regulasi beban seimbang ${primaryKg} kg dan tempo unilateral.`,
    };
  }

  const availableWeights: number[] | undefined =
    Array.isArray((dbConfig as any)?.availableWeightsKg) && (dbConfig as any).availableWeightsKg.length > 0
      ? (dbConfig as any).availableWeightsKg
      : undefined;

  let fixedKg = Number(
    assessment?.dumbbellFixedWeightKg ?? dbConfig?.fixedWeightKg ?? 10
  );

  if (availableWeights) {
    fixedKg = availableWeights.reduce((prev: number, curr: number) =>
      Math.abs(curr - desiredWeightKg) < Math.abs(prev - desiredWeightKg) ? curr : prev
    );
  }

  // Check whether fixed weight is noticeably lighter, heavier, or ideal compared to desired weight
  if (fixedKg < desiredWeightKg * 0.75) {
    return {
      workingWeightKg: fixedKg,
      repsAdjustment: '12-16 repetisi (Tempo 3-1-2 & Squeeze 2s)',
      coachingCue: `[Dumbbell Fixed ${fixedKg} kg: Karena berat dumbbell tetap pada ${fixedKg} kg (lebih ringan dari target beban optimal), stimulus hipertrofi 1–2 RIR dicapai melalui repetisi lebih tinggi (12–16 reps) dan tempo eksentrik lambat 3 detik dengan jeda puncak kontraksi 2 detik].`,
      harderVariation: 'Tempo Eksentrik 4 Detik + Jeda Isometrik 3 Detik',
      easierVariation: 'Tempo Standar 2-1-2 (10-12 repetisi)',
      nextSessionRule: `Karena menggunakan dumbbell fixed ${fixedKg} kg, progresi selanjutnya adalah menambah 2 repetisi per set atau memperpanjang jeda kontraksi puncak.`,
      rationale: `Dumbbell fixed ${fixedKg} kg dikompensasi dengan peningkatan repetisi dan perlambatan tempo eksentrik agar tetap memicu hipertrofi pada 1–2 RIR.`,
    };
  } else if (fixedKg > desiredWeightKg * 1.35) {
    return {
      workingWeightKg: fixedKg,
      repsAdjustment: '5-8 repetisi bersih terkontrol',
      coachingCue: `[Dumbbell Fixed ${fixedKg} kg: Beban tetap (${fixedKg} kg) tergolong berat untuk tahap ini. Eksekusi 5–8 repetisi bersih dengan istirahat cukup, prioritaskan form stabil tanpa momentum tubuh].`,
      harderVariation: 'Jeda 1 Detik di Titik Terendah Kontraksi',
      easierVariation: 'Rest-Pause Set (3 rep - jeda 10 detik - 3 rep)',
      nextSessionRule: `Pertahankan beban fixed ${fixedKg} kg dengan form stabil hingga mampu mencapai 8 repetisi penuh pada semua set sebelum menaikkan target volume.`,
      rationale: `Dumbbell fixed ${fixedKg} kg disesuaikan ke rentang repetisi 5–8 reps dengan istirahat cukup agar aman bagi sendi.`,
    };
  } else {
    return {
      workingWeightKg: fixedKg,
      coachingCue: `[Dumbbell Fixed: Beban menggunakan unit ${fixedKg} kg per dumbbell].`,
      harderVariation: 'Tempo Eksentrik 4 Detik + Jeda Isometrik 2s',
      easierVariation: 'Tempo Standar 2-1-2',
      nextSessionRule: `Karena dumbbell bertipe fixed (${fixedKg} kg), progresi sesi berikutnya diarahkan pada penambahan repetisi bersih atau pemadatan waktu istirahat antarsesi.`,
      rationale: `Beban dumbbell fixed ${fixedKg} kg sesuai dengan profil kekuatan pengguna saat ini.`,
    };
  }
}

// -------------------------------------------------------------
// HELPER: Match and Determine Precise Exercise Working Load
// -------------------------------------------------------------
export interface ExerciseLoadResult {
  workingWeightKg?: number;
  isEstimatedLoad: boolean;
  hasUserRecordedWeight: boolean;
  loadSource: 'user_recorded' | 'estimated_baseline' | 'bodyweight' | 'not_applicable';
  unfilledWeightWarning?: string;
  firstSetConfirmationPrompt?: string;
  repsAdjustment?: string;
  coachingCueAddition?: string;
  harderVariation?: string;
  easierVariation?: string;
  nextSessionRule?: string;
  rationale?: string;
}

export function isMatchingExerciseRecord(targetExerciseName: string, recordExerciseName: string): boolean {
  const target = targetExerciseName.toLowerCase();
  const rec = recordExerciseName.toLowerCase();

  if (target === rec) return true;

  // 1. Deltoids / Shoulder Press (Overhead Press) - strictly overhead pressing, excluding lateral raise & rear delt
  const isTargetShoulderPress = (target.includes('shoulder') || target.includes('overhead')) && target.includes('press');
  const isRecShoulderPress = (rec.includes('shoulder') || rec.includes('overhead')) && (rec.includes('press') || rec.includes('ohp'));
  if (isTargetShoulderPress && isRecShoulderPress) return true;

  // 2. Lateral raise
  if ((target.includes('lateral') || target.includes('side raise')) && (rec.includes('lateral') || rec.includes('side raise'))) {
    return true;
  }

  // 3. Rear delt fly
  if ((target.includes('rear delt') || target.includes('reverse fly')) && (rec.includes('rear delt') || rec.includes('reverse fly'))) {
    return true;
  }

  // 4. Chest Press vs Incline Press vs Fly
  if (target.includes('fly') || rec.includes('fly')) {
    return target.includes('fly') && rec.includes('fly') && !target.includes('rear delt') && !rec.includes('rear delt');
  }

  if (target.includes('incline') || rec.includes('incline')) {
    const isTargetIncline = target.includes('incline') && target.includes('press');
    const isRecIncline = rec.includes('incline') && (rec.includes('press') || rec.includes('bench'));
    return isTargetIncline && isRecIncline;
  }

  const isTargetChestPress = !target.includes('shoulder') && !target.includes('overhead') && (target.includes('press') || target.includes('floor'));
  const isRecChestPress = !rec.includes('shoulder') && !rec.includes('overhead') && (rec.includes('press') || rec.includes('bench') || rec.includes('floor'));
  if (isTargetChestPress && isRecChestPress) {
    return true;
  }

  // 5. Biceps: Specific variations
  if (target.includes('hammer') || rec.includes('hammer')) {
    return target.includes('hammer') && rec.includes('hammer');
  }
  if (target.includes('concentration') || rec.includes('concentration')) {
    return target.includes('concentration') && rec.includes('concentration');
  }
  if ((target.includes('bicep') || target.includes('curl')) && (rec.includes('bicep') || rec.includes('curl'))) {
    return true;
  }

  // 6. Triceps: Specific variations
  if (target.includes('kickback') || rec.includes('kickback')) {
    return target.includes('kickback') && rec.includes('kickback');
  }
  if ((target.includes('tricep') || target.includes('extension')) && (rec.includes('tricep') || rec.includes('extension'))) {
    return true;
  }

  // 7. Back: Row / Pullover
  if (target.includes('pullover') || rec.includes('pullover')) {
    return target.includes('pullover') && rec.includes('pullover');
  }
  if (target.includes('one-arm') || target.includes('single-arm') || rec.includes('one-arm') || rec.includes('single-arm')) {
    const isTargetOneArm = (target.includes('one-arm') || target.includes('single-arm')) && target.includes('row');
    const isRecOneArm = (rec.includes('one-arm') || rec.includes('single-arm')) && rec.includes('row');
    return isTargetOneArm && isRecOneArm;
  }
  if (target.includes('row') && rec.includes('row')) {
    return true;
  }

  // 8. Legs:
  if (target.includes('leg press') || rec.includes('leg press')) {
    return target.includes('leg press') && rec.includes('leg press');
  }
  if (target.includes('leg extension') || rec.includes('leg extension')) {
    return target.includes('leg extension') && rec.includes('leg extension');
  }
  if (target.includes('leg curl') || rec.includes('leg curl')) {
    return target.includes('leg curl') && rec.includes('leg curl');
  }
  if (target.includes('calf') || rec.includes('calf')) {
    return target.includes('calf') && rec.includes('calf');
  }
  if (target.includes('rdl') || target.includes('deadlift') || rec.includes('rdl') || rec.includes('deadlift')) {
    return (target.includes('rdl') || target.includes('deadlift')) && (rec.includes('rdl') || rec.includes('deadlift'));
  }
  if (target.includes('split squat') || rec.includes('split squat')) {
    return target.includes('split squat') && rec.includes('split squat');
  }
  if (target.includes('lunge') || rec.includes('lunge')) {
    return target.includes('lunge') && rec.includes('lunge');
  }
  if (target.includes('goblet') || rec.includes('goblet')) {
    return target.includes('goblet') && (rec.includes('goblet') || rec.includes('squat'));
  }
  if (target.includes('squat') && rec.includes('squat')) {
    return true;
  }

  // 9. Lat Pulldown / Vertical Cable Pull:
  if (target.includes('pulldown') || rec.includes('pulldown')) {
    return target.includes('pulldown') && rec.includes('pulldown');
  }

  // 10. Preacher Curl:
  if (target.includes('preacher') || rec.includes('preacher')) {
    return target.includes('preacher') && rec.includes('preacher');
  }

  return false;
}

export function findRelevantOtherRecordedLoads(
  targetMovement: string,
  user?: any
): { weightKg: number; exerciseName: string; relation: string } | null {
  if (!user) return null;
  const records = [
    ...(user.latestFitnessAssessment?.dumbbellRecords || []),
    ...(user.assessment?.dumbbellRecords || []),
    ...((user.latestFitnessAssessment as any)?.gymRecords || []),
    ...((user.assessment as any)?.gymRecords || []),
    ...((user as any)?.dumbbellRecords || []),
    ...((user as any)?.gymRecords || []),
  ];

  const target = targetMovement.toLowerCase();

  for (const rec of records) {
    const w = (rec as any).dumbbellWeightKg !== undefined ? (rec as any).dumbbellWeightKg : rec.weightKg;
    if (!w || w <= 0) continue;
    const name = (rec.exerciseName || rec.customExerciseName || '').toLowerCase();

    // If target is shoulder press, look for recorded chest press or bench press (ratio ~0.55-0.60)
    if (target.includes('shoulder') || target.includes('overhead')) {
      if ((name.includes('press') || name.includes('bench') || name.includes('floor')) && !name.includes('shoulder') && !name.includes('overhead')) {
        return { weightKg: w, exerciseName: rec.exerciseName, relation: 'chest_press_ratio' };
      }
    }

    // If target is hammer curl or concentration curl, look for biceps curl
    if (target.includes('hammer') || target.includes('concentration')) {
      if (name.includes('curl') || name.includes('bicep')) {
        return { weightKg: w, exerciseName: rec.exerciseName, relation: 'curl_reference' };
      }
    }

    // If target is triceps kickback or overhead extension, look for other triceps
    if (target.includes('kickback') || target.includes('tricep') || target.includes('extension')) {
      if (name.includes('tricep') || name.includes('extension') || name.includes('pushdown')) {
        return { weightKg: w, exerciseName: rec.exerciseName, relation: 'triceps_reference' };
      }
    }

    // If target is lunges or split squat or RDL, look for goblet squat or squat
    if (target.includes('lunge') || target.includes('split squat') || target.includes('rdl') || target.includes('deadlift')) {
      if (name.includes('squat') || name.includes('goblet')) {
        return { weightKg: w, exerciseName: rec.exerciseName, relation: 'squat_reference' };
      }
    }

    // If target is bent-over row or pullover, look for one-arm row or row
    if (target.includes('row') || target.includes('pullover')) {
      if (name.includes('row') || name.includes('pulldown')) {
        return { weightKg: w, exerciseName: rec.exerciseName, relation: 'row_reference' };
      }
    }
  }

  return null;
}

export function findUserRecordedLoad(
  arg1: string,
  arg2: string,
  user?: any
): {
  weightKg: number;
  reps?: number;
  sets?: number;
  loadType?: string;
  source: string;
  sourceRecordType?: CapabilityRecordSource;
  movementVariation?: string;
  difficultyRating?: number;
  formQuality?: string;
  rirObserved?: number;
  notes?: string;
} | null {
  if (!user) return null;

  const candidateA = (arg1 || '').trim();
  const candidateB = (arg2 || '').trim();

  // 1. Check unified synchronized capability projection FIRST.
  //    `getEffectiveCapabilities` already arbitrates timestamps between:
  //    - newer manual edits (`manual_capability`) vs older PO logs,
  //    - newer validated PO logs (`progressive_overload`) vs older edits,
  //    - Day 1 baseline (`initial_assessment`).
  const mapping =
    resolveCapabilityMapping({ exerciseId: candidateB, exerciseName: candidateA }) ||
    resolveCapabilityMapping({ exerciseId: candidateA, exerciseName: candidateB });

  let directSortedLogs: ExercisePerformanceLog[] = [];
  if (user.exercisePerformanceLogs) {
    const candidateLogsRaw = [
      ...(user.exercisePerformanceLogs[candidateA] || []),
      ...(user.exercisePerformanceLogs[candidateB] || []),
    ];

    if (mapping) {
      for (const [key, list] of Object.entries(user.exercisePerformanceLogs as Record<string, ExercisePerformanceLog[]>)) {
        if (key === candidateA || key === candidateB || !Array.isArray(list)) continue;
        for (const item of list) {
          const itemMap = resolveCapabilityMapping({
            exerciseId: item.exerciseId || key,
            exerciseName: item.exerciseName,
            weightKg: item.weightKg,
            loadType: item.loadType,
            capabilityExerciseId: item.capabilityExerciseId,
          });
          if (itemMap?.capabilityExerciseId === mapping.capabilityExerciseId) {
            candidateLogsRaw.push(item);
          }
        }
      }
    }

    directSortedLogs = sortAndDeduplicatePerformanceLogs(candidateLogsRaw, user.deletedPerformanceLogIds).filter(
      (l) => l.isValidated !== false && l.weightKg !== undefined && l.weightKg > 0
    );
  }

  if (mapping && (user.exercisePerformanceLogs || user.latestFitnessAssessment || user.initialBaselineAssessment)) {
    const effective = getEffectiveCapabilities(user as UserProfile);
    const resolvedRes = effective.resistanceMap[mapping.capabilityExerciseId];
    if (resolvedRes && resolvedRes.record.weightKg > 0) {
      if (resolvedRes.source === 'manual_capability') {
        return {
          weightKg: resolvedRes.record.weightKg,
          reps: resolvedRes.record.reps,
          sets: resolvedRes.record.sets,
          notes: resolvedRes.record.notes,
          loadType: resolvedRes.record.loadType || mapping.loadType || 'per_dumbbell',
          movementVariation: resolvedRes.record.movementVariation,
          difficultyRating: resolvedRes.record.difficultyRating,
          source: 'manual_capability',
          sourceRecordType: 'manual_capability',
        };
      }
      if (resolvedRes.source === 'progressive_overload') {
        const newestPo = directSortedLogs[0];
        return {
          weightKg: resolvedRes.record.weightKg,
          reps: resolvedRes.record.reps,
          sets: resolvedRes.record.sets,
          formQuality: newestPo?.formQuality,
          rirObserved: newestPo?.rirObserved,
          notes: resolvedRes.record.notes,
          loadType: resolvedRes.record.loadType || mapping.loadType || 'per_dumbbell',
          movementVariation: resolvedRes.record.movementVariation,
          difficultyRating: resolvedRes.record.difficultyRating,
          source: 'exercisePerformanceLogs',
          sourceRecordType: 'progressive_overload',
        };
      }
      if (directSortedLogs.length === 0) {
        return {
          weightKg: resolvedRes.record.weightKg,
          reps: resolvedRes.record.reps,
          sets: resolvedRes.record.sets,
          notes: resolvedRes.record.notes,
          loadType: resolvedRes.record.loadType || mapping.loadType || 'per_dumbbell',
          movementVariation: resolvedRes.record.movementVariation,
          difficultyRating: resolvedRes.record.difficultyRating,
          source: 'assessment_records',
          sourceRecordType: resolvedRes.source,
        };
      }
    }
  }

  // Fallback for direct PO logs (e.g. unmapped custom movements)
  if (directSortedLogs.length > 0) {
    const newest = directSortedLogs[0];
    return {
      weightKg: newest.weightKg!,
      reps: newest.repsCompleted,
      sets: newest.setsCompleted,
      formQuality: newest.formQuality,
      rirObserved: newest.rirObserved,
      notes: newest.notes,
      loadType: newest.loadType || mapping?.loadType || 'per_dumbbell',
      movementVariation: newest.movementVariation,
      source: 'exercisePerformanceLogs',
      sourceRecordType: 'progressive_overload',
    };
  }

  // 2. Fallback to manual capability edits and initial Day 1 assessment records
  const assessment = user.assessment;
  const latestAssessment = user.latestFitnessAssessment;

  const records = [
    ...(latestAssessment?.dumbbellRecords || []),
    ...(assessment?.dumbbellRecords || []),
    ...((latestAssessment as any)?.gymRecords || []),
    ...((assessment as any)?.gymRecords || []),
    ...((user as any)?.dumbbellRecords || []),
    ...((user as any)?.gymRecords || []),
  ];

  for (const rec of records) {
    const recWeight = (rec as any).dumbbellWeightKg !== undefined ? (rec as any).dumbbellWeightKg : rec.weightKg;
    const recReps = (rec as any).repsCompleted !== undefined ? (rec as any).repsCompleted : rec.reps;
    if (recWeight !== undefined && recWeight > 0) {
      const recName = (rec.exerciseName || rec.customExerciseName || '').trim();
      const recId = (rec.exerciseId || rec.id || '').trim();

      const idMatch = recId && (recId === candidateA || recId === candidateB || (mapping && rec.capabilityExerciseId === mapping.capabilityExerciseId));
      const nameExact = recName && (recName.toLowerCase() === candidateA.toLowerCase() || recName.toLowerCase() === candidateB.toLowerCase());
      const namePatternMatch = recName && (isMatchingExerciseRecord(candidateA, recName) || isMatchingExerciseRecord(candidateB, recName));

      if (idMatch || nameExact || namePatternMatch) {
        return {
          weightKg: recWeight,
          reps: recReps,
          formQuality: (rec as any).formQuality,
          rirObserved: (rec as any).rirObserved,
          notes: (rec as any).notes,
          loadType: rec.loadType || 'per_dumbbell',
          source: 'assessment_records',
        };
      }
    }
  }

  return null;
}

export function getEffectiveExperienceTier(user?: any): {
  tier: 1 | 2 | 3 | 4;
  isBeginner: boolean;
  isIntermediate: boolean;
  isExperiencedOrAdvanced: boolean;
  experienceLabel: string;
} {
  const exp = user?.assessment?.trainingExperience || user?.trainingExperience;
  const lvl = user?.assessment?.level || user?.fitnessLevel;

  if (exp === 'above_2y') {
    return {
      tier: 4,
      isBeginner: false,
      isIntermediate: false,
      isExperiencedOrAdvanced: true,
      experienceLabel: '>2 tahun pengalaman latihan',
    };
  }
  if (exp === '1_to_2y') {
    return {
      tier: 3,
      isBeginner: false,
      isIntermediate: false,
      isExperiencedOrAdvanced: true,
      experienceLabel: '1–2 tahun pengalaman latihan',
    };
  }
  if (exp === '6_to_12m') {
    return {
      tier: 2,
      isBeginner: false,
      isIntermediate: true,
      isExperiencedOrAdvanced: false,
      experienceLabel: '6–12 bulan pengalaman latihan',
    };
  }
  if (exp === 'beginner_under_6m') {
    return {
      tier: 1,
      isBeginner: true,
      isIntermediate: false,
      isExperiencedOrAdvanced: false,
      experienceLabel: 'Pemula (<6 bulan)',
    };
  }

  if (lvl === 'advanced') {
    return {
      tier: 3,
      isBeginner: false,
      isIntermediate: false,
      isExperiencedOrAdvanced: true,
      experienceLabel: 'Tingkat Lanjut (Advanced)',
    };
  }
  if (lvl === 'intermediate') {
    return {
      tier: 2,
      isBeginner: false,
      isIntermediate: true,
      isExperiencedOrAdvanced: false,
      experienceLabel: 'Tingkat Menengah (Intermediate)',
    };
  }
  return {
    tier: 1,
    isBeginner: true,
    isIntermediate: false,
    isExperiencedOrAdvanced: false,
    experienceLabel: 'Pemula (Beginner)',
  };
}

export function determineExerciseLoad(
  exercise: Exercise,
  user?: any,
  userTools: SpecificEquipment[] = []
): ExerciseLoadResult {
  const expTier = getEffectiveExperienceTier(user);
  const isBarbellEx =
    (exercise.requiredEquipment && exercise.requiredEquipment.includes('barbell')) ||
    (exercise.equipment || '').toLowerCase().includes('barbell') ||
    (exercise.equipment || '').toLowerCase().includes('barbel') ||
    exercise.name.toLowerCase().includes('barbell');

  const isCableEx =
    (exercise.requiredEquipment && exercise.requiredEquipment.includes('cable_machine')) ||
    (exercise.equipment || '').toLowerCase().includes('cable') ||
    (exercise.equipment || '').toLowerCase().includes('kabel') ||
    exercise.name.toLowerCase().includes('cable') ||
    exercise.name.toLowerCase().includes('pulldown') ||
    (exercise.name.toLowerCase().includes('pushdown') && !exercise.name.toLowerCase().includes('push-up'));

  const isMachineEx =
    (exercise.requiredEquipment && exercise.requiredEquipment.includes('gym_machine')) ||
    (exercise.equipment || '').toLowerCase().includes('machine') ||
    (exercise.equipment || '').toLowerCase().includes('mesin') ||
    exercise.name.toLowerCase().includes('machine') ||
    exercise.name.toLowerCase().includes('mesin') ||
    exercise.name.toLowerCase().includes('leg press') ||
    exercise.name.toLowerCase().includes('leg extension') ||
    exercise.name.toLowerCase().includes('leg curl') ||
    exercise.name.toLowerCase().includes('pec deck') ||
    exercise.name.toLowerCase().includes('smith');

  const isGymEx = isBarbellEx || isCableEx || isMachineEx;

  // 1. GYM MACHINE, CABLE, OR BARBELL LOAD RESOLUTION
  if (isGymEx) {
    const recorded = findUserRecordedLoad(exercise.name, exercise.id, user);
    if (recorded) {
      const loadUnitLabel =
        recorded.loadType === 'cable_stack'
          ? 'pin kabel'
          : recorded.loadType === 'machine_stack'
          ? 'pin/plat mesin'
          : recorded.loadType === 'barbell_total'
          ? 'total barbel'
          : 'kg';
      return {
        workingWeightKg: recorded.weightKg,
        isEstimatedLoad: false,
        hasUserRecordedWeight: true,
        loadSource: 'user_recorded',
        coachingCueAddition: `[Beban Terverifikasi: ${recorded.weightKg} kg (${loadUnitLabel}) sesuai data latihan gym Anda].`,
        rationale: `Beban ${recorded.weightKg} kg terverifikasi dari riwayat catatan kemampuan gym Anda.`,
      };
    }

    let gymBaselineKg = 30;
    const lowerName = exercise.name.toLowerCase();
    if (lowerName.includes('leg press')) gymBaselineKg = 60;
    else if (lowerName.includes('lat pulldown') || lowerName.includes('pulldown')) gymBaselineKg = 35;
    else if (lowerName.includes('chest-supported') || lowerName.includes('chest supported')) gymBaselineKg = 35;
    else if (lowerName.includes('cable row') || lowerName.includes('seated row')) gymBaselineKg = 35;
    else if (lowerName.includes('barbell') && lowerName.includes('row')) gymBaselineKg = 35;
    else if (lowerName.includes('reverse pec deck') || lowerName.includes('rear delt') || lowerName.includes('reverse fly')) gymBaselineKg = 10;
    else if (lowerName.includes('shoulder press') || lowerName.includes('ohp')) gymBaselineKg = 25;
    else if (lowerName.includes('chest press') || lowerName.includes('bench press')) gymBaselineKg = 35;
    else if (lowerName.includes('squat')) gymBaselineKg = 40;
    else if (lowerName.includes('deadlift') || lowerName.includes('rdl')) gymBaselineKg = 40;
    else if (lowerName.includes('leg extension') || lowerName.includes('leg curl')) gymBaselineKg = 25;
    else if (lowerName.includes('pec deck') || lowerName.includes('fly')) gymBaselineKg = 20;
    else if (lowerName.includes('skull crusher')) gymBaselineKg = 15;
    else if (lowerName.includes('triceps') || lowerName.includes('pushdown')) gymBaselineKg = 15;
    else if (lowerName.includes('preacher')) gymBaselineKg = 20;
    else if (lowerName.includes('biceps') || lowerName.includes('curl')) gymBaselineKg = 15;
    else if (lowerName.includes('lateral')) gymBaselineKg = 7.5;
    else if (lowerName.includes('calf')) gymBaselineKg = 35;

    const expScale = expTier.tier === 4 ? 1.3 : expTier.tier === 3 ? 1.15 : expTier.tier === 1 ? 0.85 : 1.0;
    gymBaselineKg = Math.max(5, Math.round((gymBaselineKg * expScale) / 2.5) * 2.5);

    const barbellInventory = (user as any)?.equipmentInventory?.barbell;
    if (
      isBarbellEx &&
      barbellInventory?.hasBarbell &&
      typeof barbellInventory.barWeightKg === 'number' &&
      typeof barbellInventory.maxTotalWeightKg === 'number' &&
      barbellInventory.maxTotalWeightKg >= barbellInventory.barWeightKg
    ) {
      gymBaselineKg = Math.max(
        barbellInventory.barWeightKg,
        Math.min(gymBaselineKg, barbellInventory.maxTotalWeightKg)
      );
    }

    return {
      workingWeightKg: gymBaselineKg,
      isEstimatedLoad: true,
      hasUserRecordedWeight: false,
      loadSource: 'estimated_baseline',
      firstSetConfirmationPrompt: 'Uji beban pada Set 1 dengan 1–2 RIR konservatif. Sesuaikan beban aktual setelah set ini selesai.',
      coachingCueAddition: `[Estimasi Awal: ~${gymBaselineKg} kg (${expTier.experienceLabel} — Perlu Konfirmasi di Set 1)].`,
      rationale: `Estimasi awal ~${gymBaselineKg} kg sesuai profil ${expTier.experienceLabel} & kapasitas peralatan Anda (konfirmasi beban kerja di Set 1).`,
    };
  }

  const isDbEx =
    (exercise.requiredEquipment && exercise.requiredEquipment.includes('dumbbells')) ||
    (exercise.equipment || '').toLowerCase().includes('dumbbell') ||
    exercise.name.toLowerCase().includes('dumbbell') ||
    exercise.name.toLowerCase().includes('goblet');

  if (!isDbEx) {
    return {
      workingWeightKg: undefined,
      isEstimatedLoad: false,
      hasUserRecordedWeight: false,
      loadSource: 'bodyweight',
    };
  }

  const userDirect = user as any;
  const assessment: UserAssessment | undefined =
    user?.assessment ||
    (userDirect
      ? {
          goal: userDirect.primaryGoal || 'muscle_building',
          level: userDirect.fitnessLevel || 'beginner',
          equipment: userDirect.hasGymAccess
            ? 'full_gym'
            : userDirect.hasDumbbells
            ? 'home_dumbbells'
            : 'bodyweight_only',
          daysPerWeek: userDirect.daysPerWeek || 3,
          preferredDuration: '30_45_min',
          physicalLimitation: 'none',
          hasDumbbells: userDirect.hasDumbbells !== false,
          dumbbellConfig: userDirect.dumbbellConfig,
          dumbbellType: userDirect.dumbbellConfig?.dumbbellType || userDirect.dumbbellType,
          dumbbellMinWeightKg:
            userDirect.dumbbellConfig?.minWeightKg ??
            userDirect.dumbbellConfig?.adjustableMinWeightKg ??
            userDirect.dumbbellMinWeightKg,
          dumbbellMaxWeightKg:
            userDirect.dumbbellConfig?.maxWeightKg ??
            userDirect.dumbbellConfig?.adjustableMaxWeightKg ??
            userDirect.dumbbellMaxWeightKg,
          dumbbellStepKg:
            userDirect.dumbbellConfig?.stepKg ??
            userDirect.dumbbellConfig?.weightStepKg ??
            userDirect.dumbbellConfig?.adjustableStepKg ??
            userDirect.dumbbellStepKg,
          dumbbellFixedWeightKg:
            userDirect.dumbbellConfig?.fixedWeightKg ??
            (Array.isArray(userDirect.dumbbellConfig?.availableWeightsKg)
              ? userDirect.dumbbellConfig.availableWeightsKg[0]
              : undefined) ??
            userDirect.dumbbellFixedWeightKg,
        }
      : undefined);

  const isFullGymLoad =
    assessment?.equipment === 'full_gym' ||
    userDirect?.equipment === 'full_gym' ||
    userDirect?.hasGymAccess === true ||
    userTools.includes('gym_machine') ||
    userTools.includes('cable_machine');
  const hasDumbbells =
    userTools.includes('dumbbells') &&
    (isFullGymLoad || (userDirect?.hasDumbbells !== false && assessment?.hasDumbbells !== false));
  if (!hasDumbbells) {
    return {
      workingWeightKg: undefined,
      isEstimatedLoad: false,
      hasUserRecordedWeight: false,
      loadSource: 'not_applicable',
    };
  }

  // 1. Check if user recorded data for this movement
  const recorded = findUserRecordedLoad(exercise.name, exercise.id, user);

  if (recorded) {
    const dbLoad = resolveDumbbellLoad(exercise.name, recorded.weightKg, assessment, userTools);
    if (dbLoad) {
      return {
        workingWeightKg: dbLoad.workingWeightKg,
        isEstimatedLoad: false,
        hasUserRecordedWeight: true,
        loadSource: 'user_recorded',
        repsAdjustment: dbLoad.repsAdjustment,
        coachingCueAddition: `[Beban Terverifikasi: ${dbLoad.workingWeightKg} kg per dumbbell sesuai data latihan Anda]. ${dbLoad.coachingCue}`,
        harderVariation: dbLoad.harderVariation,
        easierVariation: dbLoad.easierVariation,
        nextSessionRule: dbLoad.nextSessionRule,
        rationale: `Beban ${dbLoad.workingWeightKg} kg terverifikasi dari riwayat catatan gerakan Anda.`,
      };
    }

    return {
      workingWeightKg: recorded.weightKg,
      isEstimatedLoad: false,
      hasUserRecordedWeight: true,
      loadSource: 'user_recorded',
      coachingCueAddition: `[Beban Terverifikasi: ${recorded.weightKg} kg per dumbbell sesuai catatan terbiasa Anda].`,
      rationale: `Beban ${recorded.weightKg} kg terverifikasi dari data latihan Anda.`,
    };
  }

  // 2. User has NOT recorded weight for this movement
  // Display clear notice according to requirements:
  const unfilledWeightWarning =
    'Anda belum mengisi data berat beban pada gerakan ini. Beban awal akan diperkirakan berdasarkan data kemampuan yang tersedia dan perlu dikonfirmasi saat latihan.';
  const firstSetConfirmationPrompt =
    'Uji beban pada Set 1 dengan 1–2 RIR konservatif. Konfirmasikan atau sesuaikan beban aktual setelah set ini selesai.';

  // Determine conservative starting load from available baseline tests
  const latestAssessment =
    user?.latestFitnessAssessment ||
    (userDirect?.fitnessAssessment
      ? {
          id: 'fa-legacy',
          date: userDirect.fitnessAssessment.date || new Date().toISOString(),
          entryType: 'manual_entry' as const,
          tests: [
            {
              id: 'push_up',
              name: 'Push-up 60s',
              category: 'upper_body' as const,
              reps: userDirect.fitnessAssessment.pushups60s,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'pull_up',
              name: 'Pull-up 60s',
              category: 'pull' as const,
              reps: userDirect.fitnessAssessment.pullups60s,
              status: userDirect.fitnessAssessment.pullups60s !== undefined ? ('completed' as const) : ('skipped' as const),
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'bodyweight_squat',
              name: 'Squat 60s',
              category: 'lower_body' as const,
              reps: userDirect.fitnessAssessment.squats60s,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'plank',
              name: 'Plank',
              category: 'core' as const,
              durationSeconds: userDirect.fitnessAssessment.plankSeconds,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
          ],
        }
      : undefined);

  const pushTest = latestAssessment?.tests.find((t: any) => t.id === 'push_up');
  const pullTest = latestAssessment?.tests.find((t: any) => t.id === 'pull_up');
  const squatTest = latestAssessment?.tests.find((t: any) => t.id === 'bodyweight_squat');
  const plankTest = latestAssessment?.tests.find((t: any) => t.id === 'plank');

  const pushReps = pushTest && pushTest.status === 'completed' && pushTest.reps ? pushTest.reps : 0;
  const pullReps = pullTest && pullTest.status === 'completed' && pullTest.reps ? pullTest.reps : 0;
  const squatReps = squatTest && squatTest.status === 'completed' && squatTest.reps ? squatTest.reps : 0;
  const plankSeconds = plankTest && plankTest.status === 'completed' && plankTest.durationSeconds ? plankTest.durationSeconds : 0;
  const isBeginner = expTier.isBeginner || assessment?.level === 'beginner' || userDirect?.fitnessLevel === 'beginner';

  const exName = exercise.name.toLowerCase();
  let desiredStartingKg = 4;

  // Check if user has recorded data for another relevant loaded movement
  const relevantLoad = findRelevantOtherRecordedLoads(exercise.name, user);

  // (A) Lateral Raises / Rear Delt Fly: Small isolation, very low starting weight
  if (exName.includes('lateral') || exName.includes('rear delt') || exName.includes('reverse fly')) {
    // Deltoids isolation starts very light (2-3 kg) even if push-ups are high!
    if (isBeginner || (pushReps > 0 && pushReps < 20)) {
      desiredStartingKg = 2;
    } else if (pushReps >= 35 || expTier.tier >= 3) {
      desiredStartingKg = 4;
    } else {
      desiredStartingKg = 3;
    }
  }
  // (B) Biceps & Triceps Isolation: Curls, Extensions, Kickbacks
  else if (
    exName.includes('curl') ||
    exName.includes('tricep') ||
    exName.includes('kickback') ||
    exName.includes('extension')
  ) {
    if (relevantLoad && relevantLoad.relation === 'curl_reference') {
      desiredStartingKg = exName.includes('concentration')
        ? Math.max(2, Math.round(relevantLoad.weightKg * 0.85))
        : Math.max(2, Math.round(relevantLoad.weightKg * 1.0));
    } else if (relevantLoad && relevantLoad.relation === 'triceps_reference') {
      desiredStartingKg = Math.max(2, Math.round(relevantLoad.weightKg * 0.9));
    } else if (isBeginner || (pullReps > 0 && pullReps < 5)) {
      desiredStartingKg = 3;
    } else if (pullReps >= 12 || expTier.tier >= 3) {
      desiredStartingKg = expTier.tier === 4 ? 7 : 5;
    } else {
      desiredStartingKg = 4;
    }
  }
  // (C) Overhead / Shoulder Press: Long kinetic chain; high push-ups does NOT inflate to heavy weights
  else if (exName.includes('shoulder') || exName.includes('overhead')) {
    if (relevantLoad && relevantLoad.relation === 'chest_press_ratio') {
      desiredStartingKg = Math.max(2, Math.min(6, Math.round(relevantLoad.weightKg * 0.55)));
    } else if (isBeginner || (pushReps > 0 && pushReps < 15) || (plankSeconds > 0 && plankSeconds < 25)) {
      desiredStartingKg = 3;
    } else if (pushReps >= 35 || expTier.tier >= 3) {
      desiredStartingKg = expTier.tier === 4 ? 7 : 5; // Conservative cap at 5-7 kg
    } else if (pushReps >= 20 || expTier.tier === 2) {
      desiredStartingKg = 4;
    } else {
      desiredStartingKg = 3;
    }
  }
  // (D) Chest Press / Floor Press
  else if (exName.includes('press') || exName.includes('floor') || exName.includes('fly')) {
    if (isBeginner || (pushReps > 0 && pushReps < 15)) {
      desiredStartingKg = 4;
    } else if (pushReps >= 35 || expTier.tier >= 3) {
      desiredStartingKg = expTier.tier === 4 ? 10 : 8;
    } else if (pushReps >= 20 || expTier.tier === 2) {
      desiredStartingKg = 6;
    } else {
      desiredStartingKg = 5;
    }
  }
  // (E) Row / Pull (Bent-Over Row, One-Arm Row, Pullover)
  else if (exName.includes('row') || exName.includes('pullover')) {
    if (relevantLoad && relevantLoad.relation === 'row_reference') {
      desiredStartingKg = Math.max(4, Math.round(relevantLoad.weightKg * 0.85));
    } else if (isBeginner || (pullReps > 0 && pullReps < 4) || (plankSeconds > 0 && plankSeconds < 25)) {
      desiredStartingKg = 4;
    } else if (pullReps >= 12 || expTier.tier >= 3) {
      desiredStartingKg = expTier.tier === 4 ? 10 : 8;
    } else if (pullReps >= 6 || expTier.tier === 2) {
      desiredStartingKg = 6;
    } else {
      desiredStartingKg = 5;
    }
  }
  // (F) Squats & Lunges / Hinge: Goblet Squat, Split Squat, Lunges, Romanian Deadlift
  else if (
    exName.includes('squat') ||
    exName.includes('lunge') ||
    exName.includes('rdl') ||
    exName.includes('deadlift')
  ) {
    if (relevantLoad && relevantLoad.relation === 'squat_reference') {
      if (exName.includes('lunge') || exName.includes('split squat')) {
        desiredStartingKg = Math.max(4, Math.round(relevantLoad.weightKg * 0.55));
      } else if (exName.includes('rdl') || exName.includes('deadlift')) {
        desiredStartingKg = Math.max(6, Math.round(relevantLoad.weightKg * 0.9));
      } else {
        desiredStartingKg = Math.max(6, relevantLoad.weightKg);
      }
    } else if (isBeginner || (squatReps > 0 && squatReps < 15)) {
      desiredStartingKg = 6;
    } else if (squatReps >= 35 || expTier.tier >= 3) {
      desiredStartingKg = expTier.tier === 4 ? 12 : 10;
    } else if (squatReps >= 20 || expTier.tier === 2) {
      desiredStartingKg = 8;
    } else {
      desiredStartingKg = 6;
    }
  }
  // (G) Calf Raise
  else if (exName.includes('calf')) {
    desiredStartingKg = isBeginner ? 4 : expTier.tier >= 3 ? 8 : 6;
  }

  const dbLoad = resolveDumbbellLoad(exercise.name, desiredStartingKg, assessment, userTools);
  const resolvedWeight = dbLoad ? dbLoad.workingWeightKg : desiredStartingKg;

  return {
    workingWeightKg: resolvedWeight,
    isEstimatedLoad: true,
    hasUserRecordedWeight: false,
    loadSource: 'estimated_baseline',
    unfilledWeightWarning,
    firstSetConfirmationPrompt,
    repsAdjustment: dbLoad?.repsAdjustment,
    coachingCueAddition: `[Estimasi Awal: ~${resolvedWeight} kg per dumbbell (Perlu Konfirmasi di Set 1)]. ${unfilledWeightWarning} ${firstSetConfirmationPrompt} ${dbLoad?.coachingCue || ''}`.trim(),
    harderVariation: dbLoad?.harderVariation,
    easierVariation: dbLoad?.easierVariation,
    nextSessionRule: dbLoad?.nextSessionRule,
    rationale: `Estimasi awal konservatif ~${resolvedWeight} kg berdasarkan data kemampuan dasar yang tersedia (perlu konfirmasi di Set 1).`,
  };
}

// -------------------------------------------------------------
// HELPER: Validate Dumbbell Form Inputs
// -------------------------------------------------------------
export interface DumbbellValidationResult {
  isValid: boolean;
  error: string | null;
}

export function validateDumbbellInputs(
  hasDumbbells: boolean,
  dumbbellType: DumbbellType,
  fixedWeightStr: string,
  hasDifferentWeights: boolean,
  leftWeightStr: string,
  rightWeightStr: string,
  minWeightStr: string,
  maxWeightStr: string,
  stepStr: string,
  language: 'en' | 'id' = 'id'
): DumbbellValidationResult {
  const isEn = language === 'en';
  if (!hasDumbbells) {
    return { isValid: true, error: null };
  }

  if (dumbbellType === 'fixed') {
    if (hasDifferentWeights) {
      const left = parseFloat(leftWeightStr);
      const right = parseFloat(rightWeightStr);
      if (isNaN(left) || left <= 0 || isNaN(right) || right <= 0) {
        return {
          isValid: false,
          error: isEn
            ? 'Left and right dumbbell weights must be positive numbers greater than 0 kg.'
            : 'Berat dumbbell kiri dan kanan harus berupa angka positif lebih dari 0 kg.',
        };
      }
    } else {
      const fixed = parseFloat(fixedWeightStr);
      if (isNaN(fixed) || fixed <= 0) {
        return {
          isValid: false,
          error: isEn
            ? 'Single dumbbell weight must be a positive number greater than 0 kg.'
            : 'Berat satu dumbbell harus berupa angka positif lebih dari 0 kg.',
        };
      }
    }
  } else if (dumbbellType === 'adjustable') {
    const min = parseFloat(minWeightStr);
    const max = parseFloat(maxWeightStr);

    if (isNaN(min) || min <= 0) {
      return {
        isValid: false,
        error: isEn
          ? 'Minimum weight per dumbbell must be a positive number greater than 0 kg.'
          : 'Berat minimum per dumbbell harus berupa angka positif lebih dari 0 kg.',
      };
    }
    if (isNaN(max) || max <= 0) {
      return {
        isValid: false,
        error: isEn
          ? 'Maximum weight per dumbbell must be a positive number greater than 0 kg.'
          : 'Berat maksimum per dumbbell harus berupa angka positif lebih dari 0 kg.',
      };
    }
    if (min > max) {
      return {
        isValid: false,
        error: isEn
          ? 'Minimum weight cannot be greater than maximum dumbbell weight.'
          : 'Berat minimum tidak boleh lebih besar daripada berat maksimum dumbbell.',
      };
    }
    if (min === max) {
      return {
        isValid: false,
        error: isEn
          ? 'Minimum and maximum weights cannot be equal for adjustable dumbbells. Use a valid weight range or select Fixed if non-adjustable.'
          : 'Nilai minimum dan maksimum tidak boleh sama untuk dumbbell tipe adjustable. Gunakan rentang beban yang valid atau pilih Fixed jika beban tetap.',
      };
    }
    if (stepStr.trim() !== '') {
      const step = parseFloat(stepStr);
      if (isNaN(step) || step <= 0) {
        return {
          isValid: false,
          error: isEn
            ? 'Weight step increment must be a positive number greater than 0 kg.'
            : 'Kenaikan beban per langkah harus berupa angka positif lebih dari 0 kg.',
        };
      }
      if (step > max - min) {
        return {
          isValid: false,
          error: isEn
            ? 'Weight step increment cannot exceed the difference between maximum and minimum weights.'
            : 'Kenaikan beban per langkah tidak boleh melebihi selisih antara berat maksimum dan minimum.',
        };
      }
    }
  }

  return { isValid: true, error: null };
}

// -------------------------------------------------------------
// HELPER: Check if exercise required tools are completely satisfied
// -------------------------------------------------------------
export function isExerciseEquipmentSatisfied(
  exercise: Exercise,
  userTools: SpecificEquipment[]
): boolean {
  // If exercise has explicit requiredEquipment array, verify all items strictly
  if (exercise.requiredEquipment && exercise.requiredEquipment.length > 0) {
    const isMet = exercise.requiredEquipment.every((req) => userTools.includes(req));
    if (!isMet) return false;
  }

  const eqStr = (exercise.equipment || '').toLowerCase();
  const exName = (exercise.name || '').toLowerCase();

  // 1. Dumbbells Check
  if (!userTools.includes('dumbbells')) {
    if (
      eqStr.includes('dumbbell') ||
      exName.includes('dumbbell') ||
      exName.includes('goblet') ||
      (exercise.requiredEquipment && exercise.requiredEquipment.includes('dumbbells'))
    ) {
      return false;
    }
  }

  // 2. Barbell Check
  if (!userTools.includes('barbell')) {
    if (
      eqStr.includes('barbell') ||
      eqStr.includes('barbel') ||
      exName.includes('barbell') ||
      exName.includes('barbel') ||
      (exercise.requiredEquipment && exercise.requiredEquipment.includes('barbell'))
    ) {
      return false;
    }
  }

  // 3. Gym Machine Check (Leg Press, Leg Extension, Leg Curl, Pec Deck, Machine Chest/Shoulder Press)
  if (!userTools.includes('gym_machine')) {
    if (
      eqStr.includes('machine') ||
      eqStr.includes('mesin') ||
      exName.includes('machine') ||
      exName.includes('mesin') ||
      exName.includes('leg press') ||
      exName.includes('leg extension') ||
      exName.includes('leg curl') ||
      exName.includes('pec deck') ||
      exName.includes('hack squat') ||
      exName.includes('smith machine') ||
      (exercise.requiredEquipment && exercise.requiredEquipment.includes('gym_machine'))
    ) {
      return false;
    }
  }

  // 4. Cable Machine Check (Lat Pulldown, Cable Row, Cable Triceps, Cable Lateral Raise, Cable Curl)
  if (!userTools.includes('cable_machine')) {
    if (
      eqStr.includes('cable') ||
      eqStr.includes('kabel') ||
      exName.includes('cable') ||
      exName.includes('kabel') ||
      exName.includes('pulldown') ||
      (exName.includes('pushdown') && !exName.includes('push-up')) ||
      (exercise.requiredEquipment && exercise.requiredEquipment.includes('cable_machine'))
    ) {
      return false;
    }
  }

  // 5. Workout Bench Check
  if (!userTools.includes('bench')) {
    if (
      (eqStr.includes('bench') || exName.includes('bench') || exName.includes('bangku')) &&
      !exName.includes('floor') &&
      !exName.includes('lantai') &&
      !exName.includes('matras')
    ) {
      return false;
    }
  }

  // 6. Pull-Up Bar Check
  if (!userTools.includes('pull_up_bar')) {
    const isInvertedLowBar =
      exName.includes('inverted') ||
      exName.includes('doorway') ||
      eqStr.includes('palang rendah') ||
      eqStr.includes('kusen');
    if (
      !isInvertedLowBar &&
      (eqStr.includes('pull-up bar') ||
        eqStr.includes('palang') ||
        exName.includes('pull-up') ||
        exName.includes('pull up') ||
        exName.includes('chin-up') ||
        exName.includes('chin up') ||
        exName.includes('toes-to-bar') ||
        exName.includes('hanging leg') ||
        exName.includes('hanging knee'))
    ) {
      return false;
    }
  }

  // 7. Resistance Bands Check
  if (!userTools.includes('resistance_bands')) {
    if (
      eqStr.includes('resistance band') ||
      eqStr.includes('karet') ||
      exName.includes('resistance band')
    ) {
      return false;
    }
  }

  // 8. Kettlebell retired from STARTSET active catalog (always exclude)
  if (
    eqStr.includes('kettlebell') ||
    exName.includes('kettlebell') ||
    ((exercise.requiredEquipment as string[] | undefined)?.includes('kettlebell'))
  ) {
    return false;
  }

  // 9. Strict anti-furniture verification: avoid flimsy movable furniture (chairs, tables, sofas)
  if (
    eqStr.includes('meja') ||
    eqStr.includes('kursi') ||
    eqStr.includes('sofa') ||
    exName.includes('kursi') ||
    exName.includes('meja') ||
    exName.includes('sofa')
  ) {
    return false;
  }

  return true;
}

// -------------------------------------------------------------
// HELPER: Check if exercise is contraindicated for user's complaints
// -------------------------------------------------------------
export function isExerciseContraindicated(
  exercise: Exercise,
  activeComplaintLocations: BodyComplaintLocation[]
): boolean {
  if (activeComplaintLocations.length === 0) return false;

  // Direct metadata contraindication check
  if (exercise.contraindicatedBodyParts && exercise.contraindicatedBodyParts.length > 0) {
    const hasConflict = exercise.contraindicatedBodyParts.some((loc) =>
      activeComplaintLocations.includes(loc)
    );
    if (hasConflict) return true;
  }

  const exName = exercise.name.toLowerCase();

  // Wrist check (pergelangan tangan): floor palms push-up creates acute 90 deg wrist compression
  if (activeComplaintLocations.includes('pergelangan_tangan')) {
    if (
      (exName.includes('push-up') || exName.includes('push up')) &&
      !exName.includes('neutral') &&
      !exName.includes('wall') &&
      !exName.includes('forearm')
    ) {
      return true;
    }
  }

  // Knee check (lutut): deep squats, walking lunges, jump squats
  if (activeComplaintLocations.includes('lutut')) {
    if (
      exName.includes('lunge') ||
      exName.includes('jump') ||
      exName.includes('deep squat') ||
      exName.includes('bulgarian') ||
      exName.includes('high knees')
    ) {
      return true;
    }
  }

  // Lower back check (punggung bawah): unsupported heavy hinges, bent-over rows, or weighted crunches
  if (activeComplaintLocations.includes('punggung_bawah')) {
    if (
      (exName.includes('bent-over') && !exName.includes('prone')) ||
      exName.includes('sit-up') ||
      exName.includes('russian twist')
    ) {
      return true;
    }
  }

  // Shoulder check (bahu): heavy overhead pressing, dips
  if (activeComplaintLocations.includes('bahu')) {
    if (
      exName.includes('overhead press') ||
      exName.includes('shoulder press') ||
      exName.includes('pike push-up') ||
      exName.includes('dips')
    ) {
      return true;
    }
  }

  // Neck check (leher): crunches pulling on neck, bicycle crunches
  if (activeComplaintLocations.includes('leher')) {
    if (exName.includes('bicycle crunch') || exName.includes('weighted crunch')) {
      return true;
    }
  }

  // Elbow check (siku): dips, tricep kickbacks with locking
  if (activeComplaintLocations.includes('siku')) {
    if (exName.includes('dips') || exName.includes('tricep')) {
      return true;
    }
  }

  // Ankle / Foot check (pergelangan_kaki, telapak_kaki): jumping, high knees
  if (
    activeComplaintLocations.includes('pergelangan_kaki') ||
    activeComplaintLocations.includes('telapak_kaki')
  ) {
    if (
      exName.includes('jump') ||
      exName.includes('high knees') ||
      exName.includes('lunges') ||
      exName.includes('calf raises')
    ) {
      return true;
    }
  }

  return false;
}

const NON_MAIN_WORKOUT_IDS = new Set([
  'side_lying_clamshell',
  'standing_high_knees',
  'dead_bug',
  'sub-dead-bug',
  'prone_cobra',
  'prone_ytw_raise',
  'wall_angels',
  'chin_tucks',
  'cat_cow_flow',
  'seated_torso_twist',
  'thoracic_thread_needle',
  'child_to_cobra_flow',
  'wall_chest_stretch',
  'hip_flexor_stretch',
  'pigeon_figure4_stretch',
  'assisted_deep_squat_hold',
]);

const NON_MAIN_WORKOUT_KEYWORDS = [
  'clamshell',
  'high knees',
  'dead bug',
  'prone cobra',
  'scapular cobra',
  'y-t-w',
  'ytw',
  'wall angel',
  'chin tuck',
  'neck retraction',
  'cat-cow',
  'cat cow',
  'torso twist',
  'thread the needle',
  'child’s pose',
  "child's pose",
  'chest & shoulder stretch',
  'hip flexor stretch',
  'pigeon pose',
  'figure-4 stretch',
  'deep squat hold',
];

export function isWarmupOrMobilityExercise(exercise: Partial<Exercise>): boolean {
  if (exercise.exerciseCategory === 'warmup_mobility') return true;
  const rawId = (exercise.id || '').trim().toLowerCase();
  if (rawId && NON_MAIN_WORKOUT_IDS.has(rawId)) return true;
  const lowerName = (exercise.name || '').toLowerCase();
  return NON_MAIN_WORKOUT_KEYWORDS.some((kw) => lowerName.includes(kw));
}

// -------------------------------------------------------------
// FIND BEST VETTED ALTERNATIVE EXERCISE
// -------------------------------------------------------------
export function getCanonicalExerciseKey(exercise: Partial<Exercise>): string {
  const name = (exercise.name || '').trim();
  const equip = (exercise.equipment || '').trim();
  const lower = name.toLowerCase();

  // Do NOT pass raw template slot IDs like ppl-2-2 into resolveCapabilityMapping when name already tells us the real calibrated movement
  const mapping = resolveCapabilityMapping({
    exerciseName: name,
    equipment: equip,
    weightKg: exercise.workingWeightKg,
  });

  if (mapping) {
    const capId = mapping.capabilityExerciseId;
    if (capId === 'dumbbell_floor_fly') {
      if (lower.includes('incline')) return `${capId}:incline`;
      if (lower.includes('bench')) return `${capId}:bench`;
      return `${capId}:floor`;
    }
    if (capId === 'dumbbell_bench_press') {
      if (lower.includes('incline')) return `${capId}:incline`;
      if (lower.includes('floor') || lower.includes('lantai') || lower.includes('matras')) return `${capId}:floor`;
      return `${capId}:flat`;
    }
    if (capId === 'push_up') {
      return capId;
    }
    if (capId === 'plank') {
      if (lower.includes('side plank')) return `${capId}:side`;
      return `${capId}:front`;
    }
    if (capId === 'inverted_row') {
      if (lower.includes('elevated') || lower.includes('deficit')) return `${capId}:deficit`;
      return `${capId}:standard`;
    }
    return capId;
  }

  return lower
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function attachCapabilityIdentity<T extends Exercise>(ex: T, _allowWarmupFallback = false): T {
  const capMap = resolveCapabilityMapping({
    exerciseId: ex.capabilityExerciseId || ex.id,
    exerciseName: ex.name,
    equipment: ex.equipment,
    weightKg: ex.workingWeightKg,
  });
  if (capMap && isOfficialCapabilityExerciseId(capMap.capabilityExerciseId)) {
    return {
      ...ex,
      capabilityExerciseId: capMap.capabilityExerciseId,
    };
  }
  return ex;
}

export const NON_MENU_CAPABILITY_IDS = new Set<string>([]);

const FORBIDDEN_MENU_NAME_KEYWORDS = [
  'standing wall',
  'wall overhead',
  'kettlebell',
  'towel pulldown',
  'towel lat',
  'chin-up',
  'chin up',
  'box / supported squat',
];

const ALLOWED_SINGLE_MOVEMENT_SLASH_PATTERNS = [
  'di lantai / matras',
  'di matras / lantai',
  'pin/plat',
  'v-bar / wide grip',
  'rope / straight bar',
  'pec deck / machine chest fly',
  'reverse pec deck / machine rear delt fly',
  'skull crusher / lying ez-bar triceps extension',
  'overhand / underhand grip',
  'straight bar / supinasi',
  'di lantai / duduk',
  'tanpa beban / ramah bahu',
  'palang rendah / matras',
];

export function isExerciseAllowedInMenu(
  exercise: Partial<Exercise>,
  options?: { userTools?: SpecificEquipment[] }
): boolean {
  const name = (exercise.name || '').trim();
  if (!name) return false;
  const lowerName = name.toLowerCase();

  // Strictly forbid kettlebell, out-of-catalog variations, and dual-movement hybrid strings
  if (lowerName.includes('kettlebell')) return false;
  if (/\batau\b/i.test(lowerName)) return false;
  if (lowerName.includes('/')) {
    let stripped = lowerName;
    for (const allowed of ALLOWED_SINGLE_MOVEMENT_SLASH_PATTERNS) {
      stripped = stripped.split(allowed).join(' ');
    }
    if (stripped.includes('/')) return false;
  }

  if (isWarmupOrMobilityExercise(exercise)) return false;
  if (FORBIDDEN_MENU_NAME_KEYWORDS.some((kw) => lowerName.includes(kw))) return false;
  if (hasForbiddenOutOfCatalogKeyword(name)) return false;

  const capMap = resolveCapabilityMapping({
    exerciseId: exercise.capabilityExerciseId || exercise.id,
    exerciseName: name,
    equipment: exercise.equipment,
    weightKg: exercise.workingWeightKg,
  });
  if (!capMap) return false;

  const capId = capMap.capabilityExerciseId;
  if (!CAPABILITY_BY_ID[capId] || !isOfficialCapabilityExerciseId(capId)) return false;
  if (NON_MENU_CAPABILITY_IDS.has(capId)) return false;

  const resolvedImgId = resolveRegisteredExerciseImageId({
    exerciseId: exercise.id,
    exerciseName: name,
    equipment: exercise.equipment,
    capabilityExerciseId: capId,
  });
  if (resolvedImgId !== null && resolvedImgId !== capId) return false;

  if (options?.userTools) {
    if (!isExerciseEquipmentSatisfied(exercise as Exercise, options.userTools)) {
      return false;
    }
  }

  return true;
}

export function estimateExerciseDurationSeconds(
  exercise: Exercise,
  isGymEnvironment: boolean = false
): { workSeconds: number; restSeconds: number } {
  const sets = Math.max(1, exercise.sets || 3);
  const repsStr = (exercise.reps || '10 repetisi').toLowerCase();
  const nameLower = (exercise.name || '').toLowerCase();

  const isUnilateral = /per\s*(kaki|sisi|tangan|arm|leg|side)/i.test(repsStr);
  const sides = isUnilateral ? 2 : 1;

  const isPureTimedHold =
    (/\bdetik\b|\bhold\b|\bsec\b/i.test(repsStr) || /\b\d+s\b/i.test(repsStr)) &&
    !/repetisi|reps/i.test(repsStr);

  let workSecondsPerSet = 42;

  if (isPureTimedHold) {
    const nums = (repsStr.match(/\d+/g) || []).map((n) => parseInt(n, 10)).filter((n) => n > 0 && n <= 180);
    const avgHold =
      nums.length >= 2
        ? (nums[0] + nums[1]) / 2
        : nums.length === 1
        ? nums[0]
        : 40;
    workSecondsPerSet = Math.round(avgHold * sides + 12);
  } else {
    // Handles strings like "8-12 repetisi", "10 per kaki", "15 betis / 40s plank hold", "3-5 reps + 2 negative dropset"
    const matchRange = repsStr.match(/(\d+)\s*[-–]\s*(\d+)/);
    const matchSingle = repsStr.match(/(\d+)/);
    let avgReps = 10;
    if (matchRange) {
      avgReps = (parseInt(matchRange[1], 10) + parseInt(matchRange[2], 10)) / 2;
    } else if (matchSingle) {
      avgReps = parseInt(matchSingle[1], 10);
    }
    if (repsStr.includes('dropset') || repsStr.includes('negative')) {
      avgReps += 2.5;
    }
    if (repsStr.includes('40s plank') || repsStr.includes('twist')) {
      avgReps = Math.max(avgReps, 14);
    }

    const isSlowTempo =
      repsStr.includes('3-1-1') ||
      repsStr.includes('3-1-2') ||
      repsStr.includes('tempo') ||
      nameLower.includes('3-1-1') ||
      nameLower.includes('3-1-2');

    const secondsPerRep = isSlowTempo
      ? 4.6
      : exercise.exerciseCategory === 'main_compound'
      ? 3.8
      : exercise.movementPattern === 'lunge' || exercise.movementPattern === 'core'
      ? 3.4
      : 3.1;

    const setupPerSet =
      exercise.exerciseCategory === 'main_compound' || isGymEnvironment ? 14 : 10;
    const unilateralSwitchSeconds = sides === 2 ? 8 : 0;

    workSecondsPerSet = Math.round(avgReps * secondsPerRep * sides + setupPerSet + unilateralSwitchSeconds);
  }

  const restPerSet = Math.max(25, exercise.restSeconds || 60);
  const workSeconds = sets * workSecondsPerSet;
  const restSeconds = Math.max(0, sets - 1) * restPerSet;

  return { workSeconds, restSeconds };
}

export function estimateSessionDurationMinutes(
  exercises: Exercise[],
  warmupRoutine?: WarmupExercise[],
  warmupMinutes?: number,
  cooldownMinutes?: number,
  preferredDuration?: WorkoutDuration,
  isGymEnvironment: boolean = false
): {
  estimatedMinutes: number;
  breakdown: {
    warmupMinutes: number;
    workAndRestMinutes: number;
    transitionMinutes: number;
    cooldownMinutes: number;
  };
} {
  const warmupSeconds =
    warmupRoutine && warmupRoutine.length > 0
      ? warmupRoutine.reduce((sum, w) => sum + (w.durationSeconds || 45) + 8, 0)
      : Math.max(2, warmupMinutes || 4) * 60;

  const defaultCooldownMin =
    preferredDuration === '20_30_min' ? 2 : preferredDuration === '45_60_min' ? 4 : 3;
  const effectiveCooldownMinutes =
    typeof cooldownMinutes === 'number' && cooldownMinutes > 0
      ? Math.min(defaultCooldownMin, cooldownMinutes)
      : defaultCooldownMin;
  const cooldownSeconds = effectiveCooldownMinutes * 60;

  let totalWorkSeconds = 0;
  let totalRestSeconds = 0;
  for (const ex of exercises) {
    const dur = estimateExerciseDurationSeconds(ex, isGymEnvironment);
    totalWorkSeconds += dur.workSeconds;
    totalRestSeconds += dur.restSeconds;
  }

  const perTransitionSec = isGymEnvironment ? 65 : 50;
  const transitionSeconds =
    exercises.length === 0
      ? 0
      : 40 + Math.max(0, exercises.length - 1) * perTransitionSec;

  const totalSeconds =
    warmupSeconds + totalWorkSeconds + totalRestSeconds + transitionSeconds + cooldownSeconds;

  return {
    estimatedMinutes: Math.max(1, Math.round(totalSeconds / 60)),
    breakdown: {
      warmupMinutes: Math.max(1, Math.round(warmupSeconds / 60)),
      workAndRestMinutes: Math.max(1, Math.round((totalWorkSeconds + totalRestSeconds) / 60)),
      transitionMinutes: Math.max(0, Math.round(transitionSeconds / 60)),
      cooldownMinutes: effectiveCooldownMinutes,
    },
  };
}

export function scoreAlternativeCandidate(
  candidate: Exercise,
  original: Exercise,
  userTools: SpecificEquipment[]
): number {
  const isFullGym = userTools.includes('gym_machine') || userTools.includes('cable_machine');
  const reqs = candidate.requiredEquipment || [];
  const lowerCand = (candidate.name || '').toLowerCase();
  const lowerOrig = (original.name || '').toLowerCase();
  let score = 0;

  // Target muscle word overlap bonus
  const origWords = new Set(
    `${original.targetMuscle || ''} ${original.targetMuscleGroup || ''}`
      .toLowerCase()
      .split(/[\s,()/&]+/)
      .filter((w) => w.length >= 3)
  );
  const candMuscleWords = `${candidate.targetMuscle || ''} ${candidate.targetMuscleGroup || ''}`
    .toLowerCase()
    .split(/[\s,()/&]+/)
    .filter((w) => w.length >= 3);
  for (const w of candMuscleWords) {
    if (origWords.has(w)) score += 6;
  }

  // Isolation sub-group biomechanical match (e.g. Lateral Raise -> Lateral Raise, Biceps Curl -> Biceps Curl)
  const getIsoSubGroup = (lowerName: string): string | null => {
    if (lowerName.includes('lateral raise')) return 'lateral_raise';
    if (lowerName.includes('curl') && !lowerName.includes('leg curl')) return 'biceps_curl';
    if (
      lowerName.includes('tricep') ||
      lowerName.includes('pushdown') ||
      lowerName.includes('skull crusher') ||
      lowerName.includes('kickback')
    ) {
      return 'triceps';
    }
    if (lowerName.includes('rear delt') || lowerName.includes('reverse pec') || lowerName.includes('reverse fly')) {
      return 'rear_delt';
    }
    if (lowerName.includes('calf') || lowerName.includes('betis')) return 'calf';
    if (lowerName.includes('leg extension')) return 'quad_iso';
    return null;
  };
  const origIsoGroup = getIsoSubGroup(lowerOrig);
  const candIsoGroup = getIsoSubGroup(lowerCand);
  if (origIsoGroup) {
    if (candIsoGroup === origIsoGroup) score += 75;
    else if (candIsoGroup && candIsoGroup !== origIsoGroup) score -= 45;
  }

  // Same exerciseCategory bonus (compound vs accessory)
  if (candidate.exerciseCategory && original.exerciseCategory && candidate.exerciseCategory === original.exerciseCategory) {
    score += 12;
  }

  // Similar difficulty match
  if (candidate.difficultyLevel === original.difficultyLevel) {
    score += 5;
  }

  // Floor/mat penalty when bench or gym equipment is available
  const isFloorOrMat =
    lowerCand.includes('di matras') ||
    lowerCand.includes('floor') ||
    lowerCand.includes('lantai');
  const isPulloverOrKickbackFloor =
    lowerCand.includes('pullover') ||
    lowerCand.includes('kickback') ||
    lowerCand.includes('floor fly') ||
    lowerCand.includes('floor press');

  const isBwOnlyCand =
    reqs.length === 0 ||
    reqs.every((r) => r === 'bodyweight' || r === 'mat');
  const isCoreCand =
    candidate.movementPattern === 'core' || candidate.exerciseCategory === 'core';

  if (isFullGym) {
    if (reqs.includes('gym_machine')) score += 70;
    else if (reqs.includes('cable_machine')) score += 58;
    else if (reqs.includes('barbell')) score += 42;
    else if (reqs.includes('dumbbells') && reqs.includes('bench')) score += 28;
    else if (reqs.includes('dumbbells')) score += 20;
    else if (reqs.includes('resistance_bands')) score += 6;
    else if (isBwOnlyCand && isCoreCand) score -= 15;
    else if (isBwOnlyCand) score -= 80;

    if (isPulloverOrKickbackFloor) score -= 45;
    else if (isFloorOrMat && !lowerOrig.includes('plank') && !lowerOrig.includes('crunch') && !isCoreCand) {
      score -= 30;
    }
  } else {
    if (
      reqs.some(
        (t) =>
          (t === 'barbell' ||
            t === 'dumbbells' ||
            t === 'resistance_bands' ||
            t === 'pull_up_bar') &&
          userTools.includes(t)
      )
    ) {
      score += 24;
    }
    if (userTools.includes('bench') && reqs.includes('bench')) score += 12;
    if (userTools.includes('bench') && isPulloverOrKickbackFloor && lowerCand.includes('floor')) score -= 18;
  }

  return score;
}

export function findBestAlternativeExercise(
  original: Exercise,
  userTools: SpecificEquipment[],
  complaints: BodyComplaintLocation[],
  existingSessionExerciseIds: Set<string>,
  existingCanonicalKeys?: Set<string>
): Exercise | null {
  const pattern = original.movementPattern || 'horizontal_push';
  const basePool = SUBSTITUTION_EXERCISES[pattern] || SUBSTITUTION_EXERCISES['horizontal_push'];
  const origCanonKey = getCanonicalExerciseKey(original);
  const isFullGym = userTools.includes('gym_machine') || userTools.includes('cable_machine');

  const candidatePool = [...basePool].sort(
    (a, b) => scoreAlternativeCandidate(b, original, userTools) - scoreAlternativeCandidate(a, original, userTools)
  );
  const fallbackPool = [
    ...(SUBSTITUTION_EXERCISES['isolation'] || []),
    ...(SUBSTITUTION_EXERCISES['core'] || []),
  ].sort(
    (a, b) => scoreAlternativeCandidate(b, original, userTools) - scoreAlternativeCandidate(a, original, userTools)
  );

  const isWeightedGymCandidate = (cand: Exercise): boolean => {
    const reqs = cand.requiredEquipment || [];
    const lower = (cand.name || '').toLowerCase();
    const isImpracticalForGym =
      lower.includes('floor press') ||
      lower.includes('floor fly') ||
      lower.includes('dumbbell pullover') ||
      lower.includes('floor tricep') ||
      lower.includes('pike push-up') ||
      lower.includes('kickback') ||
      lower.includes('incline wall') ||
      lower.includes('knee push-up');
    if (isImpracticalForGym) return false;
    return reqs.some(
      (r) => r === 'gym_machine' || r === 'cable_machine' || r === 'barbell' || r === 'dumbbells'
    );
  };

  const canPickCandidate = (candidate: Exercise): boolean => {
    if (!isExerciseAllowedInMenu(candidate)) return false;
    if (candidate.id === original.id) return false;
    if (existingSessionExerciseIds.has(candidate.id)) return false;
    const candCanonKey = getCanonicalExerciseKey(candidate);
    if (candCanonKey === origCanonKey) return false;
    if (existingCanonicalKeys && existingCanonicalKeys.has(candCanonKey)) return false;
    if (!isExerciseEquipmentSatisfied(candidate, userTools)) return false;
    if (isExerciseContraindicated(candidate, complaints)) return false;
    return true;
  };

  if (isFullGym) {
    for (const candidate of candidatePool) {
      if (!isWeightedGymCandidate(candidate)) continue;
      if (canPickCandidate(candidate)) {
        const candCanonKey = getCanonicalExerciseKey(candidate);
        return attachCapabilityIdentity({
          ...candidate,
          canonicalId: candCanonKey,
          isPersonalizedSubstitution: true,
          substitutionReason: `Menggantikan ${original.name} agar sesuai dengan alat gym nyata dan perlindungan sendi Anda.`,
        });
      }
    }
    for (const fallback of fallbackPool) {
      if (!isWeightedGymCandidate(fallback)) continue;
      if (canPickCandidate(fallback)) {
        const fbCanonKey = getCanonicalExerciseKey(fallback);
        return attachCapabilityIdentity({
          ...fallback,
          canonicalId: fbCanonKey,
          isPersonalizedSubstitution: true,
          substitutionReason: `Pengganti aman berbasis alat gym untuk mempertahankan stimulasi aktif tanpa risiko sendi.`,
        });
      }
    }
    // Core bodyweight stability (e.g. Pallof Press) allowed only if weighted gym options are exhausted/contraindicated
    for (const fallback of fallbackPool) {
      if (fallback.movementPattern !== 'core' && fallback.exerciseCategory !== 'core') continue;
      if (canPickCandidate(fallback)) {
        const fbCanonKey = getCanonicalExerciseKey(fallback);
        return attachCapabilityIdentity({
          ...fallback,
          canonicalId: fbCanonKey,
          isPersonalizedSubstitution: true,
          substitutionReason: `Pengganti stabilitas inti aman bebas duplikasi tanpa risiko sendi.`,
        });
      }
    }
  }

  for (const candidate of candidatePool) {
    if (canPickCandidate(candidate)) {
      const candCanonKey = getCanonicalExerciseKey(candidate);
      return attachCapabilityIdentity({
        ...candidate,
        canonicalId: candCanonKey,
        isPersonalizedSubstitution: true,
        substitutionReason: `Menggantikan ${original.name} agar sesuai dengan alat nyata dan perlindungan sendi Anda.`,
      });
    }
  }

  // Fallback across isolation or core/bodyweight safe exercises without canonical collision
  for (const fallback of fallbackPool) {
    if (canPickCandidate(fallback)) {
      const fbCanonKey = getCanonicalExerciseKey(fallback);
      return attachCapabilityIdentity({
        ...fallback,
        canonicalId: fbCanonKey,
        isPersonalizedSubstitution: true,
        substitutionReason: `Pengganti aman bebas duplikasi untuk mempertahankan stimulasi aktif tanpa risiko sendi.`,
      });
    }
  }

  return null;
}

export function sanitizeWorkoutDayToCapabilities(
  day: WorkoutDay,
  user?: UserProfile,
  _isRehabProgram: boolean = false
): WorkoutDay {
  if (day.isRestDay || day.isAssessmentDay || !Array.isArray(day.exercises)) {
    return day;
  }

  const userTools = user ? getUserEquippedTools(user.assessment, user) : undefined;
  const complaints = user?.assessment?.complaints?.map((c) => c.location) || [];
  const usedIds = new Set<string>();
  const usedCanonKeys = new Set<string>();
  const sanitizedExercises: Exercise[] = [];
  let changed = false;

  for (const rawEx of day.exercises) {
    const candidate = attachCapabilityIdentity(rawEx);
    const canonKey = getCanonicalExerciseKey(candidate);
    const isDuplicate = usedIds.has(candidate.id) || usedCanonKeys.has(canonKey);

    if (!isDuplicate && isExerciseAllowedInMenu(candidate, { userTools })) {
      usedIds.add(candidate.id);
      usedCanonKeys.add(canonKey);
      if (candidate.capabilityExerciseId !== rawEx.capabilityExerciseId) changed = true;
      sanitizedExercises.push(candidate);
      continue;
    }

    changed = true;
    const fallbackTools: SpecificEquipment[] = userTools
      ? userTools
      : Array.from(new Set<SpecificEquipment>([...(candidate.requiredEquipment || []), 'bodyweight', 'mat']));
    const replacement = findBestAlternativeExercise(
      candidate,
      fallbackTools,
      complaints,
      usedIds,
      usedCanonKeys
    );
    if (replacement && isExerciseAllowedInMenu(replacement, { userTools })) {
      const repWithId = attachCapabilityIdentity(replacement);
      const repCanonKey = getCanonicalExerciseKey(repWithId);
      if (!usedIds.has(repWithId.id) && !usedCanonKeys.has(repCanonKey)) {
        usedIds.add(repWithId.id);
        usedCanonKeys.add(repCanonKey);
        sanitizedExercises.push(repWithId);
      }
    }
  }

  if (!changed) {
    return day;
  }

  const isGymEnv = Boolean(
    userTools?.some((t) => t === 'gym_machine' || t === 'cable_machine' || t === 'barbell')
  );
  const est = estimateSessionDurationMinutes(
    sanitizedExercises,
    day.warmupRoutine,
    day.warmupMinutes,
    day.cooldownMinutes,
    user?.assessment?.preferredDuration,
    isGymEnv
  );

  return {
    ...day,
    exercises: sanitizedExercises,
    estimatedMinutes: est.estimatedMinutes,
    estimatedDurationBreakdown: est.breakdown,
  };
}

export function sanitizeWorkoutProgramToCapabilities(
  program: WorkoutProgram,
  user?: UserProfile
): WorkoutProgram {
  let anyDayChanged = false;
  const nextSchedule = program.schedule.map((day) => {
    const sanitizedDay = sanitizeWorkoutDayToCapabilities(day, user, false);
    if (sanitizedDay !== day) {
      anyDayChanged = true;
    }
    return sanitizedDay;
  });

  if (!anyDayChanged) {
    return program;
  }

  return {
    ...program,
    schedule: nextSchedule,
  };
}

// -------------------------------------------------------------
// HELPER: Evaluate Each Movement Pattern Independently
// Never extrapolate one pattern's strength (e.g. push-ups) to another (e.g. pull-ups or squats)
// -------------------------------------------------------------
// -------------------------------------------------------------
// HELPER: Evaluate Each Movement Pattern Independently
// Never extrapolate one pattern's strength (e.g. push-ups) to another (e.g. pull-ups or squats)
// Returns granular tiers (1 to 4) and demanded progression types
// -------------------------------------------------------------
export function evaluateMovementPatternProficiencies(user: UserProfile): MovementPatternProficiency[] {
  const effective = getEffectiveCapabilities(user);
  const latestAssessment = user.latestFitnessAssessment;
  const dbRecords =
    Object.values(effective.resistanceMap).length > 0
      ? Object.values(effective.resistanceMap).map((item) => item.record)
      : latestAssessment?.dumbbellRecords || [];

  const getBwRecord = (capId: string) =>
    effective.bodyweightMap[capId]?.record ||
    latestAssessment?.tests.find((t) => t.id === capId || t.capabilityExerciseId === capId);

  const pushTest = getBwRecord('push_up');
  const squatTest = getBwRecord('bodyweight_squat');
  const pullTest = getBwRecord('pull_up');
  const plankTest = getBwRecord('plank');
  const lungeTest = getBwRecord('bodyweight_lunge');
  const pikePushTest = getBwRecord('pike_push_up');
  const invertedRowTest = getBwRecord('inverted_row');
  const gluteBridgeTest = getBwRecord('glute_bridge');
  const bodyweightRdlTest = getBwRecord('bodyweight_rdl_hinge');

  const expTier = getEffectiveExperienceTier(user);
  const unmeasuredDefaultLevel: 'starter' | 'intermediate' | 'advanced' =
    expTier.tier >= 4 ? 'advanced' : expTier.tier >= 2 ? 'intermediate' : 'starter';
  const unmeasuredDefaultTier = expTier.tier >= 4 ? 3 : expTier.tier >= 2 ? 2 : 1;

  const results: MovementPatternProficiency[] = [];

  // 1. Horizontal Push (Chest / Anterior Deltoid / Triceps)
  if (pushTest && pushTest.status === 'completed' && pushTest.reps !== undefined) {
    if (pushTest.reps >= 45) {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 4,
        progressionTierLabel: 'Tier 4: Overload Performa Tinggi (Elite Push)',
        demandedProgressionType: 'unilateral_high_demand',
        confidenceNote: `Terukur aktual: ${pushTest.reps} push-up bersih dalam 60 detik. Kapasitas repetisi tinggi menuntut variasi tempo terkontrol, Parallel Bar Dips, atau beban eksternal (Dumbbell Bench Press) agar set berada pada 1–2 RIR nyata tanpa repetisi berlebihan.`,
      });
    } else if (pushTest.reps >= 22) {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 3,
        progressionTierLabel: 'Tier 3: Lanjutan Progresif',
        demandedProgressionType: 'advanced_leverage_tempo',
        confidenceNote: `Terukur aktual: ${pushTest.reps} repetisi bersih dalam 60 detik. Memerlukan Tempo Push-Up 3-1-1 atau Parallel Bar Dips untuk stimulasi hipertrofi efektif.`,
      });
    } else if (pushTest.reps >= 10) {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'measured',
        currentLevel: 'intermediate',
        progressionTier: 2,
        progressionTierLabel: 'Tier 2: Standar Terkendali',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual: ${pushTest.reps} repetisi bersih dalam 60 detik. Push-up lantai standar dengan tempo 2-1-2 optimal untuk adaptasi struktural.`,
      });
    } else {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'measured',
        currentLevel: 'starter',
        progressionTier: 1,
        progressionTierLabel: 'Tier 1: Dasar / Regresi Aman',
        demandedProgressionType: 'assisted_foundation',
        confidenceNote: `Terukur aktual: ${pushTest.reps} repetisi. Menggunakan Push-Up dengan kontrol penuh dan repetisi terukur untuk membangun kapasitas push dasar tanpa membebani sendi.`,
      });
    }
  } else {
    const dbBench =
      effective.resistanceMap['dumbbell_bench_press']?.record ||
      effective.resistanceMap['barbell_bench_press']?.record ||
      effective.resistanceMap['incline_bench_press']?.record ||
      effective.resistanceMap['machine_chest_press']?.record ||
      dbRecords.find((r) => r.exerciseName.toLowerCase().includes('bench') || r.exerciseName.toLowerCase().includes('chest press'));
    if (dbBench) {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'history_provided',
        currentLevel: dbBench.weightKg >= 14 ? 'advanced' : dbBench.weightKg >= 8 ? 'intermediate' : 'starter',
        progressionTier: dbBench.weightKg >= 14 ? 3 : dbBench.weightKg >= 8 ? 2 : 1,
        progressionTierLabel: dbBench.weightKg >= 14 ? 'Tier 3: Lanjutan Berbeban' : 'Tier 2: Standar',
        demandedProgressionType: 'external_load',
        confidenceNote: `Riwayat tercatat: ${dbBench.exerciseName} ${dbBench.weightKg} kg (${dbBench.sets}×${dbBench.reps}).`,
      });
    } else {
      results.push({
        pattern: 'horizontal_push',
        patternLabel: 'Dorong Horizontal (Dada & Lengan Depan)',
        status: 'conservative_starting_point',
        currentLevel: unmeasuredDefaultLevel,
        progressionTier: unmeasuredDefaultTier,
        progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Estimasi (${expTier.experienceLabel})`,
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Belum diukur. Menggunakan titik awal terkalibrasi (${expTier.experienceLabel}) hingga sesi pertama dicatat.`,
      });
    }
  }

  // 2. Vertical Push (Shoulders) - NEVER infer from push-up!
  const dbShoulder =
    effective.resistanceMap['dumbbell_shoulder_press']?.record ||
    effective.resistanceMap['seated_shoulder_press']?.record ||
    effective.resistanceMap['machine_shoulder_press']?.record ||
    dbRecords.find((r) => {
      const n = r.exerciseName.toLowerCase();
      return n.includes('shoulder') || n.includes('overhead');
    });
  if (dbShoulder) {
    results.push({
      pattern: 'vertical_push',
      patternLabel: 'Dorong Vertikal (Bahu & Overhead)',
      status: 'history_provided',
      currentLevel: dbShoulder.weightKg >= 10 ? 'advanced' : dbShoulder.weightKg >= 6 ? 'intermediate' : 'starter',
      progressionTier: dbShoulder.weightKg >= 10 ? 3 : dbShoulder.weightKg >= 6 ? 2 : 1,
      progressionTierLabel: dbShoulder.weightKg >= 10 ? 'Tier 3: Overhead Beban Kuat' : 'Tier 2: Standar',
      demandedProgressionType: 'external_load',
      confidenceNote: `Riwayat mandiri: ${dbShoulder.exerciseName} ${dbShoulder.weightKg} kg (${dbShoulder.loadType === 'per_dumbbell' ? 'per dumbbell' : 'total'}). Dievaluasi terpisah dari push-up demi integritas sendi bahu.`,
    });
  } else if (pikePushTest && pikePushTest.status === 'completed' && pikePushTest.reps !== undefined) {
    results.push({
      pattern: 'vertical_push',
      patternLabel: 'Dorong Vertikal (Bahu & Overhead)',
      status: 'measured',
      currentLevel: pikePushTest.reps >= 15 ? 'advanced' : pikePushTest.reps >= 8 ? 'intermediate' : 'starter',
      progressionTier: pikePushTest.reps >= 15 ? 3 : pikePushTest.reps >= 8 ? 2 : 1,
      progressionTierLabel: pikePushTest.reps >= 15 ? 'Tier 3: Pike Push-Up Kuat' : 'Tier 2: Kontrol Bahu',
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Terukur aktual: ${pikePushTest.reps} repetisi Pike Push-Up bersih. Dievaluasi langsung untuk pola dorong vertikal bahu.`,
    });
  } else {
    results.push({
      pattern: 'vertical_push',
      patternLabel: 'Dorong Vertikal (Bahu & Overhead)',
      status: 'conservative_starting_point',
      currentLevel: unmeasuredDefaultLevel,
      progressionTier: unmeasuredDefaultTier,
      progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Kalibrasi (${expTier.experienceLabel})`,
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Belum ada data overhead khusus. TIDAK disimpulkan dari push-up; disesuaikan dengan ${expTier.experienceLabel}.`,
    });
  }

  // 3. Horizontal Pull (Back / Rows) - NEVER infer from push-up!
  const dbRow =
    effective.resistanceMap['one_arm_dumbbell_row']?.record ||
    effective.resistanceMap['seated_cable_row']?.record ||
    effective.resistanceMap['barbell_row']?.record ||
    effective.resistanceMap['chest_supported_row']?.record ||
    effective.resistanceMap['resistance_band_row']?.record ||
    dbRecords.find((r) => r.exerciseName.toLowerCase().includes('row'));
  if (dbRow) {
    results.push({
      pattern: 'horizontal_pull',
      patternLabel: 'Tarik Horizontal (Punggung & Sayap)',
      status: 'history_provided',
      currentLevel: dbRow.weightKg >= 14 ? 'advanced' : dbRow.weightKg >= 8 ? 'intermediate' : 'starter',
      progressionTier: dbRow.weightKg >= 14 ? 3 : dbRow.weightKg >= 8 ? 2 : 1,
      progressionTierLabel: dbRow.weightKg >= 14 ? 'Tier 3: Tarikan Berat' : 'Tier 2: Standar',
      demandedProgressionType: 'external_load',
      confidenceNote: `Riwayat gerakan: ${dbRow.exerciseName} ${dbRow.weightKg} kg (${dbRow.sets}×${dbRow.reps}). Dievaluasi terpisah dari kekuatan dorong dada.`,
    });
  } else if (invertedRowTest && invertedRowTest.status === 'completed' && invertedRowTest.reps !== undefined) {
    results.push({
      pattern: 'horizontal_pull',
      patternLabel: 'Tarik Horizontal (Punggung & Sayap)',
      status: 'measured',
      currentLevel: invertedRowTest.reps >= 15 ? 'advanced' : invertedRowTest.reps >= 8 ? 'intermediate' : 'starter',
      progressionTier: invertedRowTest.reps >= 15 ? 3 : invertedRowTest.reps >= 8 ? 2 : 1,
      progressionTierLabel: invertedRowTest.reps >= 15 ? 'Tier 3: Inverted Row Kuat' : 'Tier 2: Tarikan Stabil',
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Terukur aktual: ${invertedRowTest.reps} repetisi Inverted Row bersih.`,
    });
  } else {
    results.push({
      pattern: 'horizontal_pull',
      patternLabel: 'Tarik Horizontal (Punggung & Sayap)',
      status: 'conservative_starting_point',
      currentLevel: unmeasuredDefaultLevel,
      progressionTier: unmeasuredDefaultTier,
      progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Retraksi Belikat (${expTier.experienceLabel})`,
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Belum ada data tarikan tercatat. Menggunakan titik awal (${expTier.experienceLabel}) untuk aktivasi belikat dan romboid.`,
    });
  }

  // 4. Vertical Pull (Lat / Pull-ups)
  if (pullTest && pullTest.status === 'completed' && pullTest.reps !== undefined) {
    if (pullTest.reps >= 18) {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 4,
        progressionTierLabel: 'Tier 4: Overload Performa Tinggi (Elite Puller)',
        demandedProgressionType: 'unilateral_high_demand',
        confidenceNote: `Terukur aktual: ${pullTest.reps} pull-up bersih dalam 60 detik. Menugaskan pull-up biasa (8–12 reps) akan sangat underchallenging (sisa >15 RIR). Memerlukan Chest-to-Bar L-Sit Pull-Up, Archer Pull-Up, atau Weighted Pull-Up (+8–15 kg) untuk menjaga set pada 1–2 RIR efektif.`,
      });
    } else if (pullTest.reps >= 8) {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 3,
        progressionTierLabel: 'Tier 3: Lanjutan Progresif',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual: ${pullTest.reps} pull-up bersih dalam 60 detik. Strict dead-hang pull-up dengan tempo eksentrik 3 detik pada 6–9 repetisi memenuhi target 1–2 RIR.`,
      });
    } else if (pullTest.reps >= 3) {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'measured',
        currentLevel: 'intermediate',
        progressionTier: 2,
        progressionTierLabel: 'Tier 2: Standar Terkendali',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual: ${pullTest.reps} pull-up. Pull-up terkontrol ditambah 1–2 negative dropset efektif membangun kapasitas volume.`,
      });
    } else {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'measured',
        currentLevel: 'starter',
        progressionTier: 1,
        progressionTierLabel: 'Tier 1: Dasar / Bantuan Band',
        demandedProgressionType: 'assisted_foundation',
        confidenceNote: `Terukur aktual: ${pullTest.reps} pull-up. Menggunakan Band-Assisted Pull-Up atau Inverted Row untuk adaptasi neuromuskular aman.`,
      });
    }
  } else {
    const latRec =
      effective.resistanceMap['lat_pulldown']?.record ||
      effective.resistanceMap['assisted_pull_up']?.record ||
      effective.resistanceMap['resistance_band_lat_pulldown']?.record;
    if (latRec) {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'history_provided',
        currentLevel: latRec.weightKg >= 40 ? 'advanced' : latRec.weightKg >= 20 ? 'intermediate' : 'starter',
        progressionTier: latRec.weightKg >= 40 ? 3 : 2,
        progressionTierLabel: latRec.weightKg >= 40 ? 'Tier 3: Tarikan Vertikal Berbeban' : 'Tier 2: Standar Terkendali',
        demandedProgressionType: 'external_load',
        confidenceNote: `Riwayat tercatat: ${latRec.exerciseName} ${latRec.weightKg} kg (${latRec.sets}×${latRec.reps}).`,
      });
    } else {
      results.push({
        pattern: 'vertical_pull',
        patternLabel: 'Tarik Vertikal (Pull-up / Lat)',
        status: 'conservative_starting_point',
        currentLevel: unmeasuredDefaultLevel,
        progressionTier: unmeasuredDefaultTier,
        progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Tarikan Vertikal (${expTier.experienceLabel})`,
        demandedProgressionType: 'assisted_foundation',
        confidenceNote: pullTest?.status === 'skipped'
          ? `Tes dilewati oleh pengguna. Memakai estimasi ${expTier.experienceLabel}.`
          : `Belum diuji. Titik awal disesuaikan dengan ${expTier.experienceLabel}.`,
      });
    }
  }

  // 5. Squat (Quadriceps & Lower Body Push)
  if (squatTest && squatTest.status === 'completed' && squatTest.reps !== undefined) {
    if (squatTest.reps >= 40) {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 4,
        progressionTierLabel: 'Tier 4: Overload Performa Tinggi (High Squat Capacity)',
        demandedProgressionType: 'unilateral_high_demand',
        confidenceNote: `Terukur aktual: ${squatTest.reps} air squat bersih dalam 60 detik. Air squat biasa tanpa tempo tidak memberikan stimulus beban memadai. Menuntut progresi Tempo Bodyweight Squat 3-1-1, Forward Bodyweight Lunge, atau Heavy Goblet Squat untuk mencapai 1–2 RIR produktif.`,
      });
    } else if (squatTest.reps >= 25) {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 3,
        progressionTierLabel: 'Tier 3: Lanjutan Progresif',
        demandedProgressionType: 'advanced_leverage_tempo',
        confidenceNote: `Terukur aktual: ${squatTest.reps} air squat bersih. Forward Bodyweight Lunge atau Tempo 3-1-1 Squat memberikan stimulus hipertrofi terarah.`,
      });
    } else if (squatTest.reps >= 14) {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'measured',
        currentLevel: 'intermediate',
        progressionTier: 2,
        progressionTierLabel: 'Tier 2: Standar Terkendali',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual: ${squatTest.reps} repetisi. Kedalaman paralel konsisten pada 10–14 repetisi.`,
      });
    } else {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'measured',
        currentLevel: 'starter',
        progressionTier: 1,
        progressionTierLabel: 'Tier 1: Dasar / Didukung Box',
        demandedProgressionType: 'assisted_foundation',
        confidenceNote: `Terukur aktual: ${squatTest.reps} repetisi. Dimulai dengan Box Squat untuk pola kedalaman stabil.`,
      });
    }
  } else {
    const dbSquat =
      effective.resistanceMap['dumbbell_goblet_squat']?.record ||
      effective.resistanceMap['barbell_back_squat']?.record ||
      effective.resistanceMap['smith_machine_squat']?.record ||
      effective.resistanceMap['leg_press']?.record ||
      dbRecords.find((r) => r.exerciseName.toLowerCase().includes('squat') || r.exerciseName.toLowerCase().includes('leg press'));
    if (dbSquat) {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'history_provided',
        currentLevel: dbSquat.weightKg >= 14 ? 'advanced' : dbSquat.weightKg >= 8 ? 'intermediate' : 'starter',
        progressionTier: dbSquat.weightKg >= 14 ? 3 : dbSquat.weightKg >= 8 ? 2 : 1,
        progressionTierLabel: dbSquat.weightKg >= 14 ? 'Tier 3: Beban Kuat' : 'Tier 2: Standar',
        demandedProgressionType: 'external_load',
        confidenceNote: `Riwayat Squat: ${dbSquat.exerciseName} ${dbSquat.weightKg} kg (${dbSquat.sets}×${dbSquat.reps}).`,
      });
    } else {
      results.push({
        pattern: 'squat',
        patternLabel: 'Squat & Paha Depan',
        status: 'conservative_starting_point',
        currentLevel: unmeasuredDefaultLevel,
        progressionTier: unmeasuredDefaultTier,
        progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Kalibrasi (${expTier.experienceLabel})`,
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Belum ada data terukur. Dimulai sesuai profil ${expTier.experienceLabel}.`,
      });
    }
  }

  // 6. Hinge (Hamstring & Posterior Chain) - NEVER infer from squat!
  const dbRdl =
    effective.resistanceMap['dumbbell_romanian_deadlift']?.record ||
    effective.resistanceMap['romanian_deadlift']?.record ||
    effective.resistanceMap['barbell_conventional_deadlift']?.record ||
    effective.resistanceMap['dumbbell_sumo_deadlift']?.record ||
    effective.resistanceMap['seated_leg_curl']?.record ||
    dbRecords.find((r) => r.exerciseName.toLowerCase().includes('rdl') || r.exerciseName.toLowerCase().includes('deadlift'));
  if (dbRdl) {
    results.push({
      pattern: 'hinge',
      patternLabel: 'Engsel Pinggul (Paha Belakang & Bokong)',
      status: 'history_provided',
      currentLevel: dbRdl.weightKg >= 14 ? 'advanced' : dbRdl.weightKg >= 8 ? 'intermediate' : 'starter',
      progressionTier: dbRdl.weightKg >= 14 ? 3 : dbRdl.weightKg >= 8 ? 2 : 1,
      progressionTierLabel: dbRdl.weightKg >= 14 ? 'Tier 3: RDL Berat' : 'Tier 2: Standar',
      demandedProgressionType: 'external_load',
      confidenceNote: `Riwayat engsel: ${dbRdl.exerciseName} ${dbRdl.weightKg} kg (${dbRdl.sets}×${dbRdl.reps}). Dievaluasi independen dari squat demi melindungi tulang punggung bawah.`,
    });
  } else if (
    (bodyweightRdlTest && bodyweightRdlTest.status === 'completed' && bodyweightRdlTest.reps !== undefined) ||
    (gluteBridgeTest && gluteBridgeTest.status === 'completed' && gluteBridgeTest.reps !== undefined)
  ) {
    const hingeBw = bodyweightRdlTest?.reps !== undefined ? bodyweightRdlTest : gluteBridgeTest!;
    const hingeReps = hingeBw.reps || 0;
    results.push({
      pattern: 'hinge',
      patternLabel: 'Engsel Pinggul (Paha Belakang & Bokong)',
      status: 'measured',
      currentLevel: hingeReps >= 20 ? 'advanced' : hingeReps >= 12 ? 'intermediate' : 'starter',
      progressionTier: hingeReps >= 20 ? 3 : hingeReps >= 12 ? 2 : 1,
      progressionTierLabel: hingeReps >= 20 ? 'Tier 3: Kontrol Posterior Kuat' : 'Tier 2: Engsel Terkendali',
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Terukur aktual: ${hingeBw.name} ${hingeReps} repetisi bersih.`,
    });
  } else {
    results.push({
      pattern: 'hinge',
      patternLabel: 'Engsel Pinggul (Paha Belakang & Bokong)',
      status: 'conservative_starting_point',
      currentLevel: unmeasuredDefaultLevel,
      progressionTier: unmeasuredDefaultTier,
      progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Pola Engsel (${expTier.experienceLabel})`,
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Dievaluasi terpisah dari squat berdasarkan ${expTier.experienceLabel} untuk melindungi tulang punggung bawah.`,
    });
  }

  // 7. Lunge (Single Leg) - Evaluated separately from effective Registry
  if (lungeTest && lungeTest.status === 'completed' && lungeTest.reps !== undefined) {
    results.push({
      pattern: 'lunge',
      patternLabel: 'Lunge / Gerakan Satu Kaki',
      status: 'measured',
      currentLevel: lungeTest.reps >= 24 ? 'advanced' : lungeTest.reps >= 14 ? 'intermediate' : 'starter',
      progressionTier: lungeTest.reps >= 24 ? 3 : lungeTest.reps >= 14 ? 2 : 1,
      progressionTierLabel: lungeTest.reps >= 24 ? 'Tier 3: Unilateral Progresif' : 'Tier 2: Kontrol Unilateral',
      demandedProgressionType: lungeTest.reps >= 24 ? 'advanced_leverage_tempo' : 'standard_bodyweight',
      confidenceNote: `Terukur aktual: ${lungeTest.reps} repetisi (${lungeTest.movementVariation || 'Bodyweight Lunge'}). Dikalibrasi langsung tanpa asumsi dari squat bilateral.`,
    });
  } else {
    results.push({
      pattern: 'lunge',
      patternLabel: 'Lunge / Gerakan Satu Kaki',
      status: 'conservative_starting_point',
      currentLevel: unmeasuredDefaultLevel,
      progressionTier: unmeasuredDefaultTier,
      progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Unilateral (${expTier.experienceLabel})`,
      demandedProgressionType: 'standard_bodyweight',
      confidenceNote: `Keseimbangan unilateral dievaluasi tersendiri sesuai ${expTier.experienceLabel} tanpa berasumsi dari squat bilateral.`,
    });
  }

  // 8. Core (Abdominals & Lumbar Stability)
  if (plankTest && plankTest.status === 'completed' && plankTest.durationSeconds !== undefined) {
    if (plankTest.durationSeconds >= 55) {
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 4,
        progressionTierLabel: 'Tier 4: Overload Anti-Ekstensi Tinggi',
        demandedProgressionType: 'unilateral_high_demand',
        confidenceNote: `Terukur aktual: ${plankTest.durationSeconds} detik hold (batas 60 detik tercapai). Plank standar 30 detik terlalu ringan; menuntut Hanging Leg/Knee Raise di palang atau Long-Lever Forearm Plank (tuas jauh) untuk resistensi anti-ekstensi lumbar maksimal.`,
      });
    } else if (plankTest.durationSeconds >= 35) {
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'measured',
        currentLevel: 'advanced',
        progressionTier: 3,
        progressionTierLabel: 'Tier 3: Lanjutan Progresif',
        demandedProgressionType: 'advanced_leverage_tempo',
        confidenceNote: `Terukur aktual: ${plankTest.durationSeconds} detik. Plank dengan anti-rotasi atau tuas extended memberikan stimulus stabil.`,
      });
    } else if (plankTest.durationSeconds >= 20) {
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'measured',
        currentLevel: 'intermediate',
        progressionTier: 2,
        progressionTierLabel: 'Tier 2: Standar Terkendali',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual: ${plankTest.durationSeconds} detik hold. Forearm plank 25–35 detik dengan panggul netral.`,
      });
    } else {
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'measured',
        currentLevel: 'starter',
        progressionTier: 1,
        progressionTierLabel: 'Tier 1: Dasar / Knee Plank',
        demandedProgressionType: 'assisted_foundation',
        confidenceNote: 'Kapasitas dasar terukur. Dimulai dengan Knee Plank 15–20 detik.',
      });
    }
  } else {
    const coreAlt =
      getBwRecord('mountain_climbers') ||
      getBwRecord('pallof_press') ||
      getBwRecord('bicycle_crunches') ||
      getBwRecord('russian_twist') ||
      getBwRecord('hanging_leg_raise') ||
      getBwRecord('lying_leg_raise') ||
      getBwRecord('weighted_crunch');
    if (coreAlt && coreAlt.status === 'completed') {
      const val = coreAlt.durationSeconds !== undefined ? coreAlt.durationSeconds : coreAlt.reps || 0;
      const isTime = coreAlt.durationSeconds !== undefined;
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'measured',
        currentLevel: val >= (isTime ? 40 : 18) ? 'advanced' : val >= (isTime ? 25 : 10) ? 'intermediate' : 'starter',
        progressionTier: val >= (isTime ? 40 : 18) ? 3 : 2,
        progressionTierLabel: 'Tier 2–3: Kapasitas Inti Terdata',
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Terukur aktual via ${coreAlt.name}: ${val} ${isTime ? 'detik' : 'repetisi'}.`,
      });
    } else {
      results.push({
        pattern: 'core',
        patternLabel: 'Otot Inti & Daya Tahan Isometrik',
        status: 'conservative_starting_point',
        currentLevel: unmeasuredDefaultLevel,
        progressionTier: unmeasuredDefaultTier,
        progressionTierLabel: `Tier ${unmeasuredDefaultTier}: Inti (${expTier.experienceLabel})`,
        demandedProgressionType: 'standard_bodyweight',
        confidenceNote: `Belum ada durasi terukur. Dimulai sesuai ${expTier.experienceLabel}.`,
      });
    }
  }

  return results;
}

// -------------------------------------------------------------
// HELPER: Calculate Measured Intensity Target (RIR)
// Repetitions in Reserve (RIR) provides safe, repeatable target effort
// Practical defaults:
// - Heavy compound free-weight exercises: 1-2 RIR (prioritizing control & technique)
// - Stable machine and suitable isolation exercises: 0-1 RIR (hypertrophy focus)
// - Bodyweight exercises: variation chosen to make prescribed range genuinely challenging (1-2 RIR)
// -------------------------------------------------------------
export function calculateRirAndIntensityTarget(
  exercise: Exercise,
  goal: FitnessGoal,
  isIsometricHold: boolean
): { rirTarget: string; intensityNote: string; targetRirNumber: number } {
  if (isIsometricHold) {
    return {
      rirTarget: 'Cadangan 5–10 detik',
      intensityNote: 'Tahan posisi hingga tersisa sekitar 5–10 detik sebelum bentuk panggul goyah (jangan dipaksa sampai roboh demi menjaga punggung bawah netral).',
      targetRirNumber: 2,
    };
  }

  const isCompound = [
    'horizontal_push',
    'vertical_push',
    'horizontal_pull',
    'vertical_pull',
    'squat',
    'hinge',
    'lunge',
  ].includes(exercise.movementPattern || '');

  const isIsolation =
    exercise.movementPattern === 'isolation' ||
    exercise.exerciseCategory === 'accessory' ||
    exercise.name.toLowerCase().includes('curl') ||
    exercise.name.toLowerCase().includes('raise') ||
    exercise.name.toLowerCase().includes('extension');

  if (goal === 'muscle_building') {
    if (isIsolation) {
      return {
        rirTarget: '0–1 RIR',
        intensityNote: 'Fokus stimulasi lokal (0–1 RIR): Selesaikan set hingga mendekati batas kegagalan otot lokal dengan tempo terkontrol tanpa kompensasi tubuh.',
        targetRirNumber: 1,
      };
    }

    if (isCompound) {
      return {
        rirTarget: '1–2 RIR',
        intensityNote: 'Batas kegagalan teknis produktif (1–2 RIR): Selesaikan set saat hanya tersisa 1 hingga 2 repetisi dengan teknik prima dan rentang gerak penuh. Jangan gunakan repetisi tinggi tanpa beban jika variasi lebih berat tersedia.',
        targetRirNumber: 2,
      };
    }

    return {
      rirTarget: '1–2 RIR',
      intensityNote: 'Intensitas hipertrofi efektif (1–2 RIR): Selesaikan set saat tersisa 1 hingga 2 repetisi cadangan sebelum teknik gerakan goyah.',
      targetRirNumber: 2,
    };
  }

  if (goal === 'fat_loss' || goal === 'stamina_cardio') {
    return {
      rirTarget: '2 RIR',
      intensityNote: 'Intensitas metabolik terarah (2 RIR): Pertahankan tempo teratur dengan 2 repetisi cadangan untuk menjaga ritme pernapasan dan efektivitas pembakaran kalori.',
      targetRirNumber: 2,
    };
  }

  // Posture, general wellness, joint safe
  return {
    rirTarget: isCompound ? '2 RIR' : '2–3 RIR',
    intensityNote: 'Kualitas kontraksi & postur prima (2 RIR): Fokus pada keselarasan sendi dan kontraksi bersih tanpa rasa terburu-buru.',
    targetRirNumber: 2,
  };
}

export interface OverloadAnalysisResult {
  stage: 'baseline_conservative' | 'calibrated_active' | 'overload_ready' | 'recovery_adjusted';
  suggestion: string;
  recommendedWeightKg?: number;
  recommendedReps?: string;
  isUnderchallenging?: boolean;
  consecutiveEasySessionsCount: number;
  escalationLevel?: 'none' | 'micro_adjustment' | 'standard_overload' | 'aggressive_escalation' | 'deload_recovery';
  recommendedProgressionUpgrade?: string;
}

// -------------------------------------------------------------
// HELPER: Progressive Overload Engine Based on Actual Session Logs
// Enforces Intensity-Mismatch Correction Rules:
// - IF user completes top of reps AND reports observed RIR > target RIR: mark as underchallenging
// - IF multiple consecutive sessions are rated too easy: escalate aggressively (+3-5 kg or jump progression tier)
// - IF form breaks or target reps missed: adjust load or recovery
// -------------------------------------------------------------
export function analyzeProgressiveOverload(
  exercise: Exercise,
  user: UserProfile
): OverloadAnalysisResult {
  const { logs } = getPerformanceLogsForExercise(exercise, user);
  const lastLog = logs.length > 0 ? logs[0] : null;
  const effectiveCap = resolveEffectiveCapabilityForExercise(exercise, user);

  const isManualOverrideNewer =
    effectiveCap !== null &&
    effectiveCap.source === 'manual_capability' &&
    (!lastLog || effectiveCap.updatedAtMs > getPerformanceLogTimestampMs(lastLog));

  // Case 1: Validated PO log exists and is NOT superseded by a newer manual Registry edit
  if (lastLog && !isManualOverrideNewer) {
    // Parse target reps upper boundary
    const repDigits = (exercise.reps.match(/\d+/g) || ['10']).map((d) => parseInt(d, 10));
    const targetMinReps = repDigits[0] || 8;
    const targetMaxReps = repDigits[repDigits.length - 1] || 10;

    // Parse target RIR (default 2)
    const targetRirDigits = (exercise.rirTarget?.match(/\d+/g) || ['2']).map((d) => parseInt(d, 10));
    const expectedRir = targetRirDigits[targetRirDigits.length - 1] || 2;

    const completedAtTop = lastLog.repsCompleted >= targetMaxReps;
    const observedRir = lastLog.rirObserved !== undefined ? lastLog.rirObserved : 2;
    const rirExceeded = observedRir > expectedRir || observedRir >= 3;

    // Check consecutive underchallenging sessions
    let consecutiveEasySessionsCount = 0;
    for (const log of logs) {
      const logRir = log.rirObserved !== undefined ? log.rirObserved : 2;
      const wasEasy = log.formQuality === 'good' && (logRir > expectedRir || logRir >= 3 || (log.notes || '').includes('underchallenging'));
      if (wasEasy) {
        consecutiveEasySessionsCount++;
      } else {
        break;
      }
    }

    // RULE 1: Multiple consecutive sessions rated too easy -> Aggressive escalation!
    if (consecutiveEasySessionsCount >= 2) {
      const baseWeight = exercise.workingWeightKg || lastLog.weightKg;
      const aggressiveJumpWeight = baseWeight ? baseWeight + 4 : undefined;

      return {
        stage: 'overload_ready',
        isUnderchallenging: true,
        consecutiveEasySessionsCount,
        escalationLevel: 'aggressive_escalation',
        suggestion: `Eskalasi Agresif (Intensitas Mismatch Berulang): ${consecutiveEasySessionsCount} sesi berturut-turut dinilai terlalu ringan dengan sisa cadangan tenaga berlebih. Sistem menaikkan resistensi secara agresif ${
          aggressiveJumpWeight ? `(+4 kg menjadi ${aggressiveJumpWeight} kg)` : 'ke variasi tuas / unilateral tingkat lanjut'
        } untuk mengembalikan set ke 1–2 RIR produktif.`,
        recommendedWeightKg: aggressiveJumpWeight,
        recommendedProgressionUpgrade: exercise.harderVariation || 'Variasi Unilateral / Deficit Overload',
      };
    }

    // RULE 2: Single session underchallenging (completed top of reps with excess RIR)
    if (completedAtTop && rirExceeded && lastLog.formQuality === 'good') {
      const isIsolation = exercise.movementPattern === 'isolation' || exercise.name.toLowerCase().includes('curl') || exercise.name.toLowerCase().includes('raise');
      const baseWeight = exercise.workingWeightKg || lastLog.weightKg;
      const weightStep = isIsolation ? 1 : 2;
      const nextWeight = baseWeight ? baseWeight + weightStep : undefined;

      return {
        stage: 'overload_ready',
        isUnderchallenging: true,
        consecutiveEasySessionsCount: 1,
        escalationLevel: 'standard_overload',
        suggestion: `Koreksi Intensitas Mismatch: Sesi lalu tuntas di batas atas repetisi (${lastLog.repsCompleted} reps) dengan sisa tenaga berlebih (RIR ${observedRir} > target ${expectedRir}). ${
          nextWeight
            ? `Beban dinaikkan +${weightStep} kg (menjadi ${nextWeight} kg)`
            : `Variasi ditingkatkan ke ${exercise.harderVariation || 'variasi lebih menantang'}`
        } agar latihan berada pada 1–2 RIR efektif.`,
        recommendedWeightKg: nextWeight,
        recommendedProgressionUpgrade: exercise.harderVariation,
      };
    }

    // RULE 3: User struggled or form broke down -> Recovery adjustment / Deload
    if (
      lastLog.formQuality === 'struggling' ||
      (lastLog.rpeRating && lastLog.rpeRating >= 5) ||
      lastLog.repsCompleted < targetMinReps
    ) {
      const baseWeight = exercise.workingWeightKg || lastLog.weightKg;
      const deloadWeight = baseWeight ? Math.max(1, baseWeight - 2) : undefined;

      return {
        stage: 'recovery_adjusted',
        isUnderchallenging: false,
        consecutiveEasySessionsCount: 0,
        escalationLevel: 'deload_recovery',
        suggestion: 'Fokus Kualitas & Integritas Teknik: Bentuk gerakan sempat goyah di sesi lalu. Beban dikurangi sedikit atau tahan beban saat ini agar bentuk tubuh kembali netral tanpa kompensasi sendi.',
        recommendedWeightKg: deloadWeight,
      };
    }

    // RULE 4: Good execution at target RIR -> Standard micro-overload
    if (lastLog.formQuality === 'good') {
      const baseWeight = exercise.workingWeightKg || lastLog.weightKg;
      const nextWeight = baseWeight ? baseWeight + 1 : undefined;

      return {
        stage: 'overload_ready',
        isUnderchallenging: false,
        consecutiveEasySessionsCount: 0,
        escalationLevel: 'micro_adjustment',
        suggestion: `Progres Terbuka Standar: Sesi lalu diselesaikan dengan form prima pada target RIR. ${
          nextWeight ? `Siap naikkan beban +1 kg (menjadi ${nextWeight} kg)` : 'Siap tambah 1 repetisi per set'
        }.`,
        recommendedWeightKg: nextWeight,
      };
    }

    return {
      stage: 'calibrated_active',
      isUnderchallenging: false,
      consecutiveEasySessionsCount: 0,
      escalationLevel: 'none',
      suggestion: `Pertahankan ritme saat ini dengan konsistensi teknik pada target ${exercise.rirTarget || '1–2 RIR'}.`,
    };
  }

  // Case 2: No active PO logs (or a newer manual Registry capability edit takes priority) ->
  // Use Day 1 Initial Assessment or Exercise Capability Registry data directly for calibration!
  if (effectiveCap) {
    const sourceLabel =
      effectiveCap.source === 'manual_capability'
        ? 'Pembaruan Registry Kemampuan Terbaru'
        : 'Assessment Day 1';

    if (effectiveCap.kind === 'resistance' && effectiveCap.resistance) {
      const rec = effectiveCap.resistance.record;
      const diff = rec.difficultyRating;
      const metricDesc = `${rec.weightKg} kg × ${rec.reps} reps (${rec.sets} set)${
        rec.movementVariation ? ` · ${rec.movementVariation}` : ''
      }`;

      if (diff === 5) {
        return {
          stage: 'recovery_adjusted',
          isUnderchallenging: false,
          consecutiveEasySessionsCount: 0,
          escalationLevel: 'deload_recovery',
          recommendedReps: `${Math.max(6, rec.reps - 2)}-${rec.reps} repetisi`,
          suggestion: `Terkalibrasi dari ${sourceLabel} (${metricDesc}): Tingkat kesulitan tercatat sangat berat. Fokus pada kontrol teknik 2-1-2 dan stabilitas sebelum menaikkan beban.`,
        };
      }

      if (diff !== undefined && diff <= 2) {
        return {
          stage: 'overload_ready',
          isUnderchallenging: true,
          consecutiveEasySessionsCount: 1,
          escalationLevel: 'micro_adjustment',
          recommendedReps: `${rec.reps}-${rec.reps + 2} repetisi`,
          recommendedProgressionUpgrade: exercise.harderVariation,
          suggestion: `Terkalibrasi dari ${sourceLabel} (${metricDesc}): Kemampuan dinilai masih sangat terkontrol. Selesaikan target teratas hari ini lalu naikkan +1–2 kg pada sesi berikutnya.`,
        };
      }

      return {
        stage: 'calibrated_active',
        isUnderchallenging: false,
        consecutiveEasySessionsCount: 0,
        escalationLevel: 'none',
        recommendedReps: `${Math.max(6, rec.reps - 1)}-${rec.reps + 1} repetisi`,
        suggestion: `Terkalibrasi dari ${sourceLabel} (${metricDesc}): Target beban, repetisi, dan set disesuaikan langsung dengan kemampuan Anda agar tetap pada ${exercise.rirTarget || '1–2 RIR'}.`,
      };
    }

    if (effectiveCap.kind === 'bodyweight' && effectiveCap.bodyweight) {
      const rec = effectiveCap.bodyweight.record;
      const diff = rec.difficultyRating;
      const isTime = Boolean(effectiveCap.mapping.definition.isTimeBased || rec.durationSeconds !== undefined);
      const val = isTime ? rec.durationSeconds || 0 : rec.reps || 0;
      const metricDesc = isTime
        ? `${val} detik`
        : `${val} reps`;

      if (diff === 5) {
        return {
          stage: 'recovery_adjusted',
          isUnderchallenging: false,
          consecutiveEasySessionsCount: 0,
          escalationLevel: 'deload_recovery',
          suggestion: `Terkalibrasi dari ${sourceLabel} (${effectiveCap.mapping.definition.name}: ${metricDesc}): Tingkat upaya sangat berat. Gunakan tempo terkontrol dengan jeda istirahat penuh.`,
        };
      }

      if (diff !== undefined && diff <= 2 && val > 0) {
        return {
          stage: 'overload_ready',
          isUnderchallenging: true,
          consecutiveEasySessionsCount: 1,
          escalationLevel: 'micro_adjustment',
          recommendedProgressionUpgrade: exercise.harderVariation,
          suggestion: `Terkalibrasi dari ${sourceLabel} (${effectiveCap.mapping.definition.name}: ${metricDesc}): Kapasitas dinilai ringan; target dinaikkan ke ${isTime ? `${Math.min(60, val + 10)} detik` : `${val + 2} reps`} atau variasi lebih menantang.`,
        };
      }

      return {
        stage: 'calibrated_active',
        isUnderchallenging: false,
        consecutiveEasySessionsCount: 0,
        escalationLevel: 'none',
        suggestion: `Terkalibrasi dari ${sourceLabel} (${effectiveCap.mapping.definition.name}: ${metricDesc}${
          rec.movementVariation ? ` · ${rec.movementVariation}` : ''
        }): Target repetisi, set, dan variasi langsung menyesuaikan kapasitas Anda.`,
      };
    }
  }

  // Case 3: No logs and no capability benchmark yet -> Conservative baseline
  return {
    stage: 'baseline_conservative',
    isUnderchallenging: false,
    consecutiveEasySessionsCount: 0,
    escalationLevel: 'none',
    suggestion: 'Titik Awal Terukur: Jalankan target dasar hari ini. Sistem otomatis menganalisis kenaikan progresif (progressive overload) setelah Anda mencatat hasil sesi.',
  };
}

// -------------------------------------------------------------
// CORE PERSONALIZATION PIPELINE
// -------------------------------------------------------------
export function adaptProgramToUser(
  baseProgramOrId: WorkoutProgram | string,
  user: UserProfile | any
): { adaptedProgram: WorkoutProgram; insights: PersonalizationInsight } {
  const baseProgram: WorkoutProgram =
    typeof baseProgramOrId === 'string'
      ? WORKOUT_PROGRAMS.find((p) => p.id === baseProgramOrId) || WORKOUT_PROGRAMS[0]
      : baseProgramOrId;

  const userDirect = user as any;
  const assessment: UserAssessment | undefined =
    user?.assessment ||
    (userDirect
      ? {
          goal: userDirect.primaryGoal || 'muscle_building',
          level: userDirect.fitnessLevel || 'beginner',
          equipment: userDirect.hasGymAccess
            ? 'full_gym'
            : userDirect.hasDumbbells
            ? 'home_dumbbells'
            : 'bodyweight_only',
          daysPerWeek: userDirect.daysPerWeek || 3,
          preferredDuration: '30_45_min',
          physicalLimitation: 'none',
          hasDumbbells: userDirect.hasDumbbells !== false,
          dumbbellConfig: userDirect.dumbbellConfig,
          dumbbellType: userDirect.dumbbellConfig?.dumbbellType || userDirect.dumbbellType,
          dumbbellMinWeightKg:
            userDirect.dumbbellConfig?.minWeightKg ??
            userDirect.dumbbellConfig?.adjustableMinWeightKg ??
            userDirect.dumbbellMinWeightKg,
          dumbbellMaxWeightKg:
            userDirect.dumbbellConfig?.maxWeightKg ??
            userDirect.dumbbellConfig?.adjustableMaxWeightKg ??
            userDirect.dumbbellMaxWeightKg,
          dumbbellStepKg:
            userDirect.dumbbellConfig?.stepKg ??
            userDirect.dumbbellConfig?.weightStepKg ??
            userDirect.dumbbellConfig?.adjustableStepKg ??
            userDirect.dumbbellStepKg,
          dumbbellFixedWeightKg:
            userDirect.dumbbellConfig?.fixedWeightKg ??
            (Array.isArray(userDirect.dumbbellConfig?.availableWeightsKg)
              ? userDirect.dumbbellConfig.availableWeightsKg[0]
              : undefined) ??
            userDirect.dumbbellFixedWeightKg,
          specificEquipment: userDirect.equipment || [],
        }
      : undefined);

  const userTools = getUserEquippedTools(assessment, user);
  const activePhysicalGoal: MuscleGrowthStrategy = resolveActivePhysicalGoal(user || assessment);
  const userLang: 'id' | 'en' = user?.preferredLanguage === 'en' ? 'en' : 'id';

  // Collect active complaint locations
  const activeComplaints: BodyComplaintLocation[] = [];
  if (assessment?.complaints && !assessment.hasNoComplaints) {
    assessment.complaints.forEach((c) => {
      activeComplaints.push(c.location);
    });
  } else if (assessment?.physicalLimitation && assessment.physicalLimitation !== 'none') {
    if (assessment.physicalLimitation === 'knee_pain') activeComplaints.push('lutut');
    if (assessment.physicalLimitation === 'lower_back_pain') activeComplaints.push('punggung_bawah');
    if (assessment.physicalLimitation === 'shoulder_neck_tension') {
      activeComplaints.push('bahu');
      activeComplaints.push('leher');
    }
  }

  const latestAssessment =
    user?.latestFitnessAssessment ||
    (userDirect?.fitnessAssessment
      ? {
          id: 'fa-legacy',
          date: userDirect.fitnessAssessment.date || new Date().toISOString(),
          entryType: 'manual_entry' as const,
          tests: [
            {
              id: 'push_up',
              name: 'Push-up 60s',
              category: 'upper_body' as const,
              reps: userDirect.fitnessAssessment.pushups60s,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'pull_up',
              name: 'Pull-up 60s',
              category: 'pull' as const,
              reps: userDirect.fitnessAssessment.pullups60s,
              status: userDirect.fitnessAssessment.pullups60s !== undefined ? ('completed' as const) : ('skipped' as const),
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'bodyweight_squat',
              name: 'Squat 60s',
              category: 'lower_body' as const,
              reps: userDirect.fitnessAssessment.squats60s,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
            {
              id: 'plank',
              name: 'Plank',
              category: 'core' as const,
              durationSeconds: userDirect.fitnessAssessment.plankSeconds,
              status: 'completed' as const,
              measuredDate: new Date().toISOString(),
            },
          ],
        }
      : undefined);

  const effectiveCapabilities = getEffectiveCapabilities(userDirect);

  const pushTest =
    effectiveCapabilities.bodyweightMap['push_up']?.record ||
    latestAssessment?.tests.find((t: any) => t.id === 'push_up');
  const plankTest =
    effectiveCapabilities.bodyweightMap['plank']?.record ||
    latestAssessment?.tests.find((t: any) => t.id === 'plank');
  const squatTest =
    effectiveCapabilities.bodyweightMap['bodyweight_squat']?.record ||
    latestAssessment?.tests.find((t: any) => t.id === 'bodyweight_squat');
  const pullTest =
    effectiveCapabilities.bodyweightMap['pull_up']?.record ||
    latestAssessment?.tests.find((t: any) => t.id === 'pull_up');
  const dumbbellRecords = [
    ...Object.values(effectiveCapabilities.resistanceMap).map((item) => item.record),
    ...(latestAssessment?.dumbbellRecords || []),
    ...((assessment as any)?.dumbbellRecords || []),
    ...((userDirect?.dumbbellRecords as any[]) || []),
  ];

  const equipmentAdaptations: string[] = [];
  const complaintAdaptations: string[] = [];
  const assessmentCalibrations: string[] = [];
  const safetyWarnings: string[] = [];
  const progressiveOverloadNotes: string[] = [];
  const intensityMismatchFlags: string[] = [];
  const diagnosticsSummary: Array<{
    exerciseId: string;
    exerciseName: string;
    movementPattern: MovementPattern;
    diagnostic: ExerciseSelectionDiagnostic;
  }> = [];

  // 1. Evaluate pattern proficiencies independently
  const movementProficiencies = evaluateMovementPatternProficiencies(user);

  // Severe complaint warning audit
  if (assessment?.complaints) {
    const severeList = assessment.complaints.filter((c) => c.severityLevel === 'berat');
    if (severeList.length > 0) {
      const locNames = severeList.map((c) => c.customLocationName || c.location).join(', ');
      safetyWarnings.push(
        `Perhatian Medis: Anda mencatat keluhan tingkat berat pada area [${locNames}]. Harap konsultasikan dengan dokter atau fisioterapis sebelum melakukan beban tumpuan berat.`
      );
    }
  }

  // -------------------------------------------------------------
  // WEEKLY EVALUATION ADAPTATION PIPELINE (Requirement 4, 5, 6, 8)
  // Retrieve the evaluation for the previous week of this specific program
  // and combine subjective rating with actual workout & progressive overload history.
  // -------------------------------------------------------------
  const currentWeekNumber = user?.currentProgramWeek || 1;
  const previousWeekNumber = currentWeekNumber > 1 ? currentWeekNumber - 1 : 1;

  // Find the evaluation record submitted for the previous week (strictly scoped to baseProgram.id)
  const userEvaluations: WeeklyEvaluationRecord[] = Array.isArray(user?.weeklyEvaluations)
    ? user.weeklyEvaluations
    : [];
  const programSubmittedEvals = userEvaluations
    .filter((e) => e.programId === baseProgram.id && e.status === 'submitted')
    .sort((a, b) => b.weekNumber - a.weekNumber);

  const relevantEvaluation =
    programSubmittedEvals.find((e) => e.weekNumber === previousWeekNumber) ||
    (currentWeekNumber > 1
      ? programSubmittedEvals.find((e) => e.weekNumber < currentWeekNumber) ||
        (user?.latestWeeklyEvaluation?.programId === baseProgram.id &&
        user?.latestWeeklyEvaluation?.status === 'submitted' &&
        user.latestWeeklyEvaluation.weekNumber < currentWeekNumber
          ? user.latestWeeklyEvaluation
          : undefined)
      : undefined);

  // Summarize actual workout history & performance logs for recovery/readiness context
  const perfLogsRecord: Record<string, ExercisePerformanceLog[]> = user?.exercisePerformanceLogs || {};
  const allRecentLogs: ExercisePerformanceLog[] = [];
  for (const logList of Object.values(perfLogsRecord)) {
    if (!Array.isArray(logList) || logList.length === 0) continue;
    const sorted = [...logList].sort(
      (a, b) => getPerformanceLogTimestampMs(b) - getPerformanceLogTimestampMs(a)
    );
    if (sorted[0]) allRecentLogs.push(sorted[0]);
  }
  const strugglingLogsCount = allRecentLogs.filter(
    (l) => l.formQuality === 'struggling' || (typeof l.rpeRating === 'number' && l.rpeRating >= 4.5)
  ).length;
  const highReserveLogsCount = allRecentLogs.filter(
    (l) => l.formQuality === 'good' && typeof l.rirObserved === 'number' && l.rirObserved >= 3
  ).length;
  const hasStruggleTrend = allRecentLogs.length > 0 && strugglingLogsCount / allRecentLogs.length >= 0.35;
  const hasEasyHistoryTrend = allRecentLogs.length > 0 && highReserveLogsCount / allRecentLogs.length >= 0.5;

  const adjustRepOrDurationString = (
    rawText: string,
    deltaReps: number,
    deltaSeconds: number
  ): string => {
    if (!rawText) return rawText;
    const lower = rawText.toLowerCase();
    const isSeconds = lower.includes('detik') || lower.includes('sec') || lower.includes('hold');
    const delta = isSeconds ? deltaSeconds : deltaReps;
    if (delta === 0) return rawText;

    const minVal = isSeconds ? 15 : 5;
    const maxVal = isSeconds ? 90 : 30;

    // Match range e.g. "8-12" or "8–12"
    const rangeMatch = rawText.match(/^(\s*)(\d+)\s*([-–])\s*(\d+)(.*)$/);
    if (rangeMatch) {
      const [, lead, loStr, sep, hiStr, tail] = rangeMatch;
      const lo = Math.min(maxVal, Math.max(minVal, parseInt(loStr, 10) + delta));
      const hi = Math.min(maxVal + (isSeconds ? 15 : 4), Math.max(lo + (isSeconds ? 5 : 2), parseInt(hiStr, 10) + delta));
      return `${lead}${lo}${sep}${hi}${tail}`;
    }

    // Match single number e.g. "12 repetisi" or "30 detik hold"
    const singleMatch = rawText.match(/^(\s*)(\d+)(.*)$/);
    if (singleMatch) {
      const [, lead, numStr, tail] = singleMatch;
      const val = Math.min(maxVal, Math.max(minVal, parseInt(numStr, 10) + delta));
      return `${lead}${val}${tail}`;
    }

    return rawText;
  };

  let weeklyEvalInsight:
    | {
        weekNumber: number;
        rating: DifficultyRating;
        ratingLabel: string;
        summary: string;
        recommendations: string[];
      }
    | undefined = undefined;

  let weeklyLoadModifierKg = 0;
  let weeklyAccessoryLoadModifierKg = 0;
  let weeklyRepsModifier = 0;
  let weeklySecondsModifier = 0;
  let weeklyRestModifierSeconds = 0;
  let isHeavyStabilizationActive = false;
  let isDeloadRecoveryActive = false;

  if (relevantEvaluation && relevantEvaluation.status === 'submitted') {
    const rating = relevantEvaluation.difficultyRating;
    const wNum = relevantEvaluation.weekNumber;

    if (rating === 1) {
      // 1 Api: Sangat Mudah — tingkatkan beban/repetisi terukur (tanpa meledakkan semua variabel sekaligus)
      weeklyLoadModifierKg = hasStruggleTrend ? 1.0 : 2.5;
      weeklyAccessoryLoadModifierKg = hasStruggleTrend ? 0.5 : 1.5;
      weeklyRepsModifier = hasEasyHistoryTrend || allRecentLogs.length === 0 ? 2 : 1;
      weeklySecondsModifier = 10;
      const ratingLabel = '1 Api (Sangat Mudah)';
      const summary = `Adaptasi Hasil Evaluasi Minggu ${wNum} (${ratingLabel}): Intensitas minggu berikutnya ditingkatkan terukur (+${weeklyLoadModifierKg} kg pada compound / +${weeklyRepsModifier} repetisi pada gerakan bodyweight) agar stimulus masuk ke zona 1–2 RIR efektif.`;
      const recommendations = [
        'Naikkan beban kerja 1 tingkat pada gerakan utama sesuai kemampuan alat Anda.',
        'Pada gerakan bodyweight atau saat batas beban tercapai, dorong target repetisi naik bertahap.',
        'Pertahankan tempo gerakan terkontrol (2-1-2) dan split latihan tetap konsisten.',
      ];
      weeklyEvalInsight = { weekNumber: wNum, rating, ratingLabel, summary, recommendations };
      progressiveOverloadNotes.push(summary);
    } else if (rating === 2) {
      // 2 Api: Agak Mudah — progresi moderat tanpa menambah volume set berlebih
      weeklyLoadModifierKg = hasStruggleTrend ? 0.5 : 1.5;
      weeklyAccessoryLoadModifierKg = hasStruggleTrend ? 0.5 : 1.0;
      weeklyRepsModifier = 1;
      weeklySecondsModifier = 5;
      const ratingLabel = '2 Api (Agak Mudah)';
      const summary = `Adaptasi Hasil Evaluasi Minggu ${wNum} (${ratingLabel}): Beban dinaikkan moderat (+${weeklyLoadModifierKg} kg compound / +1 repetisi bodyweight) sambil menjaga jumlah set tetap optimal.`;
      const recommendations = [
        'Naikkan beban secara moderat pada set compound utama jika form tetap bersih.',
        'Fokus mencapai batas atas rentang repetisi sebelum menambah beban lagi minggu depan.',
      ];
      weeklyEvalInsight = { weekNumber: wNum, rating, ratingLabel, summary, recommendations };
      progressiveOverloadNotes.push(summary);
    } else if (rating === 3) {
      // 3 Api: Pas / Sesuai Kemampuan — pertahankan struktur & biarkan progressive overload berbasis log bekerja normal
      const ratingLabel = '3 Api (Pas / Sesuai Kemampuan)';
      const summary = `Adaptasi Hasil Evaluasi Minggu ${wNum} (${ratingLabel}): Struktur program, volume set, dan intensitas berada pada titik ideal. Kurikulum dilanjutkan dengan progressive overload normal berbasis performa aktual.`;
      const recommendations = [
        'Pertahankan beban, set, dan struktur split saat ini.',
        'Lanjutkan mikro-progresi repetisi atau beban hanya ketika seluruh set mencapai batas atas dengan RIR ≥ 2.',
      ];
      weeklyEvalInsight = { weekNumber: wNum, rating, ratingLabel, summary, recommendations };
      progressiveOverloadNotes.push(summary);
    } else if (rating === 4) {
      // 4 Api: Berat — stabilisasi beban, kontrol volume aksesori, dan tambah waktu pemulihan antar set
      weeklyRestModifierSeconds = 20;
      isHeavyStabilizationActive = true;
      const ratingLabel = '4 Api (Berat)';
      const summary = `Adaptasi Hasil Evaluasi Minggu ${wNum} (${ratingLabel}): Beban latihan distabilkan (tanpa lonjakan beban paksa), volume aksesori dijaga maksimal 3 set, dan jeda istirahat ditambah (+20 detik) untuk pemulihan neuromuskular.`;
      const recommendations = [
        'Pertahankan beban saat ini sampai seluruh repetisi terasa lebih terkendali.',
        'Manfaatkan tambahan waktu istirahat +20 detik antar set untuk menjaga kualitas teknik.',
        'Hindari memaksakan penambahan set atau beban sebelum kelelahan mingguan mereda.',
      ];
      weeklyEvalInsight = { weekNumber: wNum, rating, ratingLabel, summary, recommendations };
      progressiveOverloadNotes.push(summary);
    } else if (rating === 5) {
      // 5 Api: Sangat Berat — Deload aktif terukur sesuai performa & pemulihan
      weeklyRestModifierSeconds = 30;
      weeklyRepsModifier = -2;
      weeklySecondsModifier = -10;
      isDeloadRecoveryActive = true;
      const ratingLabel = '5 Api (Sangat Berat)';
      const summary = `Adaptasi Hasil Evaluasi Minggu ${wNum} (${ratingLabel}): Diterapkan Deload Pemulihan Terukur (-1 set pada volume berlebih, penyesuaian beban -10% hingga -15%, dan istirahat +30 detik) untuk memulihkan sistem saraf tanpa kehilangan stimulus hipertrofi.`;
      const recommendations = [
        'Gunakan beban terkalibrasi lebih ringan (-10% hingga -15%) dengan fokus teknik penuh.',
        'Istirahat lebih panjang (+30 detik antar set) agar performa tiap set tetap rapi.',
        'Prioritaskan tidur cukup dan pemulihan aktif pada hari istirahat.',
      ];
      weeklyEvalInsight = { weekNumber: wNum, rating, ratingLabel, summary, recommendations };
      progressiveOverloadNotes.push(summary);
    }
  }

  // Clone schedule and process every day
  const adaptedSchedule: WorkoutDay[] = baseProgram.schedule.map((day) => {
    if (day.isRestDay) {
      const restDayExclusion = userTools.includes('pull_up_bar')
        ? 'Hari Istirahat Aktif & Pemulihan: Latihan pull-up tidak dijadwalkan hari ini guna memberi waktu regenerasi serat otot latissimus dorsi, rhomboid, dan biceps brachii sebelum stimulasi berikutnya.'
        : undefined;
      return {
        ...day,
        estimatedMinutes: 0,
        pullUpExclusionRationale: restDayExclusion,
      };
    }

    const isFullGymUser =
      userTools.includes('gym_machine') ||
      userTools.includes('cable_machine') ||
      assessment?.equipment === 'full_gym' ||
      userDirect?.equipment === 'full_gym' ||
      (userDirect?.hasGymAccess === true && assessment?.equipment !== 'bodyweight_only');

    const isStrictBwUser =
      (assessment?.equipment === 'bodyweight_only' || userDirect?.equipment === 'bodyweight_only') && !isFullGymUser;

    const expTier = getEffectiveExperienceTier(user);
    const dayTitleLower = day.title.toLowerCase();
    const isDayB =
      /\b(full body [bc]|upper [b2]|lower [b2]|push b|pull b|legs b)\b/i.test(dayTitleLower) ||
      (!isFullGymUser && day.dayNumber >= 4);

    const sessionExerciseIds = new Set<string>();
    const usedCanonicalKeys = new Set<string>();
    const adaptedExercises: Exercise[] = [];

    const getBiomechRole = (ex: Partial<Exercise>): string | null => {
      const n = (ex.name || '').toLowerCase();
      if ((n.includes('fly') && !n.includes('rear') && !n.includes('reverse')) || (n.includes('pec deck') && !n.includes('reverse'))) {
        return 'chest_fly';
      }
      if (n.includes('lateral raise')) return 'lateral_raise';
      if (n.includes('rear delt') || n.includes('reverse pec') || n.includes('reverse fly') || n.includes('cobra')) {
        return 'rear_delt';
      }
      if (n.includes('pulldown') || n.includes('pull-up') || n.includes('pull up') || n.includes('chin-up')) {
        return 'vertical_pull';
      }
      if (n.includes('row') && !n.includes('upright') && !n.includes('rear delt')) {
        return 'horizontal_row';
      }
      if (n.includes('leg extension')) return 'quad_iso';
      if (n.includes('leg curl') || n.includes('hamstring curl')) return 'ham_iso';
      if (n.includes('calf') || n.includes('betis')) return 'calf';
      if (isFullGymUser) {
        if (n.includes('overhead') && (n.includes('tricep') || n.includes('extension'))) return 'triceps_overhead';
        if (n.includes('pushdown')) return 'triceps_pushdown';
        if (n.includes('skull crusher')) return 'triceps_skull';
      }
      if (n.includes('tricep') || n.includes('pushdown') || n.includes('skull crusher') || n.includes('kickback') || n.includes('dips')) {
        return 'triceps_iso';
      }
      if (n.includes('curl') && !n.includes('leg curl')) return 'biceps_curl';
      return null;
    };

    const findSubById = (subId: string): Exercise | undefined => {
      for (const list of Object.values(SUBSTITUTION_EXERCISES)) {
        const match = list.find((s) => s.id === subId);
        if (match) return match;
      }
      return undefined;
    };

    const isSpecialRehabOrAssessmentDay =
      Boolean(day.isAssessmentDay) ||
      baseProgram.id === 'posture_desk_relief' ||
      baseProgram.id === 'joint_safe_wellness';

    const dayHasVerticalPullSlot = day.exercises.some(
      (ex) =>
        ex.movementPattern === 'vertical_pull' ||
        ex.name.toLowerCase().includes('pull-up') ||
        ex.name.toLowerCase().includes('pulldown')
    );

    const hydrateExerciseLoad = (target: Exercise): Exercise => {
      if (isStrictBwUser) return target;
      const loadRes = determineExerciseLoad(target, user, userTools);
      if (loadRes.workingWeightKg !== undefined) {
        return {
          ...target,
          workingWeightKg: loadRes.workingWeightKg,
          isEstimatedLoad: loadRes.isEstimatedLoad,
          hasUserRecordedWeight: loadRes.hasUserRecordedWeight,
          loadSource: loadRes.loadSource,
          unfilledWeightWarning: loadRes.unfilledWeightWarning,
          firstSetConfirmationPrompt: loadRes.firstSetConfirmationPrompt,
          reps: loadRes.repsAdjustment && !target.reps.includes('hold') ? loadRes.repsAdjustment : target.reps,
          coachingCue:
            loadRes.coachingCueAddition && !(target.coachingCue || '').includes(loadRes.coachingCueAddition)
              ? `${target.coachingCue || ''} ${loadRes.coachingCueAddition}`.trim()
              : target.coachingCue,
          harderVariation: target.harderVariation || loadRes.harderVariation,
          easierVariation: target.easierVariation || loadRes.easierVariation,
        };
      }
      return target;
    };

    const normalizeSingleMovementExercise = (ex: Exercise, suffixFallbackId: string = ex.id): Exercise => {
      const cloneDaySub = (subId: string, overrides: Partial<Exercise> = {}): Exercise | null => {
        const sub = findSubById(subId);
        if (!sub) return null;
        return {
          ...sub,
          ...overrides,
          id: sessionExerciseIds.has(sub.id) ? `${sub.id}__${suffixFallbackId}` : sub.id,
        };
      };

      const curLow = (ex.name || '').toLowerCase();
      if (
        curLow.includes('goblet squat') &&
        (curLow.includes('bodyweight') || curLow.includes('deep squat'))
      ) {
        if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('lutut')) {
          const sqSub = cloneDaySub('sub-db-goblet-squat', {
            sets: ex.sets,
            restSeconds: ex.restSeconds,
          });
          if (sqSub) return hydrateExerciseLoad(sqSub);
        } else {
          const sqSub = cloneDaySub(
            activeComplaints.includes('lutut') ? 'sub-glute-bridge' : 'sub-bodyweight-squat',
            {
              sets: ex.sets,
              reps: ex.reps,
              restSeconds: ex.restSeconds,
            }
          );
          if (sqSub) return sqSub;
        }
      } else if (
        (curLow.includes('push-up progresif') && curLow.includes('knee / standard')) ||
        (curLow.includes('full push-up') && curLow.includes('atau knee push-up'))
      ) {
        if (expTier.tier >= 3 && !activeComplaints.includes('pergelangan_tangan')) {
          const tempoSub = cloneDaySub('sub-tempo-pushup', {
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (tempoSub) return tempoSub;
        }
        const stdSub = cloneDaySub('sub-standard-floor-pushup', {
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
        });
        if (stdSub) return stdSub;
      } else if (curLow.includes('pull-up') && curLow.includes('atau inverted bodyweight row')) {
        if (userTools.includes('pull_up_bar') && !activeComplaints.includes('bahu')) {
          const puSub = cloneDaySub('sub-pullup-clean', {
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (puSub) return puSub;
        } else {
          const rowSub = cloneDaySub('sub-inverted-row-horizontal', {
            name: 'Inverted Horizontal Bodyweight Row',
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (rowSub) return rowSub;
        }
      } else if (curLow.includes('inverted horizontal bodyweight row') && curLow.includes('atau dumbbell row')) {
        if (userTools.includes('dumbbells') && !isStrictBwUser) {
          const rowSub = cloneDaySub('sub-one-arm-db-row', {
            sets: ex.sets,
            restSeconds: ex.restSeconds,
          });
          if (rowSub) return hydrateExerciseLoad(rowSub);
        } else {
          const rowSub = cloneDaySub('sub-inverted-row-horizontal', {
            name: 'Inverted Horizontal Bodyweight Row',
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (rowSub) return rowSub;
        }
      } else if (
        curLow.includes('inverted horizontal bodyweight row') &&
        (curLow.includes('atau kusen pintu') || curLow.includes('atau doorway row'))
      ) {
        const rowSub = cloneDaySub('sub-inverted-row-horizontal', {
          name: 'Inverted Horizontal Bodyweight Row',
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
        });
        if (rowSub) return rowSub;
      } else if (curLow.includes('inverted horizontal row') && curLow.includes('single-arm dumbbell row')) {
        if (userTools.includes('dumbbells') && !isStrictBwUser) {
          const rowSub = cloneDaySub('sub-one-arm-db-row', {
            sets: ex.sets,
            restSeconds: ex.restSeconds,
          });
          if (rowSub) return hydrateExerciseLoad(rowSub);
        } else {
          const rowSub = cloneDaySub('sub-inverted-row-horizontal', {
            name: 'Inverted Horizontal Bodyweight Row',
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (rowSub) return rowSub;
        }
      } else if (curLow.includes('hanging knee raise') && curLow.includes('atau long-lever plank')) {
        if (userTools.includes('pull_up_bar') && !activeComplaints.includes('bahu')) {
          const hkrSub = cloneDaySub('sub-hanging-knee-raise', {
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (hkrSub) return hkrSub;
        } else {
          const plankSub = cloneDaySub('sub-forearm-plank', {
            sets: ex.sets,
            reps: '35-45 detik hold',
            restSeconds: ex.restSeconds,
          });
          if (plankSub) return plankSub;
        }
      } else if (curLow.includes('hanging leg / knee raise')) {
        return {
          ...ex,
          name:
            expTier.tier >= 3
              ? 'Hanging Leg Raise di Palang (Anti-Ekstensi Lumbar)'
              : 'Hanging Knee Raise di Palang',
        };
      } else if (curLow.includes('russian twists') && curLow.includes('tanpa beban / beban ringan')) {
        if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('punggung_bawah')) {
          return hydrateExerciseLoad({
            ...ex,
            name: 'Russian Twists di Matras (Beban Dumbbell Ringan)',
            equipment: 'Matras & Dumbbell Ringan',
            requiredEquipment: ['dumbbells', 'mat'],
          });
        }
        return {
          ...ex,
          name: 'Russian Twists di Matras (Bodyweight)',
          equipment: 'Matras',
          requiredEquipment: ['bodyweight', 'mat'],
        };
      } else if (curLow.includes('seated / standing') && curLow.includes('pallof press')) {
        return {
          ...ex,
          name:
            activeComplaints.includes('lutut') || activeComplaints.includes('pergelangan_kaki')
              ? 'Seated Band Pallof Press (Anti-Rotasi Core)'
              : 'Standing Band Pallof Press (Anti-Rotasi Core)',
        };
      } else if (curLow.includes('lunge')) {
        const lungeSub = cloneDaySub('sub-forward-bodyweight-lunge', {
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
        });
        if (lungeSub) return lungeSub;
      } else if (curLow.includes('romanian deadlift') && (curLow.includes('hinge terkontrol') || curLow.includes('single-leg rdl'))) {
        if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('punggung_bawah')) {
          const rdlSub = cloneDaySub('sub-db-rdl-floor', {
            sets: ex.sets,
            restSeconds: ex.restSeconds,
          });
          if (rdlSub) return hydrateExerciseLoad(rdlSub);
        } else if (curLow.includes('single-leg rdl')) {
          const slSub = cloneDaySub('sub-single-leg-rdl', {
            sets: ex.sets,
            reps: ex.reps,
            restSeconds: ex.restSeconds,
          });
          if (slSub) return slSub;
        } else {
          return {
            ...ex,
            name: 'Bodyweight Romanian Deadlift (Hinge Terkontrol)',
            equipment: 'Matras / Lantai',
            requiredEquipment: ['bodyweight'],
            capabilityExerciseId: 'bodyweight_rdl_hinge',
          };
        }
      }
      return ex;
    };

    const sourceExercises = [...day.exercises];

    for (const originalEx of sourceExercises) {
      let finalEx: Exercise = { ...originalEx };
      const origLower = (originalEx.name || '').toLowerCase();
      const origGroup = (originalEx.targetMuscleGroup || '').toLowerCase();
      let whyChosenRationale = 'Gerakan pokok terstruktur sesuai kurikulum fase latihan.';
      let relevantTestNote = 'Belum diukur / titik awal konservatif.';
      let nextSessionRule = 'Pertahankan form prima. Jika seluruh set mencapai repetisi teratas pada target RIR, tingkatkan beban +1–2 kg.';

      const cloneFromSub = (subId: string, overrides: Partial<Exercise> = {}): Exercise | null => {
        const sub = findSubById(subId);
        if (!sub) return null;
        return {
          ...sub,
          ...overrides,
          id: sessionExerciseIds.has(sub.id) ? `${sub.id}__${originalEx.id}` : sub.id,
        };
      };

      const hydrateLoadForFinalEx = () => {
        if (isStrictBwUser) return;
        const loadRes = determineExerciseLoad(finalEx, user, userTools);
        if (loadRes.workingWeightKg !== undefined) {
          finalEx.workingWeightKg = loadRes.workingWeightKg;
          finalEx.isEstimatedLoad = loadRes.isEstimatedLoad;
          finalEx.hasUserRecordedWeight = loadRes.hasUserRecordedWeight;
          finalEx.loadSource = loadRes.loadSource;
          finalEx.unfilledWeightWarning = loadRes.unfilledWeightWarning;
          finalEx.firstSetConfirmationPrompt = loadRes.firstSetConfirmationPrompt;
          if (loadRes.repsAdjustment && !finalEx.reps.includes('hold')) {
            finalEx.reps = loadRes.repsAdjustment;
          }
          if (loadRes.coachingCueAddition && !(finalEx.coachingCue || '').includes(loadRes.coachingCueAddition)) {
            finalEx.coachingCue = `${finalEx.coachingCue || ''} ${loadRes.coachingCueAddition}`.trim();
          }
          if (loadRes.harderVariation && !finalEx.harderVariation) finalEx.harderVariation = loadRes.harderVariation;
          if (loadRes.easierVariation && !finalEx.easierVariation) finalEx.easierVariation = loadRes.easierVariation;
          if (loadRes.nextSessionRule) nextSessionRule = loadRes.nextSessionRule;
        }
      };

      // 1. CHECK EQUIPMENT COMPLIANCE (STRICT)
      // Defer vertical_pull without overhead pull equipment to Step (B) so it transitions cleanly into inverted row.
      const deferVerticalPullCalibration =
        finalEx.movementPattern === 'vertical_pull' &&
        !userTools.includes('pull_up_bar') &&
        !userTools.includes('cable_machine') &&
        !userTools.includes('gym_machine') &&
        !userTools.includes('resistance_bands');
      if (!deferVerticalPullCalibration && !isExerciseEquipmentSatisfied(finalEx, userTools)) {
        const sub = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
        if (sub) {
          finalEx = sub;
          const msg = `Gerakan "${originalEx.name}" diganti menjadi "${finalEx.name}" karena Anda tidak memiliki peralatan pendukung (${originalEx.equipment}).`;
          if (!equipmentAdaptations.includes(msg)) equipmentAdaptations.push(msg);
          whyChosenRationale = `Substitusi alat nyata: disesuaikan dengan ketersediaan alat (${userTools.join(', ')}).`;
        }
      }

      // 2. CHECK COMPLAINT CONTRAINDICATION
      if (isExerciseContraindicated(finalEx, activeComplaints)) {
        const sub = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
        if (sub) {
          finalEx = sub;
          const msg = `Gerakan "${originalEx.name}" dialihkan ke "${finalEx.name}" untuk melindungi kenyamanan sendi (${activeComplaints.join(', ')}).`;
          if (!complaintAdaptations.includes(msg)) complaintAdaptations.push(msg);
          whyChosenRationale = `Substitusi proteksi sendi: menghindari kompresi pada area keluhan (${activeComplaints.join(', ')}).`;
        }
      }

      // 3. APPLY PATTERN-SPECIFIC CALIBRATION FROM ACTUAL ASSESSMENT RESULTS

      // (A) HORIZONTAL PUSH CALIBRATION (DISAMBIGUATE FLAT PRESS, INCLINE PRESS, FLY, AND TRICEPS DIPS/CLOSE-GRIP)
      const isTricepsPushSlot =
        origGroup.includes('triceps') ||
        origLower.includes('tricep') ||
        origLower.includes('dips') ||
        origLower.includes('close-grip') ||
        origLower.includes('close grip') ||
        origLower.includes('diamond');
      const isChestFlySlot =
        origLower.includes('fly') ||
        origLower.includes('wide hand push') ||
        origLower.includes('wide push-up');
      const isInclinePushSlot =
        (origLower.includes('incline') && !origLower.includes('push-up standar')) ||
        origGroup.includes('dada atas') ||
        origLower.includes('clavicular') ||
        (origLower.includes('decline push-up') && origLower.includes('incline'));

      const isVerticalPushPattern =
        finalEx.movementPattern === 'vertical_push' || origLower.includes('pike push');

      if (!isVerticalPushPattern && (finalEx.movementPattern === 'horizontal_push' || finalEx.name.toLowerCase().includes('push-up'))) {
        if (isTricepsPushSlot) {
          let tricepsHandled = false;
          if (isFullGymUser && !activeComplaints.includes('siku')) {
            const subId =
              origLower.includes('overhead') &&
              userTools.includes('cable_machine') &&
              !activeComplaints.includes('bahu') &&
              !usedCanonicalKeys.has('overhead_cable_triceps_extension')
                ? 'sub-overhead-cable-tricep-ext'
                : userTools.includes('cable_machine') && !usedCanonicalKeys.has('cable_triceps_pushdown')
                ? 'sub-cable-tricep-pushdown'
                : userTools.includes('cable_machine') && !activeComplaints.includes('bahu') && !usedCanonicalKeys.has('overhead_cable_triceps_extension')
                ? 'sub-overhead-cable-tricep-ext'
                : userTools.includes('barbell') && userTools.includes('bench') && !usedCanonicalKeys.has('skull_crusher')
                ? 'sub-skull-crusher'
                : null;
            const sub = subId ? cloneFromSub(subId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              tricepsHandled = true;
              whyChosenRationale = `Slot isolasi triceps diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) agar stimulus triceps terisolasi optimal di gym tanpa duplikasi chest press.`;
            }
          }

          if (!tricepsHandled && !isFullGymUser && userTools.includes('dumbbells') && !isStrictBwUser) {
            if (
              !activeComplaints.includes('siku') &&
              !activeComplaints.includes('bahu') &&
              !usedCanonicalKeys.has('overhead_dumbbell_triceps_extension')
            ) {
              const sub = cloneFromSub('sub-overhead-db-tricep-ext', { sets: Math.max(3, originalEx.sets || 3) });
              if (sub) {
                finalEx = sub;
                hydrateLoadForFinalEx();
                tricepsHandled = true;
                whyChosenRationale = `Slot triceps menggunakan Overhead Dumbbell Triceps Extension (~${finalEx.workingWeightKg} kg) untuk hipertrofi long-head triceps tanpa duplikasi tekanan dada.`;
              }
            } else if (
              origLower.includes('close-grip') &&
              !activeComplaints.includes('pergelangan_tangan') &&
              !usedCanonicalKeys.has('dumbbell_bench_press:floor') &&
              !usedCanonicalKeys.has('dumbbell_bench_press:flat')
            ) {
              const sub = cloneFromSub(userTools.includes('bench') ? 'sub-flat-db-bench-press' : 'sub-floor-press', {
                sets: Math.max(3, originalEx.sets || 3),
              });
              if (sub) {
                finalEx = sub;
                hydrateLoadForFinalEx();
                tricepsHandled = true;
              }
            }
          }

          if (!tricepsHandled && isFullGymUser && !isSpecialRehabOrAssessmentDay) {
            const gymAlt = findBestAlternativeExercise(
              { ...finalEx, movementPattern: 'isolation', exerciseCategory: 'accessory' },
              userTools,
              activeComplaints,
              sessionExerciseIds,
              usedCanonicalKeys
            );
            if (gymAlt) {
              finalEx = gymAlt;
              hydrateLoadForFinalEx();
              tricepsHandled = true;
              whyChosenRationale = `Dialihkan ke ${finalEx.name} berbasis fasilitas gym untuk menjaga stimulus tanpa beban sendi siku berlebih.`;
            }
          }

          if (!tricepsHandled) {
            if (
              userTools.includes('pull_up_bar') &&
              !activeComplaints.includes('siku') &&
              !activeComplaints.includes('bahu') &&
              !usedCanonicalKeys.has('bodyweight_dips')
            ) {
              const dipsSub = cloneFromSub('sub-parallel-bar-dips', {
                exerciseCategory: 'accessory',
                sets: Math.max(3, originalEx.sets || 3),
              });
              if (dipsSub) {
                finalEx = dipsSub;
                whyChosenRationale = 'Slot dorong trisep difokuskan ke Parallel Bar Dips dari katalog resmi.';
                tricepsHandled = true;
              }
            }
            if (!tricepsHandled) {
              const safeIso = findBestAlternativeExercise(
                { ...finalEx, movementPattern: 'isolation', exerciseCategory: 'accessory' },
                userTools,
                activeComplaints,
                sessionExerciseIds,
                usedCanonicalKeys
              );
              if (safeIso) {
                finalEx = safeIso;
                hydrateLoadForFinalEx();
              } else if (!usedCanonicalKeys.has('push_up')) {
                const stdPush = cloneFromSub('sub-standard-floor-pushup', {
                  exerciseCategory: 'accessory',
                  sets: Math.max(3, originalEx.sets || 3),
                });
                if (stdPush) finalEx = stdPush;
              }
            }
          }
        } else if (isChestFlySlot) {
          let flyHandled = false;
          if (isFullGymUser && !activeComplaints.includes('bahu')) {
            const flyId =
              isDayB && userTools.includes('cable_machine') && !usedCanonicalKeys.has('cable_chest_fly')
                ? 'sub-cable-chest-fly'
                : userTools.includes('gym_machine') && !usedCanonicalKeys.has('pec_deck_fly')
                ? 'sub-pec-deck-fly'
                : userTools.includes('cable_machine') && !usedCanonicalKeys.has('cable_chest_fly')
                ? 'sub-cable-chest-fly'
                : null;
            const sub = flyId ? cloneFromSub(flyId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              flyHandled = true;
              whyChosenRationale = `Slot isolasi dada diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) untuk regangan pektoralis penuh tanpa mengulang chest press.`;
            }
          } else if (
            !isFullGymUser &&
            userTools.includes('dumbbells') &&
            !isStrictBwUser &&
            !activeComplaints.includes('bahu')
          ) {
            const dbFlyId =
              userTools.includes('bench') && !usedCanonicalKeys.has('dumbbell_floor_fly:bench')
                ? 'sub-db-chest-fly-bench'
                : !usedCanonicalKeys.has('dumbbell_floor_fly:floor')
                ? 'sub-db-floor-fly'
                : null;
            const sub = dbFlyId ? cloneFromSub(dbFlyId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              flyHandled = true;
              whyChosenRationale = `Slot isolasi dada diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) untuk stimulus serat pektoralis terpisah dari press utama.`;
            }
          }

          if (!flyHandled && isFullGymUser && !isSpecialRehabOrAssessmentDay) {
            const gymChestOrAlt =
              userTools.includes('gym_machine') && !usedCanonicalKeys.has('machine_chest_press')
                ? cloneFromSub('sub-machine-chest-press', { sets: Math.max(3, originalEx.sets || 3) })
                : findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (gymChestOrAlt) {
              finalEx = gymChestOrAlt;
              hydrateLoadForFinalEx();
              flyHandled = true;
            }
          }

          if (!flyHandled && finalEx.name.includes(' / ')) {
            const bwFlySub = cloneFromSub('sub-tempo-pushup', {
              exerciseCategory: 'accessory',
              sets: Math.max(3, originalEx.sets || 3),
            });
            if (bwFlySub) finalEx = bwFlySub;
          }
        } else if (isInclinePushSlot) {
          let incHandled = false;
          if (isFullGymUser) {
            const incId =
              userTools.includes('gym_machine') && !usedCanonicalKeys.has('machine_chest_press')
                ? 'sub-machine-chest-press'
                : !activeComplaints.includes('bahu') &&
                  userTools.includes('dumbbells') &&
                  userTools.includes('bench') &&
                  !usedCanonicalKeys.has('dumbbell_bench_press:incline')
                ? 'sub-incline-db-bench-press'
                : !activeComplaints.includes('bahu') &&
                  userTools.includes('barbell') &&
                  userTools.includes('bench') &&
                  !usedCanonicalKeys.has('incline_bench_press')
                ? 'sub-incline-barbell-press'
                : null;
            const sub = incId ? cloneFromSub(incId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              incHandled = true;
              whyChosenRationale = `Slot dorong dada diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) untuk stimulasi pektoralis terukur di gym.`;
            } else if (!isSpecialRehabOrAssessmentDay) {
              const gymAlt = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
              if (gymAlt) {
                finalEx = gymAlt;
                hydrateLoadForFinalEx();
                incHandled = true;
              }
            }
          } else if (
            userTools.includes('dumbbells') &&
            !isStrictBwUser &&
            !activeComplaints.includes('bahu')
          ) {
            const homeIncId =
              userTools.includes('bench') && !usedCanonicalKeys.has('dumbbell_bench_press:incline')
                ? 'sub-incline-db-bench-press'
                : !usedCanonicalKeys.has('dumbbell_bench_press:floor')
                ? 'sub-floor-press'
                : null;
            const sub = homeIncId ? cloneFromSub(homeIncId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              incHandled = true;
              whyChosenRationale = `Slot sudut dada diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) sesuai ketersediaan alat rumah Anda.`;
            }
          }
          if (!incHandled && !activeComplaints.includes('pergelangan_tangan')) {
            const sub = cloneFromSub('sub-tempo-pushup', { sets: Math.max(3, originalEx.sets || 3) });
            if (sub && !usedCanonicalKeys.has(getCanonicalExerciseKey(sub))) {
              finalEx = sub;
              whyChosenRationale = 'Tempo Push-Up 3-1-1 memberikan beban hipertrofi dada terkontrol sesuai katalog resmi.';
            }
          }
        } else if (!isSpecialRehabOrAssessmentDay && isFullGymUser) {
          const hasPushTest = Boolean(pushTest && pushTest.status === 'completed' && pushTest.reps !== undefined);
          if (hasPushTest) {
            relevantTestNote = `Tes Push-up 60s: ${pushTest!.reps} reps bersih.`;
          }
          const pushRepsVal = pushTest?.reps ?? 0;

          if (userTools.includes('gym_machine') && !usedCanonicalKeys.has('machine_chest_press')) {
            const subChest = cloneFromSub('sub-machine-chest-press', {
              name: 'Machine Chest Press (Beban Pin/Plat Terkalibrasi)',
              equipment: 'Mesin Chest Press',
              requiredEquipment: ['gym_machine'],
              difficultyLevel: pushRepsVal >= 22 || expTier.tier >= 3 ? 'advanced' : 'intermediate',
              exerciseCategory: 'main_compound',
              sets: pushRepsVal >= 22 || expTier.tier >= 3 ? 4 : 3,
              reps: pushRepsVal >= 45 || expTier.tier >= 4 ? '6-10 repetisi' : '8-12 repetisi terkontrol',
              restSeconds: pushRepsVal >= 45 || expTier.tier >= 4 ? 90 : 75,
              progressionTier: pushRepsVal >= 45 || expTier.tier >= 4 ? 4 : 3,
              progressionTierLabel:
                pushRepsVal >= 45 || expTier.tier >= 4 ? 'Tier 4: Overload Mesin Gym' : 'Tier 3: Hipertrofi Terkendali',
            });
            if (subChest) {
              finalEx = subChest;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = hasPushTest
                ? `Dikalibrasi dari baseline dorong (${pushRepsVal} reps): Jalur gerak terpandu mesin chest press memberikan isolasi pektoralis optimal pada 1–2 RIR.`
                : `Jalur gerak terpandu Machine Chest Press (${expTier.experienceLabel}) memaksimalkan tegangan dada pada 1–2 RIR secara aman.`;
              whyChosenRationale = `Akses gym lengkap menyalurkan dorongan dada utama ke Machine Chest Press (~${finalEx.workingWeightKg} kg) untuk hipertrofi terukur.`;
            }
          } else if (
            userTools.includes('barbell') &&
            userTools.includes('bench') &&
            !activeComplaints.includes('bahu') &&
            !activeComplaints.includes('pergelangan_tangan') &&
            !usedCanonicalKeys.has('barbell_bench_press')
          ) {
            const sub = cloneFromSub('sub-barbell-bench-press', {
              sets: pushRepsVal >= 22 || expTier.tier >= 3 ? 4 : 3,
              reps: pushRepsVal >= 45 || expTier.tier >= 4 ? '6-10 repetisi' : '8-10 repetisi terkontrol',
              progressionTier: expTier.tier >= 3 ? 4 : 3,
            });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Sesi gym memanfaatkan Barbell Flat Bench Press (~${finalEx.workingWeightKg} kg) untuk stimulus kekuatan dan massa otot dada menyeluruh.`;
            }
          } else {
            const altPush = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altPush) {
              finalEx = altPush;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Dipilih variasi dorong berbeda (${finalEx.name}) agar tidak terjadi duplikasi mesin chest press dalam satu sesi.`;
            }
          }
        } else if (
          !(isFullGymUser && !isSpecialRehabOrAssessmentDay) &&
          !(isFullGymUser && (finalEx.requiredEquipment || []).some((r) => r === 'gym_machine' || r === 'cable_machine' || r === 'barbell')) &&
          pushTest &&
          pushTest.status === 'completed' &&
          pushTest.reps !== undefined
        ) {
          relevantTestNote = `Tes Push-up 60s: ${pushTest.reps} reps bersih.`;
          if (pushTest.reps >= 45) {
            if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('pergelangan_tangan')) {
              const hasBench = userTools.includes('bench');
              const dbSub = cloneFromSub(hasBench ? 'sub-flat-db-bench-press' : 'sub-floor-press', {
                name: hasBench
                  ? 'Dumbbell Bench Press di Bench (Overload Hipertrofi Dada & Triceps)'
                  : 'Dumbbell Floor Press di Matras/Lantai (Overload Hipertrofi Dada & Triceps)',
                equipment: hasBench ? 'Dumbbells & Flat Bench' : 'Dumbbells & Matras',
                requiredEquipment: hasBench ? ['dumbbells', 'bench'] : ['dumbbells', 'mat'],
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '6-10 repetisi',
                restSeconds: 90,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Performa Tinggi',
              });
              if (dbSub) {
                finalEx = dbSub;
                hydrateLoadForFinalEx();
                whyChosenRationale = `Baseline push-up superior (${pushTest.reps} reps) menuntut beban eksternal (${finalEx.name}) agar set berada pada 1–2 RIR produktif.`;
              }
            } else if (!activeComplaints.includes('pergelangan_tangan')) {
              const tempoSub = cloneFromSub('sub-tempo-pushup', {
                name: 'Tempo Push-Up 3-1-1 (Time Under Tension)',
                equipment: 'Matras / Lantai',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '10-14 repetisi bersih',
                restSeconds: 90,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Tempo Terkendali',
                harderVariation: 'Tempo Floor Push-Up 3-1-1 (Volume 4 Set)',
                easierVariation: 'Standard Floor Push-Up',
                coachingCue: `Dikalibrasi dari baseline push-up (${pushTest.reps} reps): Terapkan penurunan eksentrik 3 detik dan jeda 1 detik di bawah untuk stimulasi maksimal.`,
              });
              if (tempoSub) finalEx = tempoSub;
              whyChosenRationale = `Baseline push-up ${pushTest.reps} reps dikalibrasi dengan Tempo Push-Up 3-1-1 untuk menjaga target intensitas pada 1–2 RIR.`;
              nextSessionRule = 'Tingkatkan kualitas tempo 3-1-1 hingga 14 repetisi bersih pada semua set.';
            }
          } else if (pushTest.reps >= 22) {
            const tempoSub = cloneFromSub('sub-tempo-pushup', {
              name: 'Tempo Push-Up 3-1-1 (Time Under Tension)',
              equipment: 'Matras / Lantai',
              requiredEquipment: ['bodyweight'],
              difficultyLevel: 'advanced',
              exerciseCategory: 'main_compound',
              sets: 4,
              reps: '8-12 repetisi bersih (Tempo 3-1-1)',
              restSeconds: 75,
              progressionTier: 3,
              progressionTierLabel: 'Tier 3: Lanjutan Progresif',
              harderVariation: 'Tempo Floor Push-Up 3-1-1',
              easierVariation: 'Standard Floor Push-Up',
              coachingCue: `Dikalibrasi dari baseline push-up ${pushTest.reps} reps: Kontrol tempo turun 3 detik dan tahan 1 detik di bawah tanpa memantul.`,
            });
            if (tempoSub) finalEx = tempoSub;
            whyChosenRationale = `Baseline push-up ${pushTest.reps} reps dikalibrasi dengan Tempo Push-Up 3-1-1 agar 8–12 repetisi berada pada 1–2 RIR.`;
            nextSessionRule = 'Capai 12 repetisi bersih pada 4 set dengan tempo penuh.';
          } else if (pushTest.reps >= 10) {
            const stdSub = cloneFromSub('sub-standard-floor-pushup', {
              name: 'Standard Floor Push-Up Terkontrol (Tempo 2-1-2)',
              equipment: 'Matras / Lantai',
              requiredEquipment: ['bodyweight'],
              difficultyLevel: 'intermediate',
              exerciseCategory: 'main_compound',
              sets: 3,
              reps: '8-12 repetisi bersih',
              restSeconds: 60,
              progressionTier: 2,
              progressionTierLabel: 'Tier 2: Standar Terkendali',
              harderVariation: 'Tempo Floor Push-Up 3-1-1',
              easierVariation: 'Standard Floor Push-Up',
            });
            if (stdSub) finalEx = stdSub;
            whyChosenRationale = `Baseline push-up ${pushTest.reps} reps cocok dengan repetisi terkontrol 8–12 reps.`;
            nextSessionRule = 'Capai 12 repetisi bersih sebelum beralih ke Tempo Push-Up 3-1-1.';
          } else {
            const stdBaseSub = cloneFromSub('sub-standard-floor-pushup', {
              name: 'Standard Floor Push-Up Terkontrol',
              equipment: 'Matras / Lantai',
              requiredEquipment: ['bodyweight'],
              difficultyLevel: 'beginner',
              exerciseCategory: 'main_compound',
              sets: 2,
              reps: '6-10 repetisi bersih',
              restSeconds: 60,
              progressionTier: 1,
              progressionTierLabel: 'Tier 1: Dasar Terkendali',
              harderVariation: 'Tempo Floor Push-Up 3-1-1',
            });
            if (stdBaseSub) finalEx = stdBaseSub;
            whyChosenRationale = `Baseline push-up ${pushTest.reps} reps disesuaikan volume set-nya (2 set) untuk membangun teknik yang solid.`;
            nextSessionRule = 'Capai 10 repetisi terkontrol sebelum menambah volume set.';
          }
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !isSpecialRehabOrAssessmentDay &&
          !activeComplaints.includes('pergelangan_tangan') &&
          origLower.includes(' / ')
        ) {
          const hasBench = userTools.includes('bench');
          const dbPushId = hasBench && !usedCanonicalKeys.has('dumbbell_bench_press:flat')
            ? 'sub-flat-db-bench-press'
            : !usedCanonicalKeys.has('dumbbell_bench_press:floor')
            ? 'sub-floor-press'
            : null;
          const dbSub = dbPushId ? cloneFromSub(dbPushId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
          if (dbSub) {
            finalEx = dbSub;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Menggunakan ${finalEx.name} (~${finalEx.workingWeightKg} kg) sesuai ketersediaan dumbbell Anda.`;
          }
        } else if (
          isStrictBwUser &&
          !isSpecialRehabOrAssessmentDay &&
          !activeComplaints.includes('pergelangan_tangan') &&
          !activeComplaints.includes('bahu')
        ) {
          if (expTier.tier >= 3) {
            const bwSub = cloneFromSub('sub-tempo-pushup', {
              sets: expTier.tier >= 4 ? 4 : 3,
            });
            if (bwSub && !usedCanonicalKeys.has(getCanonicalExerciseKey(bwSub))) {
              finalEx = bwSub;
              whyChosenRationale = `Disesuaikan dengan tingkat pengalaman latihan (${expTier.experienceLabel}) menggunakan Tempo Push-Up 3-1-1.`;
            }
          } else if (finalEx.name.includes(' / ')) {
            const bwStd = cloneFromSub('sub-standard-floor-pushup', { sets: Math.max(3, originalEx.sets || 3) });
            if (bwStd && !usedCanonicalKeys.has(getCanonicalExerciseKey(bwStd))) {
              finalEx = bwStd;
            }
          }
        }
      }

      // (A2) VERTICAL PUSH CALIBRATION (SHOULDER PRESS / OVERHEAD)
      if (!isSpecialRehabOrAssessmentDay && finalEx.movementPattern === 'vertical_push') {
        if (isFullGymUser) {
          let vpSub: Exercise | null = null;
          if (!activeComplaints.includes('bahu')) {
            const vpId =
              userTools.includes('gym_machine') && !usedCanonicalKeys.has('machine_shoulder_press')
                ? 'sub-machine-shoulder-press'
                : userTools.includes('barbell') && !activeComplaints.includes('punggung_bawah') && !usedCanonicalKeys.has('seated_shoulder_press')
                ? 'sub-barbell-ohp'
                : userTools.includes('dumbbells') && userTools.includes('bench') && !usedCanonicalKeys.has('dumbbell_shoulder_press')
                ? 'sub-seated-db-shoulder-press'
                : null;
            vpSub = vpId
              ? cloneFromSub(vpId, {
                  sets: expTier.tier >= 3 ? Math.max(finalEx.sets || 3, 4) : (finalEx.sets || 3),
                })
              : null;
          }
          if (vpSub) {
            finalEx = vpSub;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Akses gym menyalurkan dorongan overhead ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) sesuai ${expTier.experienceLabel}.`;
          } else if (
            finalEx.requiredEquipment?.every((r) => r === 'bodyweight' || r === 'mat') ||
            isExerciseContraindicated(finalEx, activeComplaints)
          ) {
            const altVp = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altVp) {
              finalEx = altVp;
              hydrateLoadForFinalEx();
            }
          }
        } else if (
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !activeComplaints.includes('bahu') &&
          !activeComplaints.includes('leher')
        ) {
          const preferBench = userTools.includes('bench');
          const dbVpId = preferBench ? 'sub-seated-db-shoulder-press' : 'sub-db-standing-press';
          if (finalEx.name.includes(' / ') || !usedCanonicalKeys.has('dumbbell_shoulder_press')) {
            const dbVpSub = cloneFromSub(dbVpId, { sets: Math.max(3, originalEx.sets || 3) });
            if (dbVpSub) {
              finalEx = dbVpSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Disesuaikan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) sesuai ketersediaan dumbbell Anda.`;
            }
          }
        } else if (!userTools.includes('dumbbells') && isStrictBwUser) {
          if (
            !activeComplaints.includes('bahu') &&
            !activeComplaints.includes('pergelangan_tangan') &&
            (finalEx.name.includes(' / ') || (expTier.tier >= 2 && origLower.includes('wall'))) &&
            !usedCanonicalKeys.has('pike_push_up')
          ) {
            const pikeSub = cloneFromSub('sub-floor-pike-pushup', { sets: Math.max(3, originalEx.sets || 3) });
            if (pikeSub) {
              finalEx = pikeSub;
              whyChosenRationale = `Disesuaikan ke Pike Push-Up agar dorongan bahu tetap menantang tanpa dumbbell.`;
            }
          } else if (finalEx.name.includes(' / ') && !activeComplaints.includes('pergelangan_tangan')) {
            const pikeSub = cloneFromSub('sub-floor-pike-pushup', { sets: Math.max(3, originalEx.sets || 3) });
            if (pikeSub) finalEx = pikeSub;
          }
        }
      }

      // (B) VERTICAL PULL & PULL-UP CALIBRATION
      const isVerticalPull =
        finalEx.movementPattern === 'vertical_pull' ||
        finalEx.name.toLowerCase().includes('pull-up') ||
        finalEx.name.toLowerCase().includes('pulldown') ||
        finalEx.name.toLowerCase().includes('lat pull');

      const shouldCalibrateAsPullUp = userTools.includes('pull_up_bar') && isVerticalPull;

      if (shouldCalibrateAsPullUp || isVerticalPull) {
        finalEx.movementPattern = 'vertical_pull';
        if (pullTest && pullTest.status === 'completed' && pullTest.reps !== undefined) {
          relevantTestNote = `Tes Pull-up 60s: ${pullTest.reps} reps bersih.`;
          if (
            isFullGymUser &&
            (userTools.includes('cable_machine') || userTools.includes('gym_machine')) &&
            !usedCanonicalKeys.has('lat_pulldown')
          ) {
            const latSub = cloneFromSub('sub-lat-pulldown', {
              name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
              equipment: 'Cable Machine / Lat Pulldown',
              requiredEquipment: ['cable_machine'],
              difficultyLevel: pullTest.reps >= 18 ? 'advanced' : 'intermediate',
              exerciseCategory: 'main_compound',
              sets: pullTest.reps >= 8 ? 4 : 3,
              reps: pullTest.reps >= 18 ? '8-10 repetisi' : '8-12 repetisi',
              restSeconds: 75,
              progressionTier: pullTest.reps >= 18 ? 4 : 3,
              progressionTierLabel: pullTest.reps >= 18 ? 'Tier 4: Overload Kabel Gym' : 'Tier 3: Hipertrofi Lats',
            });
            if (latSub) {
              finalEx = latSub;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = `Dikalibrasi dari baseline pull-up (${pullTest.reps} reps): Tarik palang ke dada atas dengan siku mengarah ke bawah panggul. Kontrol naik 2-3 detik.`;
              whyChosenRationale = `Fasilitas gym lengkap menyediakan Lat Pulldown kabel (~${finalEx.workingWeightKg} kg) untuk stimulasi hipertrofi lats terkontrol tanpa risiko kelelahan sendi siku.`;
            }
          } else if (isFullGymUser && usedCanonicalKeys.has('lat_pulldown')) {
            const altPull = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altPull) {
              finalEx = altPull;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan variasi tarikan vertikal berbeda (${finalEx.name}) agar tidak terjadi duplikasi Lat Pulldown.`;
            }
          } else if (pullTest.reps >= 18) {
            if (userTools.includes('pull_up_bar')) {
              if (userTools.includes('dumbbells') && !isStrictBwUser) {
                const wSub = cloneFromSub('sub-weighted-pullup', {
                  name: 'Weighted Pull-Up di Palang (Overload Beban Eksternal)',
                  difficultyLevel: 'advanced',
                  exerciseCategory: 'main_compound',
                  equipment: 'Palang Tarik + Dumbbell Beban',
                  requiredEquipment: ['pull_up_bar'],
                  sets: 4,
                  reps: '5-8 repetisi bersih',
                  restSeconds: 90,
                  progressionTier: 4,
                  progressionTierLabel: 'Tier 4: Overload Performa Tinggi',
                });
                if (wSub) {
                  finalEx = wSub;
                  hydrateLoadForFinalEx();
                  finalEx.coachingCue = `Dikalibrasi dari baseline Pull-up superior (${pullTest.reps} reps): ${finalEx.coachingCue}`;
                  whyChosenRationale = `Pengguna mencatat ${pullTest.reps} pull-up bersih pada alat Pull-up Bar. Beban eksternal (~${finalEx.workingWeightKg} kg) menjamin stimulasi mekanis hipertrofi lats pada 1–2 RIR.`;
                }
              } else {
                const c2bSub = cloneFromSub('sub-c2b-lsit-pullup', {
                  name: 'Chest-to-Bar L-Sit Pull-Up di Palang (Full ROM & High Pull Overload)',
                  difficultyLevel: 'advanced',
                  exerciseCategory: 'main_compound',
                  equipment: 'Palang Tarik (Pull-up Bar)',
                  requiredEquipment: ['pull_up_bar'],
                  sets: 4,
                  reps: '5-8 repetisi bersih',
                  restSeconds: 90,
                  progressionTier: 4,
                  progressionTierLabel: 'Tier 4: Overload Performa Tinggi',
                  harderVariation: 'Archer Pull-Up atau One-Arm Negative Pull-Up',
                  easierVariation: 'Strict Dead-Hang Pull-Up Bersih',
                  coachingCue: `Dikalibrasi dari baseline Pull-up superior (${pullTest.reps} reps): Tarik tubuh eksplosif hingga dada menyentuh palang (chest-to-bar) dengan tungkai lurus tertahan (L-sit). Kontrol eksentrik turun 3 detik dead hang penuh. Menghasilkan stimulasi maksimal pada 1–2 RIR.`,
                });
                if (c2bSub) finalEx = c2bSub;
                whyChosenRationale = `Dengan ketersediaan Pull-up Bar dan ${pullTest.reps} pull-up bersih, variasi Chest-to-Bar L-Sit meningkatkan rentang gerak dan resistensi tuas tubuh ke tingkat elit untuk stimulus 1–2 RIR.`;
                nextSessionRule = 'Jika mencapai 8 repetisi bersih pada semua set, tingkatkan ke variasi Archer Pull-Up.';
              }
            } else {
              const defRow = cloneFromSub('sub-deficit-elevated-row', {
                name: 'Feet-Elevated Inverted Deficit Row (Tempo 3-1-2 & Jeda Puncak 2 Detik)',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '8-10 repetisi bersih',
                restSeconds: 75,
                progressionTier: 4,
              });
              if (defRow) finalEx = defRow;
            }
          } else if (pullTest.reps >= 8) {
            if (userTools.includes('pull_up_bar')) {
              const cleanSub = cloneFromSub('sub-pullup-clean', {
                name: 'Pull-Up Bersih di Palang (Full ROM & Tempo 2-1-2)',
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                equipment: 'Palang Tarik (Pull-up Bar)',
                requiredEquipment: ['pull_up_bar'],
                sets: 4,
                reps: '6-9 repetisi bersih',
                restSeconds: 90,
                progressionTier: 3,
                progressionTierLabel: 'Tier 3: Lanjutan Progresif',
                harderVariation: 'Chest-to-Bar L-Sit Pull-Up',
                easierVariation: 'Pull-Up + Negative Dropset',
                coachingCue: `Dikalibrasi dari baseline pull-up (${pullTest.reps} reps): Rentang gerak penuh dead hang hingga dagu melampaui bar, tahan jeda 1 detik di puncak kontraksi.`,
              });
              if (cleanSub) finalEx = cleanSub;
              whyChosenRationale = `Baseline ${pullTest.reps} pull-up bersih selaras dengan 6–9 repetisi strict dead-hang pada 1–2 RIR.`;
              nextSessionRule = 'Tingkatkan ke Chest-to-Bar saat mencapai 9 repetisi bersih pada semua 4 set.';
            } else {
              const invSub = cloneFromSub('sub-inverted-row-horizontal', {
                name: 'Inverted Horizontal Bodyweight Row (Tumpuan Rendah / Kusen)',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'intermediate',
                sets: 3,
                reps: '8-12 repetisi',
              });
              if (invSub) finalEx = invSub;
            }
          } else if (pullTest.reps >= 3) {
            if (userTools.includes('pull_up_bar')) {
              const negSub = cloneFromSub('sub-negative-pullup', {
                name: 'Pull-Up Terkontrol di Palang + Negative Dropset',
                difficultyLevel: 'intermediate',
                exerciseCategory: 'main_compound',
                equipment: 'Palang Tarik (Pull-up Bar)',
                requiredEquipment: ['pull_up_bar'],
                sets: 3,
                reps: `${pullTest.reps} reps + 1 negative dropset`,
                restSeconds: 75,
                progressionTier: 2,
                progressionTierLabel: 'Tier 2: Standar Terkendali',
                harderVariation: 'Pull-Up Bersih di Palang',
                easierVariation: 'Inverted Bodyweight Row',
              });
              if (negSub) finalEx = negSub;
              whyChosenRationale = `Baseline pull-up pemula (${pullTest.reps} reps) ditingkatkan dengan repetisi negatif terkontrol.`;
              nextSessionRule = 'Tambah 1 repetisi konsentrik saat mampu menahan negatif 4 detik.';
            } else {
              const invSub = cloneFromSub('sub-inverted-row-horizontal', {
                name: 'Inverted Horizontal Bodyweight Row (Tumpuan Rendah / Kusen)',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'beginner',
                sets: 3,
                reps: '8-10 repetisi',
              });
              if (invSub) finalEx = invSub;
            }
          } else {
            if (userTools.includes('resistance_bands') && userTools.includes('pull_up_bar')) {
              const assSub = cloneFromSub('sub-assisted-pullup', {
                name: 'Assisted Pull-Up dengan Resistance Band di Palang',
                difficultyLevel: 'beginner',
                exerciseCategory: 'main_compound',
                equipment: 'Palang Tarik & Resistance Band',
                requiredEquipment: ['pull_up_bar', 'resistance_bands'],
                sets: 3,
                reps: '6-10 repetisi',
                restSeconds: 60,
                progressionTier: 1,
                progressionTierLabel: 'Tier 1: Dasar / Bantuan Band',
              });
              if (assSub) finalEx = assSub;
              whyChosenRationale = 'Bantuan elastis resistance band memfasilitasi jalur gerak vertikal penuh tanpa kegagalan dini.';
            } else {
              const invSub = cloneFromSub('sub-inverted-row-horizontal', {
                name: 'Inverted Horizontal Bodyweight Row (Tumpuan Rendah / Kusen)',
                difficultyLevel: 'beginner',
                exerciseCategory: 'main_compound',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                sets: 3,
                reps: '8-10 repetisi',
                restSeconds: 60,
                progressionTier: 1,
                progressionTierLabel: 'Tier 1: Dasar Tarikan',
              });
              if (invSub) finalEx = invSub;
              whyChosenRationale = 'Tarikan horizontal membangun kekuatan awal punggung atas sebelum beralih ke palang vertikal.';
            }
          }
        } else if (isFullGymUser && (userTools.includes('cable_machine') || userTools.includes('gym_machine'))) {
          if (!usedCanonicalKeys.has('lat_pulldown')) {
            const latSub = cloneFromSub('sub-lat-pulldown', {
              name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
              equipment: 'Cable Machine / Lat Pulldown',
              requiredEquipment: ['cable_machine'],
              difficultyLevel: 'intermediate',
              exerciseCategory: 'main_compound',
              sets: 4,
              reps: '8-12 repetisi',
              restSeconds: 75,
              progressionTier: 3,
              progressionTierLabel: 'Tier 3: Hipertrofi Lats',
            });
            if (latSub) {
              finalEx = latSub;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = 'Tarik palang ke dada atas dengan siku mengarah ke bawah panggul. Kontrol naik 2-3 detik.';
              whyChosenRationale = `Fasilitas gym lengkap menyediakan Lat Pulldown kabel (~${finalEx.workingWeightKg} kg) untuk stimulasi hipertrofi lats terkontrol tanpa risiko kelelahan sendi siku.`;
            }
          } else {
            const altPull = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altPull) {
              finalEx = altPull;
              hydrateLoadForFinalEx();
            }
          }
        } else if (userTools.includes('pull_up_bar') && user.assessment?.level !== 'beginner') {
          const cleanSub = cloneFromSub('sub-pullup-clean', {
            name: 'Pull-Up Bersih di Palang (Overhand Grip)',
            difficultyLevel: 'intermediate',
            exerciseCategory: 'main_compound',
            equipment: 'Palang Tarik (Pull-up Bar)',
            requiredEquipment: ['pull_up_bar'],
            sets: 3,
            reps: '6-9 repetisi',
            restSeconds: 75,
            progressionTier: 2,
          });
          if (cleanSub) finalEx = cleanSub;
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          (finalEx.name.includes(' / ') || !isExerciseEquipmentSatisfied(finalEx, userTools))
        ) {
          const dbVert = !usedCanonicalKeys.has('dumbbell_pullover')
            ? cloneFromSub('sub-db-pullover', { sets: Math.max(3, originalEx.sets || 3) })
            : cloneFromSub(
                usedCanonicalKeys.has('one_arm_dumbbell_row') ? 'sub-standing-hinge-row' : 'sub-one-arm-db-row',
                { sets: Math.max(3, originalEx.sets || 3) }
              );
          if (dbVert) {
            finalEx = dbVert;
            hydrateLoadForFinalEx();
          }
        } else if (
          !isFullGymUser &&
          (finalEx.name.includes(' / ') || !isExerciseEquipmentSatisfied(finalEx, userTools))
        ) {
          const bwRow =
            userTools.includes('resistance_bands') && !usedCanonicalKeys.has('resistance_band_lat_pulldown')
              ? cloneFromSub('sub-band-lat-pulldown', { sets: Math.max(3, originalEx.sets || 3) })
              : cloneFromSub('sub-inverted-row-horizontal', { sets: Math.max(3, originalEx.sets || 3) });
          if (bwRow) finalEx = bwRow;
        }
      }

      // (B2) HORIZONTAL PULL (ROW vs REAR DELT / SCAPULAR POSTURE DISAMBIGUATION)
      const isRearDeltOrPostureSlot =
        origLower.includes('rear delt') ||
        origLower.includes('cobra') ||
        origLower.includes('y-t-w') ||
        origLower.includes('wall angels') ||
        origLower.includes('face pull') ||
        origGroup.includes('bahu belakang') ||
        origGroup.includes('postur') ||
        (originalEx.exerciseCategory === 'accessory' && finalEx.movementPattern === 'horizontal_pull');

      const isHorizontalPull =
        !shouldCalibrateAsPullUp &&
        (finalEx.movementPattern === 'horizontal_pull' ||
          finalEx.name.toLowerCase().includes('inverted row') ||
          finalEx.name.toLowerCase().includes('bodyweight row') ||
          (finalEx.name.toLowerCase().includes('row') && !finalEx.name.toLowerCase().includes('upright')));

      if (isHorizontalPull && isRearDeltOrPostureSlot) {
        if (origLower.includes('wall angels') || originalEx.id.startsWith('js-') || originalEx.id.startsWith('pos-')) {
          // Preserve therapeutic/postural drill intact (or already joint-safe substituted)
        } else if (
          isFullGymUser &&
          !activeComplaints.includes('bahu') &&
          !usedCanonicalKeys.has('reverse_pec_deck')
        ) {
          const rearId =
            !isDayB && userTools.includes('gym_machine')
              ? 'sub-reverse-pec-deck'
              : userTools.includes('cable_machine')
              ? 'sub-cable-rear-delt-fly'
              : userTools.includes('gym_machine')
              ? 'sub-reverse-pec-deck'
              : null;
          const rearSub = rearId ? cloneFromSub(rearId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
          if (rearSub) {
            finalEx = rearSub;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Slot bahu belakang diarahkan ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) agar mengisolasi posterior deltoid tanpa menduplikasi Seated Cable Row.`;
          }
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !activeComplaints.includes('punggung_bawah') &&
          !activeComplaints.includes('bahu') &&
          !usedCanonicalKeys.has('dumbbell_rear_delt_fly')
        ) {
          const rearDb = cloneFromSub('sub-db-rear-delt-fly', { sets: Math.max(3, originalEx.sets || 3) });
          if (rearDb) {
            finalEx = rearDb;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Slot bahu belakang dipertahankan pada Dumbbell Rear Delt Fly (~${finalEx.workingWeightKg} kg) guna melengkapi tarikan punggung utama.`;
          }
        } else if (!isFullGymUser && !activeComplaints.includes('punggung_bawah')) {
          const invRow = cloneFromSub('sub-inverted-row-horizontal', { sets: Math.max(3, originalEx.sets || 3) });
          if (invRow && !usedCanonicalKeys.has('inverted_row')) {
            finalEx = invRow;
            whyChosenRationale = 'Penguatan punggung atas dan otot belikat menggunakan Inverted Horizontal Bodyweight Row.';
          }
        }
      } else if (isHorizontalPull) {
        const hasLatRec = findUserRecordedLoad('rec-lat-pulldown', 'Lat Pulldown Cable Machine', user);
        if (
          isFullGymUser &&
          (userTools.includes('cable_machine') || userTools.includes('gym_machine')) &&
          hasLatRec &&
          !dayHasVerticalPullSlot &&
          !usedCanonicalKeys.has('lat_pulldown')
        ) {
          const latSub = cloneFromSub('sub-lat-pulldown', {
            name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
            equipment: 'Cable Machine / Lat Pulldown',
            requiredEquipment: ['cable_machine'],
            difficultyLevel: 'intermediate',
            exerciseCategory: 'main_compound',
            sets: 4,
            reps: '8-12 repetisi terkontrol',
            restSeconds: 75,
            progressionTier: 3,
            progressionTierLabel: 'Tier 3: Hipertrofi Lats',
          });
          if (latSub) {
            finalEx = latSub;
            hydrateLoadForFinalEx();
            finalEx.coachingCue = 'Tarik palang kabel ke dada atas dengan siku mengarah ke bawah panggul. Kontrol naik 2-3 detik.';
            whyChosenRationale = `Fasilitas gym lengkap menyediakan Lat Pulldown kabel (~${finalEx.workingWeightKg} kg) untuk stimulasi hipertrofi lats terkontrol.`;
          }
        } else if (!isSpecialRehabOrAssessmentDay && isFullGymUser) {
          const hasPullTest = Boolean(pullTest && pullTest.status === 'completed' && pullTest.reps !== undefined);
          if (hasPullTest) relevantTestNote = `Tes Tarikan Vertikal: ${pullTest!.reps} reps pull-up.`;
          const pullRepsVal = pullTest?.reps ?? 0;

          if (isDayB && userTools.includes('gym_machine') && !usedCanonicalKeys.has('chest_supported_row')) {
            const sub = cloneFromSub('sub-chest-supported-machine-row', { sets: pullRepsVal >= 18 || expTier.tier >= 3 ? 4 : 3 });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Machine Chest-Supported Row (~${finalEx.workingWeightKg} kg) memprioritaskan tarikan punggung tengah berbasis mesin tanpa membebani pinggang bawah.`;
            }
          } else if (
            !activeComplaints.includes('punggung_bawah') &&
            (userTools.includes('cable_machine') || userTools.includes('gym_machine')) &&
            !usedCanonicalKeys.has('seated_cable_row')
          ) {
            const cableRow = cloneFromSub('sub-cable-seated-row', {
              name: 'Seated Cable Row (V-Bar / Wide Grip)',
              equipment: 'Cable Machine',
              requiredEquipment: ['cable_machine'],
              difficultyLevel: pullRepsVal >= 18 || expTier.tier >= 3 ? 'advanced' : 'intermediate',
              exerciseCategory: 'main_compound',
              sets: pullRepsVal >= 18 || expTier.tier >= 3 ? 4 : 3,
              reps: '8-12 repetisi terkontrol',
              restSeconds: 75,
              progressionTier: pullRepsVal >= 18 || expTier.tier >= 4 ? 4 : 3,
              progressionTierLabel:
                pullRepsVal >= 18 || expTier.tier >= 4 ? 'Tier 4: Overload Kabel Gym' : 'Tier 3: Hipertrofi Punggung',
            });
            if (cableRow) {
              finalEx = cableRow;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = `Duduk tegak busungkan dada, tarik kabel ke perut bawah, remas belikat 2 detik di puncak.`;
              whyChosenRationale = `Akses gym menyalurkan tarikan horizontal ke Seated Cable Row (~${finalEx.workingWeightKg} kg) dengan kurva resistensi stabil.`;
            }
          } else if (userTools.includes('gym_machine') && !usedCanonicalKeys.has('chest_supported_row')) {
            const sub = cloneFromSub('sub-chest-supported-machine-row', { sets: pullRepsVal >= 18 || expTier.tier >= 3 ? 4 : 3 });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Machine Chest-Supported Row (~${finalEx.workingWeightKg} kg) menargetkan punggung tengah tanpa membebani pinggang dan menghindari duplikasi row.`;
            }
          } else if (
            userTools.includes('barbell') &&
            !activeComplaints.includes('punggung_bawah') &&
            !usedCanonicalKeys.has('barbell_row')
          ) {
            const sub = cloneFromSub('sub-barbell-row', { sets: 4, reps: '6-10 repetisi terkontrol' });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Melengkapi variasi tarikan mesin dengan Barbell Bent-Over Row (~${finalEx.workingWeightKg} kg).`;
            }
          } else {
            const altRow = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altRow) {
              finalEx = altRow;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Variasi tarikan horizontal berbeda (${finalEx.name}) dipilih agar tidak terjadi duplikasi gerakan dalam sesi yang sama.`;
            }
          }
        } else if (
          !(isFullGymUser && (finalEx.requiredEquipment || []).some((r) => r === 'gym_machine' || r === 'cable_machine' || r === 'barbell')) &&
          pullTest &&
          pullTest.status === 'completed' &&
          pullTest.reps !== undefined
        ) {
          relevantTestNote = `Tes Tarikan Vertikal: ${pullTest.reps} reps pull-up.`;
          if (pullTest.reps >= 18) {
            if (userTools.includes('dumbbells') && !isStrictBwUser) {
              const dbHeavyRow = cloneFromSub('sub-heavy-db-row', {
                name: 'Heavy Dumbbell One-Arm Row Mandiri (Beban Berat & Squeeze 2s)',
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '8-10 repetisi per sisi',
                restSeconds: 75,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Performa Tinggi',
              });
              if (dbHeavyRow) {
                finalEx = dbHeavyRow;
                hydrateLoadForFinalEx();
                whyChosenRationale = `Kekuatan tarikan superior (${pullTest.reps} pull-up) memerlukan beban eksternal (${finalEx.name}) agar set berada pada 1–2 RIR terukur.`;
              }
            } else {
              const bwDef = cloneFromSub('sub-deficit-elevated-row', {
                name: 'Feet-Elevated Inverted Deficit Row (Tempo 3-1-2 & Jeda Puncak 2 Detik)',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '8-10 repetisi bersih',
                restSeconds: 75,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Performa Tinggi',
                harderVariation: 'Tuck Front Lever Row',
                easierVariation: 'Inverted Row Kaki di Lantai',
                coachingCue: `Dikalibrasi dari baseline pull-up superior (${pullTest.reps} reps): Kaki ditinggikan melampaui garis horizontal untuk resistensi gravitasi maksimal.`,
              });
              if (bwDef) finalEx = bwDef;
              whyChosenRationale = `Kapasitas tarikan tinggi (${pullTest.reps} pull-up) memerlukan sudut tuas defisit terangkat.`;
              nextSessionRule = 'Jika mampu mencapai 10 repetisi dengan jeda 2 detik, upgrade ke Tuck Front Lever Row.';
            }
          } else if (pullTest.reps >= 6) {
            if (userTools.includes('dumbbells') && !isStrictBwUser) {
              const dbRow = cloneFromSub('sub-standing-hinge-row', {
                name: 'Dumbbell Bent-Over Row Mandiri (Tempo Terkontrol)',
                difficultyLevel: 'intermediate',
                sets: 3,
                reps: '8-12 repetisi',
                restSeconds: 60,
                progressionTier: 2,
              });
              if (dbRow) {
                finalEx = dbRow;
                hydrateLoadForFinalEx();
                whyChosenRationale = `Dumbbell Bent-Over Row dengan beban ~${finalEx.workingWeightKg} kg per dumbbell disesuaikan dengan kurikulum intermediate.`;
              }
            } else {
              const invRow = cloneFromSub('sub-inverted-row-horizontal', {
                name: 'Inverted Horizontal Bodyweight Row (Kaki Terangkat / Tempo 3-1-2)',
                equipment: 'Kusen Pintu / Matras',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'intermediate',
                sets: 3,
                reps: '8-12 repetisi',
                restSeconds: 60,
                progressionTier: 2,
              });
              if (invRow) finalEx = invRow;
            }
          }
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !activeComplaints.includes('punggung_bawah') &&
          finalEx.name.includes(' / ')
        ) {
          const dbRow = cloneFromSub('sub-one-arm-db-row', { sets: Math.max(3, originalEx.sets || 3) });
          if (dbRow) {
            finalEx = dbRow;
            hydrateLoadForFinalEx();
          }
        } else if (isStrictBwUser && !isSpecialRehabOrAssessmentDay && !activeComplaints.includes('punggung_bawah')) {
          if (expTier.tier >= 3) {
            const bwRow = cloneFromSub('sub-deficit-elevated-row', { sets: expTier.tier >= 4 ? 4 : 3 });
            if (bwRow && !usedCanonicalKeys.has(getCanonicalExerciseKey(bwRow))) {
              finalEx = bwRow;
              whyChosenRationale = `Variasi tarikan disesuaikan dengan ${expTier.experienceLabel}.`;
            }
          } else if (finalEx.name.includes(' / ')) {
            const bwRow = cloneFromSub('sub-inverted-row-horizontal', { sets: Math.max(3, originalEx.sets || 3) });
            if (bwRow && !usedCanonicalKeys.has(getCanonicalExerciseKey(bwRow))) {
              finalEx = bwRow;
            }
          }
        }
      }

      // (C) SQUAT CALIBRATION (LOWER BODY PUSH)
      if (finalEx.movementPattern === 'squat') {
        const hasWeightedGymLower = (finalEx.requiredEquipment || []).some(
          (r) => r === 'gym_machine' || r === 'cable_machine' || r === 'barbell'
        );
        if (!isSpecialRehabOrAssessmentDay && isFullGymUser) {
          const hasSquatTest = Boolean(squatTest && squatTest.status === 'completed' && squatTest.reps !== undefined);
          if (hasSquatTest) relevantTestNote = `Tes Bodyweight Squat 60s: ${squatTest!.reps} reps bersih.`;
          const squatRepsVal = squatTest?.reps ?? 0;

          if (!activeComplaints.includes('lutut') && isDayB && userTools.includes('gym_machine') && !usedCanonicalKeys.has('smith_machine_squat')) {
            const sub = cloneFromSub('sub-smith-squat', { sets: squatRepsVal >= 40 || expTier.tier >= 3 ? 4 : 3 });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Akses gym memprioritaskan Smith Machine Squat (~${finalEx.workingWeightKg} kg) untuk pola squat terpandu bebas duplikasi Leg Press.`;
            }
          } else if (!activeComplaints.includes('lutut') && userTools.includes('gym_machine') && !usedCanonicalKeys.has('leg_press')) {
            const legPressSub = cloneFromSub('sub-leg-press', {
              name: 'Leg Press 45° Mesin (Quadriceps & Glute Overload Terpandu)',
              equipment: 'Mesin Leg Press 45°',
              requiredEquipment: ['gym_machine'],
              difficultyLevel: squatRepsVal >= 25 || expTier.tier >= 3 ? 'advanced' : 'intermediate',
              exerciseCategory: 'main_compound',
              sets: squatRepsVal >= 40 || expTier.tier >= 3 ? 4 : 3,
              reps: squatRepsVal >= 40 || expTier.tier >= 4 ? '8-10 repetisi' : '10-12 repetisi terkontrol',
              restSeconds: 90,
              progressionTier: squatRepsVal >= 40 || expTier.tier >= 4 ? 4 : 3,
              progressionTierLabel:
                squatRepsVal >= 40 || expTier.tier >= 4 ? 'Tier 4: Overload Mesin Gym' : 'Tier 3: Hipertrofi Kaki',
            });
            if (legPressSub) {
              finalEx = legPressSub;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = `Sandarkan punggung penuh pada bantalan kursi, turunkan platform hingga paha 90 derajat, dorong melalui tumit.`;
              whyChosenRationale = `Akses gym lengkap menyalurkan pola squat ke Leg Press 45° (~${finalEx.workingWeightKg} kg) untuk hipertrofi paha optimal dan aman.`;
            }
          } else if (!activeComplaints.includes('lutut') && userTools.includes('gym_machine') && !usedCanonicalKeys.has('smith_machine_squat')) {
            const sub = cloneFromSub('sub-smith-squat', { sets: expTier.tier >= 3 ? 4 : 3 });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Smith Machine Squat (~${finalEx.workingWeightKg} kg) untuk kontrol kuadrisep terpandu bebas duplikasi.`;
            }
          } else if (
            !activeComplaints.includes('lutut') &&
            userTools.includes('barbell') &&
            !activeComplaints.includes('punggung_bawah') &&
            !usedCanonicalKeys.has('barbell_back_squat')
          ) {
            const sub = cloneFromSub('sub-barbell-back-squat', { sets: 4, reps: '6-10 repetisi terkontrol' });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Variasi squat gym menggunakan Barbell Back Squat (~${finalEx.workingWeightKg} kg) tanpa duplikasi mesin squat/leg press.`;
            }
          } else if (userTools.includes('gym_machine') && !usedCanonicalKeys.has('leg_extension')) {
            const legExtSub = cloneFromSub('sub-leg-extension', { sets: 3 });
            if (legExtSub) {
              finalEx = legExtSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Seated Leg Extension Machine (~${finalEx.workingWeightKg} kg) untuk isolasi kuadrisep yang aman.`;
            }
          } else {
            const altSq = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altSq) {
              finalEx = altSq;
              hydrateLoadForFinalEx();
            }
          }
        } else if (
          !(isFullGymUser && !isSpecialRehabOrAssessmentDay) &&
          !hasWeightedGymLower &&
          squatTest &&
          squatTest.status === 'completed' &&
          squatTest.reps !== undefined
        ) {
          relevantTestNote = `Tes Bodyweight Squat 60s: ${squatTest.reps} reps bersih.`;
          if (squatTest.reps >= 40) {
            if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('lutut') && !activeComplaints.includes('punggung_bawah')) {
              const dbGobSub = cloneFromSub('sub-db-goblet-squat', {
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '8-12 repetisi terkontrol',
                restSeconds: 75,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Beban Dumbbell',
              });
              if (dbGobSub) {
                finalEx = dbGobSub;
                hydrateLoadForFinalEx();
                whyChosenRationale = `Baseline ${squatTest.reps} squats menuntut beban eksternal (${finalEx.name}, ~${finalEx.workingWeightKg} kg) agar set tetap pada 1–2 RIR produktif.`;
              }
            } else if (!activeComplaints.includes('lutut')) {
              const tempoSq = cloneFromSub('sub-tempo-squat', {
                name: 'Tempo Squat 3-1-1 di Lantai',
                equipment: 'Lantai Rata',
                requiredEquipment: ['bodyweight'],
                difficultyLevel: 'advanced',
                exerciseCategory: 'main_compound',
                sets: 4,
                reps: '12-16 repetisi terkontrol',
                restSeconds: 75,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Tempo Terkendali',
                harderVariation: 'Tempo Squat 3-1-1 (4 Set)',
                easierVariation: 'Bodyweight Squat Terkontrol',
                coachingCue: `Dikalibrasi dari baseline Squat (${squatTest.reps} repetisi): Terapkan tempo turun 3 detik penuh dan tahan 1 detik di dasar squat.`,
              });
              if (tempoSq) finalEx = tempoSq;
              whyChosenRationale = `Dengan ${squatTest.reps} repetisi squat 60s, Tempo Squat 3-1-1 memaksimalkan ketegangan mekanis kaki tanpa mengarang gerakan di luar katalog.`;
              nextSessionRule = 'Pertahankan tempo 3-1-1 bersih hingga 16 repetisi pada semua 4 set.';
            }
          } else if (squatTest.reps >= 25) {
            const tempoSq = cloneFromSub('sub-tempo-squat', {
              sets: 3,
              reps: '12-15 repetisi',
              restSeconds: 60,
              progressionTier: 3,
              progressionTierLabel: 'Tier 3: Lanjutan Progresif',
            });
            if (tempoSq) finalEx = tempoSq;
            whyChosenRationale = `Baseline squat ${squatTest.reps} reps: Tempo Squat 3-1-1 meningkatkan ketegangan otot paha secara terukur.`;
            nextSessionRule = 'Capai 15 repetisi bersih sebelum menambah jumlah set.';
          } else if (squatTest.reps >= 14) {
            const bwSqSub = cloneFromSub('sub-bodyweight-squat', {
              name: 'Bodyweight Squat Terkontrol',
              equipment: 'Lantai Rata',
              requiredEquipment: ['bodyweight'],
              sets: 3,
              reps: '10-14 repetisi',
              restSeconds: 60,
              progressionTier: 2,
              progressionTierLabel: 'Tier 2: Standar Terkendali',
            });
            if (bwSqSub) finalEx = bwSqSub;
            whyChosenRationale = `Baseline squat ${squatTest.reps} reps: fokus kedalaman paha paralel.`;
          } else {
            const baseSqSub = cloneFromSub('sub-bodyweight-squat', {
              name: 'Bodyweight Squat Terkontrol',
              equipment: 'Lantai Rata',
              requiredEquipment: ['bodyweight'],
              sets: 2,
              reps: '8-10 repetisi',
              restSeconds: 60,
              progressionTier: 1,
              progressionTierLabel: 'Tier 1: Dasar / Terkontrol',
            });
            if (baseSqSub) finalEx = baseSqSub;
          }
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !activeComplaints.includes('lutut') &&
          !activeComplaints.includes('punggung_bawah') &&
          finalEx.name.includes(' / ')
        ) {
          const gobSub = cloneFromSub('sub-db-goblet-squat', { sets: Math.max(3, originalEx.sets || 3) });
          if (gobSub) {
            finalEx = gobSub;
            hydrateLoadForFinalEx();
          }
        } else if (isStrictBwUser && !isSpecialRehabOrAssessmentDay && !activeComplaints.includes('lutut')) {
          if (expTier.tier >= 3) {
            const bwSq = cloneFromSub('sub-tempo-squat', { sets: expTier.tier >= 4 ? 4 : 3 });
            if (bwSq && !usedCanonicalKeys.has(getCanonicalExerciseKey(bwSq))) {
              finalEx = bwSq;
              whyChosenRationale = `Disesuaikan dengan pengalaman latihan (${expTier.experienceLabel}) menggunakan Tempo Squat 3-1-1.`;
            }
          } else if (finalEx.name.includes(' / ')) {
            const bwSq = cloneFromSub('sub-bodyweight-squat', { sets: Math.max(3, originalEx.sets || 3) });
            if (bwSq) finalEx = bwSq;
          }
        }
      }

      // (C2) HINGE / POSTERIOR CHAIN CALIBRATION
      const isGluteBridgeAccessorySlot =
        origLower.includes('glute bridge') &&
        (originalEx.exerciseCategory === 'accessory' ||
          usedCanonicalKeys.has('seated_leg_curl') ||
          usedCanonicalKeys.has('dumbbell_romanian_deadlift') ||
          usedCanonicalKeys.has('romanian_deadlift'));

      const isHinge =
        finalEx.movementPattern === 'hinge' ||
        finalEx.name.toLowerCase().includes('deadlift') ||
        finalEx.name.toLowerCase().includes('rdl') ||
        finalEx.name.toLowerCase().includes('glute bridge') ||
        finalEx.name.toLowerCase().includes('good morning') ||
        finalEx.name.toLowerCase().includes('leg curl');

      if (isHinge) {
        if (!isSpecialRehabOrAssessmentDay && isFullGymUser) {
          if (
            userTools.includes('gym_machine') &&
            !activeComplaints.includes('lutut') &&
            !usedCanonicalKeys.has('seated_leg_curl')
          ) {
            const legCurlSub = cloneFromSub('sub-seated-leg-curl', {
              name: 'Seated Leg Curl Machine (Isolasi Hamstrings Terpandu)',
              equipment: 'Mesin Seated Leg Curl',
              requiredEquipment: ['gym_machine'],
              exerciseCategory: 'main_compound',
              difficultyLevel: 'intermediate',
              sets: (squatTest?.reps && squatTest.reps >= 35) || expTier.tier >= 3 ? 4 : 3,
              reps: '10-12 repetisi terkontrol',
              restSeconds: 60,
              progressionTier: 3,
              progressionTierLabel: 'Tier 3: Isolasi Fleksi Hamstrings',
            });
            if (legCurlSub) {
              finalEx = legCurlSub;
              hydrateLoadForFinalEx();
              finalEx.coachingCue = `Duduk tegak merapat bantalan kursi. Tekuk lutut menarik bantalan ke arah bawah bokong, tahan kontraksi 1 detik di posisi puncak regangan.`;
              whyChosenRationale = `Mesin Seated Leg Curl (~${finalEx.workingWeightKg} kg) mengisolasi paha belakang secara terpandu tanpa kompresi pada tulang belakang.`;
            }
          } else if (
            userTools.includes('barbell') &&
            !activeComplaints.includes('punggung_bawah') &&
            !usedCanonicalKeys.has('romanian_deadlift')
          ) {
            const rdlSub = cloneFromSub('sub-barbell-rdl', { sets: expTier.tier >= 3 ? 4 : 3 });
            if (rdlSub) {
              finalEx = rdlSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Barbell Romanian Deadlift (~${finalEx.workingWeightKg} kg) untuk melengkapi rantai posterior tanpa duplikasi Seated Leg Curl.`;
            }
          } else if (
            userTools.includes('dumbbells') &&
            !activeComplaints.includes('punggung_bawah') &&
            !usedCanonicalKeys.has('dumbbell_romanian_deadlift')
          ) {
            const dbRdlSub = cloneFromSub('sub-db-rdl-floor', { sets: 3 });
            if (dbRdlSub) {
              finalEx = dbRdlSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Dumbbell RDL (~${finalEx.workingWeightKg} kg) agar stimulus hamstring tetap optimal tanpa duplikasi mesin.`;
            }
          } else {
            const altHinge = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altHinge) {
              finalEx = altHinge;
              hydrateLoadForFinalEx();
            }
          }
        } else if (isGluteBridgeAccessorySlot) {
          if (
            squatTest &&
            squatTest.status === 'completed' &&
            squatTest.reps !== undefined &&
            squatTest.reps >= 25 &&
            !activeComplaints.includes('punggung_bawah')
          ) {
            finalEx = {
              ...finalEx,
              id: sessionExerciseIds.has('sub-single-leg-glute-bridge')
                ? `sub-single-leg-glute-bridge__${originalEx.id}`
                : 'sub-single-leg-glute-bridge',
              name: 'Single Leg Glute Bridge di Lantai',
              equipment: 'Matras',
              requiredEquipment: ['bodyweight'],
              exerciseCategory: 'accessory',
              sets: 3,
              reps: '10-12 per kaki',
              restSeconds: 60,
              progressionTier: 2,
              coachingCue: 'Pijakkan satu tumit kuat di lantai dan dorong pinggul tinggi terkontrol tanpa membiarkan panggul miring.',
            };
            whyChosenRationale = 'Isolasi glutes unilateral untuk melengkapi latihan hamstring utama tanpa duplikasi gerakan.';
          }
        } else if (
          !isFullGymUser &&
          userTools.includes('dumbbells') &&
          !isStrictBwUser &&
          !activeComplaints.includes('punggung_bawah') &&
          !usedCanonicalKeys.has('dumbbell_romanian_deadlift')
        ) {
          const dbRdl = cloneFromSub('sub-db-rdl-floor', {
            name: 'Dumbbell Romanian Deadlift (RDL Terkontrol)',
            equipment: 'Dumbbells',
            requiredEquipment: ['dumbbells'],
            exerciseCategory: 'main_compound',
            difficultyLevel: 'intermediate',
            sets: squatTest && squatTest.reps && squatTest.reps >= 35 ? 4 : 3,
            reps: '8-12 repetisi',
            restSeconds: 60,
            progressionTier: 3,
          });
          if (dbRdl) {
            finalEx = dbRdl;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Beban dumbbell (~${finalEx.workingWeightKg} kg) mengisolasi hamstring dan glutes tanpa membebani tulang lumbar.`;
          }
        } else if (
          squatTest &&
          squatTest.status === 'completed' &&
          squatTest.reps !== undefined &&
          squatTest.reps >= 25 &&
          !activeComplaints.includes('punggung_bawah')
        ) {
          if (finalEx.name.toLowerCase().includes('glute bridge') && !finalEx.name.toLowerCase().includes('single leg')) {
            finalEx = {
              ...finalEx,
              id: sessionExerciseIds.has('sub-single-leg-glute-bridge')
                ? `sub-single-leg-glute-bridge__${originalEx.id}`
                : 'sub-single-leg-glute-bridge',
              name: 'Single Leg Glute Bridge di Lantai',
              equipment: 'Matras',
              requiredEquipment: ['bodyweight'],
              exerciseCategory: 'main_compound',
              sets: 3,
              reps: '10-12 per kaki',
              restSeconds: 60,
              progressionTier: 2,
              coachingCue: 'Pijakkan satu tumit kuat di lantai dan dorong pinggul tinggi terkontrol tanpa membiarkan panggul miring.',
            };
            whyChosenRationale = 'Variasi satu kaki melipatgandakan aktivasi glutes dan hamstring tanpa beban alat.';
          }
        } else if (!isFullGymUser && finalEx.name.includes(' / ')) {
          if (origLower.includes('glute bridge')) {
            const gbSub = cloneFromSub('sub-glute-bridge', { sets: Math.max(3, originalEx.sets || 3) });
            if (gbSub) finalEx = gbSub;
          } else {
            const slSub = cloneFromSub('sub-single-leg-rdl', { sets: Math.max(3, originalEx.sets || 3) });
            if (slSub) finalEx = slSub;
          }
        }
      }

      // (C3) LUNGE / SINGLE-LEG MACHINE-FIRST CALIBRATION FOR FULL GYM
      if (!isSpecialRehabOrAssessmentDay && isFullGymUser && finalEx.movementPattern === 'lunge') {
        const sessionHasSquatPattern =
          usedCanonicalKeys.has('leg_press') ||
          usedCanonicalKeys.has('smith_machine_squat') ||
          usedCanonicalKeys.has('barbell_back_squat');
        if (activeComplaints.includes('lutut')) {
          if (userTools.includes('gym_machine') && !usedCanonicalKeys.has('seated_leg_curl')) {
            const sub = cloneFromSub('sub-seated-leg-curl', { sets: Math.max(3, originalEx.sets || 3) });
            if (sub) {
              finalEx = sub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Mengganti lunge lantai dengan Seated Leg Curl Machine (~${finalEx.workingWeightKg} kg) agar ramah bagi sendi lutut.`;
            }
          } else {
            const altLunge = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
            if (altLunge) {
              finalEx = altLunge;
              hydrateLoadForFinalEx();
            }
          }
        } else {
          const lungeGymId =
            !sessionHasSquatPattern && isDayB && userTools.includes('gym_machine') && !usedCanonicalKeys.has('smith_machine_squat')
              ? 'sub-smith-squat'
              : !sessionHasSquatPattern && userTools.includes('gym_machine') && !usedCanonicalKeys.has('leg_press')
              ? 'sub-leg-press'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('leg_extension')
              ? 'sub-leg-extension'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('smith_machine_squat')
              ? 'sub-smith-squat'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('leg_press')
              ? 'sub-leg-press'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('seated_leg_curl')
              ? 'sub-seated-leg-curl'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('standing_calf_raise')
              ? 'sub-machine-calf-raise'
              : null;
          const lungeSub = lungeGymId ? cloneFromSub(lungeGymId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
          if (lungeSub) {
            finalEx = lungeSub;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Akses gym menyalurkan pola kaki ke ${finalEx.name} (~${finalEx.workingWeightKg} kg) untuk stimulasi paha yang lebih stabil dibanding lunge lantai.`;
          }
        }
      } else if (!isFullGymUser && finalEx.movementPattern === 'lunge' && finalEx.name.includes(' / ')) {
        if (!activeComplaints.includes('lutut')) {
          const bwLunge = cloneFromSub('sub-forward-bodyweight-lunge', { sets: Math.max(3, originalEx.sets || 3) });
          if (bwLunge) finalEx = bwLunge;
        }
      }

      // (D) CORE / PLANK CALIBRATION
      const isRotationalOrComboCoreSlot =
        origLower.includes('russian twist') ||
        origLower.includes('bicycle') ||
        origLower.includes('calf raise') ||
        origLower.includes('side plank') ||
        origLower.includes('pallof press');
      const isPlankOrHold =
        !isRotationalOrComboCoreSlot &&
        (finalEx.movementPattern === 'core' || finalEx.name.toLowerCase().includes('plank'));
      if (isPlankOrHold && plankTest && plankTest.status === 'completed' && plankTest.durationSeconds !== undefined) {
        relevantTestNote = `Tes Plank Maksimal 60s: ${plankTest.durationSeconds} detik.`;
        if (plankTest.durationSeconds >= 55) {
          if (!activeComplaints.includes('punggung_bawah')) {
            if (
              userTools.includes('pull_up_bar') &&
              !activeComplaints.includes('bahu') &&
              !usedCanonicalKeys.has('hanging_leg_raise')
            ) {
              const hangSub = cloneFromSub('sub-hanging-toes-bar', {
                name: 'Hanging Leg Raise di Palang',
                difficultyLevel: 'advanced',
                exerciseCategory: 'core',
                sets: 3,
                reps: '10-14 repetisi bersih',
                restSeconds: 60,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Anti-Ekstensi Tinggi',
                harderVariation: 'Hanging Leg Raise (L-Sit Hold)',
                easierVariation: 'Hanging Knee Raise di Palang',
                coachingCue: `Dikalibrasi dari baseline plank 60s tercapai: Menggantung tanpa ayunan, angkat tungkai lurus untuk aktivasi rectus abdominis bawah optimal.`,
              });
              if (hangSub) finalEx = hangSub;
              whyChosenRationale = `Kapasitas plank 60s menunjukkan stabilitas statis matang. Gerakan gantung dinamis memberikan overload anti-ekstensi yang jauh lebih menantang.`;
              nextSessionRule = 'Capai 14 repetisi terkontrol sebelum menargetkan tempo negatif 3 detik.';
            } else {
              const fpAdv = cloneFromSub('sub-forearm-plank', {
                name: 'Forearm Plank (Siku di Lantai)',
                difficultyLevel: 'advanced',
                exerciseCategory: 'core',
                sets: 3,
                reps: '45-60 detik hold',
                restSeconds: 60,
                progressionTier: 4,
                progressionTierLabel: 'Tier 4: Overload Daya Tahan Inti',
                harderVariation: 'High Plank (Palm Plank / Posisi Push-up)',
                easierVariation: 'Forearm Plank (Siku di Lantai)',
                coachingCue: `Dikalibrasi dari baseline plank 60s tercapai: Kencangkan glutes dan perut maksimal (RKC bracing) sepanjang 45-60 detik tanpa melengkungkan pinggang.`,
              });
              if (fpAdv) finalEx = fpAdv;
              whyChosenRationale = 'Baseline plank 60s dipertahankan dengan kontraksi isometrik maksimal pada durasi 45–60 detik.';
            }
          } else {
            const fpSub = cloneFromSub('sub-forearm-plank', {
              name: 'Forearm Plank (Siku di Lantai)',
              difficultyLevel: 'intermediate',
              exerciseCategory: 'core',
              sets: 3,
              reps: '35-45 detik hold',
              restSeconds: 60,
              progressionTier: 3,
              contraindicatedBodyParts: [],
              coachingCue: `Dikalibrasi dari durasi plank 60s: durasi 35–45 detik dengan fokus panggul netral guna melindungi pinggang bawah.`,
            });
            if (fpSub) finalEx = fpSub;
            whyChosenRationale = 'Durasi dioptimalkan untuk melindungi tulang punggung bawah.';
          }
        } else if (plankTest.durationSeconds >= 35) {
          const pallofSub = cloneFromSub('sub-pallof-press', {
            sets: 3,
            reps: '10-12 per sisi',
            restSeconds: 45,
            progressionTier: 3,
            progressionTierLabel: 'Tier 3: Anti-Rotasi Core',
          });
          if (pallofSub && !usedCanonicalKeys.has('pallof_press')) {
            finalEx = pallofSub;
          } else {
            finalEx.reps = '40-50 detik hold';
            finalEx.sets = 3;
          }
        } else if (plankTest.durationSeconds < 20) {
          finalEx.reps = '15-20 detik hold';
          finalEx.sets = 2;
          finalEx.restSeconds = 45;
          finalEx.progressionTier = 1;
        } else {
          finalEx.reps = `${plankTest.durationSeconds} detik hold`;
          finalEx.sets = 3;
          finalEx.restSeconds = 45;
          finalEx.progressionTier = 2;
        }
      }

      // (D3) FACILITY-APPROPRIATE UPGRADE FOR ARMS, LATERAL RAISES, CALVES, & ANTI-FLOOR PULLOVERS
      if (!isSpecialRehabOrAssessmentDay && isFullGymUser) {
        const curLower = (finalEx.name || '').toLowerCase();
        if (curLower.includes('pullover')) {
          const gymPullReplId =
            userTools.includes('cable_machine') && !usedCanonicalKeys.has('lat_pulldown')
              ? 'sub-lat-pulldown'
              : userTools.includes('gym_machine') && !usedCanonicalKeys.has('chest_supported_row')
              ? 'sub-chest-supported-machine-row'
              : userTools.includes('cable_machine') && !usedCanonicalKeys.has('seated_cable_row')
              ? 'sub-cable-seated-row'
              : null;
          const gymPullRepl = gymPullReplId ? cloneFromSub(gymPullReplId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
          if (gymPullRepl) {
            finalEx = gymPullRepl;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Mengganti pullover lantai dengan ${finalEx.name} (~${finalEx.workingWeightKg} kg) yang jauh lebih efektif dan stabil dengan fasilitas gym lengkap.`;
          }
        } else if (origLower.includes('calf') || origGroup.includes('betis')) {
          if (
            userTools.includes('gym_machine') &&
            !activeComplaints.includes('pergelangan_kaki') &&
            !activeComplaints.includes('telapak_kaki') &&
            !usedCanonicalKeys.has('standing_calf_raise')
          ) {
            const calfSub = cloneFromSub('sub-machine-calf-raise', { sets: Math.max(3, originalEx.sets || 3) });
            if (calfSub) {
              finalEx = calfSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Standing Calf Raise Machine (~${finalEx.workingWeightKg} kg) untuk rentang peregangan penuh dan progresi beban terukur di gym.`;
            }
          }
        } else if (origLower.includes('lateral raise')) {
          if (
            !isDayB &&
            userTools.includes('cable_machine') &&
            !activeComplaints.includes('bahu') &&
            !usedCanonicalKeys.has('cable_lateral_raise')
          ) {
            const cableLat = cloneFromSub('sub-cable-lateral-raise', { sets: Math.max(3, originalEx.sets || 3) });
            if (cableLat) {
              finalEx = cableLat;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan Cable Lateral Raise (~${finalEx.workingWeightKg} kg) untuk tegangan konstan pada bahu samping sepanjang rentang gerak.`;
            }
          }
        } else if (
          origLower.includes('curl') &&
          !origLower.includes('leg curl') &&
          !activeComplaints.includes('pergelangan_tangan')
        ) {
          const isMatFloorCurlSlot = origLower.includes('di matras') || origLower.includes('concentration');
          const isExplicitHammerSlot = origLower.includes('hammer') && !isMatFloorCurlSlot;
          if (isExplicitHammerSlot && userTools.includes('dumbbells') && !usedCanonicalKeys.has('hammer_curl')) {
            const hammerSub = cloneFromSub('sub-db-hammer-curls', { sets: Math.max(3, originalEx.sets || 3) });
            if (hammerSub) {
              finalEx = hammerSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Menggunakan ${finalEx.name} (~${finalEx.workingWeightKg} kg) untuk variasi brachialis & lengan bawah tanpa duplikasi curl kabel/mesin.`;
            }
          } else {
            const hasSikuComplaint = activeComplaints.includes('siku');
            const curlId =
              !hasSikuComplaint && isDayB && userTools.includes('gym_machine') && !usedCanonicalKeys.has('preacher_curl')
                ? 'sub-preacher-curl-machine'
                : userTools.includes('cable_machine') && !usedCanonicalKeys.has('cable_biceps_curl')
                ? 'sub-cable-bicep-curl'
                : !hasSikuComplaint && userTools.includes('gym_machine') && !usedCanonicalKeys.has('preacher_curl')
                ? 'sub-preacher-curl-machine'
                : userTools.includes('dumbbells') && !usedCanonicalKeys.has('dumbbell_biceps_curl')
                ? 'sub-db-bicep-curl'
                : null;
            const curlSub = curlId ? cloneFromSub(curlId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
            if (curlSub) {
              finalEx = curlSub;
              hydrateLoadForFinalEx();
              whyChosenRationale = `Memprioritaskan ${finalEx.name} (~${finalEx.workingWeightKg} kg) di gym untuk tegangan biceps yang lebih konstan dan stabil.`;
            }
          }
        } else if (
          (origLower.includes('tricep') ||
            origLower.includes('kickback') ||
            origLower.includes('pushdown') ||
            origLower.includes('skull')) &&
          !activeComplaints.includes('siku')
        ) {
          const triId =
            origLower.includes('overhead') &&
            userTools.includes('cable_machine') &&
            !activeComplaints.includes('bahu') &&
            !usedCanonicalKeys.has('overhead_cable_triceps_extension')
              ? 'sub-overhead-cable-tricep-ext'
              : userTools.includes('cable_machine') && !usedCanonicalKeys.has('cable_triceps_pushdown')
              ? 'sub-cable-tricep-pushdown'
              : userTools.includes('cable_machine') && !activeComplaints.includes('bahu') && !usedCanonicalKeys.has('overhead_cable_triceps_extension')
              ? 'sub-overhead-cable-tricep-ext'
              : userTools.includes('barbell') && userTools.includes('bench') && !usedCanonicalKeys.has('skull_crusher')
              ? 'sub-skull-crusher'
              : null;
          const triSub = triId ? cloneFromSub(triId, { sets: Math.max(3, originalEx.sets || 3) }) : null;
          if (triSub) {
            finalEx = triSub;
            hydrateLoadForFinalEx();
            whyChosenRationale = `Menggunakan ${finalEx.name} (~${finalEx.workingWeightKg} kg) agar isolasi triceps jauh lebih stabil dibanding variasi lantai/kickback.`;
          }
        }
      }

      // (D1B) RESOLVE HYBRID SLASH NAMES FOR ISOLATION / CONDITIONING (e.g. Thruster, Concentration/Hammer Curl)
      if (!isSpecialRehabOrAssessmentDay && finalEx.name.includes(' / ')) {
        const curLow = finalEx.name.toLowerCase();
        if (curLow.includes('concentration bicep curls') && curLow.includes('hammer')) {
          if (userTools.includes('dumbbells') && !isStrictBwUser && !activeComplaints.includes('pergelangan_tangan')) {
            const cSub = cloneFromSub(
              usedCanonicalKeys.has('dumbbell_biceps_curl') ? 'sub-db-hammer-curls' : 'sub-db-concentration-curl',
              { sets: Math.max(3, originalEx.sets || 3) }
            );
            if (cSub) {
              finalEx = cSub;
              hydrateLoadForFinalEx();
            }
          }
        } else if (curLow.includes('thruster')) {
          if (userTools.includes('dumbbells') && !isStrictBwUser) {
            finalEx = {
              ...finalEx,
              name: 'Dumbbell Thruster (Squat to Overhead Press)',
              equipment: 'Dumbbells',
              requiredEquipment: ['dumbbells'],
            };
            hydrateLoadForFinalEx();
          } else {
            finalEx = {
              ...finalEx,
              name: 'Bodyweight Thruster (Squat to Reach)',
              equipment: 'Matras / Lantai',
              requiredEquipment: ['bodyweight'],
            };
          }
        } else if (curLow.includes('dumbbell standing / seated overhead shoulder press')) {
          const spSub = cloneFromSub(
            userTools.includes('bench') && !isStrictBwUser ? 'sub-seated-db-shoulder-press' : 'sub-db-standing-press',
            { sets: Math.max(3, originalEx.sets || 3) }
          );
          if (spSub) {
            finalEx = spSub;
            hydrateLoadForFinalEx();
          }
        }
      }

      // (D2) ADAPTIVE EQUIPMENT INVENTORY UPGRADE (Home Users Updating Tools Without Resetting)
      const hasManagedInventory = Boolean(userDirect?.equipmentInventory || userDirect?.equipmentUpdatedAt);
      const isHomeDbEligibleProgram =
        !isSpecialRehabOrAssessmentDay &&
        baseProgram.id !== 'home_calisthenics' &&
        assessment?.equipment === 'home_dumbbells' &&
        (userTools.includes('dumbbells') || userTools.includes('barbell'));
      if ((hasManagedInventory || isHomeDbEligibleProgram) && !isFullGymUser && !isStrictBwUser) {
        const currentReqs = finalEx.requiredEquipment || ['bodyweight'];
        const isPureBodyweightSlot = currentReqs.every((req) => req === 'bodyweight' || req === 'mat');
        const lowExName = finalEx.name.toLowerCase();
        const isKeepWorthyBodyweight =
          lowExName.includes('plank') ||
          lowExName.includes('pallof press') ||
          lowExName.includes('bird dog') ||
          lowExName.includes('glute bridge') ||
          lowExName.includes('lunge') ||
          lowExName.includes('split squat') ||
          lowExName.includes('pull-up') ||
          lowExName.includes('pull up') ||
          lowExName.includes('chin-up');

        const applySlotUpgrade = (subId: string, reasonText: string) => {
          const candidate = cloneFromSub(subId, {
            isPersonalizedSubstitution: true,
            substitutionReason: reasonText,
          });
          if (
            candidate &&
            isExerciseEquipmentSatisfied(candidate, userTools) &&
            !isExerciseContraindicated(candidate, activeComplaints)
          ) {
            finalEx = {
              ...candidate,
              sets: Math.max(candidate.sets || 3, originalEx.sets || 3),
            };
            whyChosenRationale = reasonText;
          }
        };

        if (isPureBodyweightSlot && !isKeepWorthyBodyweight) {
          const pattern = finalEx.movementPattern;
          if (pattern === 'horizontal_push') {
            if (userTools.includes('dumbbells') && !activeComplaints.includes('pergelangan_tangan')) {
              applySlotUpgrade(
                userTools.includes('bench') ? 'sub-flat-db-bench-press' : 'sub-floor-press',
                userTools.includes('bench')
                  ? 'Adaptasi alat: Memanfaatkan dumbbell dan bench Anda untuk Flat Dumbbell Bench Press penuh.'
                  : 'Adaptasi alat: Memanfaatkan dumbbell tanpa bench melalui Dumbbell Floor Press yang ramah sendi bahu.'
              );
            } else if (userTools.includes('barbell') && userTools.includes('bench')) {
              if (isDayB) {
                if (!usedCanonicalKeys.has('incline_bench_press') && !usedCanonicalKeys.has('barbell_bench_press')) {
                  applySlotUpgrade(
                    'sub-incline-barbell-press',
                    'Adaptasi alat: Memanfaatkan barbell & bench untuk variasi Incline Barbell Bench Press pada sesi B.'
                  );
                }
              } else if (!usedCanonicalKeys.has('barbell_bench_press')) {
                applySlotUpgrade(
                  'sub-barbell-bench-press',
                  'Adaptasi alat: Memanfaatkan barbell & bench untuk Barbell Bench Press terukur.'
                );
              }
            }
          } else if (pattern === 'vertical_push') {
            if (userTools.includes('dumbbells')) {
              applySlotUpgrade(
                userTools.includes('bench') ? 'sub-seated-db-shoulder-press' : 'sub-db-standing-press',
                'Adaptasi alat: Mengganti dorongan overhead bodyweight ke Dumbbell Shoulder Press terkalibrasi.'
              );
            } else if (userTools.includes('barbell')) {
              applySlotUpgrade(
                'sub-barbell-ohp',
                'Adaptasi alat: Menggunakan barbell baru Anda untuk Standing Barbell Overhead Press.'
              );
            }
          } else if (pattern === 'horizontal_pull') {
            if (userTools.includes('dumbbells')) {
              applySlotUpgrade(
                'sub-one-arm-db-row',
                'Adaptasi alat: Meningkatkan stimulasi punggung dari bodyweight row ke One-Arm Dumbbell Row.'
              );
            } else if (userTools.includes('barbell')) {
              applySlotUpgrade(
                'sub-barbell-row',
                'Adaptasi alat: Memanfaatkan barbell Anda untuk Barbell Bent-Over Row.'
              );
            } else if (userTools.includes('resistance_bands')) {
              applySlotUpgrade(
                'sub-band-row',
                'Adaptasi alat: Memanfaatkan resistance band untuk tarikan punggung yang konstan.'
              );
            }
          } else if (pattern === 'squat') {
            if (
              userTools.includes('barbell') &&
              !activeComplaints.includes('lutut') &&
              !activeComplaints.includes('punggung_bawah') &&
              assessment?.trainingExperience !== 'beginner_under_6m'
            ) {
              applySlotUpgrade(
                'sub-barbell-back-squat',
                'Adaptasi alat: Menggunakan barbell Anda untuk progresi beban Barbell Back Squat.'
              );
            } else if (userTools.includes('dumbbells')) {
              applySlotUpgrade(
                'sub-db-goblet-squat',
                'Adaptasi alat: Menambahkan beban terpusat dengan Dumbbell Goblet Squat.'
              );
            }
          } else if (pattern === 'hinge') {
            if (userTools.includes('barbell') && !activeComplaints.includes('punggung_bawah')) {
              applySlotUpgrade(
                'sub-barbell-rdl',
                'Adaptasi alat: Menggunakan barbell Anda untuk Barbell Romanian Deadlift.'
              );
            } else if (userTools.includes('dumbbells') && !activeComplaints.includes('punggung_bawah')) {
              applySlotUpgrade(
                'sub-db-rdl-floor',
                'Adaptasi alat: Menggunakan dumbbell Anda untuk Dumbbell Romanian Deadlift.'
              );
            }
          } else if (
            (pattern === 'isolation' || lowExName.includes('dips') || lowExName.includes('tricep') || lowExName.includes('curl')) &&
            userTools.includes('dumbbells')
          ) {
            const preferredAccOrder = day.title.toLowerCase().includes('pull') || day.title.toLowerCase().includes('back')
              ? ['sub-db-bicep-curl', 'sub-db-hammer-curls', 'sub-db-lateral-raises', 'sub-overhead-db-tricep-ext']
              : ['sub-db-lateral-raises', 'sub-db-bicep-curl', 'sub-db-hammer-curls', 'sub-overhead-db-tricep-ext'];
            for (const accId of preferredAccOrder) {
              if (!sessionExerciseIds.has(accId)) {
                applySlotUpgrade(
                  accId,
                  'Adaptasi alat: Menambahkan isolasi dumbbell terarah untuk hipertrofi lengan & bahu.'
                );
                break;
              }
            }
          }
        }
      }

      // (D3) FINAL SINGLE-MOVEMENT DISAMBIGUATION PASS
      // Guarantees no multi-movement "A / B" or "(atau ...)" hybrid string survives into Menu Latihan
      finalEx = normalizeSingleMovementExercise(finalEx, originalEx.id);

      // (E) DUMBBELL & GYM EQUIPMENT WORKING WEIGHT MATCHING
      const isDbEx =
        (finalEx.requiredEquipment && finalEx.requiredEquipment.includes('dumbbells')) ||
        (finalEx.equipment || '').toLowerCase().includes('dumbbell') ||
        finalEx.name.toLowerCase().includes('dumbbell') ||
        finalEx.name.toLowerCase().includes('goblet');

      const isMachineOrCableEx =
        (finalEx.requiredEquipment &&
          (finalEx.requiredEquipment.includes('gym_machine') ||
            finalEx.requiredEquipment.includes('cable_machine') ||
            finalEx.requiredEquipment.includes('barbell'))) ||
        (finalEx.equipment || '').toLowerCase().includes('mesin') ||
        (finalEx.equipment || '').toLowerCase().includes('cable') ||
        (finalEx.equipment || '').toLowerCase().includes('machine') ||
        (finalEx.equipment || '').toLowerCase().includes('barbell') ||
        finalEx.name.toLowerCase().includes('lat pulldown') ||
        finalEx.name.toLowerCase().includes('leg press') ||
        finalEx.name.toLowerCase().includes('chest press') ||
        finalEx.name.toLowerCase().includes('cable');

      const userOwnsDumbbells =
        userTools.includes('dumbbells') &&
        !isStrictBwUser &&
        (isFullGymUser || (assessment?.hasDumbbells !== false && userDirect?.hasDumbbells !== false));

      if (userOwnsDumbbells && isDbEx) {
        if (!finalEx.requiredEquipment || finalEx.requiredEquipment.every((r) => r === 'bodyweight' || r === 'mat')) {
          finalEx.requiredEquipment = ['dumbbells'];
        }
        // Enforce Bench constraint:
        // A. If user has NO bench, convert bench-requiring dumbbell movements to floor alternatives!
        if (
          !userTools.includes('bench') &&
          ((finalEx.requiredEquipment && finalEx.requiredEquipment.includes('bench')) ||
            (finalEx.equipment || '').toLowerCase().includes('bench') ||
            finalEx.name.toLowerCase().includes('bench'))
        ) {
          if (finalEx.movementPattern === 'horizontal_push') {
            const fpSub = cloneFromSub('sub-floor-press', {
              sets: finalEx.sets,
              reps: finalEx.reps,
              restSeconds: finalEx.restSeconds,
            });
            if (fpSub) finalEx = fpSub;
          } else if (finalEx.movementPattern === 'vertical_push') {
            const stSub = cloneFromSub('sub-db-standing-press', {
              sets: finalEx.sets,
              reps: finalEx.reps,
              restSeconds: finalEx.restSeconds,
            });
            if (stSub) finalEx = stSub;
          } else if (finalEx.movementPattern === 'horizontal_pull') {
            const rowSub = cloneFromSub('sub-one-arm-db-row', {
              sets: finalEx.sets,
              reps: finalEx.reps,
              restSeconds: finalEx.restSeconds,
            });
            if (rowSub) finalEx = rowSub;
          }
        } else if (userTools.includes('bench')) {
          // B. If user HAS a bench, upgrade floor press to full ROM flat dumbbell bench press
          if (finalEx.movementPattern === 'horizontal_push' && finalEx.name.toLowerCase().includes('floor press')) {
            const benchSub = cloneFromSub('sub-flat-db-bench-press', {
              sets: finalEx.sets,
              reps: finalEx.reps,
              restSeconds: finalEx.restSeconds,
            });
            if (benchSub) finalEx = benchSub;
          }
        }

        const loadRes = determineExerciseLoad(finalEx, user, userTools);
        finalEx.workingWeightKg = loadRes.workingWeightKg;
        finalEx.isEstimatedLoad = loadRes.isEstimatedLoad;
        finalEx.hasUserRecordedWeight = loadRes.hasUserRecordedWeight;
        finalEx.loadSource = loadRes.loadSource;
        finalEx.unfilledWeightWarning = loadRes.unfilledWeightWarning;
        finalEx.firstSetConfirmationPrompt = loadRes.firstSetConfirmationPrompt;

        if (loadRes.repsAdjustment && !finalEx.reps.includes('hold')) {
          finalEx.reps = loadRes.repsAdjustment;
        }

        if (loadRes.coachingCueAddition && !(finalEx.coachingCue || '').includes(loadRes.coachingCueAddition)) {
          finalEx.coachingCue = `${finalEx.coachingCue || ''} ${loadRes.coachingCueAddition}`.trim();
        }

        if (loadRes.harderVariation && !finalEx.harderVariation) finalEx.harderVariation = loadRes.harderVariation;
        if (loadRes.easierVariation && !finalEx.easierVariation) finalEx.easierVariation = loadRes.easierVariation;
        if (loadRes.nextSessionRule) nextSessionRule = loadRes.nextSessionRule;
      } else if (
        (isFullGymUser && isMachineOrCableEx) ||
        (userTools.includes('barbell') && finalEx.requiredEquipment?.includes('barbell'))
      ) {
        // Ensure gym machines, cables, and barbells have resolved working loads
        const loadRes = determineExerciseLoad(finalEx, user, userTools);
        if (loadRes.workingWeightKg !== undefined) {
          finalEx.workingWeightKg = loadRes.workingWeightKg;
          finalEx.isEstimatedLoad = loadRes.isEstimatedLoad;
          finalEx.hasUserRecordedWeight = loadRes.hasUserRecordedWeight;
          finalEx.loadSource = loadRes.loadSource;
          finalEx.unfilledWeightWarning = loadRes.unfilledWeightWarning;
          finalEx.firstSetConfirmationPrompt = loadRes.firstSetConfirmationPrompt;

          if (loadRes.repsAdjustment && !finalEx.reps.includes('hold')) {
            finalEx.reps = loadRes.repsAdjustment;
          }
          if (loadRes.coachingCueAddition && !(finalEx.coachingCue || '').includes(loadRes.coachingCueAddition)) {
            finalEx.coachingCue = `${finalEx.coachingCue || ''} ${loadRes.coachingCueAddition}`.trim();
          }
          if (loadRes.harderVariation && !finalEx.harderVariation) finalEx.harderVariation = loadRes.harderVariation;
          if (loadRes.easierVariation && !finalEx.easierVariation) finalEx.easierVariation = loadRes.easierVariation;
          if (loadRes.nextSessionRule) nextSessionRule = loadRes.nextSessionRule;
        }
      } else {
        // User does not own dumbbells / non-gym load: strictly ensure no dumbbell exercise or working weight is prescribed
        if (isDbEx) {
          const sub = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
          if (sub) {
            finalEx = sub;
          }
          finalEx.workingWeightKg = undefined;
          finalEx.isEstimatedLoad = false;
          finalEx.hasUserRecordedWeight = false;
          finalEx.loadSource = 'not_applicable';
          finalEx.unfilledWeightWarning = undefined;
          finalEx.firstSetConfirmationPrompt = undefined;
        }
      }

      // (F) STRICT BODYWEIGHT GUARANTEE: Remove any lingering tools or loads
      if (isStrictBwUser) {
        if (!isExerciseEquipmentSatisfied(finalEx, userTools)) {
          const sub = findBestAlternativeExercise(finalEx, userTools, activeComplaints, sessionExerciseIds, usedCanonicalKeys);
          if (sub) {
            finalEx = sub;
          }
        }
        finalEx.workingWeightKg = undefined;
        finalEx.isEstimatedLoad = false;
        finalEx.hasUserRecordedWeight = false;
        finalEx.loadSource = 'not_applicable';
        finalEx.unfilledWeightWarning = undefined;
        finalEx.firstSetConfirmationPrompt = undefined;
      }

      // (G) DIRECT CAPABILITY REGISTRY CALIBRATION (Day 1 & Manual Registry Updates for All Exercises)
      const capMatch = resolveEffectiveCapabilityForExercise(finalEx, userDirect, effectiveCapabilities);
      if (capMatch) {
        if (capMatch.kind === 'bodyweight' && capMatch.bodyweight) {
          const bwRec = capMatch.bodyweight.record;
          const capId = capMatch.mapping.capabilityExerciseId;
          const alreadyCalibratedByPattern =
            capId === 'push_up' ||
            capId === 'pull_up' ||
            capId === 'bodyweight_squat' ||
            capId === 'plank';

          if (!alreadyCalibratedByPattern && bwRec.status === 'completed') {
            if (bwRec.durationSeconds !== undefined && bwRec.durationSeconds > 0) {
              const targetMin = Math.max(15, Math.min(60, bwRec.durationSeconds));
              const targetMax =
                bwRec.difficultyRating !== undefined && bwRec.difficultyRating <= 2
                  ? Math.min(60, targetMin + 10)
                  : Math.min(60, targetMin + 5);
              finalEx.reps = targetMin === targetMax ? `${targetMin} detik` : `${targetMin}-${targetMax} detik`;
              if (bwRec.sets && bwRec.sets >= 2 && bwRec.sets <= 5) {
                finalEx.sets = bwRec.sets;
              }
              relevantTestNote = `${capMatch.mapping.definition.name}: ${bwRec.durationSeconds} detik (${capMatch.source === 'manual_capability' ? 'Registry Terbaru' : capMatch.source === 'progressive_overload' ? 'Progressive Overload' : 'Day 1'}).`;
            } else if (bwRec.reps !== undefined && bwRec.reps > 0) {
              const minR =
                bwRec.difficultyRating !== undefined && bwRec.difficultyRating <= 2
                  ? Math.max(6, Math.round(bwRec.reps * 0.85))
                  : Math.max(4, Math.round(bwRec.reps * 0.7));
              const maxR =
                bwRec.difficultyRating !== undefined && bwRec.difficultyRating <= 2
                  ? Math.max(minR + 2, bwRec.reps + 2)
                  : Math.max(minR + 2, Math.round(bwRec.reps * 0.95));
              finalEx.reps = `${minR}-${maxR} repetisi`;
              if (bwRec.sets && bwRec.sets >= 2 && bwRec.sets <= 5) {
                finalEx.sets = bwRec.sets;
              } else if (bwRec.reps >= 20) {
                finalEx.sets = Math.max(finalEx.sets, 4);
              }
              relevantTestNote = `${capMatch.mapping.definition.name}: ${bwRec.reps} reps (${capMatch.source === 'manual_capability' ? 'Registry Terbaru' : capMatch.source === 'progressive_overload' ? 'Progressive Overload' : 'Day 1'}).`;
            }

            if (bwRec.movementVariation) {
              const varTag = `[Variasi Terkalibrasi: ${bwRec.movementVariation}]`;
              if (!finalEx.coachingCue.includes(bwRec.movementVariation)) {
                finalEx.coachingCue = `${finalEx.coachingCue || ''} ${varTag}`.trim();
              }
              whyChosenRationale = `Dikalibrasi dari data kemampuan ${capMatch.mapping.definition.name} (${bwRec.movementVariation}).`;
            }
          } else if (bwRec.movementVariation && !finalEx.coachingCue.includes(bwRec.movementVariation)) {
            finalEx.coachingCue = `${finalEx.coachingCue || ''} [Variasi Tercatat: ${bwRec.movementVariation}]`.trim();
          }
        } else if (capMatch.kind === 'resistance' && capMatch.resistance) {
          const resRec = capMatch.resistance.record;
          const srcText =
            capMatch.source === 'manual_capability'
              ? 'Registry Terbaru'
              : capMatch.source === 'progressive_overload'
              ? 'Progressive Overload'
              : 'Day 1';
          relevantTestNote = `${resRec.exerciseName}: ${resRec.weightKg} kg × ${resRec.reps} reps (${resRec.sets} set) [${srcText}].`;

          if (resRec.sets >= 2 && resRec.sets <= 5 && assessment?.preferredDuration !== '20_30_min') {
            finalEx.sets = resRec.sets;
          }

          if (
            resRec.reps > 0 &&
            !finalEx.reps.includes('detik') &&
            !finalEx.reps.includes('hold') &&
            !finalEx.reps.includes('kaki') &&
            !finalEx.reps.includes('per sisi') &&
            !(finalEx.coachingCue || '').includes('Penyesuaian Repetisi')
          ) {
            const rMin = Math.max(5, resRec.reps - 1);
            const rMax =
              resRec.difficultyRating !== undefined && resRec.difficultyRating <= 2
                ? resRec.reps + 3
                : resRec.reps + 2;
            finalEx.reps = `${rMin}-${rMax} repetisi`;
          }

          if (resRec.movementVariation && !finalEx.coachingCue.includes(resRec.movementVariation)) {
            finalEx.coachingCue = `${finalEx.coachingCue || ''} [Variasi Terkalibrasi: ${resRec.movementVariation}]`.trim();
          }
        }
      }

      // 4. CALCULATE MEASURED INTENSITY TARGET (RIR)
      const isHold = isPlankOrHold || finalEx.reps.includes('detik');
      const effectiveGoal: FitnessGoal = assessment?.goal || 'muscle_building';
      const intensity = calculateRirAndIntensityTarget(finalEx, effectiveGoal, isHold);
      finalEx.rirTarget = intensity.rirTarget;
      finalEx.intensityNote = intensity.intensityNote;

      // 5. CALCULATE PROGRESSIVE OVERLOAD AND INTENSITY-MISMATCH CORRECTION
      const preOverloadWeightKg = finalEx.workingWeightKg;
      const overload = analyzeProgressiveOverload(finalEx, user);
      finalEx.progressionStage = overload.stage;
      finalEx.progressiveOverloadSuggestion = overload.suggestion;
      if (overload.recommendedWeightKg) {
        if (userTools.includes('dumbbells') && (finalEx.equipment || '').toLowerCase().includes('dumbbell')) {
          const dbLoad = resolveDumbbellLoad(finalEx.name, overload.recommendedWeightKg, assessment, userTools);
          if (dbLoad) {
            finalEx.workingWeightKg = dbLoad.workingWeightKg;
            if (dbLoad.repsAdjustment) finalEx.reps = dbLoad.repsAdjustment;
          } else {
            finalEx.workingWeightKg = overload.recommendedWeightKg;
          }
        } else {
          finalEx.workingWeightKg = overload.recommendedWeightKg;
        }
      }

      // Handle underchallenging workout escalation
      if (overload.isUnderchallenging) {
        finalEx.isUnderchallenging = true;
        const mismatchNote = `Koreksi Intensitas pada "${finalEx.name}": ${overload.suggestion}`;
        if (!intensityMismatchFlags.includes(mismatchNote)) {
          intensityMismatchFlags.push(mismatchNote);
        }

        // If multiple consecutive workouts were too easy, escalate variation or load
        if (overload.escalationLevel === 'aggressive_escalation' && finalEx.harderVariation) {
          finalEx.coachingCue = `[Eskalasi Agresif: Sesi lalu dinilai terlalu mudah. Target variasi dinaikkan langsung ke ${finalEx.harderVariation}]. ${finalEx.coachingCue}`;
          whyChosenRationale = `Eskalasi Agresif: ${overload.consecutiveEasySessionsCount} sesi berturut-turut tercatat terlalu ringan (RIR berlebih). Resep ditingkatkan agar set berada di 1–2 RIR produktif.`;
        }
      }

      if (overload.stage === 'overload_ready' && !overload.isUnderchallenging) {
        const note = `Gerakan "${finalEx.name}": ${overload.suggestion}`;
        if (!progressiveOverloadNotes.includes(note)) {
          progressiveOverloadNotes.push(note);
        }
      }

      // Adjust sets based on duration commitment
      if (assessment?.preferredDuration === '20_30_min') {
        finalEx.sets = Math.min(finalEx.sets, 3);
      }

      // Apply Weekly Evaluation Adaptations (Requirement 4, 5, 6)
      if (weeklyEvalInsight) {
        const evalRating = weeklyEvalInsight.rating;
        const isMainCompound = finalEx.exerciseCategory === 'main_compound';
        const isDumbbellMovement =
          userTools.includes('dumbbells') && (finalEx.equipment || '').toLowerCase().includes('dumbbell');

        const snapWeight = (targetKg: number): number => {
          const clamped = Math.max(2, Math.round(targetKg * 2) / 2);
          if (isDumbbellMovement) {
            const dbRes = resolveDumbbellLoad(finalEx.name, clamped, assessment, userTools);
            if (dbRes) return dbRes.workingWeightKg;
          }
          return clamped;
        };

        // Check exercise-specific recent form logs so we never overload an exercise where form struggled
        const { logs: exLogs } = getPerformanceLogsForExercise(finalEx, user);
        const latestExLog = exLogs[0];
        const exStruggledRecently =
          latestExLog?.formQuality === 'struggling' ||
          (typeof latestExLog?.rpeRating === 'number' && latestExLog.rpeRating >= 4.5);

        if (evalRating === 1 || evalRating === 2) {
          if (exStruggledRecently) {
            finalEx.weeklyEvaluationNote = `Evaluasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): beban "${finalEx.name}" dijaga tetap karena catatan teknik sesi terakhir masih berat.`;
          } else if (finalEx.workingWeightKg && finalEx.workingWeightKg > 0) {
            const deltaKg = isMainCompound ? weeklyLoadModifierKg : weeklyAccessoryLoadModifierKg;
            const prevWeight = finalEx.workingWeightKg;
            const nextWeight = snapWeight(prevWeight + deltaKg);

            if (nextWeight > prevWeight) {
              finalEx.workingWeightKg = nextWeight;
              if (evalRating === 1 && isMainCompound && finalEx.sets < 4 && assessment?.preferredDuration !== '20_30_min') {
                finalEx.sets = finalEx.sets + 1;
                finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): beban +${Number((nextWeight - prevWeight).toFixed(1))} kg (${nextWeight} kg) & +1 set compound.`;
              } else {
                finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): beban dinaikkan menjadi ${nextWeight} kg (+${Number((nextWeight - prevWeight).toFixed(1))} kg).`;
              }
            } else {
              // Fixed dumbbell / equipment max weight reached: progress via reps (and sets on Rating 1 compound)
              const prevReps = finalEx.reps;
              finalEx.reps = adjustRepOrDurationString(finalEx.reps, weeklyRepsModifier, weeklySecondsModifier);
              if (evalRating === 1 && isMainCompound && finalEx.sets < 4 && assessment?.preferredDuration !== '20_30_min') {
                finalEx.sets = finalEx.sets + 1;
              }
              finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): batas beban alat tercapai, target ditingkatkan dari ${prevReps} menjadi ${finalEx.reps}.`;
            }
          } else {
            // Bodyweight / timed exercise: genuinely increase reps or hold duration (and +1 set for main compound on rating 1)
            const prevReps = finalEx.reps;
            const updatedReps = adjustRepOrDurationString(finalEx.reps, weeklyRepsModifier, weeklySecondsModifier);
            finalEx.reps = updatedReps;
            if (evalRating === 1 && isMainCompound && finalEx.sets < 4 && assessment?.preferredDuration !== '20_30_min') {
              finalEx.sets = finalEx.sets + 1;
              finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): target ditingkatkan ke ${finalEx.sets} set × ${updatedReps} (dari ${prevReps}).`;
            } else {
              finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): target repetisi/durasi ditingkatkan dari ${prevReps} ke ${updatedReps}.`;
            }
          }
        } else if (evalRating === 3) {
          finalEx.weeklyEvaluationNote = `Evaluasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): struktur dipertahankan dengan progressive overload normal.`;
        } else if (evalRating === 4) {
          // Stabilize load (undo aggressive speculative overload bump unless user explicitly recorded plenty in reserve)
          if (
            preOverloadWeightKg !== undefined &&
            finalEx.workingWeightKg !== undefined &&
            finalEx.workingWeightKg > preOverloadWeightKg &&
            !(latestExLog?.formQuality === 'good' && (latestExLog.rirObserved ?? 0) >= 3)
          ) {
            finalEx.workingWeightKg = preOverloadWeightKg;
          }
          if (!isMainCompound && finalEx.sets > 3) {
            finalEx.sets = 3;
          }
          finalEx.restSeconds = Math.min(120, (finalEx.restSeconds || 60) + weeklyRestModifierSeconds);
          finalEx.weeklyEvaluationNote = `Adaptasi Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): beban distabilkan & istirahat diperpanjang menjadi ${finalEx.restSeconds} detik untuk pemulihan.`;
        } else if (evalRating === 5 && isDeloadRecoveryActive) {
          if (finalEx.sets > 2) {
            finalEx.sets = finalEx.sets - 1;
          }
          if (finalEx.workingWeightKg && finalEx.workingWeightKg > 0) {
            const baseForDeload = preOverloadWeightKg ?? finalEx.workingWeightKg;
            const factor = exStruggledRecently || hasStruggleTrend ? 0.85 : 0.88;
            const deloadedKg = snapWeight(baseForDeload * factor);
            finalEx.workingWeightKg = Math.min(baseForDeload, deloadedKg);
          } else {
            finalEx.reps = adjustRepOrDurationString(finalEx.reps, weeklyRepsModifier, weeklySecondsModifier);
          }
          finalEx.restSeconds = Math.min(120, (finalEx.restSeconds || 60) + weeklyRestModifierSeconds);
          finalEx.progressionStage = 'recovery_adjusted';
          finalEx.weeklyEvaluationNote = `Deload Pemulihan Minggu ${weeklyEvalInsight.weekNumber} (${weeklyEvalInsight.ratingLabel}): volume ${finalEx.sets} set × ${finalEx.reps}${finalEx.workingWeightKg ? ` @ ${finalEx.workingWeightKg} kg` : ''}, istirahat ${finalEx.restSeconds} detik.`;
        }
      }

      if (!isSpecialRehabOrAssessmentDay && isWarmupOrMobilityExercise(finalEx)) {
        const mainReplacement = findBestAlternativeExercise(
          {
            ...finalEx,
            movementPattern: finalEx.movementPattern || 'core',
            exerciseCategory: finalEx.movementPattern === 'core' ? 'core' : 'accessory',
          },
          userTools,
          activeComplaints,
          sessionExerciseIds,
          usedCanonicalKeys
        );
        if (mainReplacement) {
          finalEx = { ...mainReplacement, sets: Math.max(3, finalEx.sets || 3) };
          whyChosenRationale = `Slot dialihkan ke latihan utama terstruktur (${finalEx.name}) agar gerakan warm-up/mobilitas tetap terpisah dari daftar latihan inti.`;
        } else {
          continue;
        }
      }

      // 6. COMPOSE DIAGNOSTIC METADATA FOR AUDIT & TRANSPARENCY
      finalEx.selectionDiagnostic = {
        userGoal: assessment?.goal || 'muscle_building',
        relevantAssessmentResult: relevantTestNote,
        selectedDifficultyOrProgression: `${finalEx.progressionTierLabel || 'Tier ' + (finalEx.progressionTier || 2)} — ${finalEx.name}`,
        availableEquipmentConsidered: userTools,
        prescribedSetsAndReps: `${finalEx.sets} set × ${finalEx.reps}`,
        targetRir: finalEx.rirTarget || '1–2 RIR',
        selectionReason: whyChosenRationale,
        progressionDetermination: nextSessionRule,
        isUnderchallenging: finalEx.isUnderchallenging,
        intensityMismatchFlag: finalEx.isUnderchallenging,
      };

      // Guarantee zero duplicate canonical movements or IDs within the same session
      let canonKey = getCanonicalExerciseKey(finalEx);
      if (usedCanonicalKeys.has(canonKey) || sessionExerciseIds.has(finalEx.id)) {
        const dedupSub = findBestAlternativeExercise(
          finalEx,
          userTools,
          activeComplaints,
          sessionExerciseIds,
          usedCanonicalKeys
        );
        if (dedupSub) {
          finalEx = { ...dedupSub, sets: finalEx.sets || dedupSub.sets };
          if (!isStrictBwUser && isExerciseEquipmentSatisfied(finalEx, userTools)) {
            const loadRes = determineExerciseLoad(finalEx, user, userTools);
            if (loadRes.workingWeightKg !== undefined) {
              finalEx.workingWeightKg = loadRes.workingWeightKg;
              finalEx.isEstimatedLoad = loadRes.isEstimatedLoad;
              finalEx.hasUserRecordedWeight = loadRes.hasUserRecordedWeight;
              finalEx.loadSource = loadRes.loadSource;
            }
          }
          finalEx.selectionDiagnostic = {
            ...finalEx.selectionDiagnostic,
            userGoal: assessment?.goal || 'muscle_building',
            relevantAssessmentResult: relevantTestNote,
            selectedDifficultyOrProgression: `${finalEx.progressionTierLabel || 'Tier ' + (finalEx.progressionTier || 2)} — ${finalEx.name}`,
            availableEquipmentConsidered: userTools,
            prescribedSetsAndReps: `${finalEx.sets} set × ${finalEx.reps}`,
            targetRir: finalEx.rirTarget || '1–2 RIR',
            selectionReason: `Diganti ke ${finalEx.name} guna menghindari duplikasi gerakan identik dalam sesi yang sama.`,
            progressionDetermination: nextSessionRule,
          };
          canonKey = getCanonicalExerciseKey(finalEx);
        }
      }

      if (!sessionExerciseIds.has(finalEx.id) && !usedCanonicalKeys.has(canonKey)) {
        finalEx = normalizeSingleMovementExercise(finalEx, originalEx.id);
        finalEx = attachCapabilityIdentity(
          {
            ...finalEx,
            canonicalId: canonKey,
          },
          false
        );
        if (!isExerciseAllowedInMenu(finalEx, { userTools })) {
          const compliantSub = findBestAlternativeExercise(
            finalEx,
            userTools,
            activeComplaints,
            sessionExerciseIds,
            usedCanonicalKeys
          );
          if (!compliantSub || !isExerciseAllowedInMenu(compliantSub, { userTools })) {
            continue;
          }
          finalEx = attachCapabilityIdentity(compliantSub, false);
          canonKey = getCanonicalExerciseKey(finalEx);
          if (sessionExerciseIds.has(finalEx.id) || usedCanonicalKeys.has(canonKey)) {
            continue;
          }
        }
        sessionExerciseIds.add(finalEx.id);
        usedCanonicalKeys.add(canonKey);
        adaptedExercises.push(finalEx);
        diagnosticsSummary.push({
          exerciseId: finalEx.id,
          exerciseName: finalEx.name,
          movementPattern: finalEx.movementPattern || 'horizontal_push',
          diagnostic: finalEx.selectionDiagnostic!,
        });
      }
    }

    // Automatically generate session-specific warm-up routine tailored to today's focus & joint conditions
    let warmupRoutine = generateWarmupRoutine(day, userTools, activeComplaints, assessment?.goal || 'muscle_building');

    // -------------------------------------------------------------
    // 4. DURATION COMPOSITION & HYPERTROPHY VOLUME CALIBRATOR
    // Adjusts exercise composition, complementary accessories, working sets, and rest intervals
    // strictly based on user preferredDuration without duplicating movements or overloading fatigue.
    // -------------------------------------------------------------
    const preferredDuration: WorkoutDuration = assessment?.preferredDuration || '30_45_min';
    const durationTargetRange =
      preferredDuration === '20_30_min'
        ? { minMinutes: 22, maxMinutes: 30 }
        : preferredDuration === '45_60_min'
        ? { minMinutes: 46, maxMinutes: 59 }
        : { minMinutes: 34, maxMinutes: 44 };

    const inferSessionFocus = (): 'push' | 'pull' | 'legs' | 'upper' | 'chest_triceps' | 'back_biceps' | 'shoulders_core' | 'full_body' => {
      const t = `${day.title} ${day.focus}`.toLowerCase();
      if (t.includes('full body')) return 'full_body';
      if (t.includes('upper')) return 'upper';
      if (t.includes('dada') && t.includes('triceps')) return 'chest_triceps';
      if (t.includes('punggung') && t.includes('biceps')) return 'back_biceps';
      if ((t.includes('bahu') || t.includes('shoulder')) && (t.includes('inti') || t.includes('core'))) return 'shoulders_core';
      if (t.includes('push')) return 'push';
      if (t.includes('pull')) return 'pull';
      if (t.includes('leg') || t.includes('kaki') || t.includes('lower')) return 'legs';
      return 'full_body';
    };

    const pickComplementaryHypertrophyAccessory = (): Exercise | null => {
      const focus = inferSessionFocus();
      const usedBiomechRoles = new Set<string>();
      let horizontalRowCount = 0;
      for (const existing of adaptedExercises) {
        const role = getBiomechRole(existing);
        if (role) {
          if (role === 'horizontal_row') {
            horizontalRowCount += 1;
          } else {
            usedBiomechRoles.add(role);
          }
        }
      }
      const candidateIdsByFocus: Record<string, string[]> = {
        push: [
          'sub-pec-deck-fly',
          'sub-cable-chest-fly',
          'sub-cable-lateral-raise',
          'sub-cable-tricep-pushdown',
          'sub-overhead-cable-tricep-ext',
          'sub-machine-shoulder-press',
          'sub-incline-db-bench-press',
          'sub-incline-barbell-press',
          'sub-skull-crusher',
          'sub-db-chest-fly-bench',
          'sub-db-floor-fly',
          'sub-db-lateral-raises',
          'sub-overhead-db-tricep-ext',
          'sub-db-tricep-kickback',
          'sub-seated-db-shoulder-press',
          'sub-floor-pike-pushup',
          'sub-forearm-plank',
          'sub-mountain-climbers',
          'sub-weighted-crunch',
          'sub-pallof-press',
          'sub-bodyweight-thruster',
        ],
        chest_triceps: [
          'sub-pec-deck-fly',
          'sub-cable-chest-fly',
          'sub-overhead-cable-tricep-ext',
          'sub-cable-tricep-pushdown',
          'sub-cable-lateral-raise',
          'sub-skull-crusher',
          'sub-db-chest-fly-bench',
          'sub-db-lateral-raises',
          'sub-overhead-db-tricep-ext',
          'sub-db-floor-fly',
          'sub-db-tricep-kickback',
          'sub-floor-pike-pushup',
          'sub-forearm-plank',
          'sub-mountain-climbers',
          'sub-weighted-crunch',
        ],
        pull: [
          'sub-chest-supported-machine-row',
          'sub-reverse-pec-deck',
          'sub-cable-rear-delt-fly',
          'sub-lat-pulldown',
          'sub-preacher-curl-machine',
          'sub-cable-bicep-curl',
          'sub-barbell-bicep-curl',
          'sub-one-arm-db-row',
          'sub-db-rear-delt-fly',
          'sub-db-hammer-curls',
          'sub-db-bicep-curl',
          'sub-db-pullover',
          'sub-band-lat-pulldown',
          'sub-hanging-knee-raise',
          'sub-pallof-press',
          'sub-forearm-plank',
          'sub-bicycle-crunches',
          'sub-straight-leg-raise',
        ],
        back_biceps: [
          'sub-chest-supported-machine-row',
          'sub-reverse-pec-deck',
          'sub-cable-rear-delt-fly',
          'sub-lat-pulldown',
          'sub-preacher-curl-machine',
          'sub-cable-bicep-curl',
          'sub-db-rear-delt-fly',
          'sub-db-pullover',
          'sub-hanging-knee-raise',
          'sub-pallof-press',
          'sub-forearm-plank',
          'sub-bicycle-crunches',
          'sub-straight-leg-raise',
        ],
        legs: [
          'sub-leg-extension',
          'sub-seated-leg-curl',
          'sub-machine-calf-raise',
          'sub-smith-squat',
          'sub-forward-bodyweight-lunge',
          'sub-db-rdl-floor',
          'sub-sliding-leg-curl',
          'sub-glute-bridge',
          'sub-single-leg-rdl',
          'sub-hanging-knee-raise',
          'sub-pallof-press',
          'sub-straight-leg-raise',
        ],
        shoulders_core: [
          'sub-cable-lateral-raise',
          'sub-reverse-pec-deck',
          'sub-cable-rear-delt-fly',
          'sub-hanging-knee-raise',
          'sub-pallof-press',
          'sub-db-lateral-raises',
          'sub-db-rear-delt-fly',
          'sub-floor-pike-pushup',
          'sub-mountain-climbers',
          'sub-bicycle-crunches',
        ],
        upper: [
          'sub-cable-chest-fly',
          'sub-pec-deck-fly',
          'sub-chest-supported-machine-row',
          'sub-reverse-pec-deck',
          'sub-cable-rear-delt-fly',
          'sub-cable-lateral-raise',
          'sub-preacher-curl-machine',
          'sub-cable-bicep-curl',
          'sub-cable-tricep-pushdown',
          'sub-overhead-cable-tricep-ext',
          'sub-skull-crusher',
          'sub-db-chest-fly-bench',
          'sub-db-floor-fly',
          'sub-db-rear-delt-fly',
          'sub-db-lateral-raises',
          'sub-db-hammer-curls',
          'sub-overhead-db-tricep-ext',
          'sub-floor-pike-pushup',
          'sub-inverted-row-horizontal',
          'sub-forearm-plank',
          'sub-mountain-climbers',
        ],
        full_body: [
          'sub-cable-lateral-raise',
          'sub-seated-leg-curl',
          'sub-leg-extension',
          'sub-cable-chest-fly',
          'sub-reverse-pec-deck',
          'sub-cable-tricep-pushdown',
          'sub-cable-bicep-curl',
          'sub-machine-calf-raise',
          'sub-db-lateral-raises',
          'sub-db-rear-delt-fly',
          'sub-forward-bodyweight-lunge',
          'sub-glute-bridge',
          'sub-db-bicep-curl',
          'sub-overhead-db-tricep-ext',
          'sub-hanging-knee-raise',
          'sub-pallof-press',
          'sub-mountain-climbers',
          'sub-weighted-crunch',
        ],
      };

      const FLOOR_AVOID_FOR_FULL_GYM = new Set([
        'sub-db-pullover',
        'sub-db-floor-fly',
        'sub-db-tricep-kickback',
        'sub-floor-pike-pushup',
        'sub-forearm-plank',
        'sub-sliding-leg-curl',
        'sub-band-lat-pulldown',
        'sub-glute-bridge',
        'sub-forward-bodyweight-lunge',
        'sub-single-leg-rdl',
        'sub-bodyweight-thruster',
        'sub-mountain-climbers',
        'sub-weighted-crunch',
        'sub-bicycle-crunches',
        'sub-straight-leg-raise',
      ]);

      const orderedIds = candidateIdsByFocus[focus] || candidateIdsByFocus.full_body;
      for (const candId of orderedIds) {
        if (isFullGymUser && FLOOR_AVOID_FOR_FULL_GYM.has(candId)) continue;
        if (userTools.includes('bench') && candId === 'sub-db-floor-fly') continue;
        const raw = findSubById(candId);
        if (!raw) continue;
        if (isWarmupOrMobilityExercise(raw)) continue;
        if (sessionExerciseIds.has(raw.id)) continue;
        const candCanon = getCanonicalExerciseKey(raw);
        if (usedCanonicalKeys.has(candCanon)) continue;
        const candBiomechRole = getBiomechRole(raw);
        if (candBiomechRole === 'horizontal_row') {
          if (horizontalRowCount >= 2) continue;
          const isMachineOrCableRow = (raw.requiredEquipment || []).some(
            (r) => r === 'gym_machine' || r === 'cable_machine'
          );
          if (isFullGymUser && horizontalRowCount >= 1 && !isMachineOrCableRow) continue;
        } else if (candBiomechRole && usedBiomechRoles.has(candBiomechRole)) {
          continue;
        }
        if (!isExerciseEquipmentSatisfied(raw, userTools)) continue;
        if (isExerciseContraindicated(raw, activeComplaints)) continue;
        // Strict bodyweight users must not get weighted movements
        if (
          isStrictBwUser &&
          (raw.requiredEquipment || []).some((req) => req !== 'bodyweight' && req !== 'mat' && req !== 'pull_up_bar')
        ) {
          continue;
        }
        // Check capability registry coverage strictly
        const capCheck = resolveCapabilityMapping({
          exerciseId: raw.id,
          exerciseName: raw.name,
          equipment: raw.equipment,
        });
        if (!capCheck) continue;

        const hydrated: Exercise = {
          ...raw,
          canonicalId: candCanon,
          sets: isDeloadRecoveryActive ? 2 : 3,
          restSeconds: preferredDuration === '45_60_min' ? Math.max(55, raw.restSeconds || 55) : raw.restSeconds || 50,
          isPersonalizedSubstitution: true,
          substitutionReason: `Tambahan aksesori hipertrofi pelengkap (${focus.replace('_', ' ')}) agar durasi & volume set sesi optimal dalam rentang ${durationTargetRange.minMinutes}–${durationTargetRange.maxMinutes} menit.`,
        };

        if (!isStrictBwUser && isExerciseEquipmentSatisfied(hydrated, userTools)) {
          const loadRes = determineExerciseLoad(hydrated, user, userTools);
          if (loadRes.workingWeightKg !== undefined) {
            hydrated.workingWeightKg = loadRes.workingWeightKg;
            hydrated.isEstimatedLoad = loadRes.isEstimatedLoad;
            hydrated.hasUserRecordedWeight = loadRes.hasUserRecordedWeight;
            hydrated.loadSource = loadRes.loadSource;
            hydrated.unfilledWeightWarning = loadRes.unfilledWeightWarning;
            hydrated.firstSetConfirmationPrompt = loadRes.firstSetConfirmationPrompt;
          }
        }

        const isTimed = hydrated.reps.includes('detik') || hydrated.reps.includes('hold');
        const intensity = calculateRirAndIntensityTarget(hydrated, assessment?.goal || 'muscle_building', isTimed);
        hydrated.rirTarget = intensity.rirTarget;
        hydrated.intensityNote = intensity.intensityNote;

        const overload = analyzeProgressiveOverload(hydrated, user);
        hydrated.progressionStage = overload.stage;
        hydrated.progressiveOverloadSuggestion = overload.suggestion;

        hydrated.selectionDiagnostic = {
          userGoal: assessment?.goal || 'muscle_building',
          relevantAssessmentResult: 'Pelengkap hipertrofi adaptif berdasarkan fokus sesi & durasi latihan.',
          selectedDifficultyOrProgression: `${hydrated.progressionTierLabel || 'Tier 3'} — ${hydrated.name}`,
          availableEquipmentConsidered: userTools,
          prescribedSetsAndReps: `${hydrated.sets} set × ${hydrated.reps}`,
          targetRir: hydrated.rirTarget || '1–2 RIR',
          selectionReason: hydrated.substitutionReason || 'Melengkapi volume kelompok otot target sesuai komitmen durasi sesi.',
          progressionDetermination:
            'Tambahkan beban +1–2 kg atau 1 repetisi setelah seluruh set mencapai target atas repetisi pada 1–2 RIR.',
        };

        const normalizedAcc = normalizeSingleMovementExercise(hydrated, hydrated.id);
        return attachCapabilityIdentity(normalizedAcc, isSpecialRehabOrAssessmentDay);
      }
      return null;
    };

    if (preferredDuration === '20_30_min') {
      // Compact efficient warmup (3 high-priority drills) + short cooldown
      if (warmupRoutine.length > 3) {
        warmupRoutine = warmupRoutine.slice(0, 3);
      }

      if (!isSpecialRehabOrAssessmentDay && adaptedExercises.length > 3) {
        // Keep main compounds first, prune lowest-priority accessory/isolation when >3 exercises
        while (adaptedExercises.length > 3) {
          const pruneIdx = adaptedExercises.findIndex((ex) => ex.exerciseCategory !== 'main_compound');
          const removeAt = pruneIdx >= 0 ? pruneIdx : adaptedExercises.length - 1;
          adaptedExercises.splice(removeAt, 1);
        }
      }

      for (const ex of adaptedExercises) {
        ex.sets = Math.min(ex.sets || 3, 3);
        const isMain = ex.exerciseCategory === 'main_compound';
        ex.restSeconds = Math.min(ex.restSeconds || 60, isMain ? 60 : 45);
        if (ex.selectionDiagnostic) {
          ex.selectionDiagnostic.prescribedSetsAndReps = `${ex.sets} set × ${ex.reps}`;
        }
      }

      let est = estimateSessionDurationMinutes(
        adaptedExercises,
        warmupRoutine,
        undefined,
        2,
        '20_30_min',
        isFullGymUser
      );

      // Trim sets cautiously if still slightly over 30m
      while (est.estimatedMinutes > durationTargetRange.maxMinutes && adaptedExercises.some((e) => (e.sets || 3) > 2)) {
        const trimTarget =
          [...adaptedExercises].reverse().find((e) => e.exerciseCategory !== 'main_compound' && (e.sets || 3) > 2) ||
          [...adaptedExercises].reverse().find((e) => (e.sets || 3) > 2);
        if (!trimTarget) break;
        trimTarget.sets = (trimTarget.sets || 3) - 1;
        if (trimTarget.selectionDiagnostic) {
          trimTarget.selectionDiagnostic.prescribedSetsAndReps = `${trimTarget.sets} set × ${trimTarget.reps}`;
        }
        est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 2, '20_30_min', isFullGymUser);
      }

      // If unusually brief (<22m), add a working set back to main compound
      if (est.estimatedMinutes < durationTargetRange.minMinutes && !isDeloadRecoveryActive && !isHeavyStabilizationActive && adaptedExercises.length > 0) {
        const mainEx = adaptedExercises.find((e) => e.exerciseCategory === 'main_compound') || adaptedExercises[0];
        if ((mainEx.sets || 3) < 3) {
          mainEx.sets = 3;
          if (mainEx.selectionDiagnostic) {
            mainEx.selectionDiagnostic.prescribedSetsAndReps = `${mainEx.sets} set × ${mainEx.reps}`;
          }
        }
      }
    } else if (preferredDuration === '45_60_min') {
      // Fuller hypertrophy session: elevate main compounds to 4 sets (unless deload/heavy stabilization active) & add 1-2 thoughtful complementary accessories
      if (!isDeloadRecoveryActive && !isHeavyStabilizationActive && !isSpecialRehabOrAssessmentDay) {
        for (const ex of adaptedExercises) {
          const isMain = ex.exerciseCategory === 'main_compound';
          if (isMain && (ex.sets || 3) < 4) {
            ex.sets = 4;
          }
          ex.restSeconds = isMain
            ? Math.max(ex.restSeconds || 75, 75)
            : Math.max(ex.restSeconds || 55, 55);
          if (ex.selectionDiagnostic) {
            ex.selectionDiagnostic.prescribedSetsAndReps = `${ex.sets} set × ${ex.reps}`;
          }
        }
      }

      let est = estimateSessionDurationMinutes(
        adaptedExercises,
        warmupRoutine,
        undefined,
        4,
        '45_60_min',
        isFullGymUser
      );

      // Add complementary hypertrophy accessories until within 46-59m (max 6 exercises)
      while (
        !isSpecialRehabOrAssessmentDay &&
        !isDeloadRecoveryActive &&
        !isHeavyStabilizationActive &&
        est.estimatedMinutes < durationTargetRange.minMinutes &&
        adaptedExercises.length < 6
      ) {
        const accessory = pickComplementaryHypertrophyAccessory();
        if (!accessory) break;
        const accCanon = accessory.canonicalId || getCanonicalExerciseKey(accessory);
        sessionExerciseIds.add(accessory.id);
        usedCanonicalKeys.add(accCanon);
        adaptedExercises.push(accessory);
        if (accessory.selectionDiagnostic) {
          diagnosticsSummary.push({
            exerciseId: accessory.id,
            exerciseName: accessory.name,
            movementPattern: accessory.movementPattern || 'isolation',
            diagnostic: accessory.selectionDiagnostic,
          });
        }
        est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 4, '45_60_min', isFullGymUser);
      }

      // Fine-tune sets/rest gently if still just below 46m or above 59m
      if (!isSpecialRehabOrAssessmentDay && !isDeloadRecoveryActive && !isHeavyStabilizationActive) {
        for (const ex of adaptedExercises) {
          if (est.estimatedMinutes >= durationTargetRange.minMinutes) break;
          if ((ex.sets || 3) < 4) {
            ex.sets = 4;
            ex.restSeconds = Math.max(ex.restSeconds || 60, 60);
            if (ex.selectionDiagnostic) {
              ex.selectionDiagnostic.prescribedSetsAndReps = `${ex.sets} set × ${ex.reps}`;
            }
            est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 4, '45_60_min', isFullGymUser);
          }
        }
        while (est.estimatedMinutes < durationTargetRange.minMinutes) {
          const restCandidate = adaptedExercises.find((e) => (e.restSeconds || 60) < 90);
          if (!restCandidate) break;
          restCandidate.restSeconds = Math.min(90, (restCandidate.restSeconds || 60) + 15);
          est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 4, '45_60_min', isFullGymUser);
        }
      }

      while (est.estimatedMinutes > durationTargetRange.maxMinutes && !isDeloadRecoveryActive && !isHeavyStabilizationActive) {
        const longRestEx = [...adaptedExercises].reverse().find((e) => (e.restSeconds || 60) > 60);
        if (longRestEx) {
          longRestEx.restSeconds = Math.max(60, (longRestEx.restSeconds || 75) - 15);
        } else {
          const highSetAcc = [...adaptedExercises].reverse().find((e) => e.exerciseCategory !== 'main_compound' && (e.sets || 3) > 3);
          if (highSetAcc) {
            highSetAcc.sets = 3;
            if (highSetAcc.selectionDiagnostic) {
              highSetAcc.selectionDiagnostic.prescribedSetsAndReps = `${highSetAcc.sets} set × ${highSetAcc.reps}`;
            }
          } else if (adaptedExercises.length > 4) {
            adaptedExercises.pop();
          } else {
            break;
          }
        }
        est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 4, '45_60_min', isFullGymUser);
      }
    } else {
      // Standard 30_45_min (target 34-44 min)
      let est = estimateSessionDurationMinutes(
        adaptedExercises,
        warmupRoutine,
        undefined,
        3,
        '30_45_min',
        isFullGymUser
      );

      // If a 3-exercise template runs too short (<34m), add 1 focused complementary accessory or elevate compound set
      if (!isSpecialRehabOrAssessmentDay && !isDeloadRecoveryActive && !isHeavyStabilizationActive && est.estimatedMinutes < durationTargetRange.minMinutes) {
        if (adaptedExercises.length < 4) {
          const accessory = pickComplementaryHypertrophyAccessory();
          if (accessory) {
            const accCanon = accessory.canonicalId || getCanonicalExerciseKey(accessory);
            sessionExerciseIds.add(accessory.id);
            usedCanonicalKeys.add(accCanon);
            adaptedExercises.push(accessory);
            est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 3, '30_45_min', isFullGymUser);
          }
        }
        if (est.estimatedMinutes < durationTargetRange.minMinutes) {
          for (const ex of adaptedExercises) {
            if (est.estimatedMinutes >= durationTargetRange.minMinutes) break;
            if ((ex.sets || 3) < 4) {
              ex.sets = 4;
              if (ex.selectionDiagnostic) {
                ex.selectionDiagnostic.prescribedSetsAndReps = `${ex.sets} set × ${ex.reps}`;
              }
              est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 3, '30_45_min', isFullGymUser);
            }
          }
        }
      }

      while (est.estimatedMinutes > durationTargetRange.maxMinutes) {
        const highRestEx = [...adaptedExercises].reverse().find((e) => (e.restSeconds || 60) > 60);
        if (highRestEx) {
          highRestEx.restSeconds = Math.max(45, (highRestEx.restSeconds || 60) - 15);
        } else {
          const trimEx = [...adaptedExercises].reverse().find((e) => e.exerciseCategory !== 'main_compound' && (e.sets || 3) > 2);
          if (!trimEx) break;
          trimEx.sets = (trimEx.sets || 3) - 1;
          if (trimEx.selectionDiagnostic) {
            trimEx.selectionDiagnostic.prescribedSetsAndReps = `${trimEx.sets} set × ${trimEx.reps}`;
          }
        }
        est = estimateSessionDurationMinutes(adaptedExercises, warmupRoutine, undefined, 3, '30_45_min', isFullGymUser);
      }
    }

    // -------------------------------------------------------------
    // 5. ACTIVE PHYSICAL GOAL CALIBRATION (Volume, RIR, Rest, Progression Guidance)
    // Aligns session demands with Bulking / Lean Gain / Cutting / Body Recomposition
    // while strictly honoring duration window, joint safety, and weekly evaluation rules.
    // -------------------------------------------------------------
    if (!isSpecialRehabOrAssessmentDay && !isDeloadRecoveryActive && !isHeavyStabilizationActive) {
      const prefDur: WorkoutDuration = assessment?.preferredDuration || '30_45_min';
      for (const ex of adaptedExercises) {
        const isMain = ex.exerciseCategory === 'main_compound';
        const isHoldEx = ex.reps.includes('detik') || ex.reps.includes('hold');

        if (activePhysicalGoal === 'cutting') {
          // Prioritize strength & muscle retention without junk fatigue volume in deficit
          if (!isMain && (ex.sets || 3) > 3 && prefDur !== '45_60_min') {
            ex.sets = 3;
          }
          if (!isHoldEx && isMain) {
            ex.rirTarget = '1–2 RIR';
            ex.intensityNote =
              userLang === 'en'
                ? 'Cutting Retention (1–2 RIR): Keep mechanical tension heavy and clean to protect lean mass while in a calorie deficit.'
                : 'Retensi Otot Fase Cutting (1–2 RIR): Pertahankan beban & teknik bersih untuk melindungi massa otot saat defisit kalori tanpa kelelahan berlebih.';
          }
        } else if (activePhysicalGoal === 'bulking') {
          // Productive hypertrophy stimulus backed by calorie surplus recovery
          if (isMain && prefDur !== '20_30_min' && (ex.sets || 3) < 4) {
            ex.sets = 4;
          }
          if (isMain) {
            ex.restSeconds = Math.max(ex.restSeconds || 75, prefDur === '20_30_min' ? 60 : 75);
          }
          if (!isHoldEx) {
            ex.rirTarget = isMain ? '1–2 RIR' : '0–1 RIR';
            ex.intensityNote =
              userLang === 'en'
                ? 'Bulking Hypertrophy Focus: Leverage surplus energy to drive controlled progressive overload and full range of motion.'
                : 'Fokus Hipertrofi Bulking: Manfaatkan energi surplus kalori untuk mendorong progressive overload terkontrol dan rentang gerak penuh.';
          }
        } else if (activePhysicalGoal === 'lean_gain') {
          if (!isHoldEx) {
            ex.rirTarget = isMain ? '1–2 RIR' : '0–1 RIR';
            ex.intensityNote =
              userLang === 'en'
                ? 'Lean Gain Quality Focus: Build clean muscle via disciplined tempo and gradual load/rep progression.'
                : 'Fokus Lean Gain: Bangun otot bersih dengan tempo rapi serta progres beban/repetisi terukur tanpa junk volume.';
          }
        } else {
          // body_recomposition
          if (!isHoldEx) {
            ex.rirTarget = '1–2 RIR';
            ex.intensityNote =
              userLang === 'en'
                ? 'Recomposition Stimulus (1–2 RIR): Maintain high movement quality across all muscle patterns to improve muscle-to-fat ratio.'
                : 'Stimulus Rekomposisi (1–2 RIR): Jaga kualitas gerakan menyeluruh untuk memicu pertumbuhan otot sekaligus memperbaiki komposisi tubuh.';
          }
        }

        if (ex.selectionDiagnostic) {
          ex.selectionDiagnostic.prescribedSetsAndReps = `${ex.sets} set × ${ex.reps}`;
          if (ex.rirTarget) ex.selectionDiagnostic.targetRir = ex.rirTarget;
        }
      }
    }

    if (!isSpecialRehabOrAssessmentDay && adaptedExercises.length > 1) {
      const getHypertrophyOrderRank = (ex: Exercise): number => {
        const lower = (ex.name || '').toLowerCase();
        const grp = (ex.targetMuscleGroup || '').toLowerCase();
        if (ex.movementPattern === 'core' || ex.exerciseCategory === 'core') return 3;
        if (lower.includes('calf') || lower.includes('betis') || grp.includes('betis')) return 2;
        if (ex.exerciseCategory === 'main_compound') return 0;
        return 1;
      };
      const indexed = adaptedExercises.map((ex, idx) => ({ ex, idx, rank: getHypertrophyOrderRank(ex) }));
      indexed.sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx));
      adaptedExercises.splice(0, adaptedExercises.length, ...indexed.map((item) => item.ex));
    }

    const effectiveCooldownMinutes =
      preferredDuration === '20_30_min' ? 2 : preferredDuration === '45_60_min' ? 4 : 3;
    const computedWarmupMinutes =
      preferredDuration === '20_30_min'
        ? Math.max(3, Math.round((warmupRoutine.length * 50) / 60))
        : Math.max(day.warmupMinutes || 5, Math.ceil((warmupRoutine.length * 50) / 60));

    const finalDurationEstimate = estimateSessionDurationMinutes(
      adaptedExercises,
      warmupRoutine,
      computedWarmupMinutes,
      effectiveCooldownMinutes,
      preferredDuration,
      isFullGymUser
    );

    // Determine pullUpExclusionRationale if user has pull-up bar access
    let pullUpExclusionRationale: string | undefined = undefined;
    if (userTools.includes('pull_up_bar')) {
      const hasPullUpInDay = adaptedExercises.some(
        (e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')
      );
      if (!hasPullUpInDay) {
        if (day.isRestDay) {
          pullUpExclusionRationale =
            'Hari Istirahat Aktif & Pemulihan: Latihan pull-up tidak dijadwalkan hari ini guna memberi waktu regenerasi serat otot latissimus dorsi, rhomboid, dan biceps brachii sebelum stimulasi berikutnya.';
        } else if (
          day.focus.toLowerCase().includes('push') ||
          day.focus.toLowerCase().includes('dada') ||
          day.title.toLowerCase().includes('push')
        ) {
          pullUpExclusionRationale =
            'Fokus Sesi Hari Ini: Sesi ini didedikasikan secara ketat untuk pola Dorong (Push & Dada/Triceps). Latihan Pull-Up di Palang dijadwalkan pada Hari Tarikan khusus guna rotasi pemulihan otot punggung optimal tanpa benturan kelelahan sistemik.';
        } else if (
          day.focus.toLowerCase().includes('kaki') ||
          day.focus.toLowerCase().includes('leg') ||
          day.title.toLowerCase().includes('lower')
        ) {
          pullUpExclusionRationale =
            'Fokus Sesi Hari Ini: Sesi ini mengisolasi tubuh bagian bawah (Legs / Paha & Glutes). Pull-up di palang dialokasikan pada sesi tubuh bagian atas / hari tarikan.';
        } else {
          pullUpExclusionRationale = `Rotasi Split Sesi: Hari ini difokuskan pada ${day.focus}. Pull-Up Bar Anda aktif dan latihan pull-up dikalibrasi pada sesi tarikan mingguan.`;
        }
      }
    }

    return {
      ...day,
      warmupMinutes: computedWarmupMinutes,
      cooldownMinutes: effectiveCooldownMinutes,
      warmupRoutine,
      exercises: adaptedExercises,
      estimatedMinutes: finalDurationEstimate.estimatedMinutes,
      durationTargetRange,
      estimatedDurationBreakdown: finalDurationEstimate.breakdown,
      pullUpExclusionRationale,
    };
  });

  // Summary calibration text
  if (!latestAssessment) {
    assessmentCalibrations.push(
      'Fitness Assessment Day 1 belum diukur. Gerakan saat ini berjalan dengan titik awal konservatif yang aman. Selesaikan Day 1 untuk mengaktifkan kalibrasi beban dan repetisi personal otomatis.'
    );
  } else {
    if (pushTest && pushTest.status === 'completed') {
      assessmentCalibrations.push(
        `Dorong Tubuh Atas: Terkalibrasi hasil tes Push-up 60 detik (${pushTest.reps || 0} reps bersih, RPE ${pushTest.difficultyRating || 3}/5).`
      );
    }
    if (plankTest && plankTest.status === 'completed') {
      assessmentCalibrations.push(
        `Daya Tahan Inti: Terkalibrasi durasi Plank (${plankTest.durationSeconds || 0} detik${plankTest.durationSeconds === 60 ? ' - target maksimal 60s tercapai' : ''}).`
      );
    }
    if (squatTest && squatTest.status === 'completed') {
      assessmentCalibrations.push(
        `Kekuatan Kaki: Terkalibrasi tes Bodyweight Squat 60 detik (${squatTest.reps || 0} reps bersih).`
      );
    }
    if (pullTest && pullTest.status === 'completed') {
      assessmentCalibrations.push(
        `Tarik Vertikal: Terkalibrasi tes Pull-up 60 detik (${pullTest.reps || 0} reps bersih).`
      );
      if (userTools.includes('pull_up_bar')) {
        assessmentCalibrations.push(
          `Alat & Rotasi Pemulihan: Pull-up Bar terverifikasi (${pullTest.reps || 0} reps terukur). Latihan Pull-up diprogramkan secara spesifik pada Hari Tarikan (Pull Day) untuk rotasi stimulus dan pemulihan optimal otot lats/biceps di antara sesi latihan mingguan.`
        );
      }
    }
    if (dumbbellRecords.length > 0) {
      assessmentCalibrations.push(
        `Beban Kerja Dumbbell: Disinkronkan dengan riwayat ${dumbbellRecords.length} gerakan terbiasa Anda.`
      );
    }
  }

  // Apply user's customized training vs rest day indices if configured (e.g. Days [1, 3, 5] out of 1..7)
  let finalSchedule = adaptedSchedule;
  const customIndices = user?.customWorkoutSchedule?.trainingDayIndices;
  if (
    Array.isArray(customIndices) &&
    customIndices.length >= 2 &&
    customIndices.length <= 6 &&
    adaptedSchedule.length === 7
  ) {
    const validTargetSet = new Set(
      customIndices.filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 7)
    );
    if (validTargetSet.size >= 2) {
      const trainingTemplates = adaptedSchedule.filter((d) => !d.isRestDay);
      const restTemplate = adaptedSchedule.find((d) => d.isRestDay);
      if (trainingTemplates.length > 0) {
        let trainIdx = 0;
        finalSchedule = Array.from({ length: 7 }, (_, i) => {
          const dayNum = i + 1;
          const isChosenTrainingDay = validTargetSet.has(dayNum);
          if (isChosenTrainingDay) {
            const srcDay = trainingTemplates[trainIdx % trainingTemplates.length];
            trainIdx += 1;
            const strippedTitle = srcDay.title.replace(/^Hari\s+\d+\s*[-–:]\s*/i, '');
            return {
              ...srcDay,
              dayNumber: dayNum,
              isRestDay: false,
              title: `Hari ${dayNum} - ${strippedTitle}`,
            };
          }
          return {
            ...(restTemplate || {
              dayNumber: dayNum,
              title: `Hari ${dayNum} - Pemulihan Aktif & Istirahat`,
              focus: 'Pemulihan Otot & Regenerasi Sistem Saraf',
              isRestDay: true,
              warmupMinutes: 5,
              cooldownMinutes: 5,
              exercises: [],
            }),
            dayNumber: dayNum,
            isRestDay: true,
            title: `Hari ${dayNum} - Pemulihan Aktif & Istirahat`,
          };
        });
      }
    }
  }

  const trainingDurations = finalSchedule
    .filter((d) => !d.isRestDay && typeof d.estimatedMinutes === 'number' && d.estimatedMinutes > 0)
    .map((d) => d.estimatedMinutes as number);
  const dynamicRecommendedDuration =
    trainingDurations.length > 0
      ? Math.min(...trainingDurations) === Math.max(...trainingDurations)
        ? `~${trainingDurations[0]} Menit`
        : `${Math.min(...trainingDurations)}–${Math.max(...trainingDurations)} Menit`
      : baseProgram.recommendedDuration;

  const rawAdaptedProgram: WorkoutProgram = {
    ...baseProgram,
    recommendedDaysPerWeek: finalSchedule.filter((d) => !d.isRestDay).length || baseProgram.recommendedDaysPerWeek,
    recommendedDuration: dynamicRecommendedDuration,
    schedule: finalSchedule,
  };
  const adaptedProgram = sanitizeWorkoutProgramToCapabilities(rawAdaptedProgram, user);
  const activeGoalDef = PHYSICAL_GOAL_DEFINITIONS[activePhysicalGoal];

  return {
    adaptedProgram,
    insights: {
      equipmentAdaptations,
      complaintAdaptations,
      assessmentCalibrations,
      safetyWarnings,
      movementProficiencies,
      progressiveOverloadNotes,
      intensityMismatchFlags,
      weeklyEvaluationAdaptation: weeklyEvalInsight,
      physicalGoalAdaptation: {
        activeGoal: activePhysicalGoal,
        title: userLang === 'en' ? activeGoalDef.titleEn : activeGoalDef.titleId,
        trainingFocus: userLang === 'en' ? activeGoalDef.trainingFocusEn : activeGoalDef.trainingFocusId,
        overloadStyle: userLang === 'en' ? activeGoalDef.overloadStyleEn : activeGoalDef.overloadStyleId,
        volumeGuidance:
          activePhysicalGoal === 'cutting'
            ? userLang === 'en'
              ? 'Efficient set volume (1–2 RIR) to retain strength and prevent recovery debt in a deficit.'
              : 'Volume set efisien (1–2 RIR) untuk menjaga kekuatan dan mencegah kelelahan saat defisit.'
            : activePhysicalGoal === 'bulking'
            ? userLang === 'en'
              ? 'Full progressive hypertrophy volume backed by calorie surplus recovery.'
              : 'Volume hipertrofi penuh terkalibrasi surplus kalori untuk progres beban optimal.'
            : activePhysicalGoal === 'lean_gain'
            ? userLang === 'en'
              ? 'Clean hypertrophy balance targeting progressive reps/loads without excessive fatigue.'
              : 'Keseimbangan hipertrofi bersih dengan progres repetisi/beban bertahap.'
            : userLang === 'en'
            ? 'Recomposition-balanced stimulus maintaining strong movement quality.'
            : 'Stimulus rekomposisi seimbang untuk memicu otot dan memperbaiki komposisi tubuh.',
      },
      diagnosticsSummary,
    },
  };
}

// -------------------------------------------------------------
// GET ALTERNATIVE EXERCISES FOR A SPECIFIC EXERCISE (In-Workout Swap)
// -------------------------------------------------------------
export function getAlternativeExercises(exercise: Exercise, user: UserProfile): Exercise[] {
  const userTools = getUserEquippedTools(user.assessment, user);
  const activeComplaints: BodyComplaintLocation[] = [];
  if (user.assessment?.complaints && !user.assessment.hasNoComplaints) {
    user.assessment.complaints.forEach((c) => activeComplaints.push(c.location));
  }

  const pattern = exercise.movementPattern || 'horizontal_push';
  const pool = [...(SUBSTITUTION_EXERCISES[pattern] || SUBSTITUTION_EXERCISES['horizontal_push'])];
  const origCanonKey = getCanonicalExerciseKey(exercise);

  pool.sort(
    (a, b) => scoreAlternativeCandidate(b, exercise, userTools) - scoreAlternativeCandidate(a, exercise, userTools)
  );

  const results: Exercise[] = [];
  const seenCanon = new Set<string>([origCanonKey]);
  for (const item of pool) {
    if (!isExerciseAllowedInMenu(item, { userTools })) continue;
    if (item.id === exercise.id) continue;
    const itemCanon = getCanonicalExerciseKey(item);
    if (seenCanon.has(itemCanon)) continue;
    if (!isExerciseContraindicated(item, activeComplaints)) {
      seenCanon.add(itemCanon);
      results.push(item);
    }
  }

  // Also offer safe isolation / core alternative if pool is small
  if (results.length < 2) {
    const fallbackPool = [
      ...(SUBSTITUTION_EXERCISES['isolation'] || []),
      ...(SUBSTITUTION_EXERCISES['core'] || []),
    ].sort(
      (a, b) => scoreAlternativeCandidate(b, exercise, userTools) - scoreAlternativeCandidate(a, exercise, userTools)
    );
    for (const item of fallbackPool) {
      if (!isExerciseAllowedInMenu(item, { userTools })) continue;
      const itemCanon = getCanonicalExerciseKey(item);
      if (
        item.id !== exercise.id &&
        !seenCanon.has(itemCanon) &&
        !isExerciseContraindicated(item, activeComplaints)
      ) {
        seenCanon.add(itemCanon);
        results.push(item);
      }
    }
  }

  return results.slice(0, 3).map((item) => {
    let normalized = { ...item };
    if (normalized.name.toLowerCase().includes('hanging leg / knee raise')) {
      normalized.name = 'Hanging Leg Raise di Palang (Anti-Ekstensi Lumbar)';
    }
    return attachCapabilityIdentity(normalized);
  });
}

// -------------------------------------------------------------
// AI SPLIT RECOMMENDATION ENGINE
// Calibrates split based on training days, duration, experience, and recovery
// -------------------------------------------------------------
export function determineAiRecommendedSplit(
  assessment: UserAssessment,
  lang: string = 'id'
): { recommendedSplit: WorkoutSplitType; rationale: string; programId: string } {
  const isEn = lang === 'en';
  const days = assessment.daysPerWeek || 3;
  const isBeginner = assessment.level === 'beginner' || assessment.trainingExperience === 'beginner_under_6m';
  const hasSevereJointComplaint = assessment.complaints?.some((c) => c.severityLevel === 'berat');

  let recommendedSplit: WorkoutSplitType = 'full_body';
  let programId = 'split_full_body';
  let rationale = '';

  if (days <= 2) {
    recommendedSplit = 'full_body';
    programId = 'split_full_body';
    rationale = isEn
      ? 'With 2 days/week, Full Body ensures every major muscle group receives stimulation with optimal training density and ample recovery.'
      : 'Dengan komitmen 2 hari per minggu, Full Body memastikan setiap kelompok otot utama terstimulasi secara merata tanpa volume berlebih dalam satu sesi.';
  } else if (days === 3) {
    if (isBeginner || hasSevereJointComplaint) {
      recommendedSplit = 'full_body';
      programId = 'split_full_body';
      rationale = isEn
        ? '3-day Full Body split (alternate days) provides the ideal stimulus frequency and 48-hour recovery window to master movement patterns.'
        : 'Jadwal 3 hari/minggu dengan pola Full Body selang-seling (Senin/Rabu/Jumat) memberikan frekuensi stimulasi ideal dan jendela pemulihan 48 jam untuk pemula.';
    } else {
      recommendedSplit = 'ppl';
      programId = 'split_ppl';
      rationale = isEn
        ? 'Push/Pull/Legs (PPL) on a 3-day schedule gives dedicated session focus for pressing, pulling, and lower body with zero interference between workouts.'
        : 'Rotasi Push/Pull/Legs (PPL) 3 hari memberikan fokus volume intensif per kelompok otot (dorong, tarik, kaki) tanpa kelelahan bertumpuk antar sesi latihan.';
    }
  } else if (days === 4) {
    recommendedSplit = 'upper_lower';
    programId = 'split_upper_lower';
    rationale = isEn
      ? 'Upper/Lower 4-day split is the gold standard for hypertrophy: 2 upper and 2 lower sessions hitting each muscle twice weekly with 48–72h recovery.'
      : 'Split Upper/Lower 4 hari adalah standar emas hipertrofi: 2 sesi tubuh atas dan 2 sesi tubuh bawah melatih setiap otot 2x seminggu dengan waktu pemulihan optimal 48–72 jam.';
  } else if (days === 5) {
    if (isBeginner) {
      recommendedSplit = 'upper_lower';
      programId = 'split_upper_lower';
      rationale = isEn
        ? 'For 5 days commitment, an adapted Upper/Lower split allows sustainable volume distribution while protecting joint recovery.'
        : 'Untuk jadwal 5 hari pada tingkat pemula/menengah, Upper/Lower terstruktur mendistribusikan volume latihan dengan aman tanpa risiko kelelahan berlebih.';
    } else {
      recommendedSplit = 'body_part';
      programId = 'split_body_part';
      rationale = isEn
        ? 'Body Part Split 5 days allows maximum per-muscle volume and mind-muscle isolation (Chest, Back, Shoulders, Legs) with 1 week recovery per body part.'
        : 'Body Part Split 5 hari memberikan isolasi mendalam dan volume set terfokus per kelompok otot (Dada, Punggung, Bahu, Kaki) dengan pemulihan penuh 1 minggu antar otot yang sama.';
    }
  } else {
    // 6 days
    recommendedSplit = 'ppl';
    programId = 'split_ppl';
    rationale = isEn
      ? 'Push/Pull/Legs 6 days provides dedicated two-cycle frequency for high training volume, advanced capacity, and synergistic recovery.'
      : 'Rotasi Push/Pull/Legs (PPL) frekuensi tinggi memberikan stimulasi dua siklus per minggu yang sinergis bagi pembentukan massa otot tingkat lanjut.';
  }

  return { recommendedSplit, rationale, programId };
}

// -------------------------------------------------------------
// AI MUSCLE GROWTH STRATEGY RECOMMENDATION ENGINE
// Multi-factor evaluation: Experience, consistency, weight intention,
// body composition, schedule volume, and joint safety (NOT just BMI!)
// -------------------------------------------------------------
export function determineMuscleGrowthStrategy(
  assessment: UserAssessment,
  lang: string = 'id',
  forceStrategy?: MuscleGrowthStrategy,
  userProfileContext?: Partial<UserProfile> | Partial<UserAssessment>
): MuscleStrategyRecommendation {
  const isEn = lang === 'en';
  const sourceContext = userProfileContext || assessment;
  const weightKg = assessment.weightKg;
  const targetWeightKg = assessment.targetWeightKg ?? weightKg;
  const weightDelta =
    typeof weightKg === 'number' && typeof targetWeightKg === 'number'
      ? Number((targetWeightKg - weightKg).toFixed(1))
      : 0;
  const trainingExp = assessment.trainingExperience || 'beginner_under_6m';
  const consistency = assessment.recentConsistency || 'moderate_2_3';
  const days =
    typeof assessment.daysPerWeek === 'number' && Number.isFinite(assessment.daysPerWeek)
      ? Math.max(0, Math.min(7, Math.round(assessment.daysPerWeek)))
      : 3;
  const hasJointComplaints = Boolean(assessment.complaints && assessment.complaints.length > 0 && !assessment.hasNoComplaints);

  const aiEval = evaluateAiRecommendedPhysicalGoal(sourceContext, lang);
  const strategy: MuscleGrowthStrategy = forceStrategy ? normalizePhysicalGoal(forceStrategy) : aiEval.recommendedGoal;

  // Unified nutrition computation via single source of truth (computeUserNutritionTargets)
  const unifiedNutrition = computeUserNutritionTargets(sourceContext, strategy, lang);
  const tdeeRes = unifiedNutrition.tdee;
  const macroTargets = unifiedNutrition.targets;
  const safetyGuard = unifiedNutrition.safetyGuard;

  if (safetyGuard.isCalculationPaused || macroTargets.isPaused) {
    return {
      strategy,
      strategyTitle: strategy === 'cutting' ? 'Cutting' : strategy === 'bulking' ? 'Bulking' : strategy === 'lean_gain' ? 'Lean Gain' : 'Body Recomposition',
      badge: isEn ? 'Safety Guard: Confirmation Needed' : 'Safety Guard: Perlu Konfirmasi Data',
      reason: safetyGuard.pauseReason || (isEn ? 'Complete valid biometrics before estimating calorie targets.' : 'Lengkapi data biometrik yang valid sebelum menghitung target kalori.'),
      timeframeEstimate: isEn ? 'Awaiting confirmed profile metrics' : 'Menunggu konfirmasi data biometrik',
      nutritionAdvice: safetyGuard.pauseReason || (isEn ? 'Automatic nutrition calculation paused.' : 'Perhitungan nutrisi otomatis dihentikan sementara.'),
      caloricDelta: isEn ? 'Paused until profile confirmed' : 'Ditahan hingga data valid dikonfirmasi',
      proteinTarget: isEn ? 'Pending valid body weight' : 'Menunggu data berat badan valid',
      confidence: 'provisional',
      isProvisional: true,
      provisionalReason: safetyGuard.pauseReason,
    };
  }

  const deltaLabel =
    macroTargets.caloricDelta > 0
      ? `+${macroTargets.caloricDelta}`
      : `${macroTargets.caloricDelta}`;

  if (strategy === 'body_recomposition') {
    const caloricDelta = isEn
      ? `Maintenance (${deltaLabel} kcal/day · ~${macroTargets.dailyCalories} kcal)`
      : `Kalori Pemeliharaan (Maintenance ${deltaLabel} kkal/hari · ~${macroTargets.dailyCalories} kkal)`;
    const proteinTarget = isEn
      ? `${macroTargets.proteinGrams} g/day (~${macroTargets.proteinPerKg} g/kg · range 1.8–2.2 g/kg)`
      : `${macroTargets.proteinGrams} g/hari (~${macroTargets.proteinPerKg} g/kg · rentang 1.8–2.2 g/kg)`;
    const timeframeEstimate = isEn
      ? '12 – 16 weeks for measurable initial recomp phase (~0.5–0.8 kg clean muscle/month)'
      : '12 – 16 minggu untuk siklus awal rekomposisi terukur (~0.5–0.8 kg otot bersih/bulan)';

    const reason = isEn
      ? `Based on your multi-factor audit (training background: ${formatExpLabel(trainingExp, true)}, target weight delta: ${weightDelta > 0 ? `+${weightDelta} kg` : `${weightDelta} kg`}, schedule: ${days} days/week${hasJointComplaints ? ', with calibrated joint protection' : ''}), Body Recomposition is optimal.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`
      : `Berdasarkan audit multi-faktor Anda (pengalaman latihan: ${formatExpLabel(trainingExp, false)}, target berat: ${weightDelta > 0 ? `+${weightDelta} kg` : `${weightDelta} kg`}, komitmen: ${days} hari/minggu${hasJointComplaints ? ', dengan proteksi sendi terkalibrasi' : ''}), Body Recomposition adalah jendela biologis paling tepat.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`;

    const nutritionAdvice = isEn
      ? `Target calories: ~${macroTargets.dailyCalories} kcal/day (TDEE ${tdeeRes.estimatedTdee} kcal, delta ${deltaLabel}). Prioritize ~${macroTargets.proteinGrams}g protein across 3–4 meals and ${(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L water daily.`
      : `Target kalori: ~${macroTargets.dailyCalories} kkal/hari (TDEE ${tdeeRes.estimatedTdee} kkal, penyesuaian ${deltaLabel}). Prioritaskan ~${macroTargets.proteinGrams}g protein terbagi dalam 3–4 makan dan hidrasi ${(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L air/hari.`;

    return {
      strategy: 'body_recomposition',
      strategyTitle: 'Body Recomposition',
      badge: isEn ? 'AI Recomp Recommendation' : 'Rekomendasi AI: Rekomposisi',
      reason,
      timeframeEstimate,
      nutritionAdvice,
      caloricDelta,
      proteinTarget,
      confidence: aiEval.confidence,
      isProvisional: aiEval.isProvisional,
      provisionalReason: aiEval.provisionalReason,
    };
  }

  if (strategy === 'cutting') {
    const caloricDelta = isEn
      ? `Measured Deficit (${deltaLabel} kcal/day · ~${macroTargets.dailyCalories} kcal)`
      : `Defisit Terukur (${deltaLabel} kkal/hari · ~${macroTargets.dailyCalories} kkal)`;
    const proteinTarget = isEn
      ? `${macroTargets.proteinGrams} g/day (~${macroTargets.proteinPerKg} g/kg · range 1.9–2.4 g/kg)`
      : `${macroTargets.proteinGrams} g/hari (~${macroTargets.proteinPerKg} g/kg · rentang 1.9–2.4 g/kg)`;
    const timeframeEstimate = isEn
      ? '8 – 16 weeks with steady fat reduction (~0.4–0.7 kg/week)'
      : '8 – 16 minggu dengan reduksi lemak stabil ~0.4 – 0.7 kg/minggu';

    const reason = isEn
      ? `Based on your goal to reduce body fat while retaining muscle mass (${weightKg} kg → ${targetWeightKg} kg), a calibrated Cutting phase with a personalized ${deltaLabel} kcal adjustment and ~${macroTargets.proteinGrams}g daily protein protects lean tissue.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`
      : `Berdasarkan tujuan pengurangan lemak dengan retensi otot dan kekuatan (${weightKg} kg → ${targetWeightKg} kg), fase Cutting terkalibrasi personal (${deltaLabel} kkal dari TDEE ${tdeeRes.estimatedTdee} kkal) dan ~${macroTargets.proteinGrams}g protein/hari melindungi massa otot.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`;

    const nutritionAdvice = isEn
      ? `Target calories: ~${macroTargets.dailyCalories} kcal/day (${deltaLabel} kcal from TDEE). Emphasize ~${macroTargets.proteinGrams}g lean protein, fibrous vegetables, and ${(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L water daily.`
      : `Target kalori: ~${macroTargets.dailyCalories} kkal/hari (${deltaLabel} kkal dari TDEE). Utamakan ~${macroTargets.proteinGrams}g protein rendah lemak, sayuran berserat, dan ${(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L air per hari.`;

    return {
      strategy: 'cutting',
      strategyTitle: 'Cutting',
      badge: isEn ? 'AI Cutting Recommendation' : 'Rekomendasi AI: Cutting',
      reason,
      timeframeEstimate,
      nutritionAdvice,
      caloricDelta,
      proteinTarget,
      confidence: aiEval.confidence,
      isProvisional: aiEval.isProvisional,
      provisionalReason: aiEval.provisionalReason,
    };
  }

  if (strategy === 'bulking') {
    const caloricDelta = isEn
      ? `Structured Surplus (${deltaLabel} kcal/day · ~${macroTargets.dailyCalories} kcal)`
      : `Surplus Terstruktur (${deltaLabel} kkal/hari · ~${macroTargets.dailyCalories} kkal)`;
    const proteinTarget = isEn
      ? `${macroTargets.proteinGrams} g/day (~${macroTargets.proteinPerKg} g/kg · range 1.6–2.0 g/kg)`
      : `${macroTargets.proteinGrams} g/hari (~${macroTargets.proteinPerKg} g/kg · rentang 1.6–2.0 g/kg)`;
    const timeframeEstimate = isEn
      ? '16 – 24 weeks with controlled monthly gain (~1.0–1.5 kg/month)'
      : '16 – 24 minggu dengan kenaikan massa teratur ~1.0 – 1.5 kg/bulan';

    const reason = isEn
      ? `Based on your target to build mass (${weightKg} kg → ${targetWeightKg} kg) and ${days} days/week commitment, Bulking with an individualized ${deltaLabel} kcal surplus drives hypertrophy progression effectively.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`
      : `Berdasarkan target peningkatan massa otot (${weightKg} kg → ${targetWeightKg} kg) dan komitmen ${days} hari/minggu, fase Bulking dengan surplus terukur ${deltaLabel} kkal/hari mendukung hipertrofi progresif tanpa penumpukan lemak berlebihan.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`;

    const nutritionAdvice = isEn
      ? `Target calories: ~${macroTargets.dailyCalories} kcal/day (${deltaLabel} kcal surplus). Fuel workouts with ${macroTargets.carbGrams}g carbs, ~${macroTargets.proteinGrams}g protein, and ${(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L water.`
      : `Target kalori: ~${macroTargets.dailyCalories} kkal/hari (surplus ${deltaLabel} kkal di atas TDEE ${tdeeRes.estimatedTdee} kkal). Dukung energi latihan dengan ${macroTargets.carbGrams}g karbohidrat dan ~${macroTargets.proteinGrams}g protein.`;

    return {
      strategy: 'bulking',
      strategyTitle: 'Bulking',
      badge: isEn ? 'AI Bulking Recommendation' : 'Rekomendasi AI: Bulking',
      reason,
      timeframeEstimate,
      nutritionAdvice,
      caloricDelta,
      proteinTarget,
      confidence: aiEval.confidence,
      isProvisional: aiEval.isProvisional,
      provisionalReason: aiEval.provisionalReason,
    };
  }

  // Lean Gain
  const caloricDelta = isEn
    ? `Controlled Clean Surplus (${deltaLabel} kcal/day · ~${macroTargets.dailyCalories} kcal)`
    : `Surplus Bersih Terkontrol (${deltaLabel} kkal/hari · ~${macroTargets.dailyCalories} kkal)`;
  const proteinTarget = isEn
    ? `${macroTargets.proteinGrams} g/day (~${macroTargets.proteinPerKg} g/kg · range 1.8–2.1 g/kg)`
    : `${macroTargets.proteinGrams} g/hari (~${macroTargets.proteinPerKg} g/kg · rentang 1.8–2.1 g/kg)`;
  const timeframeEstimate = isEn
    ? '12 – 20 weeks with clean lean gain (~0.5–1.0 kg/month)'
    : '12 – 20 minggu dengan laju penambahan otot bersih ~0.5 – 1.0 kg/bulan';

  const reason = isEn
    ? `Based on your training background (${formatExpLabel(trainingExp, true)}), consistency (${formatConsistencyLabel(consistency, true)}), and target weight delta (${weightDelta >= 0 ? `+${weightDelta} kg` : `${weightDelta} kg`}), Lean Gain with a clean ${deltaLabel} kcal surplus optimizes lean hypertrophy.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`
    : `Berdasarkan pengalaman latihan (${formatExpLabel(trainingExp, false)}), konsistensi (${formatConsistencyLabel(consistency, false)}), dan target penyesuaian berat (${weightDelta >= 0 ? `+${weightDelta} kg` : `${weightDelta} kg`}), strategi Lean Gain dengan surplus bersih ${deltaLabel} kkal menjaga otot tetap ramping dan atletis.${aiEval.provisionalReason ? ` (${aiEval.provisionalReason})` : ''}`;

  const nutritionAdvice = isEn
    ? `Target calories: ~${macroTargets.dailyCalories} kcal/day (${deltaLabel} kcal clean surplus). Prioritize ~${macroTargets.proteinGrams}g protein and quality carbs around training.`
    : `Target kalori: ~${macroTargets.dailyCalories} kkal/hari (surplus bersih ${deltaLabel} kkal dari TDEE ${tdeeRes.estimatedTdee} kkal). Distribusikan ~${macroTargets.proteinGrams}g protein dan karbohidrat berkualitas di sekitar sesi latihan.`;

  return {
    strategy: 'lean_gain',
    strategyTitle: 'Lean Gain',
    badge: isEn ? 'AI Lean Gain Recommendation' : 'Rekomendasi AI: Lean Gain',
    reason,
    timeframeEstimate,
    nutritionAdvice,
    caloricDelta,
    proteinTarget,
    confidence: aiEval.confidence,
    isProvisional: aiEval.isProvisional,
    provisionalReason: aiEval.provisionalReason,
  };
}

export function getSplitOptions(
  assessment: UserAssessment,
  lang: string = 'id'
): SplitOptionInfo[] {
  const isEn = lang === 'en';
  const aiRec = determineAiRecommendedSplit(assessment, lang);

  return [
    {
      id: 'full_body',
      programId: 'split_full_body',
      title: 'Full Body',
      subtitle: isEn ? 'Major muscle groups trained in every session' : 'Kelompok otot utama dilatih dalam setiap sesi.',
      description: isEn
        ? 'High frequency stimulation (2–3x/week per muscle group) promoting efficient motor unit recruitment, neural adaptation, and full-body synergy.'
        : 'Stimulasi frekuensi tinggi (2–3x seminggu per kelompok otot) yang melatih dada, punggung, bahu, paha, dan inti tubuh di setiap sesi dengan waktu pemulihan seimbang.',
      recommendedForSchedule: isEn ? 'Recommended for 2–3 days/week' : 'Ideal untuk jadwal 2–3 hari/minggu',
      isAiRecommended: aiRec.recommendedSplit === 'full_body',
    },
    {
      id: 'upper_lower',
      programId: 'split_upper_lower',
      title: 'Upper/Lower',
      subtitle: isEn ? 'Structured division between upper and lower body' : 'Sesi tubuh bagian atas dan bawah dibagi secara terstruktur.',
      description: isEn
        ? 'Separates upper torso (chest, back, shoulders, arms) and lower body (quads, hamstrings, glutes, calves, core), allowing high loading with 48–72h recovery.'
        : 'Pemisahan terstruktur antara sesi tubuh atas (dada, punggung, bahu, lengan) dan tubuh bawah (paha, bokong, betis, inti), memungkinkan volume latihan lebih padat dengan regenerasi 48–72 jam.',
      recommendedForSchedule: isEn ? 'Recommended for 4 days/week' : 'Ideal untuk jadwal 4 hari/minggu',
      isAiRecommended: aiRec.recommendedSplit === 'upper_lower',
    },
    {
      id: 'body_part',
      programId: 'split_body_part',
      title: 'Body Part Split',
      subtitle: isEn ? 'Sessions divided by specific muscle groups or body parts' : 'Sesi dibagi berdasarkan kelompok otot atau bagian tubuh.',
      description: isEn
        ? 'Dedicated sessions focusing deeply on 1–2 specific muscle groups per day (e.g. Chest/Triceps, Back/Biceps, Shoulders/Abs, Legs) for targeted pump and local volume.'
        : 'Sesi latihan spesifik yang berfokus mendalam pada 1–2 kelompok otot per hari (Dada/Triceps, Punggung/Biceps, Bahu/Core, Kaki) untuk isolasi dan volume set lokal maksimal.',
      recommendedForSchedule: isEn ? 'Recommended for 4–5 days/week' : 'Ideal untuk jadwal 4–5 hari/minggu',
      isAiRecommended: aiRec.recommendedSplit === 'body_part',
    },
    {
      id: 'ppl',
      programId: 'split_ppl',
      title: 'Push/Pull/Legs (PPL)',
      subtitle: isEn ? 'Sessions divided into push, pull, and leg movements' : 'Sesi dibagi menjadi gerakan dorong, tarik, dan kaki.',
      description: isEn
        ? 'Biomechanically synergistic grouping: Push (chest, shoulders, triceps), Pull (back, traps, biceps), and Legs (lower body and core), minimizing joint fatigue overlap.'
        : 'Pengelompokan pola gerak sinergis: Push (dada, bahu depan/samping, triceps), Pull (punggung, bahu belakang, biceps), dan Legs (kaki dan core), mencegah kelelahan tumpang tindih.',
      recommendedForSchedule: isEn ? 'Recommended for 3, 5, or 6 days/week' : 'Ideal untuk jadwal 3, 5, atau 6 hari/minggu',
      isAiRecommended: aiRec.recommendedSplit === 'ppl',
    },
    {
      id: 'ai_recommended',
      programId: aiRec.programId,
      title: 'AI Recommended',
      subtitle: isEn ? 'StartSehat selects the optimal split based on your audit' : 'StartSehat memilih split yang paling sesuai dengan hasil konsultasi.',
      description: isEn
        ? `Calibrated for your ${assessment.daysPerWeek || 3} days/week schedule, experience, and recovery demands: ${aiRec.rationale}`
        : `Dikalibrasi untuk jadwal ${assessment.daysPerWeek || 3} hari/minggu, pengalaman, peralatan, dan kebutuhan pemulihan Anda: ${aiRec.rationale}`,
      recommendedForSchedule: isEn ? `Selected by AI (${aiRec.recommendedSplit.replace('_', ' ')})` : `Pilihan Rekomendasi AI (${aiRec.recommendedSplit.replace('_', ' ')})`,
      isAiRecommended: true,
    },
  ];
}

export function getHypertrophyCatalog(
  assessment?: UserAssessment,
  lang: string = 'id'
): HypertrophyCatalogItem[] {
  const isEn = lang === 'en';
  const dummyAssessment: UserAssessment = assessment || {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'home_dumbbells',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    selectedSplit: 'ai_recommended',
    physicalLimitation: 'none',
  };

  const aiRec = determineAiRecommendedSplit(dummyAssessment, lang);
  const fullBodyProg = getProgramById('split_full_body') || WORKOUT_PROGRAMS[0];
  const upperLowerProg = getProgramById('split_upper_lower') || WORKOUT_PROGRAMS[0];
  const bodyPartProg = getProgramById('split_body_part') || WORKOUT_PROGRAMS[0];
  const pplProg = getProgramById('split_ppl') || WORKOUT_PROGRAMS[0];
  const resolvedAiProg = getProgramById(aiRec.programId) || upperLowerProg;

  const splitTitleMap: Record<WorkoutSplitType, string> = {
    full_body: 'Full Body',
    upper_lower: 'Upper / Lower',
    body_part: 'Body Part Split',
    ppl: 'Push / Pull / Legs (PPL)',
    ai_recommended: 'AI Recommended',
  };
  const aiSplitTitle = splitTitleMap[aiRec.recommendedSplit] || 'Full Body';
  const catalogDurationLabel =
    dummyAssessment.preferredDuration === '20_30_min'
      ? isEn
        ? '22–30 Minutes'
        : '22–30 Menit'
      : dummyAssessment.preferredDuration === '45_60_min'
      ? isEn
        ? '46–59 Minutes'
        : '46–59 Menit'
      : isEn
      ? '34–44 Minutes'
      : '34–44 Menit';

  return [
    {
      id: 'split_full_body',
      splitType: 'full_body',
      programId: 'split_full_body',
      title: 'Full Body Split',
      badge: 'Full Body',
      subtitle: isEn
        ? 'High-frequency whole-body compound stimulation'
        : 'Stimulasi frekuensi tinggi seluruh tubuh dalam setiap sesi.',
      description: isEn
        ? 'Stimulates chest, back, shoulders, legs, and core 2–3x/week per muscle group. Ideal for steady motor unit recruitment, strength foundation, and time-efficient recovery.'
        : 'Melatih dada, punggung, bahu, paha, dan otot inti 2–3x per minggu. Ideal untuk fondasi kekuatan, efisiensi waktu, dan pemulihan neuromuskular seimbang.',
      philosophy: fullBodyProg.philosophy,
      recommendedDaysPerWeek: '2–3',
      daysPerWeekLabel: isEn ? '2–3 days / week' : '2–3 hari / minggu',
      durationLabel: catalogDurationLabel,
      level: 'beginner',
      levelLabel: isEn ? 'Beginner to Intermediate' : 'Pemula hingga Menengah',
      isAiRecommended: aiRec.recommendedSplit === 'full_body',
      suitableEquipment: fullBodyProg.suitableEquipment,
      schedulePreview: fullBodyProg.schedule.map((d) => ({
        dayNumber: d.dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: d.isRestDay,
        exerciseCount: d.exercises ? d.exercises.length : 0,
      })),
    },
    {
      id: 'split_upper_lower',
      splitType: 'upper_lower',
      programId: 'split_upper_lower',
      title: 'Upper/Lower Split',
      badge: 'Upper / Lower',
      subtitle: isEn
        ? 'Dedicated division between upper torso and lower body'
        : 'Pemisahan terstruktur antara sesi tubuh bagian atas dan bawah.',
      description: isEn
        ? 'Separates upper body (chest, back, delts, arms) and lower body (quads, hamstrings, glutes, core). Allows dense volume with dedicated 48–72h recovery cycles.'
        : 'Pemisahan terstruktur antara tubuh atas (dada, punggung, bahu, lengan) dan tubuh bawah (paha, bokong, betis, core). Memungkinkan volume set lebih padat dengan pemulihan 48–72 jam.',
      philosophy: upperLowerProg.philosophy,
      recommendedDaysPerWeek: 4,
      daysPerWeekLabel: isEn ? '4 days / week' : '4 hari / minggu',
      durationLabel: catalogDurationLabel,
      level: 'intermediate',
      levelLabel: isEn ? 'Intermediate' : 'Menengah',
      isAiRecommended: aiRec.recommendedSplit === 'upper_lower',
      suitableEquipment: upperLowerProg.suitableEquipment,
      schedulePreview: upperLowerProg.schedule.map((d) => ({
        dayNumber: d.dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: d.isRestDay,
        exerciseCount: d.exercises ? d.exercises.length : 0,
      })),
    },
    {
      id: 'split_body_part',
      splitType: 'body_part',
      programId: 'split_body_part',
      title: 'Body Part Split',
      badge: 'Body Part',
      subtitle: isEn
        ? 'Deep target isolation on 1–2 specific muscle groups'
        : 'Fokus isolasi mendalam pada 1–2 kelompok otot per hari.',
      description: isEn
        ? 'Targeted sessions focusing deeply on Chest/Triceps, Back/Biceps, Shoulders/Core, and Legs. Maximizes pump volume and local mechanical tension.'
        : 'Sesi latihan spesifik berfokus mendalam pada Dada/Triceps, Punggung/Biceps, Bahu/Core, dan Kaki. Memaksimalkan volume set lokal dan tegangan mekanis.',
      philosophy: bodyPartProg.philosophy,
      recommendedDaysPerWeek: 5,
      daysPerWeekLabel: isEn ? '4–5 days / week' : '4–5 hari / minggu',
      durationLabel: catalogDurationLabel,
      level: 'intermediate',
      levelLabel: isEn ? 'Intermediate to Advanced' : 'Menengah hingga Lanjutan',
      isAiRecommended: aiRec.recommendedSplit === 'body_part',
      suitableEquipment: bodyPartProg.suitableEquipment,
      schedulePreview: bodyPartProg.schedule.map((d) => ({
        dayNumber: d.dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: d.isRestDay,
        exerciseCount: d.exercises ? d.exercises.length : 0,
      })),
    },
    {
      id: 'split_ppl',
      splitType: 'ppl',
      programId: 'split_ppl',
      title: 'Push/Pull/Legs (PPL)',
      badge: 'Push / Pull / Legs',
      subtitle: isEn
        ? 'Synergistic push, pull, and leg movement mechanics'
        : 'Pengelompokan pola gerak sinergis dorong, tarik, dan kaki.',
      description: isEn
        ? 'Push (chest, shoulders, triceps), Pull (back, rear delts, biceps), and Legs (quads, hamstrings, glutes, core). Eliminates fatigue interference between consecutive days.'
        : 'Pengelompokan pola gerak sinergis: Push (dada, bahu, triceps), Pull (punggung, bahu belakang, biceps), dan Legs (kaki dan core). Mencegah kelelahan tumpang tindih.',
      philosophy: pplProg.philosophy,
      recommendedDaysPerWeek: '3, 5, 6',
      daysPerWeekLabel: isEn ? '3, 5, or 6 days / week' : '3, 5, atau 6 hari / minggu',
      durationLabel: catalogDurationLabel,
      level: 'intermediate',
      levelLabel: isEn ? 'Intermediate to Advanced' : 'Menengah hingga Lanjutan',
      isAiRecommended: aiRec.recommendedSplit === 'ppl',
      suitableEquipment: pplProg.suitableEquipment,
      schedulePreview: pplProg.schedule.map((d) => ({
        dayNumber: d.dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: d.isRestDay,
        exerciseCount: d.exercises ? d.exercises.length : 0,
      })),
    },
    {
      id: 'split_ai_recommended',
      splitType: 'ai_recommended',
      programId: aiRec.programId,
      title: 'AI Recommended',
      badge: isEn ? 'AI Recommended' : 'Rekomendasi AI',
      subtitle: isEn
        ? `StartSehat AI recommends: ${aiSplitTitle}`
        : `StartSehat merekomendasikan: ${aiSplitTitle} sesuai jadwal Anda.`,
      description: isEn
        ? `Calibrated for your ${dummyAssessment.daysPerWeek || 3} days/week commitment, training experience, and recovery demands: ${aiRec.rationale}`
        : `Dikalibrasi cerdas untuk komitmen ${dummyAssessment.daysPerWeek || 3} hari/minggu, pengalaman latihan, dan waktu pemulihan Anda: ${aiRec.rationale}`,
      philosophy: resolvedAiProg.philosophy,
      recommendedDaysPerWeek: dummyAssessment.daysPerWeek || '2–6',
      daysPerWeekLabel: isEn
        ? `AI Calibrated (${dummyAssessment.daysPerWeek || '2–6'} days/wk)`
        : `Dikalibrasi AI (${dummyAssessment.daysPerWeek || '2–6'} hari/mgg)`,
      durationLabel: catalogDurationLabel,
      level: resolvedAiProg.level,
      levelLabel: isEn ? 'Personalized by AI' : 'Personalisasi AI (Semua Level)',
      isAiRecommended: true,
      aiRationale: aiRec.rationale,
      suitableEquipment: resolvedAiProg.suitableEquipment,
      schedulePreview: resolvedAiProg.schedule.map((d) => ({
        dayNumber: d.dayNumber,
        title: d.title,
        focus: d.focus,
        isRestDay: d.isRestDay,
        exerciseCount: d.exercises ? d.exercises.length : 0,
      })),
    },
  ];
}

function formatExpLabel(exp: string, isEn: boolean): string {
  switch (exp) {
    case 'beginner_under_6m':
      return isEn ? '< 6 months (beginner)' : '< 6 bulan (baru memulai)';
    case '6_to_12m':
      return isEn ? '6–12 months' : '6–12 bulan (membangun kebiasaan)';
    case '1_to_2y':
      return isEn ? '1–2 years' : '1–2 tahun (paham teknik)';
    case 'above_2y':
      return isEn ? '> 2 years (experienced)' : '> 2 tahun (terbiasa)';
    default:
      return exp;
  }
}

function formatConsistencyLabel(consistency: string, isEn: boolean): string {
  switch (consistency) {
    case 'rare_0_1':
      return isEn ? '0–1x/week (irregular)' : '0–1x/minggu (baru aktif kembali)';
    case 'moderate_2_3':
      return isEn ? '2–3x/week (moderate)' : '2–3x/minggu (moderat)';
    case 'consistent_4_plus':
      return isEn ? '4+x/week (consistent)' : '4+x/minggu (konsisten)';
    default:
      return consistency;
  }
}

// -------------------------------------------------------------
// PROGRAM MATCHING SCORE & RECOMMENDATION
// Accepts optional user profile to incorporate verified Day 1 fitness test results
// -------------------------------------------------------------
export function matchWorkoutProgram(
  assessment: UserAssessment,
  userOrSession?: UserProfile | FitnessAssessmentSession,
  lang?: string
): MatchingResult {
  let storedLang: string | null = null;
  if (!lang && typeof window !== 'undefined') {
    try {
      storedLang = localStorage.getItem('startset_lang');
    } catch (e) {}
  }
  const currentLang = lang || storedLang || 'en';
  const isEn = currentLang === 'en';

  const userProfileContext =
    userOrSession && !('tests' in userOrSession)
      ? (userOrSession as UserProfile)
      : undefined;
  const nutritionSource = userProfileContext
    ? { ...userProfileContext, assessment }
    : assessment;

  const latestAssessment =
    userOrSession && 'tests' in userOrSession
      ? (userOrSession as FitnessAssessmentSession)
      : userProfileContext?.latestFitnessAssessment;

  const pushReps = latestAssessment?.tests.find((t) => t.id === 'push_up')?.reps || 0;
  const pullReps = latestAssessment?.tests.find((t) => t.id === 'pull_up')?.reps || 0;
  const squatReps = latestAssessment?.tests.find((t) => t.id === 'bodyweight_squat')?.reps || 0;
  const hasDemonstratedHighCapacity = pushReps >= 35 || pullReps >= 15 || squatReps >= 35;

  const aiRec = determineAiRecommendedSplit(assessment, currentLang);
  const strategyRecommendation = determineMuscleGrowthStrategy(
    assessment,
    currentLang,
    undefined,
    nutritionSource
  );
  const splitOptions = getSplitOptions(assessment, currentLang);

  // Determine targeted program id if split was explicitly selected in consultation
  const targetSplitProgramId =
    assessment.selectedSplit === 'full_body'
      ? 'split_full_body'
      : assessment.selectedSplit === 'upper_lower'
      ? 'split_upper_lower'
      : assessment.selectedSplit === 'body_part'
      ? 'split_body_part'
      : assessment.selectedSplit === 'ppl'
      ? 'split_ppl'
      : assessment.selectedSplit === 'ai_recommended'
      ? aiRec.programId
      : undefined;

  const effectiveGoal: FitnessGoal = assessment.goal || 'muscle_building';

  const scoredPrograms = WORKOUT_PROGRAMS.map((program) => {
    let score = 50;
    const reasons: string[] = [];

    // Hypertrophy Split Affinity
    if ((effectiveGoal === 'muscle_building' || targetSplitProgramId) && targetSplitProgramId) {
      if (program.id === targetSplitProgramId) {
        score += 65;
        reasons.unshift(
          isEn
            ? `Calibrated for your ${assessment.daysPerWeek} days/week commitment: ${aiRec.rationale}`
            : `Disesuaikan dengan jadwal ${assessment.daysPerWeek} hari/minggu Anda: ${aiRec.rationale}`
        );
      } else if (program.id.startsWith('split_')) {
        score += 20;
      }
    }

    // Rule 1: Physical Complaints & Limitations
    const hasSevereLimitation =
      assessment.complaints?.some((c) => c.severityLevel === 'berat');

    const hasKneeOrBack =
      assessment.physicalLimitation === 'knee_pain' ||
      assessment.physicalLimitation === 'lower_back_pain' ||
      assessment.complaints?.some((c) => c.location === 'lutut' || c.location === 'punggung_bawah');

    if (hasSevereLimitation) {
      if (program.id === 'joint_safe_wellness') {
        score += 40;
        reasons.push(isEn ? 'Protected joint recovery priority for severe complaints.' : 'Prioritas pemulihan sendi terproteksi untuk keluhan tingkat berat.');
      }
    } else if (hasKneeOrBack) {
      if (effectiveGoal === 'general_wellness') {
        if (program.id === 'joint_safe_wellness') {
          score += 30;
          reasons.push(isEn ? 'Engineered safe for knee joints and lower back protection.' : 'Dirancang aman untuk sendi lutut dan perlindungan tulang punggung bawah.');
        }
      }
    }

    const hasShoulderOrNeck =
      assessment.physicalLimitation === 'shoulder_neck_tension' ||
      assessment.complaints?.some((c) => c.location === 'bahu' || c.location === 'leher');

    if (hasShoulderOrNeck && (effectiveGoal === 'posture_mobility' || effectiveGoal === 'general_wellness')) {
      if (program.id === 'posture_desk_relief') {
        score += 30;
        reasons.push(isEn ? 'Highly effective for relieving neck tension and improving shoulder alignment.' : 'Sangat efektif meredakan tegang leher dan memperbaiki posisi bahu.');
      }
    }

    // Rule 2: Primary Fitness Goal (Major Driving Factor - Hypertrophy Default)
    if (effectiveGoal === program.primaryGoal) {
      score += 40;
      reasons.push(isEn ? `Aligned with your primary target: ${formatGoalName(effectiveGoal, currentLang)}.` : `Sesuai dengan target utama Anda: ${formatGoalName(effectiveGoal, currentLang)}.`);
    } else if (effectiveGoal === 'fat_loss' && program.id === 'metabolic_fat_burn') {
      score += 40;
      reasons.push(isEn ? 'Optimizes caloric expenditure and metabolic rate.' : 'Mengoptimalkan pembakaran kalori dan laju metabolisme.');
    } else if (effectiveGoal === 'muscle_building' && (program.id === 'hypertrophy_builder' || program.id === 'home_calisthenics' || program.id.startsWith('split_'))) {
      score += 40;
      reasons.push(isEn ? 'Focuses on structured hypertrophy stimulation and lean muscle growth.' : 'Fokus stimulasi hipertrofi pembentukan massa otot terstruktur.');
    } else if (effectiveGoal === 'posture_mobility' && program.id === 'posture_desk_relief') {
      score += 40;
      reasons.push(isEn ? 'Specializes in posture alignment and restoring stiff joint mobility.' : 'Spesialisasi perbaikan postur tubuh dan mobilitas sendi kaku.');
    }

    // Rule 3: Equipment Suitability
    if (program.suitableEquipment.includes(assessment.equipment)) {
      score += 20;
      reasons.push(isEn ? `Compatible with your available equipment (${formatEquipmentName(assessment.equipment, currentLang)}).` : `Kompatibel dengan ketersediaan peralatan Anda (${formatEquipmentName(assessment.equipment, currentLang)}).`);
    } else {
      score -= 30;
    }

    // Rule 4: Experience Level & Demonstrated Assessment Capacity
    if (hasDemonstratedHighCapacity) {
      if (program.id === 'home_calisthenics' || program.id === 'hypertrophy_builder' || program.id.startsWith('split_')) {
        score += 35;
        reasons.push(
          pullReps >= 15
            ? isEn
              ? `Pull-up bar verified and high demonstrated capacity (${pullReps} pull-ups on Day 1) align you with structured hypertrophy.`
              : `Peralatan Pull-up Bar terverifikasi dan kapasitas tinggi (${pullReps} pull-up Day 1) menyelaraskan Anda dengan kurikulum hipertrofi terstruktur.`
            : isEn
            ? 'High demonstrated capacity on Day 1 baseline test matches structured hypertrophy curriculum.'
            : 'Kapasitas teruji tinggi pada tes baseline Day 1 menyelaraskan Anda dengan kurikulum hipertrofi terstruktur.'
        );
      } else if (program.id === 'beginner_foundation') {
        score -= 20;
      }
    } else if (assessment.level === 'beginner') {
      if (program.id === 'beginner_foundation' || program.id === 'joint_safe_wellness' || program.id === 'posture_desk_relief' || program.id === 'split_full_body') {
        score += 25;
        reasons.push(isEn ? 'Beginner-friendly progression with gradual movement coaching cues.' : 'Tingkat kesulitan ramah pemula dengan cue instruksi gerakan bertahap.');
      } else if (program.id === 'hypertrophy_builder') {
        score -= 10;
      }
    } else if (assessment.level === 'intermediate' || assessment.level === 'advanced') {
      if (program.id === 'hypertrophy_builder' || program.id === 'metabolic_fat_burn' || program.id === 'home_calisthenics' || program.id.startsWith('split_')) {
        score += 20;
        reasons.push(isEn ? 'Delivers challenging training intensity and progressive volume.' : 'Memberikan intensitas dan volume latihan yang menantang.');
      }
    }

    // Rule 5: Schedule availability
    if (Math.abs(program.recommendedDaysPerWeek - assessment.daysPerWeek) <= 1) {
      score += 10;
      reasons.push(isEn ? `${program.recommendedDaysPerWeek} days/week schedule aligns with your target commitment.` : `Jadwal ${program.recommendedDaysPerWeek} hari/minggu selaras dengan target komitmen Anda.`);
    }

    return {
      program,
      score,
      reasons,
    };
  });

  // Sort descending by score
  scoredPrograms.sort((a, b) => b.score - a.score);

  const top = scoredPrograms[0];
  const alternatives = scoredPrograms.slice(1).map((s) => s.program);

  // Calculate Health Metrics if user provided height & weight
  let healthMetrics: MatchingResult['healthMetrics'];

  if (assessment.weightKg && assessment.heightCm && assessment.heightCm > 0) {
    const heightM = assessment.heightCm / 100;
    const bmi = parseFloat((assessment.weightKg / (heightM * heightM)).toFixed(1));

    let bmiCategory = isEn ? 'Normal' : 'Normal';
    if (bmi < 18.5) bmiCategory = isEn ? 'Underweight' : 'Underweight (Kurang)';
    else if (bmi < 24.9) bmiCategory = isEn ? 'Optimal / Normal' : 'Ideal / Normal';
    else if (bmi < 29.9) bmiCategory = isEn ? 'Overweight' : 'Overweight (Kelebihan)';
    else bmiCategory = isEn ? 'Obese' : 'Obesitas';

    const unifiedNutrition = computeUserNutritionTargets(
      nutritionSource,
      strategyRecommendation.strategy,
      currentLang
    );
    const bmrRes = unifiedNutrition.bmr;
    const tdeeRes = unifiedNutrition.tdee;
    const macroRes = unifiedNutrition.targets;

    if (!unifiedNutrition.safetyGuard.isCalculationPaused && !macroRes.isPaused) {
      healthMetrics = {
        bmi,
        bmiCategory,
        bmr: bmrRes.chosenBmr,
        estimatedTdee: tdeeRes.estimatedTdee,
        recommendedWaterMl: macroRes.recommendedWaterMl,
        dailyCalorieTarget: macroRes.dailyCalories,
        proteinGrams: macroRes.proteinGrams,
        carbGrams: macroRes.carbGrams,
        fatGrams: macroRes.fatGrams,
      };
    }
  }

  return {
    primaryProgram: top.program,
    matchScore: Math.min(top.score, 98),
    matchReasons: top.reasons.length > 0 ? top.reasons : [isEn ? 'Most balanced program for your physical profile and availability.' : 'Program paling seimbang untuk profil dan ketersediaan waktu Anda.'],
    alternativePrograms: alternatives,
    healthMetrics,
    strategyRecommendation,
    aiRecommendedSplit: aiRec.recommendedSplit,
    splitOptions,
  };
}

export function getProgramById(id: string): WorkoutProgram | undefined {
  return WORKOUT_PROGRAMS.find((p) => p.id === id);
}

function formatGoalName(goal: string, lang: string = 'en'): string {
  if (lang === 'en') {
    switch (goal) {
      case 'fat_loss':
        return 'Fat Loss & Lean Definition';
      case 'muscle_building':
        return 'Muscle Growth & Strength';
      case 'stamina_cardio':
        return 'Stamina & Cardiovascular Endurance';
      case 'posture_mobility':
        return 'Posture Correction & Mobility';
      case 'general_wellness':
        return 'Balanced Functional Fitness';
      default:
        return goal;
    }
  }
  switch (goal) {
    case 'fat_loss':
      return 'Bakar Lemak & Definisi Otot';
    case 'muscle_building':
      return 'Bentuk Massa Otot & Kekuatan';
    case 'stamina_cardio':
      return 'Tingkatkan Stamina & Daya Tahan';
    case 'posture_mobility':
      return 'Perbaiki Postur & Mobilitas Tubuh';
    case 'general_wellness':
      return 'Kebugaran Tubuh Seimbang';
    default:
      return goal;
  }
}

function formatEquipmentName(equipment: string, lang: string = 'en'): string {
  if (lang === 'en') {
    switch (equipment) {
      case 'bodyweight_only':
        return 'Bodyweight (No Equipment)';
      case 'home_dumbbells':
        return 'Home Dumbbells';
      case 'resistance_bands':
        return 'Resistance Bands';
      case 'full_gym':
        return 'Full Gym Access';
      default:
        return equipment;
    }
  }
  switch (equipment) {
    case 'bodyweight_only':
      return 'Bodyweight (Tanpa Alat)';
    case 'home_dumbbells':
      return 'Dumbbell Rumahan';
    case 'resistance_bands':
      return 'Resistance Band';
    case 'full_gym':
      return 'Gym Lengkap';
    default:
      return equipment;
  }
}

// -------------------------------------------------------------
// DATA-FLOW DIAGNOSTICS GENERATOR (Real State Inspection)
// -------------------------------------------------------------
export function generateDataFlowDiagnosticReport(
  user: UserProfile,
  activeProgram: WorkoutProgram
): DataFlowDiagnosticReport {
  const assessment = user.assessment;
  const latestAssessment = user.latestFitnessAssessment;
  const userTools = getUserEquippedTools(assessment, user);
  const hasPullUpBar = userTools.includes('pull_up_bar');

  const pullUpExclusionRationaleByDay: Record<number, string> = {};
  let pullUpExerciseFound = false;
  let pullUpExerciseName: string | undefined;
  let pullUpExercisePrescription: string | undefined;
  let hasDedicatedPullDay = false;

  for (const day of activeProgram.schedule) {
    if (day.isRestDay) continue;
    const isPullDay =
      day.focus.toLowerCase().includes('pull') ||
      day.focus.toLowerCase().includes('punggung') ||
      day.title.toLowerCase().includes('pull') ||
      day.title.toLowerCase().includes('tarik') ||
      day.title.toLowerCase().includes('full body b');

    if (isPullDay) hasDedicatedPullDay = true;

    const pullUpEx = day.exercises.find(
      (e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')
    );

    if (pullUpEx) {
      pullUpExerciseFound = true;
      pullUpExerciseName = pullUpEx.name;
      pullUpExercisePrescription = `${pullUpEx.sets} set × ${pullUpEx.reps} (Target: ${pullUpEx.rirTarget || '1–2 RIR'})`;
    } else {
      if (hasPullUpBar) {
        if (!isPullDay) {
          pullUpExclusionRationaleByDay[day.dayNumber] = `Hari ${day.dayNumber} difokuskan pada ${day.focus}. Latihan pull-up dialokasikan pada Hari Tarikan demi pemulihan otot lats/biceps.`;
        } else {
          pullUpExclusionRationaleByDay[day.dayNumber] = `Hari Tarikan belum memuat variasi pull-up.`;
        }
      } else {
        pullUpExclusionRationaleByDay[day.dayNumber] = `Pengguna tidak memiliki alat Pull-up Bar. Tarikan horizontal (row/kusen) digunakan.`;
      }
    }
  }

  const results = (latestAssessment?.tests || []).map((t) => ({
    testId: t.id,
    testName: t.name,
    reps: t.reps,
    durationSeconds: t.durationSeconds,
    category: t.category,
    unit: t.durationSeconds !== undefined ? 'detik' : 'repetisi bersih',
  }));

  const accessState =
    user.onboardingAccessState ||
    (user.latestFitnessAssessment && user.activeProgramId
      ? 'program_ready'
      : user.latestFitnessAssessment
      ? 'assessment_completed'
      : 'assessment_required');

  return {
    timestamp: new Date().toISOString(),
    onboardingAccessState: accessState,
    sourceAssessmentId: latestAssessment?.id,
    savedEquipment: assessment?.specificEquipment || [],
    generatorToolsReceived: userTools,
    hasPullUpBar,
    pullUpBarReceivedByGenerator: userTools.includes('pull_up_bar'),
    hasDumbbells: userTools.includes('dumbbells'),
    dumbbellsReceivedByGenerator: userTools.includes('dumbbells'),
    dumbbellConfig: assessment?.dumbbellConfig,
    dumbbellStatusDescription: !userTools.includes('dumbbells')
      ? 'Tidak Terdaftar (Latihan beban tubuh & variasi lantai)'
      : (assessment?.dumbbellType === 'adjustable' || assessment?.dumbbellConfig?.dumbbellType === 'adjustable')
      ? `Adjustable (${assessment?.dumbbellMinWeightKg ?? assessment?.dumbbellConfig?.adjustableMinWeightKg ?? assessment?.dumbbellConfig?.minWeightKg ?? 2}–${assessment?.dumbbellMaxWeightKg ?? assessment?.dumbbellConfig?.adjustableMaxWeightKg ?? assessment?.dumbbellConfig?.maxWeightKg ?? 20} kg${assessment?.dumbbellStepKg ? `, kenaikan ${assessment.dumbbellStepKg} kg` : ''})`
      : (assessment?.dumbbellHasDifferentWeights || assessment?.dumbbellConfig?.hasDifferentWeights)
      ? `Fixed Beda Sisi (Kiri: ${assessment?.dumbbellWeightLeftKg ?? assessment?.dumbbellConfig?.fixedWeightLeftKg ?? assessment?.dumbbellConfig?.leftWeightKg} kg, Kanan: ${assessment?.dumbbellWeightRightKg ?? assessment?.dumbbellConfig?.fixedWeightRightKg ?? assessment?.dumbbellConfig?.rightWeightKg} kg)`
      : `Fixed (${assessment?.dumbbellFixedWeightKg ?? assessment?.dumbbellConfig?.fixedWeightKg ?? 10} kg per dumbbell)`,
    latestAssessmentResults: results,
    dumbbellRecordsCount: latestAssessment?.dumbbellRecords?.length || 0,
    selectedGoal: assessment?.goal || 'muscle_building',
    activeProgramId: activeProgram.id,
    programTitle: activeProgram.title,
    scheduleDaysCount: activeProgram.schedule.filter((d) => !d.isRestDay).length,
    weeklyPullingPlan: {
      hasDedicatedPullDay,
      pullUpExerciseFound,
      pullUpExerciseName,
      pullUpExercisePrescription,
      pullUpExclusionRationaleByDay,
    },
  };
}
