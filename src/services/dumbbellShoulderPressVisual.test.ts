import fs from 'fs';
import path from 'path';
import {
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
  getExerciseImageReference,
  getExerciseVisual,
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
const expectedUrl = '/assets/aistudio/Diagram_Anatomi_Shoulder_Press_Dumbbell_8f4ec753.png';
assert(
  DUMBBELL_SHOULDER_PRESS_IMAGE_URL === expectedUrl,
  `DUMBBELL_SHOULDER_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Diagram_Anatomi_Shoulder_Press_Dumbbell_8f4ec753.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Shoulder Press image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Shoulder Press PNG asset is valid non-empty file'
);

// Ensure all 25 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 25,
  'All 25 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Shoulder Press
const positiveCases = [
  {
    id: 'dumbbell_shoulder_press',
    name: 'Dumbbell Shoulder Press',
    equipment: 'Sepasang Dumbbell',
  },
  { id: 'dumbbell_shoulder_press' },
  {
    id: 'sub-seated-db-shoulder-press',
    canonicalId: 'dumbbell_shoulder_press',
    name: 'Seated Dumbbell Shoulder Press di Bench',
    equipment: 'Dumbbells & Bench',
  },
  {
    id: 'sub-db-standing-press',
    canonicalId: 'dumbbell_shoulder_press',
    name: 'Standing Dumbbell Overhead Press (Beban Terkontrol)',
    equipment: 'Dumbbells',
  },
  {
    id: 'hyp-1-3',
    name: 'Dumbbell Standing / Seated Overhead Shoulder Press',
    equipment: 'Dumbbells',
  },
  {
    id: 'overhead-press-db',
    name: 'Dumbbell Shoulder Press',
    equipment: 'Dumbbell',
  },
  {
    id: 'custom-db-ohp',
    name: 'Standing Dumbbell Overhead Press',
    equipment: 'Dumbbells',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellShoulderPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Dumbbell Shoulder Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-shoulder-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-shoulder-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Machine Shoulder Press, Barbell OHP, Seated Shoulder Press,
// Smith Machine Shoulder Press, Kettlebell Overhead Press, Arnold Press, Pike Push-Up,
// Standing Wall Overhead Press, Dumbbell Chest Press, Dumbbell Lateral Raise, and Dumbbell Thruster
// MUST NOT receive Dumbbell Shoulder Press image
const negativeCases = [
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Mesin Shoulder Press Terpandu' },
  { id: 'sub-machine-shoulder-press', name: 'Shoulder Press Machine (Overhead Press Mesin Terpandu)', equipment: 'Mesin Shoulder Press' },
  { id: 'seated_shoulder_press', name: 'Seated Shoulder Press', equipment: 'Barbell / Smith / Bench' },
  { id: 'seated_shoulder_press', name: 'Shoulder Press (Barbell / Mesin)', equipment: 'Barbell / Mesin Shoulder Press' },
  { id: 'barbell_shoulder_press', name: 'Barbell Shoulder Press', equipment: 'Barbell' },
  { id: 'sub-barbell-ohp', name: 'Standing Barbell Overhead Press (OHP Strict)', equipment: 'Barbell' },
  { id: 'smith_shoulder_press', name: 'Smith Machine Shoulder Press', equipment: 'Smith Machine' },
  { id: 'kettlebell_overhead_press', name: 'Kettlebell Overhead Press', equipment: 'Kettlebell' },
  { id: 'sub-kettlebell-ohp', name: 'Kettlebell Overhead Press', equipment: 'Kettlebell' },
  { id: 'arnold_press', name: 'Arnold Press', equipment: 'Dumbbells' },
  { id: 'pike_push_up', name: 'Pike Push-Up', equipment: 'Tanpa Alat' },
  { id: 'sub-floor-pike-pushup', name: 'Pike Push-Up di Lantai (Bodyweight Overhead Press)', equipment: 'Tanpa Alat' },
  { id: 'sub-wall-overhead-reach', name: 'Standing Wall Overhead Press (Tanpa Beban / Ramah Bahu)', equipment: 'Dinding Datar' },
  { id: 'fb-split-3-2', name: 'Dumbbell Overhead Shoulder Press / Pike Push-Up', equipment: 'Dumbbells / Lantai' },
  { id: 'ex-5-2', name: 'Standing Wall Overhead Press / DB Press', equipment: 'Bodyweight / Dumbbells Ringan' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press', equipment: 'Sepasang Dumbbell' },
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Sepasang Dumbbell' },
  { id: 'dumbbell_thruster', name: 'Dumbbell Thruster (Squat to Press)', equipment: 'Sepasang Dumbbell' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellShoulderPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Shoulder Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-shoulder-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-shoulder-press image to ${tc.id || tc.name}`
  );
}

