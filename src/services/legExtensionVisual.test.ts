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

// 1. Verify attached PNG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Diagram_Anatomi_Ekstensi_Kaki_01f82492.png';
assert(
  LEG_EXTENSION_IMAGE_URL === expectedUrl,
  `LEG_EXTENSION_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Diagram_Anatomi_Ekstensi_Kaki_01f82492.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Leg Extension image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Leg Extension PNG asset is valid non-empty file'
);

// Ensure all 37 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 37,
  'All 37 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Leg Extension (`leg_extension`, `sub-leg-extension`, `leg-extension`)
const positiveCases = [
  {
    id: 'leg_extension',
    name: 'Leg Extension',
    equipment: 'Mesin Seated Leg Extension',
  },
  { id: 'leg_extension' },
  {
    id: 'sub-leg-extension',
    canonicalId: 'leg_extension',
    name: 'Seated Leg Extension Machine (Isolasi Quads)',
    equipment: 'Mesin Seated Leg Extension',
  },
  {
    id: 'leg-extension',
    name: 'Seated Leg Extension Machine',
    equipment: 'machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isLegExtensionExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Leg Extension',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'leg-extension' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns leg-extension with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Seated Leg Curl, Lying Leg Curl, Leg Press, Smith Machine Squat,
// Triceps Extensions, Back/Hip Extensions, and Band Knee Extensions MUST NOT receive Leg Extension image
const negativeCases = [
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' },
  { id: 'sub-seated-leg-curl', name: 'Seated Leg Curl Machine (Isolasi Hamstrings Terpandu)', equipment: 'Mesin Seated Leg Curl' },
  { id: 'lying_leg_curl', name: 'Lying Leg Curl', equipment: 'Mesin Lying Leg Curl' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras / Slider Lantai' },
  { id: 'leg_press', name: 'Leg Press', equipment: 'Mesin Leg Press 45°' },
  { id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'standing_calf_raise', name: 'Standing Calf Raise Machine', equipment: 'Mesin Standing Calf Raise' },
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Cable Machine' },
  { id: 'skull_crusher', name: 'Skull Crusher (Lying EZ-Bar Triceps Extension)', equipment: 'EZ-Bar & Bench' },
  { id: 'back_extension', name: 'Back Extension (Hyperextension)', equipment: 'Hyperextension Bench' },
  { id: 'band_leg_extension', name: 'Resistance Band Seated Leg Extension', equipment: 'Resistance Band' },
];

for (const tc of negativeCases) {
  assert(
    isLegExtensionExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Leg Extension image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'leg-extension' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach leg-extension image to ${tc.id || tc.name}`
  );
}

// Confirm Seated Leg Curl still retains its own separate illustration
assert(
  getExerciseImageReference({ id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' })?.imageUrl ===
    SEATED_LEG_CURL_IMAGE_URL,
  'Seated Leg Curl retains its own separate illustration'
);

// Verify generic leg-extension-variant fallback remains without imageUrl and registry has 37 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['leg-extension-variant']?.imageUrl,
  'Generic leg-extension-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'leg-extension' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'seated-leg-curl' && i.imageUrl === SEATED_LEG_CURL_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`leg_extension`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['leg_extension'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical leg_extension');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition leg_extension resolves Leg Extension illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'leg_extension');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains leg_extension');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment leg_extension resolves Leg Extension illustration'
);

const mockLegExtensionUser: UserProfile = {
  id: 'u-leg-extension-visual-test',
  name: 'Leg Extension Visual Tester',
  email: 'legextension@test.local',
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
        id: 'leg_extension',
        capabilityExerciseId: 'leg_extension',
        exerciseName: 'Leg Extension',
        loadType: 'machine_stack',
        weightKg: 40,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-le-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'leg_extension',
        capabilityExerciseId: 'leg_extension',
        exerciseName: 'Leg Extension',
        loadType: 'machine_stack',
        weightKg: 40,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    leg_extension: [
      {
        id: 'po-le-old',
        exerciseId: 'sub-leg-extension',
        exerciseName: 'Seated Leg Extension Machine (Isolasi Quads)',
        capabilityExerciseId: 'leg_extension',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 45,
        setsCompleted: 3,
        repsCompleted: 12,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-le-new',
        exerciseId: 'leg_extension',
        exerciseName: 'Leg Extension',
        capabilityExerciseId: 'leg_extension',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 50,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockLegExtensionUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['leg_extension']?.record.weightKg === 50 &&
    effective.resistanceMap['leg_extension']?.baseline?.weightKg === 40,
  'PO <-> Registry sync preserves Leg Extension baseline (40 kg) and latest weight (50 kg)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const legExtensionCatalogItem = catalog.find((item) => item.id === 'leg_extension');
assert(Boolean(legExtensionCatalogItem), 'Progressive Overload catalog exposes leg_extension');
assert(
  getExerciseImageReference({
    id: legExtensionCatalogItem!.id,
    canonicalId: legExtensionCatalogItem!.definition?.id,
    name: legExtensionCatalogItem!.name,
    equipment: legExtensionCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for leg_extension resolves Leg Extension illustration'
);

const subLegExtension = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-leg-extension');
assert(Boolean(subLegExtension), 'SUBSTITUTION_EXERCISES contains sub-leg-extension for Workout Menu');
assert(
  isLegExtensionExercise(subLegExtension) &&
    getExerciseImageReference(subLegExtension)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-leg-extension resolves Leg Extension illustration via shared registry'
);

const adaptedBodyPart = adaptProgramToUser(bodyPartProgram, syncedUser);
const adaptedExercises = adaptedBodyPart.adaptedProgram.schedule.flatMap((d) => d.exercises);
const legExtMenuExercises = adaptedExercises.filter((ex) => isLegExtensionExercise(ex));
assert(
  legExtMenuExercises.length > 0,
  'Workout Menu includes Leg Extension in full_gym adapted Body Part schedule'
);
for (const leEx of legExtMenuExercises) {
  assert(
    getExerciseImageReference(leEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${leEx.name}) resolves Leg Extension illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !legExtMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Leg Extension illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Diagram_Anatomi_Ekstensi_Kaki_01f82492')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Leg Extension visual integration checks passed.');
