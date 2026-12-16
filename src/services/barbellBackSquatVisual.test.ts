import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BACK_SQUAT_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
  BARBELL_RDL_IMAGE_URL,
  BARBELL_ROW_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_BICEPS_CURL_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_LATERAL_RAISE_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  CHEST_SUPPORTED_ROW_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  DUMBBELL_SHOULDER_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  FOREARM_PLANK_IMAGE_URL,
  FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL,
  GLUTE_BRIDGE_IMAGE_URL,
  HAMMER_CURL_IMAGE_URL,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  INVERTED_ROW_IMAGE_URL,
  LAT_PULLDOWN_IMAGE_URL,
  LEG_EXTENSION_IMAGE_URL,
  LEG_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  ONE_ARM_DUMBBELL_ROW_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  PARALLEL_BAR_DIPS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PIKE_PUSH_UP_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  REVERSE_PEC_DECK_IMAGE_URL,
  SEATED_CABLE_ROW_IMAGE_URL,
  SEATED_LEG_CURL_IMAGE_URL,
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
  SMITH_MACHINE_SQUAT_IMAGE_URL,
  STANDING_CALF_RAISE_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBackSquatExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBarbellEzBicepsCurlExercise,
  isBarbellRomanianDeadliftExercise,
  isBarbellRowExercise,
  isBodyweightSquatExercise,
  isCableBicepsCurlExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
  isCableTricepsPushdownExercise,
  isCalfRaiseMachineExercise,
  isChestSupportedRowExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isDumbbellShoulderPressExercise,
  isForearmPlankExercise,
  isForwardBodyweightLungeExercise,
  isGluteBridgeExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isInvertedRowExercise,
  isLatPulldownExercise,
  isLegExtensionExercise,
  isLegPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOneArmDumbbellRowExercise,
  isOverheadCableTricepsExtensionExercise,
  isParallelBarDipsExercise,
  isPecDeckFlyExercise,
  isPikePushUpExercise,
  isPullUpExercise,
  isPushUpExercise,
  isReversePecDeckExercise,
  isSeatedCableRowExercise,
  isSeatedLegCurlExercise,
  isSingleLegRdlExercise,
  isSkullCrusherExercise,
  isSmithMachineSquatExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { SUBSTITUTION_EXERCISES, adaptProgramToUser } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and constant URL matches
const expectedUrl =
  '/assets/aistudio/Ilustrasi_Anatomi_Barbell_Back_Squat_7ae2c0d0.png';
