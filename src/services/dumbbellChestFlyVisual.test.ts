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
  DUMBBELL_CHEST_FLY_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  DUMBBELL_PULLOVER_IMAGE_URL,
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
  isDumbbellChestFlyExercise,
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
  '/assets/aistudio/Ilustrasi_Fly_Dada_dengan_Dumbbell_f28d3492.png';
assert(
  DUMBBELL_CHEST_FLY_IMAGE_URL === expectedUrl,
  `DUMBBELL_CHEST_FLY_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Fly_Dada_dengan_Dumbbell_f28d3492.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Chest Fly image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Chest Fly PNG asset is valid non-empty file'
);

// Ensure all 44 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(DUMBBELL_CHEST_FLY_IMAGE_URL),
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
  distinctUrls.size === 44,
  'All 44 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Chest Fly (`dumbbell_floor_fly` canonical "Dumbbell Chest Fly / Floor Fly" & `sub-db-chest-fly-bench`)
const positiveCases = [
  {
    id: 'dumbbell_floor_fly',
    name: 'Dumbbell Chest Fly / Floor Fly',
    equipment: 'Sepasang Dumbbell & Matras / Bench',
  },
  { id: 'dumbbell_floor_fly' },
  {
    id: 'sub-db-chest-fly-bench',
    canonicalId: 'dumbbell_floor_fly',
    name: 'Flat Bench Dumbbell Fly (Rentang Penuh)',
    equipment: 'Dumbbells & Flat Bench',
  },
  {
    id: 'dumbbell-chest-fly',
    name: 'Dumbbell Chest Fly',
    equipment: 'Dumbbells & Flat Bench',
  },
  {
    name: 'Flat Bench Dumbbell Fly',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellChestFlyExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isBarbellBackSquatExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isForearmPlankExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Dumbbell Chest Fly',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-chest-fly' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-chest-fly with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: separate Floor Fly matras-only entries (`sub-db-floor-fly`, `fb-split-5-2`, `bp-1-3`),
// Machine Chest Fly / Pec Deck, Cable Chest Fly, Dumbbell Bench Press, Dumbbell Pullover, and Rear Delt Fly
// MUST NOT receive Dumbbell Chest Fly image
const negativeCases = [
  { id: 'sub-db-floor-fly', name: 'Dumbbell Floor Fly di Matras / Lantai', equipment: 'Dumbbells & Matras' },
  { id: 'dumbbell-floor-fly', name: 'Dumbbell Chest Fly / Floor Fly', equipment: 'Dumbbells' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Floor Fly', equipment: 'Dumbbells & Matras' },
  { id: 'fb-split-5-2', name: 'Wide Hand Push-Up / Dumbbell Floor Fly di Matras', equipment: 'Matras / Dumbbells' },
  { id: 'bp-1-3', name: 'Dumbbell Floor Fly di Matras / Wide Push-Up', equipment: 'Dumbbells Ringan & Matras' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck' },
  { id: 'sub-pec-deck', name: 'Pec Deck Machine Fly', equipment: 'Gym Machine' },
  { id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'sub-cable-chest-fly', name: 'Standing Cable Chest Fly (Isolasi Dada Konstan)', equipment: 'Cable Machine' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells & Flat Bench' },
  { id: 'sub-db-chest-press', name: 'Dumbbell Bench Press', equipment: 'Dumbbells & Flat Bench' },
  { id: 'sub-incline-db-bench-press', name: 'Incline Dumbbell Bench Press', equipment: 'Dumbbells & Incline Bench' },
  { id: 'dumbbell_pullover', name: 'Dumbbell Pullover', equipment: 'Dumbbells & Bench' },
  { id: 'sub-db-pullover', name: 'Dumbbell Pullover di Matras / Bench', equipment: 'Dumbbells' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Gym Machine' },
  { id: 'dumbbell_rear_delt_fly', name: 'Dumbbell Rear Delt Fly', equipment: 'Dumbbells' },
  { id: 'sub-db-rear-delt-fly', name: 'Dumbbell Rear Delt Fly', equipment: 'Dumbbells' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellChestFlyExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Chest Fly image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-chest-fly' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-chest-fly image to ${tc.id || tc.name}`
  );
}

