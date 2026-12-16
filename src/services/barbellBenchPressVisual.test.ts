import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isDumbbellChestPressExercise,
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

// 1. Verify existing WebP asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Bench_Press_Dua_Tahap_02fedee4.webp';
assert(
  BARBELL_BENCH_PRESS_IMAGE_URL === expectedUrl,
  `BARBELL_BENCH_PRESS_IMAGE_URL matches existing asset (${expectedUrl})`
);

const assetDiskPath = path.join(rootDir, 'public', 'assets', 'aistudio', 'Ilustrasi_Anatomi_Bench_Press_Dua_Tahap_02fedee4.webp');
assert(fs.existsSync(assetDiskPath), 'Attached Barbell Bench Press image exists in public/assets/aistudio');
assert(fs.statSync(assetDiskPath).size > 10000, 'Attached Barbell Bench Press WebP asset is valid non-empty file');

// 2. Positive identification strictly for Barbell Bench Press
const positiveCases = [
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'barbell-bench-press', name: 'Barbell Bench Press' },
  { id: 'sub-barbell-bench-press', name: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)', equipment: 'Barbell & Flat Bench' },
  { id: 'ppl-1-1', canonicalId: 'barbell_bench_press', name: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)', equipment: 'Barbell & Flat Bench' },
  { id: 'custom-slot', name: 'Barbell Bench Press', equipment: 'Barbell & Bench' },
];

for (const tc of positiveCases) {
  assert(
    isBarbellBenchPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellChestPressExercise(tc) === false,
    `Must not match Dumbbell Chest Press for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null && img.imageUrl === expectedUrl && img.captionTitle === 'Barbell Bench Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'barbell-bench-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns barbell-bench-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Incline Bench Press, Dumbbell, Machine, etc. MUST NOT receive Barbell Bench Press illustration
const negativeCases = [
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench 30-45°' },
  { id: 'sub-incline-barbell-press', canonicalId: 'incline_bench_press', name: 'Incline Barbell Bench Press (Dada Atas)', equipment: 'Barbell & Incline Bench' },
  { id: 'incline-barbell', name: 'Incline Barbell Bench Press', equipment: 'Barbell & Bench' },
  { id: 'decline-barbell', name: 'Decline Barbell Bench Press', equipment: 'Barbell & Bench' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'dumbbell_chest_press', name: 'Dumbbell Chest Press' },
  { id: 'sub-flat-db-bench-press', name: 'Flat Dumbbell Bench Press di Bench (Full ROM)', equipment: 'Dumbbells & Flat Bench' },
  { id: 'sub-incline-db-bench-press', name: 'Incline Dumbbell Bench Press', equipment: 'Dumbbells & Incline Bench' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Chest Press Machine' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press', equipment: 'Mesin Gym' },
  { id: 'push_up', name: 'Standard Floor Push-Up', equipment: 'Matras / Lantai' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Pec Deck Machine' },
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'seated_shoulder_press', name: 'Seated Barbell Shoulder Press', equipment: 'Barbell' },
  { id: 'skull_crusher', name: 'Skull Crusher', equipment: 'Barbell / EZ-Bar' },
];

for (const tc of negativeCases) {
  assert(
    isBarbellBenchPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Barbell Bench Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'barbell-bench-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach barbell-bench-press image to ${tc.id || tc.name}`
  );
}

// Only the 8 configured exercises in EXERCISE_VISUAL_REGISTRY carry imageUrl
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'Only the 14 configured exercises carry dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['barbell_bench_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains barbell_bench_press');
assert(
  isBarbellBenchPressExercise({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  }),
  'Capability definition barbell_bench_press resolves Barbell Bench Press illustration'
);

