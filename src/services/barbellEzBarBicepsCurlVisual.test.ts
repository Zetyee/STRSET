import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
  BARBELL_RDL_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_BICEPS_CURL_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_LATERAL_RAISE_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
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
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
  isCableTricepsPushdownExercise,
  isCalfRaiseMachineExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Biceps_Curl_b3fcd6c0.png';
assert(
  BARBELL_EZ_BICEPS_CURL_IMAGE_URL === expectedUrl,
  `BARBELL_EZ_BICEPS_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Gerakan_Biceps_Curl_b3fcd6c0.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Barbell / EZ-Bar Biceps Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Barbell / EZ-Bar Biceps Curl PNG asset is valid non-empty file'
);

// Ensure all 39 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 39,
  'All 39 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Barbell / EZ-Bar Biceps Curl (`barbell_ez_biceps_curl`, `sub-barbell-bicep-curl`, `barbell-ez-biceps-curl`)
const positiveCases = [
  {
    id: 'barbell_ez_biceps_curl',
    name: 'Barbell / EZ-Bar Biceps Curl',
    equipment: 'EZ-Bar / Barbell Lurus',
  },
  { id: 'barbell_ez_biceps_curl' },
  {
    id: 'sub-barbell-bicep-curl',
    canonicalId: 'barbell_ez_biceps_curl',
    name: 'Barbell Standing Bicep Curl',
    equipment: 'Barbell',
  },
  {
    id: 'barbell-ez-biceps-curl',
    name: 'Standing EZ-Bar Biceps Curl',
    equipment: 'EZ-Bar',
  },
];

for (const tc of positiveCases) {
  assert(
    isBarbellEzBicepsCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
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
      img.captionTitle === 'Barbell / EZ-Bar Biceps Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'barbell-ez-biceps-curl' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns barbell-ez-biceps-curl with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Biceps Curl, Hammer Curl, Cable Biceps Curl, Preacher Curl,
// Resistance Band Biceps Curl, EZ-Bar Skull Crusher, Wrist Curl, Reverse Curl, and Leg Curls MUST NOT receive Barbell / EZ-Bar Biceps Curl image
const negativeCases = [
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-bicep-curl', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-hammer-curls', name: 'Dumbbell Hammer Curls', equipment: 'Dumbbells' },
  { id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Mesin Kabel Bawah (Straight Bar / Handle)' },
  { id: 'sub-cable-bicep-curl', name: 'Cable Biceps Curl (Straight Bar / Supinasi)', equipment: 'Cable Machine' },
  { id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Bangku Preacher / Mesin Preacher' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine', equipment: 'Gym Machine' },
  { id: 'ez_bar_preacher_curl', name: 'EZ-Bar Preacher Curl', equipment: 'EZ-Bar & Preacher Bench' },
  { id: 'sub-band-bicep-curl', name: 'Resistance Band Biceps Curl', equipment: 'Resistance Band' },
  { id: 'skull_crusher', name: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)', equipment: 'EZ-Bar / Barbell & Flat Bench' },
  { id: 'sub-skull-crusher', name: 'Skull Crusher / Lying EZ-Bar Triceps Extension', equipment: 'Barbell / EZ-Bar & Bench' },
  { id: 'barbell_reverse_curl', name: 'Barbell Reverse Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'barbell_wrist_curl', name: 'Barbell Wrist Curl', equipment: 'Barbell' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'bicep-curl-variant', name: 'Variasi Biceps Curl (Cable / Barbell / Band)', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isBarbellEzBicepsCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Barbell / EZ-Bar Biceps Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'barbell-ez-biceps-curl' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach barbell-ez-biceps-curl image to ${tc.id || tc.name}`
  );
}

// Confirm sibling curl & EZ-bar exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Dumbbells' })?.imageUrl ===
    DUMBBELL_BICEPS_CURL_IMAGE_URL,
  'Dumbbell Biceps Curl retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Dumbbells' })?.imageUrl ===
    HAMMER_CURL_IMAGE_URL,
  'Hammer Curl retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Preacher Bench / Mesin' })?.imageUrl ===
    MACHINE_PREACHER_CURL_IMAGE_URL,
  'Machine Preacher Curl retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'skull_crusher', name: 'Skull Crusher (Lying EZ-Bar Triceps Extension)', equipment: 'EZ-Bar & Bench' })?.imageUrl ===
    SKULL_CRUSHER_IMAGE_URL,
  'Skull Crusher (EZ-Bar Triceps) retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Cable Machine' })?.imageUrl ===
    CABLE_BICEPS_CURL_IMAGE_URL,
  'Cable Biceps Curl retains its own separate illustration'
);

