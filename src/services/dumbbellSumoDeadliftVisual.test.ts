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
  DUMBBELL_PULLOVER_IMAGE_URL,
  DUMBBELL_RDL_IMAGE_URL,
  DUMBBELL_REAR_DELT_FLY_IMAGE_URL,
  DUMBBELL_SHOULDER_PRESS_IMAGE_URL,
  DUMBBELL_SUMO_DEADLIFT_IMAGE_URL,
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
  isDumbbellPulloverExercise,
  isDumbbellRearDeltFlyExercise,
  isDumbbellRomanianDeadliftExercise,
  isDumbbellShoulderPressExercise,
  isDumbbellSumoDeadliftExercise,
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
import { adaptProgramToUser } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Deadlift_Sumo_9c49fd8a.png';
assert(
  DUMBBELL_SUMO_DEADLIFT_IMAGE_URL === expectedUrl,
  `DUMBBELL_SUMO_DEADLIFT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Deadlift_Sumo_9c49fd8a.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Sumo Deadlift image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Sumo Deadlift PNG asset is valid non-empty file'
);

// Ensure all 50 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(DUMBBELL_SUMO_DEADLIFT_IMAGE_URL),
  String(DUMBBELL_PULLOVER_IMAGE_URL),
  String(DUMBBELL_REAR_DELT_FLY_IMAGE_URL),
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
assert(distinctUrls.size === 50, 'All 50 exercises use distinct image URLs');

// 2. Positive identification strictly for Dumbbell Sumo Deadlift
const positiveCases = [
  {
    id: 'dumbbell_sumo_deadlift',
    name: 'Dumbbell Sumo Deadlift',
    equipment: 'Dumbbell',
  },
  { id: 'dumbbell_sumo_deadlift' },
  {
    id: 'hyp-5-1',
    name: 'Dumbbell Sumo Deadlift di Lantai',
    equipment: 'Dumbbells',
  },
  {
    name: 'Sumo Stance Dumbbell Deadlift (Di Lantai)',
    equipment: 'Dumbbell',
  },
  {
    name: 'Elevated Deficit Dumbbell Sumo Deadlift',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellSumoDeadliftExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isDumbbellGobletSquatExercise(tc) === false &&
      isBarbellBackSquatExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isForearmPlankExercise(tc) === false &&
      isDumbbellPulloverExercise(tc) === false &&
      isDumbbellRearDeltFlyExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isOverheadDumbbellTricepsExtensionExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isDumbbellChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Dumbbell Sumo Deadlift',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-sumo-deadlift' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-sumo-deadlift with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Romanian Deadlift, Barbell Sumo Deadlift,
// Dumbbell Conventional Deadlift, Barbell Conventional Deadlift, Barbell RDL, Single-Leg RDL,
// Dumbbell Goblet Squat, and Bodyweight Sumo Squat MUST NOT receive Dumbbell Sumo Deadlift image
const negativeCases = [
  { id: 'dumbbell_romanian_deadlift', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'sub-db-rdl-floor', name: 'Dumbbell Romanian Deadlift Mandiri (Tanpa Butuh Bench)', equipment: 'Dumbbells' },
  { id: 'hyp-2-2', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'sumo_deadlift', name: 'Sumo Barbell Deadlift', equipment: 'Barbell' },
  { id: 'barbell_sumo_deadlift', name: 'Barbell Sumo Deadlift', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-sumo-deadlift', name: 'Barbell Sumo Deadlift', equipment: 'Barbell' },
  { id: 'dumbbell_conventional_deadlift', name: 'Dumbbell Conventional Deadlift', equipment: 'Dumbbells' },
  { id: 'sub-db-conventional-deadlift', name: 'Dumbbell Conventional Deadlift', equipment: 'Dumbbells' },
  { id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell' },
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell' },
  { id: 'bodyweight_rdl_hinge', name: 'Single-Leg RDL', equipment: 'Tanpa Alat' },
  { id: 'dumbbell_goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbells' },
  { id: 'squat-sumo', name: 'Sumo Squat di Lantai', equipment: 'Tanpa Alat' },
  { id: 'kettlebell_sumo_deadlift', name: 'Kettlebell Sumo Deadlift', equipment: 'Kettlebell' },
  { id: 'deadlift-rdl', name: 'Romanian Deadlift / Bodyweight Hip Hinge', equipment: 'bodyweight' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellSumoDeadliftExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Sumo Deadlift image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-sumo-deadlift' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-sumo-deadlift image to ${tc.id || tc.name}`
  );
}