// Verify generic overhead-press-db fallback remains without imageUrl and registry has 25 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['overhead-press-db']?.imageUrl,
  'Generic overhead-press-db fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'dumbbell-shoulder-press' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'machine-shoulder-press' && i.imageUrl === MACHINE_SHOULDER_PRESS_IMAGE_URL),
  'All 25 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`dumbbell_shoulder_press`), Progressive Overload Catalog, PO sync, and Workout Menu without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_shoulder_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical dumbbell_shoulder_press');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_shoulder_press resolves Dumbbell Shoulder Press illustration'
);

const mockDbPressUser: UserProfile = {
  id: 'u-db-shoulder-press-visual-test',
  name: 'Dumbbell Shoulder Press Visual Tester',
  email: 'dbshoulder@test.local',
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
    hasBench: false,
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    specificEquipment: ['dumbbells'],
    dumbbellRecords: [
      {
        id: 'dumbbell_shoulder_press',
        capabilityExerciseId: 'dumbbell_shoulder_press',
        exerciseName: 'Dumbbell Shoulder Press',
        loadType: 'per_dumbbell',
        weightKg: 8,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dbsp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_shoulder_press',
        capabilityExerciseId: 'dumbbell_shoulder_press',
        exerciseName: 'Dumbbell Shoulder Press',
        loadType: 'per_dumbbell',
        weightKg: 8,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_shoulder_press: [
      {
        id: 'po-dbsp-old',
        exerciseId: 'sub-db-standing-press',
        exerciseName: 'Standing Dumbbell Overhead Press (Beban Terkontrol)',
        capabilityExerciseId: 'dumbbell_shoulder_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 10,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dbsp-new',
        exerciseId: 'dumbbell_shoulder_press',
        exerciseName: 'Dumbbell Shoulder Press',
        capabilityExerciseId: 'dumbbell_shoulder_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 12,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockDbPressUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_shoulder_press']?.record.weightKg === 12 &&
    effective.resistanceMap['dumbbell_shoulder_press']?.baseline?.weightKg === 8,
  'PO <-> Registry sync preserves Dumbbell Shoulder Press baseline (8 kg) and latest weight (12 kg)'
);

const hypProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypProgram);
const dbSpCatalogItem = catalog.find((item) => item.id === 'dumbbell_shoulder_press');
assert(Boolean(dbSpCatalogItem), 'Progressive Overload catalog exposes dumbbell_shoulder_press');
assert(
  getExerciseImageReference({
    id: dbSpCatalogItem!.id,
    canonicalId: dbSpCatalogItem!.definition?.id,
    name: dbSpCatalogItem!.name,
    equipment: dbSpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_shoulder_press resolves Dumbbell Shoulder Press illustration'
);

const adaptedHyp = adaptProgramToUser(hypProgram, syncedUser);
const adaptedExercises = adaptedHyp.adaptedProgram.schedule.flatMap((d) => d.exercises);
const dbSpWorkoutMenuExercises = adaptedExercises.filter((ex) => isDumbbellShoulderPressExercise(ex));
assert(
  dbSpWorkoutMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Shoulder Press in home_dumbbells hypertrophy_builder schedule'
);
for (const dbSpEx of dbSpWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(dbSpEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${dbSpEx.name}) resolves Dumbbell Shoulder Press illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !dbSpWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Dumbbell Shoulder Press illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Diagram_Anatomi_Shoulder_Press_Dumbbell_8f4ec753')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Shoulder Press visual integration checks passed.');
