import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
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
  SKULL_CRUSHER_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableTricepsPushdownExercise,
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
  isSkullCrusherExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Ekstensi_Trisep_dengan_Bar_EZ_434a908f.png';
assert(
  SKULL_CRUSHER_IMAGE_URL === expectedUrl,
  `SKULL_CRUSHER_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Ekstensi_Trisep_dengan_Bar_EZ_434a908f.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Skull Crusher image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Skull Crusher PNG asset is valid non-empty file'
);

// Ensure all 27 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 27,
  'All 27 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)
const positiveCases = [
  {
    id: 'skull_crusher',
    name: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
    equipment: 'EZ-Bar / Barbell & Flat Bench',
  },
  { id: 'skull_crusher' },
  {
    id: 'sub-skull-crusher',
    canonicalId: 'skull_crusher',
    name: 'Skull Crusher / Lying EZ-Bar Triceps Extension',
    equipment: 'Barbell / EZ-Bar & Bench',
  },
  {
    id: 'custom-ez-sc',
    name: 'EZ-Bar Skull Crusher (Flat Bench)',
    equipment: 'EZ-Bar & Bench',
  },
  {
    id: 'custom-lying-tricep-ext',
    name: 'Lying Barbell Triceps Extension',
    equipment: 'Barbell & Bench',
  },
];

for (const tc of positiveCases) {
  assert(
    isSkullCrusherExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isAssistedPullUpExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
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
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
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
      img.captionTitle === 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'skull-crusher' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns skull-crusher with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Cable Triceps Pushdown, Overhead Cable Triceps Extension,
// Overhead Dumbbell Triceps Extension, Dumbbell Triceps Kickback, Resistance Band Triceps Extension,
// Dips, and Barbell/EZ-Bar Biceps Curl MUST NOT receive Skull Crusher image
const negativeCases = [
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
  { id: 'sub-cable-tricep-pushdown', name: 'Cable Triceps Pushdown (Rope / Straight Bar)', equipment: 'Cable Machine' },
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Mesin Kabel (Rope / Handle)' },
  { id: 'sub-overhead-cable-tricep-ext', name: 'Overhead Cable Triceps Extension (Rope Long Head)', equipment: 'Cable Machine' },
  { id: 'overhead_dumbbell_triceps_extension', name: 'Overhead Dumbbell Triceps Extension', equipment: 'Dumbbell' },
  { id: 'sub-overhead-db-tricep-ext', name: 'Overhead Dumbbell Triceps Extension (Satu / Dua Tangan)', equipment: 'Dumbbells' },
  { id: 'dumbbell_triceps_kickback', name: 'Dumbbell Triceps Kickback', equipment: 'Dumbbell' },
  { id: 'sub-db-tricep-kickback', name: 'Dumbbell Triceps Kickback Terkontrol', equipment: 'Dumbbells' },
  { id: 'band_overhead_triceps_extension', name: 'Resistance Band Overhead Triceps Extension', equipment: 'Resistance Band' },
  { id: 'bodyweight_dips', name: 'Parallel Bar Dips', equipment: 'Parallel Bars / Dip Station' },
  { id: 'barbell_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell & Bench' },
  { id: 'tricep-extension', name: 'Cable Pushdown / Overhead Triceps Extension / Skull Crusher', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isSkullCrusherExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Skull Crusher image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'skull-crusher' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach skull-crusher image to ${tc.id || tc.name}`
  );
}

// Verify generic tricep-extension fallback remains without imageUrl and registry has 27 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['tricep-extension']?.imageUrl,
  'Generic tricep-extension fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'skull-crusher' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'cable-triceps-pushdown' && i.imageUrl === CABLE_TRICEPS_PUSHDOWN_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'overhead-cable-triceps-extension' && i.imageUrl === OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL),
  'All 27 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`skull_crusher`), Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['skull_crusher'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical skull_crusher');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition skull_crusher resolves Skull Crusher illustration'
);

const mockSkullCrusherUser: UserProfile = {
  id: 'u-skull-crusher-visual-test',
  name: 'Skull Crusher Visual Tester',
  email: 'skullcrusher@test.local',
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
    hasBarbell: true,
    hasDumbbells: true,
    hasBench: true,
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['barbell', 'bench'],
    dumbbellRecords: [
      {
        id: 'skull_crusher',
        capabilityExerciseId: 'skull_crusher',
        exerciseName: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
        loadType: 'barbell_total',
        weightKg: 20,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-sc-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'skull_crusher',
        capabilityExerciseId: 'skull_crusher',
        exerciseName: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
        loadType: 'barbell_total',
        weightKg: 20,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    skull_crusher: [
      {
        id: 'po-sc-old',
        exerciseId: 'sub-skull-crusher',
        exerciseName: 'Skull Crusher / Lying EZ-Bar Triceps Extension',
        capabilityExerciseId: 'skull_crusher',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 22.5,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'barbell_total',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-sc-new',
        exerciseId: 'skull_crusher',
        exerciseName: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
        capabilityExerciseId: 'skull_crusher',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 25,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSkullCrusherUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['skull_crusher']?.record.weightKg === 25 &&
    effective.resistanceMap['skull_crusher']?.baseline?.weightKg === 20,
  'PO <-> Registry sync preserves Skull Crusher baseline (20 kg) and latest weight (25 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const scCatalogItem = catalog.find((item) => item.id === 'skull_crusher');
assert(Boolean(scCatalogItem), 'Progressive Overload catalog exposes skull_crusher');
assert(
  getExerciseImageReference({
    id: scCatalogItem!.id,
    canonicalId: scCatalogItem!.definition?.id,
    name: scCatalogItem!.name,
    equipment: scCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for skull_crusher resolves Skull Crusher illustration'
);

const subSkullCrusher = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-skull-crusher');
assert(Boolean(subSkullCrusher), 'SUBSTITUTION_EXERCISES contains sub-skull-crusher for Workout Menu');
assert(
  isSkullCrusherExercise(subSkullCrusher) &&
    getExerciseImageReference(subSkullCrusher)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-skull-crusher resolves Skull Crusher illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
for (const ex of adaptedExercises) {
  const img = getExerciseImageReference(ex);
  if (isSkullCrusherExercise(ex)) {
    assert(
      img !== null && img.imageUrl === expectedUrl,
      `Workout Menu exercise (${ex.name}) resolves Skull Crusher illustration via shared registry`
    );
  } else {
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `No other Workout Menu exercise (${ex.name}) receives Skull Crusher illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Ekstensi_Trisep_dengan_Bar_EZ_434a908f')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension) visual integration checks passed.');