// Confirm sibling hinge & squat exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'dumbbell_romanian_deadlift', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' })?.imageUrl ===
    DUMBBELL_RDL_IMAGE_URL,
  'Dumbbell Romanian Deadlift retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'sumo_deadlift', name: 'Sumo Barbell Deadlift', equipment: 'Barbell' }) === null,
  'Barbell Sumo Deadlift does NOT receive Dumbbell Sumo Deadlift image'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_conventional_deadlift', name: 'Dumbbell Conventional Deadlift', equipment: 'Dumbbells' }) === null,
  'Dumbbell Conventional Deadlift does NOT receive Dumbbell Sumo Deadlift image'
);
assert(
  getExerciseImageReference({ id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell' })?.imageUrl ===
    BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  'Barbell Conventional Deadlift retains its own separate illustration'
);

// Verify generic deadlift-rdl fallback remains without imageUrl and registry has 50 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['deadlift-rdl']?.imageUrl,
  'Generic deadlift-rdl fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-sumo-deadlift' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-rdl' && i.imageUrl === DUMBBELL_RDL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-conventional-deadlift' && i.imageUrl === BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_sumo_deadlift`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_sumo_deadlift'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_sumo_deadlift');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_sumo_deadlift resolves Dumbbell Sumo Deadlift illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_sumo_deadlift');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_sumo_deadlift');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_sumo_deadlift resolves Dumbbell Sumo Deadlift illustration'
);

const mockSumoDeadliftUser: UserProfile = {
  id: 'u-db-sumo-deadlift-visual-test',
  name: 'Dumbbell Sumo Deadlift Visual Tester',
  email: 'dbsumodeadlift@test.local',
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
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['dumbbells', 'mat'],
    dumbbellRecords: [
      {
        id: 'dumbbell_sumo_deadlift',
        capabilityExerciseId: 'dumbbell_sumo_deadlift',
        exerciseName: 'Dumbbell Sumo Deadlift',
        loadType: 'total_both',
        weightKg: 24,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dbsd-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_sumo_deadlift',
        capabilityExerciseId: 'dumbbell_sumo_deadlift',
        exerciseName: 'Dumbbell Sumo Deadlift',
        loadType: 'total_both',
        weightKg: 24,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_sumo_deadlift: [
      {
        id: 'po-dbsd-old',
        exerciseId: 'hyp-5-1',
        exerciseName: 'Dumbbell Sumo Deadlift di Lantai',
        capabilityExerciseId: 'dumbbell_sumo_deadlift',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 28,
        setsCompleted: 4,
        repsCompleted: 12,
        loadType: 'total_both',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dbsd-new',
        exerciseId: 'dumbbell_sumo_deadlift',
        exerciseName: 'Dumbbell Sumo Deadlift',
        capabilityExerciseId: 'dumbbell_sumo_deadlift',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 32,
        setsCompleted: 4,
        repsCompleted: 12,
        loadType: 'total_both',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSumoDeadliftUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_sumo_deadlift']?.record.weightKg === 32 &&
    effective.resistanceMap['dumbbell_sumo_deadlift']?.baseline?.weightKg === 24,
  'PO <-> Registry sync preserves Dumbbell Sumo Deadlift baseline (24 kg) and latest weight (32 kg)'
);

const hypertrophyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const dbsdCatalogItem = catalog.find((item) => item.id === 'dumbbell_sumo_deadlift');
assert(Boolean(dbsdCatalogItem), 'Progressive Overload catalog exposes dumbbell_sumo_deadlift');
assert(
  getExerciseImageReference({
    id: dbsdCatalogItem!.id,
    canonicalId: dbsdCatalogItem!.definition?.id,
    name: dbsdCatalogItem!.name,
    equipment: dbsdCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_sumo_deadlift resolves Dumbbell Sumo Deadlift illustration'
);

const rawHypertrophyExercises = hypertrophyProgram.schedule.flatMap((d) => d.exercises);
const rawSumoMenuExercises = rawHypertrophyExercises.filter((ex) => isDumbbellSumoDeadliftExercise(ex));
assert(
  rawSumoMenuExercises.length === 1 && rawSumoMenuExercises[0].id === 'hyp-5-1',
  'Workout Menu template hypertrophy_builder includes Dumbbell Sumo Deadlift (hyp-5-1)'
);
for (const ex of rawHypertrophyExercises) {
  const img = getExerciseImageReference(ex);
  if (ex.id === 'hyp-5-1') {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell Sumo Deadlift illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell Sumo Deadlift illustration`
    );
  }
}

const adaptedHypertrophy = adaptProgramToUser(hypertrophyProgram, syncedUser);
const adaptedExercises = adaptedHypertrophy.adaptedProgram.schedule.flatMap((d) => d.exercises);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (ex.name.toLowerCase().includes('romanian') || /\brdl\b/i.test(ex.name)) {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `Adapted exercise (${ex.name}) does NOT mis-resolve Dumbbell Sumo Deadlift illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Deadlift_Sumo_9c49fd8a')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Sumo Deadlift visual integration checks passed.');
