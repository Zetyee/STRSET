import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isDumbbellChestPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Chest_Press_dengan_Otot_Disorot_64601fe8.png';
assert(
  MACHINE_CHEST_PRESS_IMAGE_URL === expectedUrl,
  `MACHINE_CHEST_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Chest_Press_dengan_Otot_Disorot_64601fe8.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Machine Chest Press image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Machine Chest Press PNG asset is valid non-empty file'
);

// Ensure all 4 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(MACHINE_CHEST_PRESS_IMAGE_URL),
  String(BARBELL_BENCH_PRESS_IMAGE_URL),
  String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
  String(PEC_DECK_FLY_IMAGE_URL),
]);
assert(
  distinctUrls.size === 4,
  'Machine Chest Press, Barbell Bench Press, Dumbbell Chest Press, and Pec Deck Fly each use distinct image URLs'
);

// 2. Positive identification strictly for Machine Chest Press
const positiveCases = [
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'machine-chest-press', name: 'Machine Chest Press' },
  {
    id: 'sub-machine-chest-press',
    name: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)',
    equipment: 'Mesin Chest Press',
  },
  {
    id: 'ppl-1-1',
    canonicalId: 'machine_chest_press',
    name: 'Machine Chest Press (Beban Pin/Plat Terkalibrasi)',
    equipment: 'Mesin Chest Press',
  },
  { id: 'custom-slot', name: 'Seated Machine Chest Press', equipment: 'Mesin Gym' },
];

for (const tc of positiveCases) {
  assert(
    isMachineChestPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isBarbellBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false,
    `Must not match Barbell/Dumbbell/Pec Deck for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Machine Chest Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'machine-chest-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns machine-chest-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Barbell Bench Press, Incline Bench Press, Dumbbell Chest Press, Pec Deck Fly MUST NOT receive Machine Chest Press image
const negativeCases = [
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'sub-barbell-bench-press', name: 'Barbell Flat Bench Press (Kekuatan & Hipertrofi Dada Utama)', equipment: 'Barbell & Flat Bench' },
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'sub-incline-barbell-press', name: 'Incline Barbell Bench Press (Dada Atas)', equipment: 'Barbell & Incline Bench' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'dumbbell_chest_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells' },
  { id: 'sub-flat-db-bench-press', name: 'Flat Dumbbell Bench Press di Bench (Full ROM)', equipment: 'Dumbbells & Flat Bench' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'sub-pec-deck-fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'push_up', name: 'Standard Floor Push-Up', equipment: 'Matras / Lantai' },
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Mesin Bahu' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Leg Press Machine' },
];

for (const tc of negativeCases) {
  assert(
    isMachineChestPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Machine Chest Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'machine-chest-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach machine-chest-press image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL),
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['machine_chest_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains machine_chest_press');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition machine_chest_press resolves Machine Chest Press illustration'
);

const mockMachineUser: UserProfile = {
  id: 'u-machine-chest-visual-test',
  name: 'Machine Chest Visual Tester',
  email: 'machinechest@test.local',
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
    specificEquipment: ['barbell', 'bench', 'dumbbells', 'cable_machine', 'gym_machine'],
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: true,
    dumbbellRecords: [
      {
        id: 'machine_chest_press',
        capabilityExerciseId: 'machine_chest_press',
        exerciseName: 'Machine Chest Press',
        loadType: 'machine_stack',
        weightKg: 50,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-mcp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'machine_chest_press',
        capabilityExerciseId: 'machine_chest_press',
        exerciseName: 'Machine Chest Press',
        loadType: 'machine_stack',
        weightKg: 50,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    machine_chest_press: [
      {
        id: 'po-mcp-old',
        exerciseId: 'sub-machine-chest-press',
        exerciseName: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)',
        capabilityExerciseId: 'machine_chest_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 55,
        setsCompleted: 4,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
      {
        id: 'po-mcp-new',
        exerciseId: 'machine_chest_press',
        exerciseName: 'Machine Chest Press',
        capabilityExerciseId: 'machine_chest_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 60,
        setsCompleted: 4,
        repsCompleted: 10,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockMachineUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['machine_chest_press']?.record.weightKg === 60 &&
    effective.resistanceMap['machine_chest_press']?.baseline?.weightKg === 50,
  'PO <-> Registry sync preserves Machine Chest Press Day 1 baseline (50 kg) and current capability (60 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const mcpCatalogItem = catalog.find((item) => item.id === 'machine_chest_press');
assert(Boolean(mcpCatalogItem), 'Progressive Overload catalog exposes machine_chest_press');
assert(
  getExerciseImageReference({
    id: mcpCatalogItem!.id,
    canonicalId: mcpCatalogItem!.definition?.id,
    name: mcpCatalogItem!.name,
    equipment: mcpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for machine_chest_press resolves Machine Chest Press illustration'
);

const adapted = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adapted.adaptedProgram.schedule.flatMap((d) => d.exercises);
const mcpWorkoutMenuExercises = adaptedExercises.filter(
  (ex) =>
    ex.id === 'sub-machine-chest-press' ||
    ex.canonicalId === 'machine_chest_press' ||
    ex.name.toLowerCase().includes('machine chest press')
);
assert(
  mcpWorkoutMenuExercises.length > 0,
  'Workout Menu includes Machine Chest Press for full gym user'
);
for (const mcpEx of mcpWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(mcpEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${mcpEx.name}) resolves Machine Chest Press illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !mcpWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Machine Chest Press illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Chest_Press_dengan_Otot_Disorot_64601fe8')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Machine Chest Press visual integration checks passed.');
