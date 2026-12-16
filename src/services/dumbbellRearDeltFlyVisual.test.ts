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
  DUMBBELL_REAR_DELT_FLY_IMAGE_URL,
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
  isDumbbellRearDeltFlyExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Dumbbell_Rear_Delt_Fly_e5da025c.png';
assert(
  DUMBBELL_REAR_DELT_FLY_IMAGE_URL === expectedUrl,
  `DUMBBELL_REAR_DELT_FLY_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Dumbbell_Rear_Delt_Fly_e5da025c.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Rear Delt Fly image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Rear Delt Fly PNG asset is valid non-empty file'
);

// Ensure all 48 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
assert(distinctUrls.size === 48, 'All 48 exercises use distinct image URLs');

// 2. Positive identification strictly for Dumbbell Rear Delt Fly
const positiveCases = [
  {
    id: 'dumbbell_rear_delt_fly',
    name: 'Dumbbell Rear Delt Fly',
    equipment: 'Sepasang Dumbbell Ringan',
  },
  { id: 'dumbbell_rear_delt_fly' },
  {
    id: 'sub-db-rear-delt-fly',
    canonicalId: 'dumbbell_rear_delt_fly',
    name: 'Dumbbell Bent-Over Rear Delt Fly Mandiri',
    equipment: 'Dumbbells',
  },
  {
    id: 'hyp-4-3',
    name: 'Dumbbell Standing Bent-Over Rear Delt Fly',
    equipment: 'Dumbbells Ringan',
  },
  {
    id: 'bp-4-3',
    name: 'Dumbbell Rear Delt Fly (Bahu Belakang)',
    equipment: 'Dumbbells Ringan / Matras',
  },
  {
    id: 'ppl-2-3',
    name: 'Dumbbell Rear Delt Fly (Bahu Belakang)',
    equipment: 'Dumbbells Ringan / Matras',
  },
  {
    name: 'Chest-Supported Incline Rear Delt Fly',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellRearDeltFlyExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isReversePecDeckExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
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
      isParallelBarDipsExercise(tc) === false &&
      isOverheadDumbbellTricepsExtensionExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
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
      img.captionTitle === 'Dumbbell Rear Delt Fly',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-rear-delt-fly' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-rear-delt-fly with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Reverse Pec Deck / Machine Rear Delt Fly, Cable Rear Delt Fly,
// Dumbbell Lateral Raise, Cable Lateral Raise, Band Rear Delt Pull-Apart, Face Pull, Chest-Supported Row,
// and Dumbbell Chest Fly MUST NOT receive Dumbbell Rear Delt Fly image
const negativeCases = [
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' },
  { id: 'sub-reverse-pec-deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' },
  { id: 'machine_rear_delt_fly', name: 'Machine Rear Delt Fly', equipment: 'Mesin Gym' },
  { id: 'cable_rear_delt_fly', name: 'Cable Rear Delt Fly', equipment: 'Cable Machine' },
  { id: 'sub-cable-rear-delt-fly', name: 'Cable Rear Delt Reverse Fly (Bahu Belakang)', equipment: 'Cable Machine' },
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-lateral-raises', name: 'Dumbbell Lateral Raises Terkontrol', equipment: 'Dumbbells' },
  { id: 'cable_lateral_raise', name: 'Cable Lateral Raise', equipment: 'Cable Machine' },
  { id: 'band_rear_delt_pull_apart', name: 'Band Rear Delt Pull-Apart', equipment: 'Resistance Band' },
  { id: 'face_pull', name: 'Cable Face Pull', equipment: 'Cable Machine' },
  { id: 'chest_supported_row', name: 'Chest-Supported Row', equipment: 'Mesin Tumpuan Dada' },
  { id: 'sub-chest-supported-db-row', name: 'Chest-Supported Dumbbell Row di Incline Bench', equipment: 'Dumbbells & Incline Bench' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Chest Fly / Floor Fly', equipment: 'Dumbbell' },
  { id: 'sub-db-chest-fly-bench', name: 'Dumbbell Chest Fly di Flat Bench', equipment: 'Dumbbells & Bench' },
  { id: 'rear-delt-fly-variant', name: 'Rear Delt Fly (Dumbbell / Cable)', equipment: 'cable' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellRearDeltFlyExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Rear Delt Fly image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-rear-delt-fly' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-rear-delt-fly image to ${tc.id || tc.name}`
  );
}

