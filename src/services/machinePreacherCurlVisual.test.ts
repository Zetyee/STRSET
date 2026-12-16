import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  FOREARM_PLANK_IMAGE_URL,
  HAMMER_CURL_IMAGE_URL,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableTricepsPushdownExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isForearmPlankExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOverheadCableTricepsExtensionExercise,
  isPecDeckFlyExercise,
  isPullUpExercise,
  isPushUpExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { adaptProgramToUser } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Curl_Preacher_Dua_Posisi_772d577c.png';
assert(
  MACHINE_PREACHER_CURL_IMAGE_URL === expectedUrl,
  `MACHINE_PREACHER_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Curl_Preacher_Dua_Posisi_772d577c.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Machine Preacher Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Machine Preacher Curl PNG asset is valid non-empty file'
);

// Ensure all 17 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 17,
  'All 17 exercises use distinct image URLs'
);

// 2. Positive identification for Machine Preacher Curl (`preacher_curl`, `machine_preacher_curl`, `sub-preacher-curl-machine`)
const positiveCases = [
  { id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Bangku Preacher / Mesin Preacher' },
  { id: 'preacher_curl' },
  { id: 'machine_preacher_curl', name: 'Machine Preacher Curl', equipment: 'Gym Machine' },
  { id: 'machine_preacher_curl' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine (Isolasi Biceps Terpandu)', equipment: 'Mesin Preacher Curl' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine / EZ-Bar Preacher', equipment: 'Gym Machine' },
  { id: 'preacher-curl-machine', name: 'Machine Preacher Curl', equipment: 'machine' },
];

for (const tc of positiveCases) {
  assert(
    isMachinePreacherCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isHammerCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isForearmPlankExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Machine Preacher Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'preacher-curl-machine' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns preacher-curl-machine with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Preacher Curl, Dumbbell Biceps Curl, Hammer Curl,
// Cable Biceps Curl, Barbell/EZ-Bar Biceps Curl, and Leg Curls MUST NOT receive Machine Preacher Curl image
const negativeCases = [
  { id: 'dumbbell_preacher_curl', name: 'Dumbbell Preacher Curl', equipment: 'Dumbbells' },
  { id: 'single_arm_db_preacher', name: 'Single-Arm Dumbbell Preacher Curl', equipment: 'Dumbbells' },
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-bicep-curl', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-hammer-curls', name: 'Dumbbell Hammer Curls', equipment: 'Dumbbells' },
  { id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Kabel (Straight Bar / Handle)' },
  { id: 'sub-cable-bicep-curl', name: 'Cable Biceps Curl (Straight Bar / Supinasi)', equipment: 'Cable Machine' },
  { id: 'barbell_ez_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'sub-barbell-bicep-curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell' },
  { id: 'ez_bar_preacher_curl', name: 'EZ-Bar Preacher Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl Machine', equipment: 'Gym Machine' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'bicep-curl-variant', name: 'Variasi Biceps Curl (Cable / Barbell / Band)', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isMachinePreacherCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Machine Preacher Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'preacher-curl-machine' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach preacher-curl-machine image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'preacher-curl-machine' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'hammer-curl-db' && i.imageUrl === HAMMER_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'bicep-curl-db' && i.imageUrl === DUMBBELL_BICEPS_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'plank-forearm' && i.imageUrl === FOREARM_PLANK_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'overhead-cable-triceps-extension' && i.imageUrl === OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-triceps-pushdown' && i.imageUrl === CABLE_TRICEPS_PUSHDOWN_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-shoulder-press' && i.imageUrl === MACHINE_SHOULDER_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'squat-bodyweight' && i.imageUrl === BODYWEIGHT_SQUAT_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === PULL_UP_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'lateral-raise-db' && i.imageUrl === DUMBBELL_LATERAL_RAISE_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pushup-standard' && i.imageUrl === PUSH_UP_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-chest-fly' && i.imageUrl === CABLE_CHEST_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === MACHINE_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'incline-bench-press' && i.imageUrl === INCLINE_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 17 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`preacher_curl`), Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['preacher_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical preacher_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition preacher_curl resolves Machine Preacher Curl illustration'
);

const mockPreacherUser: UserProfile = {
  id: 'u-preacher-visual-test',
  name: 'Machine Preacher Curl Visual Tester',
  email: 'preacher@test.local',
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
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'dumbbells', 'barbell', 'bench'],
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: true,
    dumbbellRecords: [
      {
        id: 'preacher_curl',
        capabilityExerciseId: 'preacher_curl',
        exerciseName: 'Preacher Curl',
        loadType: 'machine_stack',
        weightKg: 25,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-preacher-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'preacher_curl',
        capabilityExerciseId: 'preacher_curl',
        exerciseName: 'Preacher Curl',
        loadType: 'machine_stack',
        weightKg: 25,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    preacher_curl: [
      {
        id: 'po-preacher-old',
        exerciseId: 'sub-preacher-curl-machine',
        exerciseName: 'Preacher Curl Machine (Isolasi Biceps Terpandu)',
        capabilityExerciseId: 'preacher_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 30,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
      {
        id: 'po-preacher-new',
        exerciseId: 'preacher_curl',
        exerciseName: 'Preacher Curl',
        capabilityExerciseId: 'preacher_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 35,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPreacherUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['preacher_curl']?.record.weightKg === 35 &&
    effective.resistanceMap['preacher_curl']?.record.reps === 12 &&
    effective.resistanceMap['preacher_curl']?.baseline?.weightKg === 25,
  'PO <-> Registry sync preserves Preacher Curl baseline (25kg) and current capability (35kg x 12)'
);

const fullBodyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_full_body')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, fullBodyProgram);
const preacherCatalogItem = catalog.find((item) => item.id === 'preacher_curl');
assert(Boolean(preacherCatalogItem), 'Progressive Overload catalog exposes preacher_curl');
assert(
  getExerciseImageReference({
    id: preacherCatalogItem!.id,
    canonicalId: preacherCatalogItem!.definition?.id,
    name: preacherCatalogItem!.name,
    equipment: preacherCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for preacher_curl resolves Machine Preacher Curl illustration'
);

const adaptedFullBody = adaptProgramToUser(fullBodyProgram, syncedUser);
const adaptedExercises = adaptedFullBody.adaptedProgram.schedule.flatMap((d) => d.exercises);
const preacherWorkoutMenuExercises = adaptedExercises.filter((ex) => isMachinePreacherCurlExercise(ex));
assert(
  preacherWorkoutMenuExercises.length > 0,
  'Workout Menu includes Machine Preacher Curl in full_gym split_full_body schedule'
);
for (const preacherEx of preacherWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(preacherEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${preacherEx.name}) resolves Machine Preacher Curl illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !preacherWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Machine Preacher Curl illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Curl_Preacher_Dua_Posisi_772d577c')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Machine Preacher Curl visual integration checks passed.');
