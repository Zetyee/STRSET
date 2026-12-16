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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Dumbbell_Pullover_72ab6ae8.png';
assert(
  DUMBBELL_PULLOVER_IMAGE_URL === expectedUrl,
  `DUMBBELL_PULLOVER_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Dumbbell_Pullover_72ab6ae8.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Pullover image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Pullover PNG asset is valid non-empty file'
);

// Ensure all 49 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
assert(distinctUrls.size === 49, 'All 49 exercises use distinct image URLs');

// 2. Positive identification strictly for Dumbbell Pullover
const positiveCases = [
  {
    id: 'dumbbell_pullover',
    name: 'Dumbbell Pullover',
    equipment: '1 Dumbbell & Matras / Bench',
  },
  { id: 'dumbbell_pullover' },
  {
    id: 'sub-db-pullover',
    canonicalId: 'dumbbell_pullover',
    name: 'Dumbbell Pullover di Matras / Lantai',
    equipment: 'Dumbbells & Matras',
  },
  {
    name: 'Cross-Bench Dumbbell Pullover',
    equipment: '1 Dumbbell & Flat Bench',
  },
  {
    name: 'Floor Dumbbell Pullover (Di Matras)',
    equipment: 'Dumbbell & Matras',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellPulloverExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellChestFlyExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isSeatedCableRowExercise(tc) === false &&
      isChestSupportedRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isOverheadDumbbellTricepsExtensionExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isDumbbellRearDeltFlyExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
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
      img.captionTitle === 'Dumbbell Pullover',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-pullover' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-pullover with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Chest Fly, Dumbbell Bench Press, Cable Pullover,
// Straight-Arm Pulldown, Barbell/Machine/Band Pullover, and Overhead Dumbbell Triceps Extension
// MUST NOT receive Dumbbell Pullover image
const negativeCases = [
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Chest Fly / Floor Fly', equipment: 'Dumbbell' },
  { id: 'sub-db-chest-fly-bench', name: 'Dumbbell Chest Fly di Flat Bench', equipment: 'Dumbbells & Bench' },
  { id: 'sub-db-floor-fly', name: 'Dumbbell Floor Fly di Matras', equipment: 'Dumbbells & Matras' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Bench Press', equipment: 'Dumbbells & Flat Bench' },
  { id: 'sub-db-chest-press', name: 'Dumbbell Chest Press di Flat Bench', equipment: 'Dumbbells & Bench' },
  { id: 'sub-db-floor-press', name: 'Dumbbell Floor Press', equipment: 'Dumbbells & Matras' },
  { id: 'cable_pullover', name: 'Cable Pullover', equipment: 'Cable Machine' },
  { id: 'sub-cable-pullover', name: 'Standing Cable Pullover', equipment: 'Cable Machine' },
  { id: 'straight_arm_pulldown', name: 'Cable Straight-Arm Pulldown', equipment: 'Cable Machine' },
  { id: 'barbell_pullover', name: 'Barbell Pullover', equipment: 'Barbell & Bench' },
  { id: 'band_pullover', name: 'Resistance Band Pullover', equipment: 'Resistance Band' },
  { id: 'overhead_dumbbell_triceps_extension', name: 'Overhead Dumbbell Triceps Extension', equipment: 'Dumbbell' },
  { id: 'skull_crusher', name: 'Skull Crusher', equipment: 'EZ-Bar / Barbell' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Cable Machine' },
  { id: 'bent-row-db', name: 'Dumbbell Bent-Over Row Mandiri', equipment: 'Dumbbells' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellPulloverExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Pullover image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-pullover' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-pullover image to ${tc.id || tc.name}`
  );
}

// Confirm sibling exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'dumbbell_floor_fly', name: 'Dumbbell Chest Fly / Floor Fly', equipment: 'Dumbbell' })?.imageUrl ===
    DUMBBELL_CHEST_FLY_IMAGE_URL,
  'Dumbbell Chest Fly retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells & Flat Bench' })?.imageUrl ===
    DUMBBELL_CHEST_PRESS_IMAGE_URL,
  'Dumbbell Bench Press retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'cable_pullover', name: 'Cable Pullover', equipment: 'Cable Machine' }) === null,
  'Cable Pullover does NOT receive Dumbbell Pullover image'
);
assert(
  getExerciseImageReference({ id: 'overhead_dumbbell_triceps_extension', name: 'Overhead Dumbbell Triceps Extension', equipment: 'Dumbbell' })?.imageUrl ===
    OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL,
  'Overhead Dumbbell Triceps Extension retains its own separate illustration'
);

// Verify generic bent-row-db fallback remains without imageUrl and registry has 49 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['bent-row-db']?.imageUrl,
  'Generic bent-row-db fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-pullover' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-fly' && i.imageUrl === DUMBBELL_CHEST_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_pullover`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_pullover'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_pullover');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_pullover resolves Dumbbell Pullover illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'dumbbell_pullover');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains dumbbell_pullover');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment dumbbell_pullover resolves Dumbbell Pullover illustration'
);

const mockPulloverUser: UserProfile = {
  id: 'u-db-pullover-visual-test',
  name: 'Dumbbell Pullover Visual Tester',
  email: 'dbpullover@test.local',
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
        id: 'dumbbell_pullover',
        capabilityExerciseId: 'dumbbell_pullover',
        exerciseName: 'Dumbbell Pullover',
        loadType: 'total_both',
        weightKg: 14,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dbp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_pullover',
        capabilityExerciseId: 'dumbbell_pullover',
        exerciseName: 'Dumbbell Pullover',
        loadType: 'total_both',
        weightKg: 14,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_pullover: [
      {
        id: 'po-dbp-old',
        exerciseId: 'sub-db-pullover',
        exerciseName: 'Dumbbell Pullover di Matras / Lantai',
        capabilityExerciseId: 'dumbbell_pullover',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 16,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'total_both',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dbp-new',
        exerciseId: 'dumbbell_pullover',
        exerciseName: 'Dumbbell Pullover',
        capabilityExerciseId: 'dumbbell_pullover',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 18,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPulloverUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_pullover']?.record.weightKg === 18 &&
    effective.resistanceMap['dumbbell_pullover']?.baseline?.weightKg === 14,
  'PO <-> Registry sync preserves Dumbbell Pullover baseline (14 kg) and latest weight (18 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const dbpCatalogItem = catalog.find((item) => item.id === 'dumbbell_pullover');
assert(Boolean(dbpCatalogItem), 'Progressive Overload catalog exposes dumbbell_pullover');
assert(
  getExerciseImageReference({
    id: dbpCatalogItem!.id,
    canonicalId: dbpCatalogItem!.definition?.id,
    name: dbpCatalogItem!.name,
    equipment: dbpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_pullover resolves Dumbbell Pullover illustration'
);

const subDbPullover = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-db-pullover');
assert(
  Boolean(subDbPullover),
  'SUBSTITUTION_EXERCISES contains sub-db-pullover for Workout Menu'
);
assert(
  isDumbbellPulloverExercise(subDbPullover) &&
    getExerciseImageReference(subDbPullover)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-db-pullover resolves Dumbbell Pullover illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const dbpMenuExercises = adaptedExercises.filter((ex) => isDumbbellPulloverExercise(ex));
assert(
  dbpMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Pullover when user has dumbbells without pull-up bar'
);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isDumbbellPulloverExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Dumbbell Pullover illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Dumbbell Pullover illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Dumbbell_Pullover_72ab6ae8')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Pullover visual integration checks passed.');
