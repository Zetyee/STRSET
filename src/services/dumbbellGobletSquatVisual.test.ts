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
  isDumbbellGobletSquatExercise,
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
  '/assets/aistudio/Ilustrasi_Goblet_Squat_Anatomi_Otot_8eecc47d.png';
assert(
  DUMBBELL_GOBLET_SQUAT_IMAGE_URL === expectedUrl,
  `DUMBBELL_GOBLET_SQUAT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Goblet_Squat_Anatomi_Otot_8eecc47d.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Goblet Squat image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Goblet Squat PNG asset is valid non-empty file'
);

// Ensure all 45 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 45,
  'All 45 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Goblet Squat (`dumbbell_goblet_squat`, `sub-db-goblet-squat`, `hyp-2-1`)
const positiveCases = [
  {
    id: 'dumbbell_goblet_squat',
    name: 'Dumbbell Goblet Squat',
    equipment: '1 Dumbbell di Depan Dada',
  },
  { id: 'dumbbell_goblet_squat' },
  {
    id: 'sub-db-goblet-squat',
    canonicalId: 'dumbbell_goblet_squat',
    name: 'Dumbbell Goblet Squat (Beban di Dada)',
    equipment: 'Dumbbells',
  },
  {
    id: 'hyp-2-1',
    name: 'Dumbbell Goblet Squat Terkontrol',
    equipment: 'Dumbbells',
  },
  {
    id: 'goblet_squat',
    name: 'Dumbbell Goblet Squat',
    equipment: 'Dumbbells',
  },
  {
    name: 'Goblet Squat (Didekap di Dada)',
    equipment: 'Dumbbell',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellGobletSquatExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellBackSquatExercise(tc) === false &&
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
      isDumbbellChestPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isForearmPlankExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Dumbbell Goblet Squat',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-goblet-squat' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-goblet-squat with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell Back Squat, Smith Machine Squat, Bodyweight Squat,
// Kettlebell Goblet Squat, Split/Bulgarian/Pistol/Sumo Squat, Leg Press, Leg Extension,
// Dumbbell RDL, and hybrid bodyweight template slots MUST NOT receive Dumbbell Goblet Squat image
const negativeCases = [
  { id: 'barbell_back_squat', name: 'Barbell Back Squat', equipment: 'Barbell & Squat Rack' },
  { id: 'sub-barbell-back-squat', name: 'Barbell Back Squat (Kekuatan Kaki Utama)', equipment: 'Barbell' },
  { id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'sub-smith-squat', name: 'Smith Machine Squat (Stabilitas Jalur Rel)', equipment: 'Smith Machine' },
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Tanpa Alat' },
  { id: 'squat-bodyweight', name: 'Bodyweight Squat Terkontrol di Lantai', equipment: 'Bodyweight' },
  { id: 'sub-bodyweight-squat', name: 'Bodyweight Squat Terkontrol', equipment: 'Bodyweight' },
  { id: 'kettlebell_goblet_squat', name: 'Kettlebell Goblet Squat', equipment: '1 Kettlebell' },
  { id: 'sub-kettlebell-goblet-squat', name: 'Kettlebell Goblet Squat', equipment: 'Kettlebell' },
  { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', equipment: 'Dumbbells & Bench' },
  { id: 'sub-bulgarian-split-squat', name: 'Dumbbell Bulgarian Split Squat', equipment: 'Dumbbells & Bench' },
  { id: 'pistol_squat', name: 'Pistol Squat Progression', equipment: 'Bodyweight' },
  { id: 'sumo_squat', name: 'Sumo Squat di Lantai', equipment: 'Bodyweight' },
  { id: 'squat-variant', name: 'Variasi Squat (Goblet / Barbell Back Squat / Smith / Single-Leg)', equipment: 'Bodyweight' },
  { id: 'fb-1-1', name: 'Bodyweight / Dumbbell Goblet Squat (Tempo 3-1-1)', equipment: 'Matras / Dumbbell di Dada' },
  { id: 'fb-split-1-1', name: 'Dumbbell Goblet Squat / Bodyweight Squat Terkontrol', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'ul-2-1', name: 'Dumbbell Goblet Squat / Bodyweight Squat Terkontrol', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'bp-5-1', name: 'Dumbbell Goblet Squat / Deep Squat di Lantai', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'ppl-3-1', name: 'Dumbbell Goblet Squat / Deep Bodyweight Squat', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Mesin Leg Press' },
  { id: 'leg_extension', name: 'Leg Extension', equipment: 'Mesin Leg Extension' },
  { id: 'dumbbell_romanian_deadlift', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellGobletSquatExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Goblet Squat image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-goblet-squat' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-goblet-squat image to ${tc.id || tc.name}`
  );
}

