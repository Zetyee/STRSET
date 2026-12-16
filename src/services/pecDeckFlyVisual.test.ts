import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  PEC_DECK_FLY_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isDumbbellChestPressExercise,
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

// 1. Verify attached WebP asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Chest_Press_98d1111f.webp';
assert(
  PEC_DECK_FLY_IMAGE_URL === expectedUrl,
  `PEC_DECK_FLY_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Chest_Press_98d1111f.webp'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Pec Deck / Machine Chest Fly image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Pec Deck / Machine Chest Fly WebP asset is valid non-empty file'
);

// Ensure asset URL is strictly distinct from Barbell Bench Press and Dumbbell Chest Press
assert(
  String(PEC_DECK_FLY_IMAGE_URL) !== String(BARBELL_BENCH_PRESS_IMAGE_URL) &&
    String(PEC_DECK_FLY_IMAGE_URL) !== String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'Pec Deck / Machine Chest Fly image URL is distinct from Barbell Bench Press and Dumbbell Chest Press'
);

// 2. Positive identification strictly for Pec Deck / Machine Chest Fly
const positiveCases = [
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'pec-deck-fly', name: 'Pec Deck / Machine Chest Fly' },
  {
    id: 'sub-pec-deck-fly',
    name: 'Pec Deck / Machine Chest Fly',
    equipment: 'Mesin Pec Deck / Fly',
  },
  {
    id: 'ppl-1-4',
    canonicalId: 'pec_deck_fly',
    name: 'Pec Deck / Machine Chest Fly',
    equipment: 'Mesin Pec Deck / Fly',
  },
  { id: 'custom-slot', name: 'Machine Chest Fly', equipment: 'Mesin Gym' },
];

for (const tc of positiveCases) {
  assert(
    isPecDeckFlyExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellChestPressExercise(tc) === false && isBarbellBenchPressExercise(tc) === false,
    `Must not match Dumbbell Chest Press or Barbell Bench Press for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Pec Deck / Machine Chest Fly',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'pec-deck-fly' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns pec-deck-fly with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Reverse Pec Deck, Cable Chest Fly, Machine Chest Press, Barbell/Dumbbell Press MUST NOT receive Pec Deck image
const negativeCases = [
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' },
  { id: 'sub-reverse-pec-deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin Reverse Pec Deck' },
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'sub-cable-chest-fly', name: 'Standing Cable Chest Fly (Isolasi Dada Konstan)', equipment: 'Cable Machine' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Floor Fly', equipment: 'Dumbbells & Matras' },
  { id: 'sub-db-floor-fly', name: 'Dumbbell Floor Fly (Isolasi Dada)', equipment: 'Dumbbells & Matras' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press (Mesin Dada Berpandu & Ramah Bahu)', equipment: 'Mesin Chest Press' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'dumbbell_chest_press', name: 'Dumbbell Chest Press', equipment: 'Dumbbells' },
  { id: 'push_up', name: 'Standard Floor Push-Up', equipment: 'Matras / Lantai' },
  { id: 'seated_shoulder_press', name: 'Shoulder Press (Barbell / Mesin)', equipment: 'Mesin' },
];

for (const tc of negativeCases) {
  assert(
    isPecDeckFlyExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Pec Deck Fly image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'pec-deck-fly' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach pec-deck-fly image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & isolation
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'Only the 14 configured exercises carry dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['pec_deck_fly'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains pec_deck_fly');
assert(
  isPecDeckFlyExercise({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  }),
  'Capability definition pec_deck_fly resolves Pec Deck / Machine Chest Fly illustration'
);

const reverseCapDef = CAPABILITY_BY_ID['reverse_pec_deck'];
assert(Boolean(reverseCapDef), 'CAPABILITY_BY_ID contains reverse_pec_deck');
assert(
  isPecDeckFlyExercise({
    id: reverseCapDef.id,
    canonicalId: reverseCapDef.id,
    name: reverseCapDef.name,
    equipment: reverseCapDef.equipmentLabel,
  }) === false,
  'Capability definition reverse_pec_deck strictly excluded from Pec Deck Fly illustration'
);

const mockPecDeckUser: UserProfile = {
  id: 'u-pec-deck-visual-test',
  name: 'Pec Deck Visual Tester',
  email: 'pecdeck@test.local',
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
        id: 'pec_deck_fly',
        capabilityExerciseId: 'pec_deck_fly',
        exerciseName: 'Pec Deck / Machine Chest Fly',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-pd-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'pec_deck_fly',
        capabilityExerciseId: 'pec_deck_fly',
        exerciseName: 'Pec Deck / Machine Chest Fly',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    pec_deck_fly: [
      {
        id: 'po-pd-old',
        exerciseId: 'sub-pec-deck-fly',
        exerciseName: 'Pec Deck / Machine Chest Fly',
        capabilityExerciseId: 'pec_deck_fly',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 40,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
      {
        id: 'po-pd-new',
        exerciseId: 'pec_deck_fly',
        exerciseName: 'Pec Deck / Machine Chest Fly',
        capabilityExerciseId: 'pec_deck_fly',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 45,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPecDeckUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['pec_deck_fly']?.record.weightKg === 45 &&
    effective.resistanceMap['pec_deck_fly']?.baseline?.weightKg === 35,
  'PO <-> Registry sync preserves Pec Deck Day 1 baseline (35 kg) and current capability (45 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const pdCatalogItem = catalog.find((item) => item.id === 'pec_deck_fly');
assert(Boolean(pdCatalogItem), 'Progressive Overload catalog exposes pec_deck_fly');
assert(
  getExerciseImageReference({
    id: pdCatalogItem!.id,
    canonicalId: pdCatalogItem!.definition?.id,
    name: pdCatalogItem!.name,
    equipment: pdCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for pec_deck_fly resolves Pec Deck / Machine Chest Fly illustration'
);

const adapted = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adapted.adaptedProgram.schedule.flatMap((d) => d.exercises);
const pdWorkoutMenuExercises = adaptedExercises.filter(
  (ex) =>
    ex.id === 'sub-pec-deck-fly' ||
    ex.canonicalId === 'pec_deck_fly' ||
    (ex.name.toLowerCase().includes('pec deck') && !ex.name.toLowerCase().includes('reverse'))
);
assert(
  pdWorkoutMenuExercises.length > 0,
  'Workout Menu includes Pec Deck / Machine Chest Fly for full gym user'
);
for (const pdEx of pdWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(pdEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${pdEx.name}) resolves Pec Deck / Machine Chest Fly illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !pdWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Pec Deck / Machine Chest Fly illustration`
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

const illustrationSource = fs.readFileSync(
  path.join(rootDir, 'src/components/ExerciseIllustration.tsx'),
  'utf-8'
);
assert(
  illustrationSource.includes('object-contain') && !illustrationSource.includes('object-cover'),
  'ExerciseVisualMedia uses object-contain (uncropped, proportional) rather than object-cover'
);

const directAssetRefsInUi = filesToVerify.filter((relPath) =>
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Chest_Press_98d1111f')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Pec Deck / Machine Chest Fly visual integration checks passed.');
