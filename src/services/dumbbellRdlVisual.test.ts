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
  '/assets/aistudio/Ilustrasi_Anatomi_Romanian_Deadlift_7bc7677e.png';
assert(
  DUMBBELL_RDL_IMAGE_URL === expectedUrl,
  `DUMBBELL_RDL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Romanian_Deadlift_7bc7677e.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell RDL image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell RDL PNG asset is valid non-empty file'
);

// Ensure all 46 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 46,
  'All 46 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Romanian Deadlift (RDL)
const positiveCases = [
  {
    id: 'dumbbell_romanian_deadlift',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    equipment: 'Sepasang Dumbbell',
  },
  { id: 'dumbbell_romanian_deadlift' },
  {
    id: 'sub-db-rdl-floor',
    canonicalId: 'dumbbell_romanian_deadlift',
    name: 'Dumbbell Romanian Deadlift Mandiri (Tanpa Butuh Bench)',
    equipment: 'Dumbbells',
  },
  {
    id: 'hyp-2-2',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    equipment: 'Dumbbells',
  },
  {
    id: 'bp-5-2',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    equipment: 'Dumbbells / Lantai Rata',
  },
  {
    id: 'ppl-3-2',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    equipment: 'Dumbbells / Lantai Rata',
  },
  {
    name: 'Dumbbell Romanian Deadlift (RDL Terkontrol)',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellRomanianDeadliftExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isDumbbellGobletSquatExercise(tc) === false &&
      isBarbellBackSquatExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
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
      img.captionTitle === 'Dumbbell Romanian Deadlift (RDL)',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-rdl' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-rdl with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell RDL, Barbell Conventional Deadlift, Single-Leg RDL,
// Bodyweight Hip Hinge, hybrid slash entries, Good Morning, Dumbbell Sumo Deadlift, Kettlebell Swing,
// Glute Bridge, Seated Leg Curl, and Dumbbell Goblet Squat MUST NOT receive Dumbbell RDL image
const negativeCases = [
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell' },
  { id: 'sub-barbell-rdl', name: 'Barbell Romanian Deadlift (RDL Beban Terkontrol)', equipment: 'Barbell' },
  { id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-deadlift', name: 'Barbell Conventional Deadlift (Kontrol Penuh)', equipment: 'Barbell' },
  { id: 'bodyweight_rdl_hinge', name: 'Single-Leg Romanian Deadlift (Single-Leg RDL)', equipment: 'Tanpa Alat' },
  { id: 'sub-single-leg-rdl', name: 'Single-Leg Romanian Deadlift (Keseimbangan & Hamstring Bodyweight)', equipment: 'Tanpa Alat' },
  { id: 'cal-3-4', name: 'Single-Leg Romanian Deadlift (Hip Hinge & Hamstring Keseimbangan)', equipment: 'Lantai Rata / Matras' },
  { id: 'ex-1-3', name: 'Bodyweight Romanian Deadlift (Hip Hinge Terkontrol)', equipment: 'Lantai Rata / Matras' },
  { id: 'ex-3-1', name: 'Bodyweight Romanian Deadlift (Hinge)', equipment: 'Matras / Lantai' },
  { id: 'fb-split-3-1', name: 'Dumbbell Romanian Deadlift (RDL) / Single-Leg RDL', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'ul-5-1', name: 'Dumbbell Romanian Deadlift (RDL) / Hinge Terkontrol', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'sub-bodyweight-good-morning', name: 'Standing Good Morning (Engsel Pinggul Bodyweight)', equipment: 'Lantai Rata' },
  { id: 'dumbbell_sumo_deadlift', name: 'Dumbbell Sumo Deadlift', equipment: 'Dumbbells' },
  { id: 'kettlebell_swing', name: 'Kettlebell Swing', equipment: 'Kettlebell' },
  { id: 'glute_bridge', name: 'Glute Bridge di Matras', equipment: 'Matras' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' },
  { id: 'dumbbell_goblet_squat', name: 'Dumbbell Goblet Squat', equipment: '1 Dumbbell di Depan Dada' },
  { id: 'deadlift-rdl', name: 'Romanian Deadlift / Bodyweight Hip Hinge', equipment: 'bodyweight' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellRomanianDeadliftExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell RDL image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-rdl' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-rdl image to ${tc.id || tc.name}`
  );
}