// Confirm sibling squat exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'barbell_back_squat', name: 'Barbell Back Squat', equipment: 'Barbell' })?.imageUrl ===
    BARBELL_BACK_SQUAT_IMAGE_URL,
  'Barbell Back Squat retains its own separate illustration'
);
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
  getExerciseImageReference({ id: 'kettlebell_goblet_squat', name: 'Kettlebell Goblet Squat', equipment: 'Kettlebell' }) === null,
  'Kettlebell Goblet Squat does NOT receive Dumbbell Goblet Squat image'
);

// Verify generic squat-variant fallback remains without imageUrl and registry has 45 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['squat-variant']?.imageUrl,
  'Generic squat-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-goblet-squat' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-back-squat' && i.imageUrl === BARBELL_BACK_SQUAT_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'smith-machine-squat' && i.imageUrl === SMITH_MACHINE_SQUAT_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'squat-bodyweight' && i.imageUrl === BODYWEIGHT_SQUAT_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_goblet_squat`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_goblet_squat'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_goblet_squat');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_goblet_squat resolves Dumbbell Goblet Squat illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_goblet_squat');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_goblet_squat');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_goblet_squat resolves Dumbbell Goblet Squat illustration'
);

const mockGobletSquatUser: UserProfile = {
  id: 'u-dumbbell-goblet-squat-visual-test',
  name: 'Dumbbell Goblet Squat Visual Tester',
  email: 'gobletsquat@test.local',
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
    hasBench: false,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['dumbbells', 'mat'],
    dumbbellRecords: [
      {
        id: 'dumbbell_goblet_squat',
        capabilityExerciseId: 'dumbbell_goblet_squat',
        exerciseName: 'Dumbbell Goblet Squat',
        loadType: 'total_both',
        weightKg: 16,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dgs-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_goblet_squat',
        capabilityExerciseId: 'dumbbell_goblet_squat',
        exerciseName: 'Dumbbell Goblet Squat',
        loadType: 'total_both',
        weightKg: 16,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_goblet_squat: [
      {
        id: 'po-dgs-old',
        exerciseId: 'sub-db-goblet-squat',
        exerciseName: 'Dumbbell Goblet Squat (Beban di Dada)',
        capabilityExerciseId: 'dumbbell_goblet_squat',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 18,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'total_both',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dgs-new',
        exerciseId: 'dumbbell_goblet_squat',
        exerciseName: 'Dumbbell Goblet Squat',
        capabilityExerciseId: 'dumbbell_goblet_squat',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 20,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'total_both',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockGobletSquatUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_goblet_squat']?.record.weightKg === 20 &&
    effective.resistanceMap['dumbbell_goblet_squat']?.baseline?.weightKg === 16,
  'PO <-> Registry sync preserves Dumbbell Goblet Squat baseline (16 kg) and latest weight (20 kg)'
);

const hypertrophyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const gobletSquatCatalogItem = catalog.find((item) => item.id === 'dumbbell_goblet_squat');
assert(Boolean(gobletSquatCatalogItem), 'Progressive Overload catalog exposes dumbbell_goblet_squat');
assert(
  getExerciseImageReference({
    id: gobletSquatCatalogItem!.id,
    canonicalId: gobletSquatCatalogItem!.definition?.id,
    name: gobletSquatCatalogItem!.name,
    equipment: gobletSquatCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_goblet_squat resolves Dumbbell Goblet Squat illustration'
);

const subDbGobletSquat = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-db-goblet-squat');
assert(
  Boolean(subDbGobletSquat),
  'SUBSTITUTION_EXERCISES contains sub-db-goblet-squat for Workout Menu'
);
assert(
  isDumbbellGobletSquatExercise(subDbGobletSquat) &&
    getExerciseImageReference(subDbGobletSquat)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-db-goblet-squat resolves Dumbbell Goblet Squat illustration via shared registry'
);

const adaptedHypertrophy = adaptProgramToUser(hypertrophyProgram, syncedUser);
const adaptedExercises = adaptedHypertrophy.adaptedProgram.schedule.flatMap((d) => d.exercises);
const gobletSquatMenuExercises = adaptedExercises.filter((ex) => isDumbbellGobletSquatExercise(ex));
assert(
  gobletSquatMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Goblet Squat when user has home dumbbells'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isDumbbellGobletSquatExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell Goblet Squat illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell Goblet Squat illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Goblet_Squat_Anatomi_Otot_8eecc47d')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Goblet Squat visual integration checks passed.');
