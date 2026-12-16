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
  isCableBicepsCurlExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Cable_Biceps_Curl_9fa8c54e.png';
assert(
  CABLE_BICEPS_CURL_IMAGE_URL === expectedUrl,
  `CABLE_BICEPS_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Cable_Biceps_Curl_9fa8c54e.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Cable Biceps Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Cable Biceps Curl PNG asset is valid non-empty file'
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

// 2. Positive identification strictly for Cable Biceps Curl (`cable_biceps_curl`, `sub-cable-bicep-curl`, `cable-biceps-curl`)
const positiveCases = [
  {
    id: 'cable_biceps_curl',
    name: 'Cable Biceps Curl',
    equipment: 'Mesin Kabel Bawah (Straight Bar / Handle)',
  },
  { id: 'cable_biceps_curl' },
  {
    id: 'sub-cable-bicep-curl',
    canonicalId: 'cable_biceps_curl',
    name: 'Cable Biceps Curl (Straight Bar / Supinasi)',
    equipment: 'Cable Machine',
  },
  {
    id: 'cable-biceps-curl',
    name: 'Standing Cable Biceps Curl (Straight Bar)',
    equipment: 'Cable Machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isCableBicepsCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellEzBicepsCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isLatPulldownExercise(tc) === false &&
      isLegExtensionExercise(tc) === false &&
      isLegPressExercise(tc) === false &&
      isSeatedLegCurlExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
      isParallelBarDipsExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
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
      img.captionTitle === 'Cable Biceps Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'cable-biceps-curl' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns cable-biceps-curl with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell / EZ-Bar Biceps Curl, Dumbbell Biceps Curl, Hammer Curl,
// Preacher Curl, Resistance Band Biceps Curl, Cable Triceps / Lateral / Fly / Pulldown, and Leg Curls MUST NOT receive Cable Biceps Curl image
const negativeCases = [
  { id: 'barbell_ez_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'EZ-Bar / Barbell Lurus' },
  { id: 'sub-barbell-bicep-curl', name: 'Barbell Standing Bicep Curl', equipment: 'Barbell' },
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-bicep-curl', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'hyp-1-4', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-hammer-curls', name: 'Dumbbell Hammer Curls', equipment: 'Dumbbells' },
  { id: 'cable_hammer_curl', name: 'Cable Rope Hammer Curl', equipment: 'Cable Machine' },
  { id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Bangku Preacher / Mesin Preacher' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine', equipment: 'Gym Machine' },
  { id: 'sub-band-bicep-curl', name: 'Resistance Band Biceps Curl', equipment: 'Resistance Band' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Cable Machine' },
  { id: 'cable_lateral_raise', name: 'Cable Lateral Raise', equipment: 'Cable Machine' },
  { id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Cable Machine' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'bicep-curl-variant', name: 'Variasi Biceps Curl (Cable / Barbell / Band)', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isCableBicepsCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Cable Biceps Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'cable-biceps-curl' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach cable-biceps-curl image to ${tc.id || tc.name}`
  );
}

// Confirm sibling curl exercises retain their exact separate visuals
assert(
  getExerciseImageReference({ id: 'barbell_ez_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'EZ-Bar / Barbell Lurus' })?.imageUrl ===
    BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
  'Barbell / EZ-Bar Biceps Curl retains its own separate illustration'
);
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

// Verify generic bicep-curl-variant fallback remains without imageUrl and registry has 39 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['bicep-curl-variant']?.imageUrl,
  'Generic bicep-curl-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'cable-biceps-curl' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-ez-biceps-curl' && i.imageUrl === BARBELL_EZ_BICEPS_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'bicep-curl-db' && i.imageUrl === DUMBBELL_BICEPS_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'hammer-curl-db' && i.imageUrl === HAMMER_CURL_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`cable_biceps_curl`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['cable_biceps_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical cable_biceps_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition cable_biceps_curl resolves Cable Biceps Curl illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'cable_biceps_curl');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains cable_biceps_curl');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment cable_biceps_curl resolves Cable Biceps Curl illustration'
);

const mockCableCurlUser: UserProfile = {
  id: 'u-cable-curl-visual-test',
  name: 'Cable Curl Visual Tester',
  email: 'cablecurl@test.local',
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
        id: 'cable_biceps_curl',
        capabilityExerciseId: 'cable_biceps_curl',
        exerciseName: 'Cable Biceps Curl',
        loadType: 'cable_stack',
        weightKg: 20,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-cbc-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'cable_biceps_curl',
        capabilityExerciseId: 'cable_biceps_curl',
        exerciseName: 'Cable Biceps Curl',
        loadType: 'cable_stack',
        weightKg: 20,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    cable_biceps_curl: [
      {
        id: 'po-cbc-old',
        exerciseId: 'sub-cable-bicep-curl',
        exerciseName: 'Cable Biceps Curl (Straight Bar / Supinasi)',
        capabilityExerciseId: 'cable_biceps_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 22.5,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'cable_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-cbc-new',
        exerciseId: 'cable_biceps_curl',
        exerciseName: 'Cable Biceps Curl',
        capabilityExerciseId: 'cable_biceps_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 25,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'cable_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockCableCurlUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['cable_biceps_curl']?.record.weightKg === 25 &&
    effective.resistanceMap['cable_biceps_curl']?.baseline?.weightKg === 20,
  'PO <-> Registry sync preserves Cable Biceps Curl baseline (20 kg) and latest weight (25 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const cableCurlCatalogItem = catalog.find((item) => item.id === 'cable_biceps_curl');
assert(Boolean(cableCurlCatalogItem), 'Progressive Overload catalog exposes cable_biceps_curl');
assert(
  getExerciseImageReference({
    id: cableCurlCatalogItem!.id,
    canonicalId: cableCurlCatalogItem!.definition?.id,
    name: cableCurlCatalogItem!.name,
    equipment: cableCurlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for cable_biceps_curl resolves Cable Biceps Curl illustration'
);

const subCableCurl = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-cable-bicep-curl');
assert(Boolean(subCableCurl), 'SUBSTITUTION_EXERCISES contains sub-cable-bicep-curl for Workout Menu');
assert(
  isCableBicepsCurlExercise(subCableCurl) &&
    getExerciseImageReference(subCableCurl)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-cable-bicep-curl resolves Cable Biceps Curl illustration via shared registry'
);

const adaptedBodyPart = adaptProgramToUser(bodyPartProgram, syncedUser);
const adaptedExercises = adaptedBodyPart.adaptedProgram.schedule.flatMap((d) => d.exercises);
const cableCurlMenuExercises = adaptedExercises.filter((ex) => isCableBicepsCurlExercise(ex));
assert(
  cableCurlMenuExercises.length > 0,
  'Workout Menu includes Cable Biceps Curl in full_gym adapted Body Part schedule'
);
for (const cbcEx of cableCurlMenuExercises) {
  assert(
    getExerciseImageReference(cbcEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${cbcEx.name}) resolves Cable Biceps Curl illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !cableCurlMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Cable Biceps Curl illustration`
  );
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Cable_Biceps_Curl_9fa8c54e')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Cable Biceps Curl visual integration checks passed.');
