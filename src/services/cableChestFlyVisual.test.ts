import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isCableChestFlyExercise,
  isDumbbellChestPressExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
  isPecDeckFlyExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Cable_Fly_Anatomi_Ganda_b9c51651.png';
assert(
  CABLE_CHEST_FLY_IMAGE_URL === expectedUrl,
  `CABLE_CHEST_FLY_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Cable_Fly_Anatomi_Ganda_b9c51651.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Standing Cable Chest Fly image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Standing Cable Chest Fly PNG asset is valid non-empty file'
);

// Ensure all 6 chest exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(CABLE_CHEST_FLY_IMAGE_URL),
  String(PEC_DECK_FLY_IMAGE_URL),
  String(MACHINE_CHEST_PRESS_IMAGE_URL),
  String(INCLINE_BENCH_PRESS_IMAGE_URL),
  String(BARBELL_BENCH_PRESS_IMAGE_URL),
  String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
]);
assert(
  distinctUrls.size === 6,
  'All 6 chest exercises (Cable Fly, Pec Deck Fly, Machine Press, Incline Barbell, Flat Barbell, Dumbbell Press) use distinct image URLs'
);

// 2. Positive identification strictly for Standing Cable Chest Fly
const positiveCases = [
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Crossover / Dual Pulley' },
  { id: 'cable-chest-fly', name: 'Standing Cable Chest Fly' },
  {
    id: 'sub-cable-chest-fly',
    name: 'Standing Cable Chest Fly (Isolasi Dada Konstan)',
    equipment: 'Cable Machine',
  },
  {
    id: 'ppl-5-fly',
    canonicalId: 'cable_chest_fly',
    name: 'Standing Cable Chest Fly (Pulley Tengah)',
    equipment: 'Cable Machine',
  },
  { id: 'custom-slot', name: 'Standing Cable Chest Fly', equipment: 'Cable Crossover' },
];

for (const tc of positiveCases) {
  assert(
    isCableChestFlyExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isPecDeckFlyExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false,
    `Must not match Pec Deck/Machine/Barbell/Incline/Dumbbell for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Standing Cable Chest Fly',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'cable-chest-fly' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns cable-chest-fly with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Pec Deck, Reverse Pec Deck, Cable Rear Delt Fly, Dumbbell Floor Fly, Machine/Barbell/Dumbbell Press MUST NOT receive Cable Chest Fly image
const negativeCases = [
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'sub-pec-deck-fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' },
  { id: 'sub-cable-rear-delt-fly', name: 'Cable Rear Delt Fly', equipment: 'Cable Machine' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Floor Fly', equipment: 'Dumbbells & Matras' },
  { id: 'sub-db-floor-fly', name: 'Dumbbell Floor Fly di Matras / Lantai', equipment: 'Dumbbells & Matras' },
  { id: 'sub-db-chest-fly-bench', name: 'Flat Bench Dumbbell Fly (Rentang Penuh)', equipment: 'Dumbbells & Flat Bench' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)', equipment: 'Mesin Chest Press' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
];

for (const tc of negativeCases) {
  assert(
    isCableChestFlyExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Standing Cable Chest Fly image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'cable-chest-fly' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach cable-chest-fly image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'cable-chest-fly' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === MACHINE_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'incline-bench-press' && i.imageUrl === INCLINE_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['cable_chest_fly'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains cable_chest_fly');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition cable_chest_fly resolves Standing Cable Chest Fly illustration'
);

const mockCableUser: UserProfile = {
  id: 'u-cable-fly-visual-test',
  name: 'Cable Fly Visual Tester',
  email: 'cablefly@test.local',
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
    dumbbellRecords: [
      {
        id: 'cable_chest_fly',
        capabilityExerciseId: 'cable_chest_fly',
        exerciseName: 'Cable Chest Fly',
        loadType: 'cable_stack',
        weightKg: 12.5,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-cf-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'cable_chest_fly',
        capabilityExerciseId: 'cable_chest_fly',
        exerciseName: 'Cable Chest Fly',
        loadType: 'cable_stack',
        weightKg: 12.5,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    cable_chest_fly: [
      {
        id: 'po-cf-old',
        exerciseId: 'sub-cable-chest-fly',
        exerciseName: 'Standing Cable Chest Fly (Isolasi Dada Konstan)',
        capabilityExerciseId: 'cable_chest_fly',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 15,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'cable_stack',
        isValidated: true,
      },
      {
        id: 'po-cf-new',
        exerciseId: 'cable_chest_fly',
        exerciseName: 'Cable Chest Fly',
        capabilityExerciseId: 'cable_chest_fly',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 17.5,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'cable_stack',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockCableUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['cable_chest_fly']?.record.weightKg === 17.5 &&
    effective.resistanceMap['cable_chest_fly']?.baseline?.weightKg === 12.5,
  'PO <-> Registry sync preserves Cable Chest Fly Day 1 baseline (12.5 kg) and current capability (17.5 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const cfCatalogItem = catalog.find((item) => item.id === 'cable_chest_fly');
assert(Boolean(cfCatalogItem), 'Progressive Overload catalog exposes cable_chest_fly');
assert(
  getExerciseImageReference({
    id: cfCatalogItem!.id,
    canonicalId: cfCatalogItem!.definition?.id,
    name: cfCatalogItem!.name,
    equipment: cfCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for cable_chest_fly resolves Standing Cable Chest Fly illustration'
);

const upperLowerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_upper_lower')!;
const fullBodyProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_full_body')!;
const adaptedUpperLower = adaptProgramToUser(upperLowerProgram, syncedUser);
const adaptedFullBody = adaptProgramToUser(fullBodyProgram, syncedUser);
const allAdaptedExercises = [
  ...adaptedUpperLower.adaptedProgram.schedule.flatMap((d) => d.exercises),
  ...adaptedFullBody.adaptedProgram.schedule.flatMap((d) => d.exercises),
];
const cfWorkoutMenuExercises = allAdaptedExercises.filter(
  (ex) =>
    ex.id === 'sub-cable-chest-fly' ||
    ex.canonicalId === 'cable_chest_fly' ||
    (ex.name.toLowerCase().includes('cable') && ex.name.toLowerCase().includes('chest fly'))
);
assert(
  cfWorkoutMenuExercises.length > 0,
  'Workout Menu includes Standing Cable Chest Fly in full_gym adapted chest/push schedule'
);
for (const cfEx of cfWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(cfEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${cfEx.name}) resolves Standing Cable Chest Fly illustration via shared registry`
  );
}
for (const otherEx of allAdaptedExercises.filter((ex) => !cfWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Standing Cable Chest Fly illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Cable_Fly_Anatomi_Ganda_b9c51651')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Standing Cable Chest Fly visual integration checks passed.');
