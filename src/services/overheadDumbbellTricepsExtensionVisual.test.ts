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
  DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  DUMBBELL_RDL_IMAGE_URL,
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
  OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL,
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
  isDumbbellGobletSquatExercise,
  isDumbbellLateralRaiseExercise,
  isDumbbellRomanianDeadliftExercise,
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
  isOverheadDumbbellTricepsExtensionExercise,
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
  '/assets/aistudio/Anatomi_Ekstensi_Trisep_dengan_Dumbbell_4b78c8a4.png';
assert(
  OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL === expectedUrl,
  `OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Anatomi_Ekstensi_Trisep_dengan_Dumbbell_4b78c8a4.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Overhead Dumbbell Triceps Extension image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Overhead Dumbbell Triceps Extension PNG asset is valid non-empty file'
);

// Ensure all 47 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL),
  String(DUMBBELL_RDL_IMAGE_URL),
  String(DUMBBELL_GOBLET_SQUAT_IMAGE_URL),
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
  distinctUrls.size === 47,
  'All 47 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Overhead Dumbbell Triceps Extension
const positiveCases = [
  {
    id: 'overhead_dumbbell_triceps_extension',
    name: 'Overhead Dumbbell Triceps Extension',
    equipment: 'Dumbbell',
  },
  { id: 'overhead_dumbbell_triceps_extension' },
  {
    id: 'sub-overhead-db-tricep-ext',
    canonicalId: 'overhead_dumbbell_triceps_extension',
    name: 'Overhead Dumbbell Triceps Extension',
    equipment: 'Dumbbells',
  },
  {
    id: 'hyp-1-5',
    name: 'Overhead Dumbbell Triceps Extension',
    equipment: 'Dumbbells',
  },
  {
    id: 'ul-1-4',
    name: 'Overhead Dumbbell Triceps Extension',
    equipment: 'Matras / Dumbbells',
  },
  {
    name: 'Two-Hand Overhead Dumbbell Triceps Extension',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isOverheadDumbbellTricepsExtensionExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isDumbbellGobletSquatExercise(tc) === false &&
      isDumbbellRomanianDeadliftExercise(tc) === false &&
      isBarbellBackSquatExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isForearmPlankExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Overhead Dumbbell Triceps Extension',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'overhead-dumbbell-triceps-extension' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns overhead-dumbbell-triceps-extension with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Overhead Cable Triceps Extension, Cable Triceps Pushdown,
// Skull Crusher, Dumbbell Triceps Kickback, Resistance Band Overhead Extension, and Dips
// MUST NOT receive Overhead Dumbbell Triceps Extension image
const negativeCases = [
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Kabel Tali (Rope)' },
  { id: 'sub-overhead-cable-tricep-ext', name: 'Overhead Cable Triceps Extension (Rope)', equipment: 'Cable Machine' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
  { id: 'sub-cable-tricep-pushdown', name: 'Cable Triceps Pushdown (Rope / Straight Bar)', equipment: 'Cable Machine' },
  { id: 'skull_crusher', name: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)', equipment: 'EZ-Bar / Barbell & Bench' },
  { id: 'sub-skull-crusher', name: 'Skull Crusher (EZ-Bar Triceps Extension)', equipment: 'Barbell' },
  { id: 'dumbbell_triceps_kickback', name: 'Dumbbell Triceps Kickback', equipment: 'Dumbbell' },
  { id: 'sub-db-tricep-kickback', name: 'Dumbbell Triceps Kickback', equipment: 'Dumbbells' },
  { id: 'band_overhead_triceps_extension', name: 'Overhead Band Triceps Extension', equipment: 'Resistance Band' },
  { id: 'sub-band-overhead-tricep-ext', name: 'Overhead Resistance Band Triceps Extension', equipment: 'Resistance Band' },
  { id: 'parallel_bar_dips', name: 'Parallel Bar Dips', equipment: 'Dip Bars' },
  { id: 'tricep-extension', name: 'Cable Pushdown / Overhead Triceps Extension / Skull Crusher', equipment: 'cable' },
];

for (const tc of negativeCases) {
  assert(
    isOverheadDumbbellTricepsExtensionExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Overhead Dumbbell Triceps Extension image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'overhead-dumbbell-triceps-extension' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach overhead-dumbbell-triceps-extension image to ${tc.id || tc.name}`
  );
}

// Confirm sibling triceps exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Cable' })?.imageUrl ===
    OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  'Overhead Cable Triceps Extension retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable' })?.imageUrl ===
    CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  'Cable Triceps Pushdown retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'skull_crusher', name: 'Skull Crusher', equipment: 'Barbell' })?.imageUrl ===
    SKULL_CRUSHER_IMAGE_URL,
  'Skull Crusher retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_triceps_kickback', name: 'Dumbbell Triceps Kickback', equipment: 'Dumbbell' }) === null,
  'Dumbbell Triceps Kickback does NOT receive Overhead Dumbbell Triceps Extension image'
);

