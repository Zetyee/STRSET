import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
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
  '/assets/aistudio/Ilustrasi_Row_Dada__Posisi_Awal_dan_Kontraksi_074106b2.png';
assert(
  CHEST_SUPPORTED_ROW_IMAGE_URL === expectedUrl,
  `CHEST_SUPPORTED_ROW_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Row_Dada__Posisi_Awal_dan_Kontraksi_074106b2.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Chest-Supported Row image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Chest-Supported Row PNG asset is valid non-empty file'
);

// Ensure all 42 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 42,
  'All 42 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Chest-Supported Row (`chest_supported_row`, `sub-chest-supported-machine-row`, `chest-supported-row`)
const positiveCases = [
  {
    id: 'chest_supported_row',
    name: 'Chest-Supported Row',
    equipment: 'Mesin T-Bar Row / Incline Bench',
  },
  { id: 'chest_supported_row' },
  {
    id: 'chest_supported_row',
    name: 'Chest-Supported Row',
    equipment: 'Mesin Row / Incline Bench',
  },
  {
    id: 'sub-chest-supported-machine-row',
    canonicalId: 'chest_supported_row',
    name: 'Machine Chest-Supported Row (Bebas Beban Pinggang Bawah)',
    equipment: 'Mesin Row / T-Bar',
  },
  {
    id: 'chest-supported-row',
    name: 'Chest-Supported Row',
    equipment: 'Mesin Row / T-Bar',
  },
];

for (const tc of positiveCases) {
  assert(
    isChestSupportedRowExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isSeatedCableRowExercise(tc) === false &&
      isBarbellRowExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isBarbellEzBicepsCurlExercise(tc) === false &&
      isCableBicepsCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isForearmPlankExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Chest-Supported Row',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'chest-supported-row' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns chest-supported-row with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell Row, Seated Cable Row, One-Arm Dumbbell Row,
// Chest-Supported Dumbbell Row, Resistance Band Row, Inverted Row, Kettlebell Row, and non-row chest-supported movements
// MUST NOT receive Chest-Supported Row image
const negativeCases = [
  { id: 'barbell_row', name: 'Barbell Row (Bent-Over)', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-row', name: 'Barbell Bent-Over Row (Overhand / Underhand Grip)', equipment: 'Barbell' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' },
  { id: 'sub-cable-seated-row', name: 'Seated Cable Row (V-Bar / Wide Grip)', equipment: 'Cable Machine' },
  { id: 'one_arm_dumbbell_row', name: 'One-Arm Dumbbell Row', equipment: 'Dumbbell & Tumpuan' },
  { id: 'sub-one-arm-db-row', name: 'One-Arm Dumbbell Row (Bench Support)', equipment: 'Dumbbells & Bench' },
  { id: 'bent-row-db', name: 'Dumbbell Bent-Over Row (Mandiri Tanpa Bench)', equipment: 'Dumbbells' },
  { id: 'sub-standing-hinge-row', name: 'Dumbbell Standing Bent-Over Row Mandiri', equipment: 'Dumbbells' },
  { id: 'sub-chest-supported-db-row', name: 'Chest-Supported Dumbbell Row di Incline Bench', equipment: 'Dumbbells & Incline Bench' },
  { id: 'resistance_band_row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band' },
  { id: 'sub-band-row', name: 'Seated Resistance Band Row', equipment: 'Resistance Band' },
  { id: 'inverted_row', name: 'Inverted Row (Australian Pull-Up)', equipment: 'Bodyweight / Bar' },
  { id: 'kettlebell_row', name: 'Kettlebell Bent-Over Row', equipment: 'Kettlebell' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Cable Machine' },
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar' },
  { name: 'Chest-Supported Incline Lateral Raise', equipment: 'Dumbbells' },
  { name: 'Chest-Supported Incline Rear Delt Fly', equipment: 'Dumbbells' },
];

for (const tc of negativeCases) {
  assert(
    isChestSupportedRowExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Chest-Supported Row image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'chest-supported-row' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach chest-supported-row image to ${tc.id || tc.name}`
  );
}