// Verify generic bicep-curl-variant fallback remains without imageUrl and registry has 39 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['bicep-curl-variant']?.imageUrl,
  'Generic bicep-curl-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'barbell-ez-biceps-curl' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'bicep-curl-db' && i.imageUrl === DUMBBELL_BICEPS_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'hammer-curl-db' && i.imageUrl === HAMMER_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'preacher-curl-machine' && i.imageUrl === MACHINE_PREACHER_CURL_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`barbell_ez_biceps_curl`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['barbell_ez_biceps_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical barbell_ez_biceps_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition barbell_ez_biceps_curl resolves Barbell / EZ-Bar Biceps Curl illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'barbell_ez_biceps_curl');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains barbell_ez_biceps_curl');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment barbell_ez_biceps_curl resolves Barbell / EZ-Bar Biceps Curl illustration'
);

const mockBarbellCurlUser: UserProfile = {
  id: 'u-barbell-ez-curl-visual-test',
  name: 'Barbell Curl Visual Tester',
  email: 'barbellcurl@test.local',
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
        id: 'barbell_ez_biceps_curl',
        capabilityExerciseId: 'barbell_ez_biceps_curl',
        exerciseName: 'Barbell / EZ-Bar Biceps Curl',
        loadType: 'barbell_total',
        weightKg: 25,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-bbc-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'barbell_ez_biceps_curl',
        capabilityExerciseId: 'barbell_ez_biceps_curl',
        exerciseName: 'Barbell / EZ-Bar Biceps Curl',
        loadType: 'barbell_total',
        weightKg: 25,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    barbell_ez_biceps_curl: [
      {
        id: 'po-bbc-old',
        exerciseId: 'sub-barbell-bicep-curl',
        exerciseName: 'Barbell Standing Bicep Curl',
        capabilityExerciseId: 'barbell_ez_biceps_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 27.5,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'barbell_total',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-bbc-new',
        exerciseId: 'barbell_ez_biceps_curl',
        exerciseName: 'Barbell / EZ-Bar Biceps Curl',
        capabilityExerciseId: 'barbell_ez_biceps_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 30,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'barbell_total',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockBarbellCurlUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['barbell_ez_biceps_curl']?.record.weightKg === 30 &&
    effective.resistanceMap['barbell_ez_biceps_curl']?.baseline?.weightKg === 25,
  'PO <-> Registry sync preserves Barbell / EZ-Bar Biceps Curl baseline (25 kg) and latest weight (30 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const barbellCurlCatalogItem = catalog.find((item) => item.id === 'barbell_ez_biceps_curl');
assert(Boolean(barbellCurlCatalogItem), 'Progressive Overload catalog exposes barbell_ez_biceps_curl');
assert(
  getExerciseImageReference({
    id: barbellCurlCatalogItem!.id,
    canonicalId: barbellCurlCatalogItem!.definition?.id,
    name: barbellCurlCatalogItem!.name,
    equipment: barbellCurlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for barbell_ez_biceps_curl resolves Barbell / EZ-Bar Biceps Curl illustration'
);

const subBarbellCurl = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-barbell-bicep-curl');
assert(Boolean(subBarbellCurl), 'SUBSTITUTION_EXERCISES contains sub-barbell-bicep-curl for Workout Menu');
assert(
  isBarbellEzBicepsCurlExercise(subBarbellCurl) &&
    getExerciseImageReference(subBarbellCurl)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-barbell-bicep-curl resolves Barbell / EZ-Bar Biceps Curl illustration via shared registry'
);

// Verify Workout Menu adaptation never assigns Barbell / EZ-Bar Biceps Curl image to non-barbell curls
const adaptedBodyPart = adaptProgramToUser(bodyPartProgram, syncedUser);
const adaptedExercises = adaptedBodyPart.adaptedProgram.schedule.flatMap((d) => d.exercises);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isBarbellEzBicepsCurlExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu barbell curl exercise (${ex.name}) resolves Barbell / EZ-Bar Biceps Curl illustration`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `Non-barbell curl Workout Menu exercise (${ex.name}) must NOT receive Barbell / EZ-Bar Biceps Curl illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Gerakan_Biceps_Curl_b3fcd6c0')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Barbell / EZ-Bar Biceps Curl visual integration checks passed.');