// Confirm sibling chest exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck' })?.imageUrl ===
    PEC_DECK_FLY_IMAGE_URL,
  'Pec Deck / Machine Chest Fly retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' })?.imageUrl ===
    CABLE_CHEST_FLY_IMAGE_URL,
  'Standing Cable Chest Fly retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells & Flat Bench' })?.imageUrl ===
    DUMBBELL_CHEST_PRESS_IMAGE_URL,
  'Dumbbell Bench Press retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_pullover', name: 'Dumbbell Pullover', equipment: 'Dumbbells' })?.imageUrl ===
    DUMBBELL_PULLOVER_IMAGE_URL,
  'Dumbbell Pullover retains its own separate illustration and does NOT receive Dumbbell Chest Fly image'
);

// Verify generic dumbbell-floor-fly fallback remains without imageUrl and registry has 44 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['dumbbell-floor-fly']?.imageUrl,
  'Generic dumbbell-floor-fly fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-fly' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-chest-fly' && i.imageUrl === CABLE_CHEST_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_floor_fly`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_floor_fly'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_floor_fly');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_floor_fly resolves Dumbbell Chest Fly illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_floor_fly');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_floor_fly');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_floor_fly resolves Dumbbell Chest Fly illustration'
);

const mockDumbbellFlyUser: UserProfile = {
  id: 'u-dumbbell-chest-fly-visual-test',
  name: 'Dumbbell Chest Fly Visual Tester',
  email: 'dumbbellchestfly@test.local',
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
    equipment: 'home_dumbbells',
    hasDumbbells: true,
    hasBarbell: false,
    hasBench: true,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['dumbbells', 'bench', 'mat'],
    dumbbellRecords: [
      {
        id: 'dumbbell_floor_fly',
        capabilityExerciseId: 'dumbbell_floor_fly',
        exerciseName: 'Dumbbell Chest Fly / Floor Fly',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dbf-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_floor_fly',
        capabilityExerciseId: 'dumbbell_floor_fly',
        exerciseName: 'Dumbbell Chest Fly / Floor Fly',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_floor_fly: [
      {
        id: 'po-dbf-old',
        exerciseId: 'sub-db-chest-fly-bench',
        exerciseName: 'Flat Bench Dumbbell Fly (Rentang Penuh)',
        capabilityExerciseId: 'dumbbell_floor_fly',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 12,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'per_dumbbell',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dbf-new',
        exerciseId: 'dumbbell_floor_fly',
        exerciseName: 'Dumbbell Chest Fly / Floor Fly',
        capabilityExerciseId: 'dumbbell_floor_fly',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 14,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'per_dumbbell',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockDumbbellFlyUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_floor_fly']?.record.weightKg === 14 &&
    effective.resistanceMap['dumbbell_floor_fly']?.baseline?.weightKg === 10,
  'PO <-> Registry sync preserves Dumbbell Chest Fly baseline (10 kg) and latest weight (14 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const dumbbellFlyCatalogItem = catalog.find((item) => item.id === 'dumbbell_floor_fly');
assert(Boolean(dumbbellFlyCatalogItem), 'Progressive Overload catalog exposes dumbbell_floor_fly');
assert(
  getExerciseImageReference({
    id: dumbbellFlyCatalogItem!.id,
    canonicalId: dumbbellFlyCatalogItem!.definition?.id,
    name: dumbbellFlyCatalogItem!.name,
    equipment: dumbbellFlyCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_floor_fly resolves Dumbbell Chest Fly illustration'
);

const subDbChestFly = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-db-chest-fly-bench');
assert(
  Boolean(subDbChestFly),
  'SUBSTITUTION_EXERCISES contains sub-db-chest-fly-bench for Workout Menu'
);
assert(
  isDumbbellChestFlyExercise(subDbChestFly) &&
    getExerciseImageReference(subDbChestFly)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-db-chest-fly-bench resolves Dumbbell Chest Fly illustration via shared registry'
);

const adaptedBodyPart = adaptProgramToUser(bodyPartProgram, syncedUser);
const adaptedExercises = adaptedBodyPart.adaptedProgram.schedule.flatMap((d) => d.exercises);
const dbChestFlyMenuExercises = adaptedExercises.filter((ex) => isDumbbellChestFlyExercise(ex));
assert(
  dbChestFlyMenuExercises.length > 0,
  'Workout Menu includes Flat Bench Dumbbell Fly when user has dumbbells and bench'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isDumbbellChestFlyExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell Chest Fly illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell Chest Fly illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Fly_Dada_dengan_Dumbbell_f28d3492')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Chest Fly visual integration checks passed.');