assert(
  BARBELL_BACK_SQUAT_IMAGE_URL === expectedUrl,
  `BARBELL_BACK_SQUAT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Barbell_Back_Squat_7ae2c0d0.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Barbell Back Squat image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Barbell Back Squat PNG asset is valid non-empty file'
);

// Ensure all 43 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(BARBELL_BACK_SQUAT_IMAGE_URL),
  String(CHEST_SUPPORTED_ROW_IMAGE_URL),
  String(SEATED_CABLE_ROW_IMAGE_URL),
  String(BARBELL_ROW_IMAGE_URL),
  String(CABLE_BICEPS_CURL_IMAGE_URL),
  String(BARBELL_EZ_BICEPS_CURL_IMAGE_URL),
  String(LEG_EXTENSION_IMAGE_URL),
  String(LAT_PULLDOWN_IMAGE_URL),
  String(LEG_PRESS_IMAGE_URL),
  String(SEATED_LEG_CURL_IMAGE_URL),
  String(BARBELL_RDL_IMAGE_URL),
  String(SMITH_MACHINE_SQUAT_IMAGE_URL),
  String(STANDING_CALF_RAISE_IMAGE_URL),
  String(REVERSE_PEC_DECK_IMAGE_URL),
  String(CABLE_LATERAL_RAISE_IMAGE_URL),
  String(SINGLE_LEG_RDL_IMAGE_URL),
  String(SKULL_CRUSHER_IMAGE_URL),
  String(ASSISTED_PULL_UP_IMAGE_URL),
  String(DUMBBELL_SHOULDER_PRESS_IMAGE_URL),
  String(BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL),
  String(ONE_ARM_DUMBBELL_ROW_IMAGE_URL),
  String(INVERTED_ROW_IMAGE_URL),
  String(FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL),
  String(PARALLEL_BAR_DIPS_IMAGE_URL),
  String(GLUTE_BRIDGE_IMAGE_URL),
  String(PIKE_PUSH_UP_IMAGE_URL),
  String(MACHINE_PREACHER_CURL_IMAGE_URL),
  String(HAMMER_CURL_IMAGE_URL),
  String(DUMBBELL_BICEPS_CURL_IMAGE_URL),
  String(FOREARM_PLANK_IMAGE_URL),
  String(OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL),
  String(CABLE_TRICEPS_PUSHDOWN_IMAGE_URL),
  String(MACHINE_SHOULDER_PRESS_IMAGE_URL),
  String(BODYWEIGHT_SQUAT_IMAGE_URL),
  String(PULL_UP_IMAGE_URL),
  String(DUMBBELL_LATERAL_RAISE_IMAGE_URL),
  String(PUSH_UP_IMAGE_URL),
  String(CABLE_CHEST_FLY_IMAGE_URL),
  String(PEC_DECK_FLY_IMAGE_URL),
  String(MACHINE_CHEST_PRESS_IMAGE_URL),
  String(INCLINE_BENCH_PRESS_IMAGE_URL),
  String(BARBELL_BENCH_PRESS_IMAGE_URL),
  String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
]);
assert(
  distinctUrls.size === 43,
  'All 43 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Barbell Back Squat (`barbell_back_squat`, `sub-barbell-back-squat`, `barbell-back-squat`)
const positiveCases = [
  {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    equipment: 'Barbell Olympic & Squat Rack',
  },
  { id: 'barbell_back_squat' },
  {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    equipment: 'Barbell & Squat Rack',
  },
  {
    id: 'sub-barbell-back-squat',
    canonicalId: 'barbell_back_squat',
    name: 'Barbell Back Squat (Rentang Penuh & Kedalaman Paralel)',
    equipment: 'Barbell & Squat Rack',
  },
  {
    id: 'barbell-back-squat',
    name: 'Barbell Back Squat',
    equipment: 'Barbell',
  },
];

for (const tc of positiveCases) {
  assert(
    isBarbellBackSquatExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isSmithMachineSquatExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isForearmPlankExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Barbell Back Squat',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'barbell-back-squat' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns barbell-back-squat with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Smith Machine Squat, Goblet Squat, Bodyweight Squat,
// Split/Bulgarian/Pistol/Sumo Squat, Leg Press, Leg Extension, and Barbell Deadlifts MUST NOT receive Barbell Back Squat image
const negativeCases = [
  { id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'sub-smith-squat', name: 'Smith Machine Squat (Stabilitas Jalur Rel)', equipment: 'Smith Machine' },
  { id: 'smith-machine-squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbells' },
  { id: 'sub-goblet-squat', name: 'Dumbbell Goblet Squat Dalam', equipment: 'Dumbbells' },
  { id: 'kettlebell_goblet_squat', name: 'Kettlebell Goblet Squat', equipment: 'Kettlebell' },
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Tanpa Alat' },
  { id: 'squat-bodyweight', name: 'Bodyweight Squat Terkontrol di Lantai', equipment: 'Bodyweight' },
  { id: 'sub-bodyweight-squat', name: 'Bodyweight Squat Terkontrol', equipment: 'Bodyweight' },
  { id: 'sub-tempo-squat', name: 'Tempo Bodyweight Squat', equipment: 'Bodyweight' },
  { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', equipment: 'Dumbbells & Bench' },
  { id: 'sub-bulgarian-split-squat', name: 'Dumbbell Bulgarian Split Squat', equipment: 'Dumbbells & Bench' },
  { id: 'pistol_squat', name: 'Pistol Squat Progression', equipment: 'Bodyweight' },
  { id: 'sumo_squat', name: 'Sumo Squat di Lantai', equipment: 'Bodyweight' },
  { id: 'squat-variant', name: 'Variasi Squat (Goblet / Barbell Back Squat / Smith / Single-Leg)', equipment: 'Bodyweight' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Mesin Leg Press' },
  { id: 'leg_extension', name: 'Leg Extension', equipment: 'Mesin Leg Extension' },
  { id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell' },
  { id: 'romanian_deadlift', name: 'Barbell Romanian Deadlift (RDL)', equipment: 'Barbell' },
];

for (const tc of negativeCases) {
  assert(
    isBarbellBackSquatExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Barbell Back Squat image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'barbell-back-squat' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach barbell-back-squat image to ${tc.id || tc.name}`
  );
}

// Confirm sibling squat & barbell lower-body exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' })?.imageUrl ===
    SMITH_MACHINE_SQUAT_IMAGE_URL,
  'Smith Machine Squat retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Bodyweight' })?.imageUrl ===
    BODYWEIGHT_SQUAT_IMAGE_URL,
  'Bodyweight Squat retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'leg_press', name: 'Leg Press', equipment: 'Mesin Leg Press 45°' })?.imageUrl ===
    LEG_PRESS_IMAGE_URL,
  'Leg Press retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbells' })?.imageUrl ===
    DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
  'Goblet Squat retains its own separate illustration and does NOT receive Barbell Back Squat image'
);

// Verify generic squat-variant fallback remains without imageUrl and registry has 43 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['squat-variant']?.imageUrl,
  'Generic squat-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'barbell-back-squat' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'smith-machine-squat' && i.imageUrl === SMITH_MACHINE_SQUAT_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'squat-bodyweight' && i.imageUrl === BODYWEIGHT_SQUAT_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`barbell_back_squat`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['barbell_back_squat'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical barbell_back_squat');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition barbell_back_squat resolves Barbell Back Squat illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'barbell_back_squat');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains barbell_back_squat');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment barbell_back_squat resolves Barbell Back Squat illustration'
);

