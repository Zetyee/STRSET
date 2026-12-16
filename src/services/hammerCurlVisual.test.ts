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
const expectedUrl = '/assets/aistudio/Perbandingan_Hammer_Curl_Berdumbel_cd73ba4c.png';
assert(
  HAMMER_CURL_IMAGE_URL === expectedUrl,
  `HAMMER_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Perbandingan_Hammer_Curl_Berdumbel_cd73ba4c.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Hammer Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Hammer Curl PNG asset is valid non-empty file'
);

// Ensure all 16 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 16,
  'All 16 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Hammer Curl (`hammer_curl`)
const positiveCases = [
  { id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'hammer_curl' },
  { id: 'sub-db-hammer-curls', name: 'Dumbbell Hammer Curls (Brachialis & Lengan Bawah)', equipment: 'Dumbbells' },
  { id: 'bp-2-4', name: 'Dumbbell Hammer Curls (Ketebalan Lengan Bawah & Brachialis)', equipment: 'Dumbbells' },
  { id: 'hammer-curl-db', name: 'Dumbbell Hammer Curl', equipment: 'Dumbbells' },
];

for (const tc of positiveCases) {
  assert(
    isHammerCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Dumbbell Hammer Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'hammer-curl-db' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns hammer-curl-db with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Biceps Curl, Preacher Curl, Cable Biceps Curl, Barbell Curl,
// Cable Rope Hammer Curl, Resistance Band Hammer Curl, Leg Curls MUST NOT receive Dumbbell Hammer Curl image
const negativeCases = [
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-bicep-curl', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'sub-db-concentration-curl', name: 'Dumbbell Concentration Curl di Lantai / Duduk', equipment: 'Dumbbells' },
  { id: 'bp-2-3', name: 'Dumbbell Bicep Curl Terkontrol (Supinasi di Puncak)', equipment: 'Dumbbells' },
  { id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Preacher Bench / Mesin' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine / EZ-Bar Preacher', equipment: 'Gym Machine' },
  { id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Kabel (Straight Bar / Handle)' },
  { id: 'sub-cable-bicep-curl', name: 'Cable Biceps Curl (Straight Bar / Rope)', equipment: 'Cable Machine' },
  { id: 'cable_hammer_curl', name: 'Cable Rope Hammer Curl', equipment: 'Cable Machine' },
  { id: 'barbell_ez_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'band_hammer_curl', name: 'Resistance Band Hammer Curl', equipment: 'Resistance Band' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl Machine', equipment: 'Gym Machine' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'bicep-curl-variant', name: 'Variasi Biceps Curl (Cable / Barbell / Preacher / Band)', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isHammerCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Hammer Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'hammer-curl-db' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach hammer-curl-db image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'hammer-curl-db' && i.imageUrl === expectedUrl) &&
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
  'All 16 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['hammer_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains hammer_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition hammer_curl resolves Dumbbell Hammer Curl illustration'
);

const bicepsCapDef = CAPABILITY_BY_ID['dumbbell_biceps_curl'];
assert(
  Boolean(bicepsCapDef) &&
    getExerciseImageReference({
      id: bicepsCapDef.id,
      canonicalId: bicepsCapDef.id,
      name: bicepsCapDef.name,
      equipment: bicepsCapDef.equipmentLabel,
    })?.imageUrl === DUMBBELL_BICEPS_CURL_IMAGE_URL,
  'Capability definition dumbbell_biceps_curl preserves its own illustration and does not swap with Hammer Curl'
);

const mockHammerUser: UserProfile = {
  id: 'u-hammer-curl-visual-test',
  name: 'Hammer Curl Visual Tester',
  email: 'hammer@test.local',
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
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    hasDumbbells: true,
    hasPullUpBarAccess: true,
    specificEquipment: ['dumbbells', 'pull_up_bar'],
    dumbbellRecords: [
      {
        id: 'hammer_curl',
        capabilityExerciseId: 'hammer_curl',
        exerciseName: 'Hammer Curl',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-hammer-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'hammer_curl',
        capabilityExerciseId: 'hammer_curl',
        exerciseName: 'Hammer Curl',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    hammer_curl: [
      {
        id: 'po-hammer-old',
        exerciseId: 'bp-2-4',
        exerciseName: 'Dumbbell Hammer Curls (Ketebalan Lengan Bawah & Brachialis)',
        capabilityExerciseId: 'hammer_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 12,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
      {
        id: 'po-hammer-new',
        exerciseId: 'hammer_curl',
        exerciseName: 'Hammer Curl',
        capabilityExerciseId: 'hammer_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 14,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockHammerUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['hammer_curl']?.record.weightKg === 14 &&
    effective.resistanceMap['hammer_curl']?.record.reps === 12 &&
    effective.resistanceMap['hammer_curl']?.baseline?.weightKg === 10,
  'PO <-> Registry sync preserves Hammer Curl baseline (10kg) and current capability (14kg x 12)'
);

const bodyPartProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_body_part')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, bodyPartProgram);
const hammerCatalogItem = catalog.find((item) => item.id === 'hammer_curl');
assert(Boolean(hammerCatalogItem), 'Progressive Overload catalog exposes hammer_curl');
assert(
  getExerciseImageReference({
    id: hammerCatalogItem!.id,
    canonicalId: hammerCatalogItem!.definition?.id,
    name: hammerCatalogItem!.name,
    equipment: hammerCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for hammer_curl resolves Dumbbell Hammer Curl illustration'
);

const adaptedBodyPart = adaptProgramToUser(bodyPartProgram, syncedUser);
const adaptedExercises = adaptedBodyPart.adaptedProgram.schedule.flatMap((d) => d.exercises);
const hammerWorkoutMenuExercises = adaptedExercises.filter((ex) => isHammerCurlExercise(ex));
assert(
  hammerWorkoutMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Hammer Curl in home_dumbbells split_body_part schedule'
);
for (const hammerEx of hammerWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(hammerEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${hammerEx.name}) resolves Dumbbell Hammer Curl illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !hammerWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Dumbbell Hammer Curl illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Perbandingan_Hammer_Curl_Berdumbel_cd73ba4c')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Hammer Curl visual integration checks passed.');
