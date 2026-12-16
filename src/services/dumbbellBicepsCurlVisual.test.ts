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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Biceps_Curl_Danmarkimi_0af5b250.png';
assert(
  DUMBBELL_BICEPS_CURL_IMAGE_URL === expectedUrl,
  `DUMBBELL_BICEPS_CURL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Biceps_Curl_Danmarkimi_0af5b250.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Biceps Curl image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Biceps Curl PNG asset is valid non-empty file'
);

// Ensure all 15 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 15,
  'All 15 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Biceps Curl (`dumbbell_biceps_curl`)
const positiveCases = [
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'dumbbell_biceps_curl' },
  { id: 'sub-db-bicep-curl', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'sub-db-concentration-curl', name: 'Dumbbell Concentration Curl di Lantai / Duduk', equipment: 'Dumbbells' },
  { id: 'hyp-1-4', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
  { id: 'bp-2-3', name: 'Dumbbell Bicep Curl Terkontrol (Supinasi di Puncak)', equipment: 'Dumbbells' },
  { id: 'ppl-2-4', name: 'Dumbbell Standing Biceps Curl (Supinated Grip)', equipment: 'Dumbbells' },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellBicepsCurlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Dumbbell Biceps Curl',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'bicep-curl-db' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns bicep-curl-db with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Hammer Curl, Preacher Curl, Cable Biceps Curl, Barbell/EZ-Bar Biceps Curl,
// Resistance Band Biceps Curl, Leg Curls, Wrist Curls, and generic curls MUST NOT receive Dumbbell Biceps Curl image
const negativeCases = [
  { id: 'hammer_curl', name: 'Hammer Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-hammer-curls', name: 'Dumbbell Hammer Curls', equipment: 'Dumbbells' },
  { id: 'bp-2-4', name: 'Dumbbell Hammer Curls (Ketebalan Lengan Bawah & Brachialis)', equipment: 'Dumbbells' },
  { id: 'preacher_curl', name: 'Preacher Curl', equipment: 'Preacher Bench / Mesin' },
  { id: 'sub-preacher-curl-machine', name: 'Preacher Curl Machine / EZ-Bar Preacher', equipment: 'Gym Machine' },
  { id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Kabel (Straight Bar / Handle)' },
  { id: 'sub-cable-bicep-curl', name: 'Cable Biceps Curl (Straight Bar / Rope)', equipment: 'Cable Machine' },
  { id: 'hyp-1-4', name: 'Cable Biceps Curl (Tegangan Konstan Kabel)', equipment: 'Cable Machine' },
  { id: 'barbell_ez_biceps_curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell / EZ-Bar' },
  { id: 'sub-barbell-bicep-curl', name: 'Barbell / EZ-Bar Biceps Curl', equipment: 'Barbell' },
  { id: 'band_bicep_curl', name: 'Resistance Band Biceps Curl', equipment: 'Resistance Band' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl Machine', equipment: 'Gym Machine' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'wrist_curl', name: 'Dumbbell Wrist Curl', equipment: 'Dumbbells' },
  { id: 'bicep-curl-variant', name: 'Variasi Biceps Curl (Hammer / Cable / Barbell / Preacher / Band)', equipment: 'Cable' },
  { id: 'generic_iso', name: 'Isolation Arm Movement', movementPattern: 'isolation', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellBicepsCurlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Biceps Curl image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'bicep-curl-db' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach bicep-curl-db image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'bicep-curl-db' && i.imageUrl === expectedUrl) &&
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
  'All 15 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['dumbbell_biceps_curl'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains dumbbell_biceps_curl');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_biceps_curl resolves Dumbbell Biceps Curl illustration'
);

const hammerCapDef = CAPABILITY_BY_ID['hammer_curl'];
assert(
  Boolean(hammerCapDef) &&
    getExerciseImageReference({
      id: hammerCapDef.id,
      canonicalId: hammerCapDef.id,
      name: hammerCapDef.name,
      equipment: hammerCapDef.equipmentLabel,
    })?.imageUrl !== expectedUrl,
  'Capability definition hammer_curl does NOT resolve Dumbbell Biceps Curl illustration'
);

const mockBicepsUser: UserProfile = {
  id: 'u-db-biceps-visual-test',
  name: 'Dumbbell Biceps Curl Visual Tester',
  email: 'biceps@test.local',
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
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    hasDumbbells: true,
    hasPullUpBarAccess: true,
    specificEquipment: ['dumbbells', 'pull_up_bar'],
    dumbbellRecords: [
      {
        id: 'dumbbell_biceps_curl',
        capabilityExerciseId: 'dumbbell_biceps_curl',
        exerciseName: 'Dumbbell Biceps Curl',
        loadType: 'per_dumbbell',
        weightKg: 8,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-db-biceps-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_biceps_curl',
        capabilityExerciseId: 'dumbbell_biceps_curl',
        exerciseName: 'Dumbbell Biceps Curl',
        loadType: 'per_dumbbell',
        weightKg: 8,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_biceps_curl: [
      {
        id: 'po-biceps-old',
        exerciseId: 'hyp-1-4',
        exerciseName: 'Dumbbell Standing Biceps Curl (Supinated Grip)',
        capabilityExerciseId: 'dumbbell_biceps_curl',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 10,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
      {
        id: 'po-biceps-new',
        exerciseId: 'dumbbell_biceps_curl',
        exerciseName: 'Dumbbell Biceps Curl',
        capabilityExerciseId: 'dumbbell_biceps_curl',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 12,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockBicepsUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_biceps_curl']?.record.weightKg === 12 &&
    effective.resistanceMap['dumbbell_biceps_curl']?.record.reps === 12 &&
    effective.resistanceMap['dumbbell_biceps_curl']?.baseline?.weightKg === 8,
  'PO <-> Registry sync preserves Dumbbell Biceps Curl baseline (8kg) and current capability (12kg x 12)'
);

const hypertrophyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const bicepsCatalogItem = catalog.find((item) => item.id === 'dumbbell_biceps_curl');
assert(Boolean(bicepsCatalogItem), 'Progressive Overload catalog exposes dumbbell_biceps_curl');
assert(
  getExerciseImageReference({
    id: bicepsCatalogItem!.id,
    canonicalId: bicepsCatalogItem!.definition?.id,
    name: bicepsCatalogItem!.name,
    equipment: bicepsCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_biceps_curl resolves Dumbbell Biceps Curl illustration'
);

const adaptedHypertrophy = adaptProgramToUser(hypertrophyProgram, syncedUser);
const adaptedExercises = adaptedHypertrophy.adaptedProgram.schedule.flatMap((d) => d.exercises);
const dbBicepsWorkoutMenuExercises = adaptedExercises.filter((ex) => isDumbbellBicepsCurlExercise(ex));
assert(
  dbBicepsWorkoutMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Biceps Curl in home_dumbbells hypertrophy_builder schedule'
);
for (const bicepsEx of dbBicepsWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(bicepsEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${bicepsEx.name}) resolves Dumbbell Biceps Curl illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !dbBicepsWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Dumbbell Biceps Curl illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Biceps_Curl_Danmarkimi_0af5b250')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Biceps Curl visual integration checks passed.');