// Confirm sibling rowing exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'barbell_row', name: 'Barbell Row (Bent-Over)', equipment: 'Barbell' })?.imageUrl ===
    BARBELL_ROW_IMAGE_URL,
  'Barbell Row retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' })?.imageUrl ===
    SEATED_CABLE_ROW_IMAGE_URL,
  'Seated Cable Row retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'one_arm_dumbbell_row', name: 'One-Arm Dumbbell Row', equipment: 'Dumbbells' })?.imageUrl ===
    ONE_ARM_DUMBBELL_ROW_IMAGE_URL,
  'One-Arm Dumbbell Row retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'inverted_row', name: 'Inverted Row', equipment: 'Bodyweight' })?.imageUrl ===
    INVERTED_ROW_IMAGE_URL,
  'Inverted Row retains its own separate illustration'
);

const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'chest-supported-row' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'seated-cable-row' && i.imageUrl === SEATED_CABLE_ROW_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-row' && i.imageUrl === BARBELL_ROW_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'one-arm-dumbbell-row' && i.imageUrl === ONE_ARM_DUMBBELL_ROW_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`chest_supported_row`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['chest_supported_row'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical chest_supported_row');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition chest_supported_row resolves Chest-Supported Row illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'chest_supported_row');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains chest_supported_row');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment chest_supported_row resolves Chest-Supported Row illustration'
);

const mockChestSupportedUser: UserProfile = {
  id: 'u-chest-supported-row-visual-test',
  name: 'Chest-Supported Row Visual Tester',
  email: 'chestsupportedrow@test.local',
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
        id: 'chest_supported_row',
        capabilityExerciseId: 'chest_supported_row',
        exerciseName: 'Chest-Supported Row',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-csr-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'chest_supported_row',
        capabilityExerciseId: 'chest_supported_row',
        exerciseName: 'Chest-Supported Row',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    chest_supported_row: [
      {
        id: 'po-csr-old',
        exerciseId: 'sub-chest-supported-machine-row',
        exerciseName: 'Machine Chest-Supported Row (Bebas Beban Pinggang Bawah)',
        capabilityExerciseId: 'chest_supported_row',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 40,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-csr-new',
        exerciseId: 'chest_supported_row',
        exerciseName: 'Chest-Supported Row',
        capabilityExerciseId: 'chest_supported_row',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 45,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'machine_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockChestSupportedUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['chest_supported_row']?.record.weightKg === 45 &&
    effective.resistanceMap['chest_supported_row']?.baseline?.weightKg === 35,
  'PO <-> Registry sync preserves Chest-Supported Row baseline (35 kg) and latest weight (45 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const chestSupportedRowCatalogItem = catalog.find((item) => item.id === 'chest_supported_row');
assert(Boolean(chestSupportedRowCatalogItem), 'Progressive Overload catalog exposes chest_supported_row');
assert(
  getExerciseImageReference({
    id: chestSupportedRowCatalogItem!.id,
    canonicalId: chestSupportedRowCatalogItem!.definition?.id,
    name: chestSupportedRowCatalogItem!.name,
    equipment: chestSupportedRowCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for chest_supported_row resolves Chest-Supported Row illustration'
);

const subChestSupportedRow = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-chest-supported-machine-row');
assert(
  Boolean(subChestSupportedRow),
  'SUBSTITUTION_EXERCISES contains sub-chest-supported-machine-row for Workout Menu'
);
assert(
  isChestSupportedRowExercise(subChestSupportedRow) &&
    getExerciseImageReference(subChestSupportedRow)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-chest-supported-machine-row resolves Chest-Supported Row illustration via shared registry'
);

const upperLowerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_upper_lower')!;
const adaptedUpperLower = adaptProgramToUser(upperLowerProgram, syncedUser);
const adaptedUpperLowerExercises = adaptedUpperLower.adaptedProgram.schedule.flatMap((d) => d.exercises);
const chestSupportedMenuExercises = adaptedUpperLowerExercises.filter((ex) =>
  isChestSupportedRowExercise(ex)
);
assert(
  chestSupportedMenuExercises.length > 0,
  'Workout Menu includes Chest-Supported Row on full_gym Upper/Lower schedule'
);
for (const ex of adaptedUpperLowerExercises) {
  const img = getExerciseImageReference(ex);
  if (isChestSupportedRowExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Chest-Supported Row illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Chest-Supported Row illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Row_Dada__Posisi_Awal_dan_Kontraksi_074106b2')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Chest-Supported Row visual integration checks passed.');
