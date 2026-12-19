import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BARBELL_RDL_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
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

// 1. Verify attached Seated Leg Curl asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/super_resolution_20261217231450763_99251b88.jpeg';
assert(
  SEATED_LEG_CURL_IMAGE_URL === expectedUrl,
  `SEATED_LEG_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'super_resolution_20261217231450763_99251b88.jpeg'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Seated Leg Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Seated Leg Curl asset is valid non-empty file'
);

// Ensure all 34 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 34,
  'All 34 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Seated Leg Curl (`seated_leg_curl`, `sub-seated-leg-curl`, `seated-leg-curl`)
const positiveCases = [
  {
    id: 'seated_leg_curl',
    name: 'Seated Leg Curl',
    equipment: 'Mesin Seated Leg Curl',
  },
  { id: 'seated_leg_curl' },
  {
    id: 'sub-seated-leg-curl',
    canonicalId: 'seated_leg_curl',
    name: 'Seated Leg Curl Machine (Isolasi Hamstrings Terpandu)',
    equipment: 'Mesin Seated Leg Curl',
  },
  {
    id: 'ppl-3-2',
    name: 'Seated Leg Curl Machine (Isolasi Hamstrings Terpandu)',
    equipment: 'Mesin Seated Leg Curl',
  },
  {
    id: 'seated-leg-curl',
    name: 'Seated Leg Curl Machine',
    equipment: 'machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isSeatedLegCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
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
      isForearmPlankExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Seated Leg Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'seated-leg-curl' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns seated-leg-curl with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Lying Leg Curl, Prone Leg Curl, Sliding Floor Hamstring Curl,
// Nordic Hamstring Curl, Standing Leg Curl, Leg Extension, Leg Press, RDL, and Arm Curls MUST NOT receive Seated Leg Curl image
const negativeCases = [
  { id: 'lying_leg_curl', name: 'Lying Leg Curl', equipment: 'Mesin Lying Leg Curl' },
  { id: 'lying-leg-curl', name: 'Lying Leg Curl Machine (Tengkurap)', equipment: 'Gym Machine' },
  { id: 'prone_leg_curl', name: 'Prone Leg Curl', equipment: 'Gym Machine' },
  { id: 'seated_leg_curl', name: 'Lying Leg Curl (Tengkurap)', equipment: 'Mesin Lying Leg Curl' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras / Slider Lantai' },
  { id: 'sub-sliding-leg-curl', name: 'Sliding Floor Hamstring Curl di Matras (Kontraksi Konsentrik)', equipment: 'Matras & Kaos Kaki / Slider di Lantai Licin' },
  { id: 'nordic_hamstring_curl', name: 'Nordic Hamstring Curl', equipment: 'Tanpa Alat' },
  { id: 'standing_leg_curl', name: 'Standing Single-Leg Curl Machine', equipment: 'Gym Machine' },
  { id: 'dumbbell_leg_curl', name: 'Lying Dumbbell Leg Curl', equipment: 'Dumbbells' },
  { id: 'band_leg_curl', name: 'Resistance Band Seated Leg Curl', equipment: 'Resistance Band' },
  { id: 'leg_extension', name: 'Seated Leg Extension Machine', equipment: 'Mesin Leg Extension' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Mesin Leg Press' },
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell' },
  { id: 'dumbbell_biceps_curl', name: 'Seated Dumbbell Biceps Curl', equipment: 'Dumbbells' },
  { id: 'preacher_curl_machine', name: 'Machine Preacher Curl', equipment: 'Gym Machine' },
];

for (const tc of negativeCases) {
  assert(
    isSeatedLegCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Seated Leg Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'seated-leg-curl' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach seated-leg-curl image to ${tc.id || tc.name}`
  );
}

// Verify generic leg-curl-variant fallback remains without imageUrl and registry has 34 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['leg-curl-variant']?.imageUrl,
  'Generic leg-curl-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'seated-leg-curl' && i.imageUrl === expectedUrl),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`seated_leg_curl`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['seated_leg_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical seated_leg_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition seated_leg_curl resolves Seated Leg Curl illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'seated_leg_curl');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains seated_leg_curl');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment seated_leg_curl resolves Seated Leg Curl illustration'
);