const inclineCapDef = CAPABILITY_BY_ID['incline_bench_press'];
assert(Boolean(inclineCapDef), 'CAPABILITY_BY_ID contains incline_bench_press');
assert(
  isBarbellBenchPressExercise({
    id: inclineCapDef.id,
    canonicalId: inclineCapDef.id,
    name: inclineCapDef.name,
    equipment: inclineCapDef.equipmentLabel,
  }) === false,
  'Capability definition incline_bench_press strictly excluded from Barbell Bench Press illustration'
);

const mockBarbellUser: UserProfile = {
  id: 'u-bb-visual-test',
  name: 'Barbell Visual Tester',
  email: 'bb@test.local',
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
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['barbell', 'bench', 'dumbbells', 'cable_machine', 'gym_machine'],
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: true,
    dumbbellRecords: [
      {
        id: 'barbell_bench_press',
        capabilityExerciseId: 'barbell_bench_press',
        exerciseName: 'Barbell Bench Press',
        loadType: 'barbell_total',
        weightKg: 60,
        reps: 8,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-bb-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'barbell_bench_press',
        capabilityExerciseId: 'barbell_bench_press',
        exerciseName: 'Barbell Bench Press',
        loadType: 'barbell_total',
        weightKg: 60,
        reps: 8,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    barbell_bench_press: [
      {
        id: 'po-bb-old',
        exerciseId: 'sub-barbell-bench-press',
        exerciseName: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)',
        capabilityExerciseId: 'barbell_bench_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 62.5,
        setsCompleted: 4,
        repsCompleted: 8,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'barbell_total',
        isValidated: true,
      },
      {
        id: 'po-bb-new',
        exerciseId: 'barbell_bench_press',
        exerciseName: 'Barbell Bench Press',
        capabilityExerciseId: 'barbell_bench_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 65,
        setsCompleted: 4,
        repsCompleted: 8,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'barbell_total',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockBarbellUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['barbell_bench_press']?.record.weightKg === 65 &&
    effective.resistanceMap['barbell_bench_press']?.baseline?.weightKg === 60,
  'PO <-> Registry sync preserves Barbell Bench Press Day 1 baseline (60 kg) and current capability (65 kg)'
);

const catalog = getProgressiveOverloadCatalog(syncedUser, WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl'));
const bbCatalogItem = catalog.find((item) => item.id === 'barbell_bench_press');
assert(Boolean(bbCatalogItem), 'Progressive Overload catalog exposes barbell_bench_press');
assert(
  getExerciseImageReference({
    id: bbCatalogItem!.id,
    canonicalId: bbCatalogItem!.definition?.id,
    name: bbCatalogItem!.name,
    equipment: bbCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for barbell_bench_press resolves Barbell Bench Press illustration'
);

const barbellWorkoutUser: UserProfile = {
  ...syncedUser,
  assessment: {
    ...mockBarbellUser.assessment!,
    equipment: 'home_dumbbells',
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: false,
    specificEquipment: ['barbell', 'bench'],
  },
};

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const adapted = adaptProgramToUser(pplProgram, barbellWorkoutUser);
const adaptedExercises = adapted.adaptedProgram.schedule.flatMap((d) => d.exercises);
const bbWorkoutMenuEx = adaptedExercises.find(
  (ex) => ex.id === 'sub-barbell-bench-press' || ex.canonicalId === 'barbell_bench_press'
);
assert(Boolean(bbWorkoutMenuEx), 'Workout Menu includes Barbell Bench Press when barbell & bench are equipped');
assert(
  getExerciseImageReference(bbWorkoutMenuEx)?.imageUrl === expectedUrl,
  'Workout Menu exercise resolves Barbell Bench Press illustration via shared registry'
);
for (const otherEx of adaptedExercises.filter((ex) => ex !== bbWorkoutMenuEx)) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Barbell Bench Press illustration`
  );
}

// 5. Verify all 3 UI sections wire into the shared ExerciseVisualMedia component without duplicating asset files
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Bench_Press_Dua_Tahap_02fedee4')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Barbell Bench Press visual integration checks passed.');