// Confirm sibling exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' })?.imageUrl ===
    REVERSE_PEC_DECK_IMAGE_URL,
  'Reverse Pec Deck / Machine Rear Delt Fly retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'sub-cable-rear-delt-fly', name: 'Cable Rear Delt Reverse Fly (Bahu Belakang)', equipment: 'Cable Machine' }) === null,
  'Cable Rear Delt Reverse Fly does NOT receive Dumbbell Rear Delt Fly image'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Sepasang Dumbbell' })?.imageUrl ===
    DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  'Dumbbell Lateral Raise retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'chest_supported_row', name: 'Chest-Supported Row', equipment: 'Mesin' })?.imageUrl ===
    CHEST_SUPPORTED_ROW_IMAGE_URL,
  'Chest-Supported Row retains its own separate illustration'
);

// Verify generic rear-delt-fly-variant fallback remains without imageUrl and registry has 48 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['rear-delt-fly-variant']?.imageUrl,
  'Generic rear-delt-fly-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-rear-delt-fly' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'reverse-pec-deck' && i.imageUrl === REVERSE_PEC_DECK_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'lateral-raise-db' && i.imageUrl === DUMBBELL_LATERAL_RAISE_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_rear_delt_fly`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_rear_delt_fly'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_rear_delt_fly');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_rear_delt_fly resolves Dumbbell Rear Delt Fly illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_rear_delt_fly');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_rear_delt_fly');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_rear_delt_fly resolves Dumbbell Rear Delt Fly illustration'
);

const mockRearDeltUser: UserProfile = {
  id: 'u-db-rear-delt-visual-test',
  name: 'Dumbbell Rear Delt Visual Tester',
  email: 'dbreardelt@test.local',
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
        id: 'dumbbell_rear_delt_fly',
        capabilityExerciseId: 'dumbbell_rear_delt_fly',
        exerciseName: 'Dumbbell Rear Delt Fly',
        loadType: 'per_dumbbell',
        weightKg: 5,
        reps: 15,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-drdf-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_rear_delt_fly',
        capabilityExerciseId: 'dumbbell_rear_delt_fly',
        exerciseName: 'Dumbbell Rear Delt Fly',
        loadType: 'per_dumbbell',
        weightKg: 5,
        reps: 15,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_rear_delt_fly: [
      {
        id: 'po-drdf-old',
        exerciseId: 'sub-db-rear-delt-fly',
        exerciseName: 'Dumbbell Bent-Over Rear Delt Fly Mandiri',
        capabilityExerciseId: 'dumbbell_rear_delt_fly',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 6,
        setsCompleted: 3,
        repsCompleted: 14,
        loadType: 'per_dumbbell',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-drdf-new',
        exerciseId: 'dumbbell_rear_delt_fly',
        exerciseName: 'Dumbbell Rear Delt Fly',
        capabilityExerciseId: 'dumbbell_rear_delt_fly',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 7.5,
        setsCompleted: 3,
        repsCompleted: 15,
        loadType: 'per_dumbbell',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockRearDeltUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_rear_delt_fly']?.record.weightKg === 7.5 &&
    effective.resistanceMap['dumbbell_rear_delt_fly']?.baseline?.weightKg === 5,
  'PO <-> Registry sync preserves Dumbbell Rear Delt Fly baseline (5 kg) and latest weight (7.5 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const drdfCatalogItem = catalog.find((item) => item.id === 'dumbbell_rear_delt_fly');
assert(Boolean(drdfCatalogItem), 'Progressive Overload catalog exposes dumbbell_rear_delt_fly');
assert(
  getExerciseImageReference({
    id: drdfCatalogItem!.id,
    canonicalId: drdfCatalogItem!.definition?.id,
    name: drdfCatalogItem!.name,
    equipment: drdfCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_rear_delt_fly resolves Dumbbell Rear Delt Fly illustration'
);

const subDbRearDeltFly = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-db-rear-delt-fly');
assert(
  Boolean(subDbRearDeltFly),
  'SUBSTITUTION_EXERCISES contains sub-db-rear-delt-fly for Workout Menu'
);
assert(
  isDumbbellRearDeltFlyExercise(subDbRearDeltFly) &&
    getExerciseImageReference(subDbRearDeltFly)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-db-rear-delt-fly resolves Dumbbell Rear Delt Fly illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const drdfMenuExercises = adaptedExercises.filter((ex) => isDumbbellRearDeltFlyExercise(ex));
assert(
  drdfMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Rear Delt Fly when user has dumbbells'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isDumbbellRearDeltFlyExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell Rear Delt Fly illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell Rear Delt Fly illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Dumbbell_Rear_Delt_Fly_e5da025c')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Rear Delt Fly visual integration checks passed.');