const mockSeatedLegCurlUser: UserProfile = {
  id: 'u-seated-leg-curl-visual-test',
  name: 'Seated Leg Curl Visual Tester',
  email: 'seatedlegcurl@test.local',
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
        id: 'seated_leg_curl',
        capabilityExerciseId: 'seated_leg_curl',
        exerciseName: 'Seated Leg Curl',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-slc-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'seated_leg_curl',
        capabilityExerciseId: 'seated_leg_curl',
        exerciseName: 'Seated Leg Curl',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    seated_leg_curl: [
      {
        id: 'po-slc-old',
        exerciseId: 'sub-seated-leg-curl',
        exerciseName: 'Seated Leg Curl Machine (Isolasi Hamstrings Terpandu)',
        capabilityExerciseId: 'seated_leg_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 40,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-slc-new',
        exerciseId: 'seated_leg_curl',
        exerciseName: 'Seated Leg Curl',
        capabilityExerciseId: 'seated_leg_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 45,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'machine_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSeatedLegCurlUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['seated_leg_curl']?.record.weightKg === 45 &&
    effective.resistanceMap['seated_leg_curl']?.baseline?.weightKg === 35,
  'PO <-> Registry sync preserves Seated Leg Curl baseline (35 kg) and latest weight (45 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const legCurlCatalogItem = catalog.find((item) => item.id === 'seated_leg_curl');
assert(Boolean(legCurlCatalogItem), 'Progressive Overload catalog exposes seated_leg_curl');
assert(
  getExerciseImageReference({
    id: legCurlCatalogItem!.id,
    canonicalId: legCurlCatalogItem!.definition?.id,
    name: legCurlCatalogItem!.name,
    equipment: legCurlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for seated_leg_curl resolves Seated Leg Curl illustration'
);

const subSeatedLegCurl = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-seated-leg-curl');
assert(Boolean(subSeatedLegCurl), 'SUBSTITUTION_EXERCISES contains sub-seated-leg-curl for Workout Menu');
assert(
  isSeatedLegCurlExercise(subSeatedLegCurl) &&
    getExerciseImageReference(subSeatedLegCurl)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-seated-leg-curl resolves Seated Leg Curl illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const legCurlMenuExercises = adaptedExercises.filter((ex) => isSeatedLegCurlExercise(ex));
assert(
  legCurlMenuExercises.length > 0,
  'Workout Menu includes Seated Leg Curl in full_gym adapted PPL schedule'
);
for (const legCurlEx of legCurlMenuExercises) {
  assert(
    getExerciseImageReference(legCurlEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${legCurlEx.name}) resolves Seated Leg Curl illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !legCurlMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Seated Leg Curl illustration`
  );
}

// 5. Verify all UI sections wire into the shared ExerciseVisualMedia / ExerciseIllustration component without duplicating raw URL strings
const filesToVerify = [
  'src/components/ExerciseIllustration.tsx',
  'src/components/Dashboard.tsx',
  'src/components/WorkoutPlayerModal.tsx',
  'src/components/ExerciseLibraryModal.tsx',
  'src/components/ProgressiveOverloadModal.tsx',
  'src/components/ProfileCapabilitiesView.tsx',
  'src/components/CapabilityRecordModal.tsx',
];

for (const relPath of filesToVerify) {
  const fullPath = path.join(rootDir, relPath);
  const content = fs.readFileSync(fullPath, 'utf-8');
  assert(content.length > 0, `${relPath} exists and is readable`);
  if (
    relPath === 'src/components/WorkoutPlayerModal.tsx' ||
    relPath === 'src/components/ExerciseLibraryModal.tsx'
  ) {
    assert(content.includes('<ExerciseIllustration'), `${relPath} renders shared ExerciseIllustration`);
  } else {
    assert(
      content.includes('ExerciseVisualMedia'),
      `${relPath} wires into shared ExerciseVisualMedia component`
    );
  }
}

const directAssetRefsInUi = filesToVerify.filter((relPath) => {
  const src = fs.readFileSync(path.join(rootDir, relPath), 'utf-8');
  return (
    src.includes('super_resolution_20261217231450763_99251b88') ||
    src.includes('Panduan_Leg_Curl_Duduk_dan_Kontraksi_Hamstring_451e8284')
  );
});
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Seated Leg Curl visual integration checks passed.');