// Verify generic tricep-extension fallback remains without imageUrl and registry has 47 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['tricep-extension']?.imageUrl,
  'Generic tricep-extension fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'overhead-dumbbell-triceps-extension' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'overhead-cable-triceps-extension' && i.imageUrl === OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-triceps-pushdown' && i.imageUrl === CABLE_TRICEPS_PUSHDOWN_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'skull-crusher' && i.imageUrl === SKULL_CRUSHER_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`overhead_dumbbell_triceps_extension`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['overhead_dumbbell_triceps_extension'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical overhead_dumbbell_triceps_extension');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition overhead_dumbbell_triceps_extension resolves Overhead Dumbbell Triceps Extension illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'overhead_dumbbell_triceps_extension');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains overhead_dumbbell_triceps_extension');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment overhead_dumbbell_triceps_extension resolves Overhead Dumbbell Triceps Extension illustration'
);

const mockOverheadDbTricepUser: UserProfile = {
  id: 'u-overhead-db-triceps-visual-test',
  name: 'Overhead Dumbbell Triceps Visual Tester',
  email: 'overheaddbtriceps@test.local',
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
        id: 'overhead_dumbbell_triceps_extension',
        capabilityExerciseId: 'overhead_dumbbell_triceps_extension',
        exerciseName: 'Overhead Dumbbell Triceps Extension',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-odte-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'overhead_dumbbell_triceps_extension',
        capabilityExerciseId: 'overhead_dumbbell_triceps_extension',
        exerciseName: 'Overhead Dumbbell Triceps Extension',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    overhead_dumbbell_triceps_extension: [
      {
        id: 'po-odte-old',
        exerciseId: 'sub-overhead-db-tricep-ext',
        exerciseName: 'Overhead Dumbbell Triceps Extension',
        capabilityExerciseId: 'overhead_dumbbell_triceps_extension',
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
        id: 'po-odte-new',
        exerciseId: 'overhead_dumbbell_triceps_extension',
        exerciseName: 'Overhead Dumbbell Triceps Extension',
        capabilityExerciseId: 'overhead_dumbbell_triceps_extension',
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockOverheadDbTricepUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['overhead_dumbbell_triceps_extension']?.record.weightKg === 14 &&
    effective.resistanceMap['overhead_dumbbell_triceps_extension']?.baseline?.weightKg === 10,
  'PO <-> Registry sync preserves Overhead Dumbbell Triceps Extension baseline (10 kg) and latest weight (14 kg)'
);

const hypertrophyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const odteCatalogItem = catalog.find((item) => item.id === 'overhead_dumbbell_triceps_extension');
assert(Boolean(odteCatalogItem), 'Progressive Overload catalog exposes overhead_dumbbell_triceps_extension');
assert(
  getExerciseImageReference({
    id: odteCatalogItem!.id,
    canonicalId: odteCatalogItem!.definition?.id,
    name: odteCatalogItem!.name,
    equipment: odteCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for overhead_dumbbell_triceps_extension resolves Overhead Dumbbell Triceps Extension illustration'
);

const subOverheadDbTriceps = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-overhead-db-tricep-ext');
assert(
  Boolean(subOverheadDbTriceps),
  'SUBSTITUTION_EXERCISES contains sub-overhead-db-tricep-ext for Workout Menu'
);
assert(
  isOverheadDumbbellTricepsExtensionExercise(subOverheadDbTriceps) &&
    getExerciseImageReference(subOverheadDbTriceps)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-overhead-db-tricep-ext resolves Overhead Dumbbell Triceps Extension illustration via shared registry'
);

const adaptedHypertrophy = adaptProgramToUser(hypertrophyProgram, syncedUser);
const adaptedExercises = adaptedHypertrophy.adaptedProgram.schedule.flatMap((d) => d.exercises);
const odteMenuExercises = adaptedExercises.filter((ex) => isOverheadDumbbellTricepsExtensionExercise(ex));
assert(
  odteMenuExercises.length > 0,
  'Workout Menu includes Overhead Dumbbell Triceps Extension when user has dumbbells'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isOverheadDumbbellTricepsExtensionExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Overhead Dumbbell Triceps Extension illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Overhead Dumbbell Triceps Extension illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Anatomi_Ekstensi_Trisep_dengan_Dumbbell_4b78c8a4')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Overhead Dumbbell Triceps Extension visual integration checks passed.');