const mockBarbellBackSquatUser: UserProfile = {
  id: 'u-barbell-back-squat-visual-test',
  name: 'Barbell Back Squat Visual Tester',
  email: 'barbellbacksquat@test.local',
  createdAt: '2026-04-01T00:00:00.000Z',
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-04-12',
  streakDays: 1,
  lastActiveDate: '2026-04-12',
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'full_gym',
    hasDumbbells: true,
    hasBarbell: true,
    hasBench: true,
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'cable_machine', 'barbell', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'barbell_back_squat',
        capabilityExerciseId: 'barbell_back_squat',
        exerciseName: 'Barbell Back Squat',
        loadType: 'barbell_total',
        weightKg: 80,
        reps: 8,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-bbs-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'barbell_back_squat',
        capabilityExerciseId: 'barbell_back_squat',
        exerciseName: 'Barbell Back Squat',
        loadType: 'barbell_total',
        weightKg: 80,
        reps: 8,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    barbell_back_squat: [
      {
        id: 'po-bbs-old',
        exerciseId: 'sub-barbell-back-squat',
        exerciseName: 'Barbell Back Squat (Rentang Penuh & Kedalaman Paralel)',
        capabilityExerciseId: 'barbell_back_squat',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 90,
        setsCompleted: 4,
        repsCompleted: 8,
        loadType: 'barbell_total',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-bbs-new',
        exerciseId: 'barbell_back_squat',
        exerciseName: 'Barbell Back Squat',
        capabilityExerciseId: 'barbell_back_squat',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 100,
        setsCompleted: 4,
        repsCompleted: 8,
        loadType: 'barbell_total',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockBarbellBackSquatUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['barbell_back_squat']?.record.weightKg === 100 &&
    effective.resistanceMap['barbell_back_squat']?.baseline?.weightKg === 80,
  'PO <-> Registry sync preserves Barbell Back Squat baseline (80 kg) and latest weight (100 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const barbellBackSquatCatalogItem = catalog.find((item) => item.id === 'barbell_back_squat');
assert(Boolean(barbellBackSquatCatalogItem), 'Progressive Overload catalog exposes barbell_back_squat');
assert(
  getExerciseImageReference({
    id: barbellBackSquatCatalogItem!.id,
    canonicalId: barbellBackSquatCatalogItem!.definition?.id,
    name: barbellBackSquatCatalogItem!.name,
    equipment: barbellBackSquatCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for barbell_back_squat resolves Barbell Back Squat illustration'
);

const subBarbellBackSquat = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-barbell-back-squat');
assert(
  Boolean(subBarbellBackSquat),
  'SUBSTITUTION_EXERCISES contains sub-barbell-back-squat for Workout Menu'
);
assert(
  isBarbellBackSquatExercise(subBarbellBackSquat) &&
    getExerciseImageReference(subBarbellBackSquat)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-barbell-back-squat resolves Barbell Back Squat illustration via shared registry'
);

const barbellSquatMenuUser: UserProfile = {
  ...syncedUser,
  assessment: {
    ...mockBarbellBackSquatUser.assessment!,
    equipment: 'home_dumbbells',
    hasDumbbells: false,
    hasBarbell: true,
    hasBench: true,
    specificEquipment: ['barbell', 'bench'],
  },
};
const adaptedBarbellMenu = adaptProgramToUser(bodyPartProgram, barbellSquatMenuUser);
const adaptedBarbellExercises = adaptedBarbellMenu.adaptedProgram.schedule.flatMap((d) => d.exercises);
const barbellSquatMenuExercises = adaptedBarbellExercises.filter((ex) =>
  isBarbellBackSquatExercise(ex)
);
assert(
  barbellSquatMenuExercises.length > 0,
  'Workout Menu includes Barbell Back Squat when user has barbell equipment'
);
for (const ex of adaptedBarbellExercises) {
  const img = getExerciseImageReference(ex);
  if (isBarbellBackSquatExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Barbell Back Squat illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Barbell Back Squat illustration`
    );
  }
}

// 5. Verify all 3 UI sections wire into the shared ExerciseVisualMedia / ExerciseIllustration component without duplicating raw URL strings
const filesToVerify = [
  'src/components/ExerciseIllustration.tsx',
  'src/components/Dashboard.tsx',
  'src/components/WorkoutPlayerModal.tsx',
  'src/components/ProgressiveOverloadModal.tsx',
  'src/components/ProfileCapabilitiesView.tsx',
  'src/components/CapabilityRecordModal.tsx',
];

for (const relPath of filesToVerify) {
  const fullPath = path.join(rootDir, relPath);
  const content = fs.readFileSync(fullPath, 'utf-8');
  assert(content.length > 0, `${relPath} exists and is readable`);
  if (relPath === 'src/components/WorkoutPlayerModal.tsx') {
    assert(content.includes('<ExerciseIllustration'), 'WorkoutPlayerModal renders shared ExerciseIllustration');
  } else {
    assert(
      content.includes('ExerciseVisualMedia'),
      `${relPath} wires into shared ExerciseVisualMedia component`
    );
  }
}

const directAssetRefsInUi = filesToVerify.filter((relPath) =>
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Barbell_Back_Squat_7ae2c0d0')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Barbell Back Squat visual integration checks passed.');
