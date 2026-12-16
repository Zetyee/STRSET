import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Squat_c0393251.png';
assert(
  BODYWEIGHT_SQUAT_IMAGE_URL === expectedUrl,
  `BODYWEIGHT_SQUAT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Gerakan_Squat_c0393251.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Bodyweight Squat image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Bodyweight Squat PNG asset is valid non-empty file'
);

// Ensure all 10 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 10,
  'All 10 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Bodyweight Squat (Air Squat)
const positiveCases = [
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Tanpa Alat (Lantai)' },
  { id: 'bodyweight_squat' },
  { id: 'sub-bodyweight-squat', name: 'Bodyweight Squat Terkontrol (Tanpa Beban Ekstra)', equipment: 'Lantai / Matras' },
  { id: 'sub-tempo-squat', name: 'Tempo Squat 3-1-1 di Lantai (Time Under Tension)', equipment: 'Lantai / Matras' },
  {
    id: 'ex-1-1',
    canonicalId: 'bodyweight_squat',
    name: 'Bodyweight Squat Terkontrol (Full ROM & Squeeze)',
    equipment: 'Matras / Lantai',
  },
  { id: 'air_squat', name: 'Air Squat', equipment: 'Tanpa Alat' },
];

for (const tc of positiveCases) {
  assert(
    isBodyweightSquatExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Bodyweight Squat',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'squat-bodyweight' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns squat-bodyweight with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell Squat, Goblet Squat, Smith Machine Squat, Split/Bulgarian/Pistol/Sumo Squat MUST NOT receive Bodyweight Squat image
const negativeCases = [
  { id: 'barbell_back_squat', name: 'Barbell Back Squat', equipment: 'Barbell Olympic & Squat Rack' },
  { id: 'sub-barbell-back-squat', name: 'Barbell Back Squat (Rentang Penuh & Kedalaman Paralel)', equipment: 'Barbell & Squat Rack' },
  { id: 'dumbbell_goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbell' },
  { id: 'sub-db-goblet-squat', name: 'Dumbbell Goblet Squat (Beban di Dada)', equipment: 'Dumbbells' },
  { id: 'kettlebell_goblet_squat', name: 'Kettlebell Goblet Squat', equipment: 'Kettlebell' },
  { id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'sub-smith-squat', name: 'Smith Machine Squat (Kontrol Kuadrisep Terpandu)', equipment: 'Smith Machine' },
  { id: 'assisted_deep_squat_hold', name: 'Assisted Deep Squat Hold', equipment: 'Dinding / Matras' },
  { id: 'sub-bulgarian-split-squat', canonicalId: 'bodyweight_squat', name: 'Bulgarian Split Squat Terkontrol (Overload Satu Kaki)', equipment: 'Lantai Rata' },
  { id: 'sub-pistol-squat-prog', name: 'Assisted / Full Pistol Squat di Lantai (Single-Leg Squat)', equipment: 'Lantai Rata' },
  { id: 'squat-sumo', canonicalId: 'bodyweight_squat', name: 'Sumo Squat di Lantai', equipment: 'Tanpa Alat' },
  { id: 'leg_press', name: 'Leg Press Machine', equipment: 'Mesin Leg Press' },
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Palang Pull-Up Bar' },
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat' },
];

for (const tc of negativeCases) {
  assert(
    isBodyweightSquatExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Bodyweight Squat image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'squat-bodyweight' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach squat-bodyweight image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'squat-bodyweight' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === PULL_UP_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'lateral-raise-db' && i.imageUrl === DUMBBELL_LATERAL_RAISE_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pushup-standard' && i.imageUrl === PUSH_UP_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-chest-fly' && i.imageUrl === CABLE_CHEST_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === MACHINE_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'incline-bench-press' && i.imageUrl === INCLINE_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['bodyweight_squat'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains bodyweight_squat');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition bodyweight_squat resolves Bodyweight Squat illustration'
);

const mockSquatUser: UserProfile = {
  id: 'u-squat-visual-test',
  name: 'Bodyweight Squat Visual Tester',
  email: 'squat@test.local',
  createdAt: '2026-04-01T00:00:00.000Z',
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-04-12',
  streakDays: 1,
  lastActiveDate: '2026-04-12',
  assessment: {
    goal: 'fat_loss',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasPullUpBarAccess: false,
    specificEquipment: ['bodyweight'],
  },
  latestFitnessAssessment: {
    id: 'assess-squat-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'bodyweight_squat',
        name: 'Bodyweight Squat',
        category: 'lower_body',
        reps: 18,
        status: 'completed',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    bodyweight_squat: [
      {
        id: 'po-sq-old',
        exerciseId: 'sub-bodyweight-squat',
        exerciseName: 'Bodyweight Squat Terkontrol (Tanpa Beban Ekstra)',
        capabilityExerciseId: 'bodyweight_squat',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 20,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
      {
        id: 'po-sq-new',
        exerciseId: 'bodyweight_squat',
        exerciseName: 'Bodyweight Squat',
        capabilityExerciseId: 'bodyweight_squat',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 22,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSquatUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['bodyweight_squat']?.record.reps === 22 &&
    effective.bodyweightMap['bodyweight_squat']?.baseline?.reps === 18,
  'PO <-> Registry sync preserves Bodyweight Squat Day 1 baseline (18 reps) and current capability (22 reps)'
);

const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, beginnerProgram);
const squatCatalogItem = catalog.find((item) => item.id === 'bodyweight_squat');
assert(Boolean(squatCatalogItem), 'Progressive Overload catalog exposes bodyweight_squat');
assert(
  getExerciseImageReference({
    id: squatCatalogItem!.id,
    canonicalId: squatCatalogItem!.definition?.id,
    name: squatCatalogItem!.name,
    equipment: squatCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for bodyweight_squat resolves Bodyweight Squat illustration'
);

const adaptedBeginner = adaptProgramToUser(beginnerProgram, syncedUser);
const adaptedExercises = adaptedBeginner.adaptedProgram.schedule.flatMap((d) => d.exercises);
const squatWorkoutMenuExercises = adaptedExercises.filter((ex) => isBodyweightSquatExercise(ex));
assert(
  squatWorkoutMenuExercises.length > 0,
  'Workout Menu includes Bodyweight Squat in bodyweight_only beginner_foundation schedule'
);
for (const sqEx of squatWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(sqEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${sqEx.name}) resolves Bodyweight Squat illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !squatWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Bodyweight Squat illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Gerakan_Squat_c0393251')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Bodyweight Squat visual integration checks passed.');
