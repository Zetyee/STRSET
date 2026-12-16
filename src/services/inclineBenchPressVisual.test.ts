import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Press_Bench_Miring_Berfokus_Otot_befabd50.png';
assert(
  INCLINE_BENCH_PRESS_IMAGE_URL === expectedUrl,
  `INCLINE_BENCH_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Press_Bench_Miring_Berfokus_Otot_befabd50.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Incline Barbell Bench Press image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Incline Barbell Bench Press PNG asset is valid non-empty file'
);

// Ensure all 5 chest exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(INCLINE_BENCH_PRESS_IMAGE_URL),
  String(BARBELL_BENCH_PRESS_IMAGE_URL),
  String(MACHINE_CHEST_PRESS_IMAGE_URL),
  String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
  String(PEC_DECK_FLY_IMAGE_URL),
]);
assert(
  distinctUrls.size === 5,
  'All 5 chest exercises (Incline Barbell, Flat Barbell, Machine Press, Dumbbell Press, Pec Deck Fly) use distinct image URLs'
);

// 2. Positive identification strictly for Incline Barbell Bench Press
const positiveCases = [
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'incline-bench-press', name: 'Incline Barbell Bench Press' },
  {
    id: 'sub-incline-barbell-press',
    name: 'Incline Barbell Bench Press (Dada Atas)',
    equipment: 'Barbell & Incline Bench',
  },
  {
    id: 'ppl-1-2',
    canonicalId: 'incline_bench_press',
    name: 'Incline Barbell Bench Press (Dada Atas)',
    equipment: 'Barbell & Incline Bench',
  },
  { id: 'custom-slot', name: 'Incline Barbell Bench Press (30°)', equipment: 'Barbell & Bench' },
];

for (const tc of positiveCases) {
  assert(
    isInclineBenchPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellBenchPressExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false,
    `Must not match Flat Barbell/Machine/Dumbbell/Pec Deck for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Incline Barbell Bench Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'incline-bench-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns incline-bench-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Flat Barbell, Incline Dumbbell, Machine Chest Press, Decline Bench Press, Pec Deck MUST NOT receive Incline Barbell image
const negativeCases = [
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'sub-barbell-bench-press', name: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)', equipment: 'Barbell & Flat Bench' },
  { id: 'sub-incline-db-bench-press', name: 'Incline Dumbbell Bench Press (Sudut 30 Derajat di Bench)', equipment: 'Dumbbells & Incline Bench' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'dumbbell_chest_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)', equipment: 'Mesin Chest Press' },
  { id: 'decline-bench', name: 'Decline Barbell Bench Press', equipment: 'Barbell & Decline Bench' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'push_up', name: 'Standard Floor Push-Up', equipment: 'Matras / Lantai' },
  { id: 'seated_shoulder_press', name: 'Seated Barbell Shoulder Press', equipment: 'Barbell' },
];

for (const tc of negativeCases) {
  assert(
    isInclineBenchPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Incline Barbell Bench Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'incline-bench-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach incline-bench-press image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'incline-bench-press' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === MACHINE_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL),
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['incline_bench_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains incline_bench_press');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition incline_bench_press resolves Incline Barbell Bench Press illustration'
);

const mockInclineUser: UserProfile = {
  id: 'u-incline-visual-test',
  name: 'Incline Visual Tester',
  email: 'incline@test.local',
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
    specificEquipment: ['barbell', 'bench'],
    hasBarbell: true,
    hasBench: true,
    dumbbellRecords: [
      {
        id: 'incline_bench_press',
        capabilityExerciseId: 'incline_bench_press',
        exerciseName: 'Incline Bench Press',
        loadType: 'barbell_total',
        weightKg: 45,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-inc-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'incline_bench_press',
        capabilityExerciseId: 'incline_bench_press',
        exerciseName: 'Incline Bench Press',
        loadType: 'barbell_total',
        weightKg: 45,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    incline_bench_press: [
      {
        id: 'po-inc-old',
        exerciseId: 'sub-incline-barbell-press',
        exerciseName: 'Incline Barbell Bench Press (Dada Atas)',
        capabilityExerciseId: 'incline_bench_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 47.5,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'barbell_total',
        isValidated: true,
      },
      {
        id: 'po-inc-new',
        exerciseId: 'incline_bench_press',
        exerciseName: 'Incline Bench Press',
        capabilityExerciseId: 'incline_bench_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 50,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'barbell_total',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockInclineUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['incline_bench_press']?.record.weightKg === 50 &&
    effective.resistanceMap['incline_bench_press']?.baseline?.weightKg === 45,
  'PO <-> Registry sync preserves Incline Bench Press Day 1 baseline (45 kg) and current capability (50 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const incCatalogItem = catalog.find((item) => item.id === 'incline_bench_press');
assert(Boolean(incCatalogItem), 'Progressive Overload catalog exposes incline_bench_press');
assert(
  getExerciseImageReference({
    id: incCatalogItem!.id,
    canonicalId: incCatalogItem!.definition?.id,
    name: incCatalogItem!.name,
    equipment: incCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for incline_bench_press resolves Incline Barbell Bench Press illustration'
);

const inclineWorkoutUser: UserProfile = {
  ...syncedUser,
  assessment: {
    ...mockInclineUser.assessment!,
    equipment: 'home_dumbbells',
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: false,
    specificEquipment: ['barbell', 'bench'],
  },
};

const adapted = adaptProgramToUser(pplProgram, inclineWorkoutUser);
const adaptedExercises = adapted.adaptedProgram.schedule.flatMap((d) => d.exercises);
const incWorkoutMenuExercises = adaptedExercises.filter(
  (ex) =>
    ex.id === 'sub-incline-barbell-press' ||
    ex.canonicalId === 'incline_bench_press' ||
    (ex.name.toLowerCase().includes('incline') && ex.name.toLowerCase().includes('barbell'))
);
assert(
  incWorkoutMenuExercises.length > 0,
  'Workout Menu includes Incline Barbell Bench Press when barbell & bench are equipped'
);
for (const incEx of incWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(incEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${incEx.name}) resolves Incline Barbell Bench Press illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !incWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Incline Barbell Bench Press illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Press_Bench_Miring_Berfokus_Otot_befabd50')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Incline Barbell Bench Press visual integration checks passed.');