// Confirm sibling hinge & posterior chain exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell' })?.imageUrl ===
    BARBELL_RDL_IMAGE_URL,
  'Barbell RDL retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell Olympic' })?.imageUrl ===
    BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  'Barbell Conventional Deadlift retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'bodyweight_rdl_hinge', name: 'Single-Leg RDL', equipment: 'Tanpa Alat' })?.imageUrl ===
    SINGLE_LEG_RDL_IMAGE_URL,
  'Single-Leg RDL retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbells' })?.imageUrl ===
    DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
  'Dumbbell Goblet Squat retains its own separate illustration'
);

// Verify generic deadlift-rdl fallback remains without imageUrl and registry has 46 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['deadlift-rdl']?.imageUrl,
  'Generic deadlift-rdl fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-rdl' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-rdl' && i.imageUrl === BARBELL_RDL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-conventional-deadlift' && i.imageUrl === BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'single-leg-rdl' && i.imageUrl === SINGLE_LEG_RDL_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_romanian_deadlift`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_romanian_deadlift'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_romanian_deadlift');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_romanian_deadlift resolves Dumbbell RDL illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_romanian_deadlift');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_romanian_deadlift');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_romanian_deadlift resolves Dumbbell RDL illustration'
);

const mockDumbbellRdlUser: UserProfile = {
  id: 'u-dumbbell-rdl-visual-test',
  name: 'Dumbbell RDL Visual Tester',
  email: 'dumbbellrdl@test.local',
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
        id: 'dumbbell_romanian_deadlift',
        capabilityExerciseId: 'dumbbell_romanian_deadlift',
        exerciseName: 'Dumbbell Romanian Deadlift (RDL)',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-drdl-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_romanian_deadlift',
        capabilityExerciseId: 'dumbbell_romanian_deadlift',
        exerciseName: 'Dumbbell Romanian Deadlift (RDL)',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_romanian_deadlift: [
      {
        id: 'po-drdl-old',
        exerciseId: 'sub-db-rdl-floor',
        exerciseName: 'Dumbbell Romanian Deadlift Mandiri (Tanpa Butuh Bench)',
        capabilityExerciseId: 'dumbbell_romanian_deadlift',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 16,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-drdl-new',
        exerciseId: 'dumbbell_romanian_deadlift',
        exerciseName: 'Dumbbell Romanian Deadlift (RDL)',
        capabilityExerciseId: 'dumbbell_romanian_deadlift',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 18,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockDumbbellRdlUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_romanian_deadlift']?.record.weightKg === 18 &&
    effective.resistanceMap['dumbbell_romanian_deadlift']?.baseline?.weightKg === 14,
  'PO <-> Registry sync preserves Dumbbell RDL baseline (14 kg) and latest weight (18 kg)'
);

const hypertrophyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const dumbbellRdlCatalogItem = catalog.find((item) => item.id === 'dumbbell_romanian_deadlift');
assert(Boolean(dumbbellRdlCatalogItem), 'Progressive Overload catalog exposes dumbbell_romanian_deadlift');
assert(
  getExerciseImageReference({
    id: dumbbellRdlCatalogItem!.id,
    canonicalId: dumbbellRdlCatalogItem!.definition?.id,
    name: dumbbellRdlCatalogItem!.name,
    equipment: dumbbellRdlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_romanian_deadlift resolves Dumbbell RDL illustration'
);

const subDbRdl = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-db-rdl-floor');
assert(
  Boolean(subDbRdl),
  'SUBSTITUTION_EXERCISES contains sub-db-rdl-floor for Workout Menu'
);
assert(
  isDumbbellRomanianDeadliftExercise(subDbRdl) &&
    getExerciseImageReference(subDbRdl)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-db-rdl-floor resolves Dumbbell RDL illustration via shared registry'
);

const adaptedHypertrophy = adaptProgramToUser(hypertrophyProgram, syncedUser);
const adaptedExercises = adaptedHypertrophy.adaptedProgram.schedule.flatMap((d) => d.exercises);
const dumbbellRdlMenuExercises = adaptedExercises.filter((ex) => isDumbbellRomanianDeadliftExercise(ex));
assert(
  dumbbellRdlMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Romanian Deadlift (RDL) when user has home dumbbells'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isDumbbellRomanianDeadliftExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell RDL illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell RDL illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Romanian_Deadlift_7bc7677e')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Romanian Deadlift (RDL) visual integration checks passed.');
