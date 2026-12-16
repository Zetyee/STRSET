import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Plank_dengan_Otot_Inti_Disorot_dea4cae2.png';
assert(
  FOREARM_PLANK_IMAGE_URL === expectedUrl,
  `FOREARM_PLANK_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Plank_dengan_Otot_Inti_Disorot_dea4cae2.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Forearm Plank image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Forearm Plank PNG asset is valid non-empty file'
);

// Ensure all 14 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 14,
  'All 14 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Forearm Plank (`plank`)
const positiveCases = [
  { id: 'plank', name: 'Plank', equipment: 'Tanpa Alat (Matras)' },
  { id: 'plank' },
  {
    id: 'ex-1-4',
    name: 'Forearm Plank Terkontrol (Anti-Ekstensi Core)',
    equipment: 'Matras',
  },
  {
    id: 'fb-1-4',
    name: 'Forearm Plank di Matras',
    equipment: 'Matras',
  },
  {
    id: 'sub-forearm-plank',
    name: 'Forearm Plank (Tumpu Siku Bebas Tekanan Pergelangan)',
    equipment: 'Matras',
  },
];

for (const tc of positiveCases) {
  assert(
    isForearmPlankExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Forearm Plank',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'plank-forearm' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns plank-forearm with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Side Plank, High Plank, Knee Plank, Plank Shoulder Taps, Long-Lever Plank, Reverse Plank, and other core exercises MUST NOT receive Forearm Plank image
const negativeCases = [
  { id: 'ex-3-4', name: 'Side Plank Terkontrol di Matras (Anti-Lateral Flexion)', equipment: 'Matras' },
  { id: 'ex-5-4', name: 'Side Plank on Knees', equipment: 'Matras' },
  { id: 'side_plank', name: 'Side Plank (Per Sisi)', equipment: 'Matras' },
  { id: 'high_plank', name: 'High Plank (Palm Plank / Posisi Push-up)', equipment: 'Matras' },
  { id: 'sub-plank-shoulder-taps', canonicalId: 'plank', name: 'Plank dengan Shoulder Taps (Anti-Rotasi Core)', equipment: 'Matras' },
  { id: 'knee_plank', name: 'Knee Forearm Plank', equipment: 'Matras' },
  { id: 'sub-long-lever-plank', canonicalId: 'plank', name: 'Long-Lever Forearm Plank (Tuas Jauh Lanjutan)', equipment: 'Matras' },
  { id: 'incline_desk_plank', name: 'Incline Desk Plank', equipment: 'Meja / Bangku' },
  { id: 'reverse_plank', name: 'Reverse Plank', equipment: 'Matras' },
  { id: 'sub-hanging-knee-raise', name: 'Hanging Knee Raise (atau Long-Lever Plank Terkontrol)', equipment: 'Palang Tarik' },
  { id: 'dead_bug', name: 'Dead Bug Terkontrol di Matras', equipment: 'Matras' },
  { id: 'bird_dog', name: 'Bird Dog', equipment: 'Matras' },
  { id: 'core_generic', name: 'Core Stability Hold', movementPattern: 'core', equipment: 'Matras' },
  { id: 'plank-variant', name: 'Variasi Plank / Stabilisasi Inti (High / Side / Knee / Core)', equipment: 'Matras' },
];

for (const tc of negativeCases) {
  assert(
    isForearmPlankExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Forearm Plank image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'plank-forearm' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach plank-forearm image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'plank-forearm' && i.imageUrl === expectedUrl) &&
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
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['plank'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains plank');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition plank resolves Forearm Plank illustration'
);

const mockPlankUser: UserProfile = {
  id: 'u-plank-visual-test',
  name: 'Forearm Plank Visual Tester',
  email: 'plank@test.local',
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
    id: 'assess-plank-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        movementVariation: 'Forearm Plank',
        durationSeconds: 30,
        status: 'completed',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    plank: [
      {
        id: 'po-plank-old',
        exerciseId: 'ex-1-4',
        exerciseName: 'Forearm Plank Terkontrol (Anti-Ekstensi Core)',
        capabilityExerciseId: 'plank',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 40,
        durationSeconds: 40,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
      {
        id: 'po-plank-new',
        exerciseId: 'plank',
        exerciseName: 'Forearm Plank',
        capabilityExerciseId: 'plank',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 50,
        durationSeconds: 50,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPlankUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['plank']?.record.durationSeconds === 50 &&
    effective.bodyweightMap['plank']?.baseline?.durationSeconds === 30,
  'PO <-> Registry sync preserves Forearm Plank Day 1 baseline (30s) and current capability (50s)'
);

const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, beginnerProgram);
const plankCatalogItem = catalog.find((item) => item.id === 'plank');
assert(Boolean(plankCatalogItem), 'Progressive Overload catalog exposes plank');
assert(
  getExerciseImageReference({
    id: plankCatalogItem!.id,
    canonicalId: plankCatalogItem!.definition?.id,
    name: plankCatalogItem!.name,
    equipment: plankCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for plank resolves Forearm Plank illustration'
);

const baselinePlankUser: UserProfile = {
  ...mockPlankUser,
  exercisePerformanceLogs: {},
};
const adaptedBeginner = adaptProgramToUser(beginnerProgram, baselinePlankUser);
const adaptedExercises = adaptedBeginner.adaptedProgram.schedule.flatMap((d) => d.exercises);
const forearmPlankWorkoutMenuExercises = adaptedExercises.filter((ex) => isForearmPlankExercise(ex));
assert(
  forearmPlankWorkoutMenuExercises.length > 0,
  'Workout Menu includes Forearm Plank in bodyweight_only beginner_foundation schedule'
);
for (const plankEx of forearmPlankWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(plankEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${plankEx.name}) resolves Forearm Plank illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !forearmPlankWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Forearm Plank illustration`
  );
}

const adaptedProgressed = adaptProgramToUser(beginnerProgram, syncedUser);
for (const progressedEx of adaptedProgressed.adaptedProgram.schedule.flatMap((d) => d.exercises)) {
  if (!isForearmPlankExercise(progressedEx)) {
    const img = getExerciseImageReference(progressedEx);
    assert(
      img === null || img.imageUrl !== expectedUrl,
      `Progressed core exercise (${progressedEx.name}) does NOT inherit Forearm Plank illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Plank_dengan_Otot_Inti_Disorot_dea4cae2')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Forearm Plank visual integration checks passed.');
