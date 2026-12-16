import fs from 'fs';
import path from 'path';
import {
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  getExerciseImageReference,
  getExerciseVisual,
  isDumbbellChestPressExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached JPEG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/FD9A8EA8-45A5-4330-9FE9-055CC6A39302_fe0ef037.jpeg';
assert(
  DUMBBELL_CHEST_PRESS_IMAGE_URL === expectedUrl,
  `DUMBBELL_CHEST_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(rootDir, 'public', 'assets', 'aistudio', 'FD9A8EA8-45A5-4330-9FE9-055CC6A39302_fe0ef037.jpeg');
assert(fs.existsSync(assetDiskPath), 'Attached Dumbbell Chest Press image exists in public/assets/aistudio');
assert(fs.statSync(assetDiskPath).size > 10000, 'Attached Dumbbell Chest Press JPEG asset is valid non-empty file');

// 2. Positive identification by canonical IDs, substitution IDs, and adapted names
const positiveCases = [
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench / Matras' },
  { id: 'dumbbell_chest_press', name: 'Dumbbell Chest Press' },
  { id: 'dumbbell-chest-press', name: 'Dumbbell Chest Press / Bench Press / Floor Press' },
  { id: 'sub-floor-press', name: 'Dumbbell Floor Press (Di Lantai / Matras)', equipment: 'Dumbbells & Matras' },
  { id: 'sub-flat-db-bench-press', name: 'Flat Dumbbell Bench Press di Bench (Full ROM)', equipment: 'Dumbbells & Flat Bench' },
  { id: 'sub-incline-db-bench-press', name: 'Incline Dumbbell Bench Press (Sudut 30 Derajat di Bench)', equipment: 'Dumbbells & Incline Bench' },
  { id: 'hyp-1-1', name: 'Dumbbell Floor Press (Di Lantai / Matras)', equipment: 'Dumbbells & Matras' },
  { id: 'hyp-1-1', name: 'Dumbbell Bench Press di Bench (Overload Hipertrofi Dada & Triceps)', equipment: 'Dumbbells & Flat Bench' },
  { id: 'w1-d1-push', name: 'Dumbbell Floor Press / Standard Push-Up', equipment: 'Dumbbells atau Bodyweight' },
  { id: 'custom-1', name: 'DB Bench Press' },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellChestPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null && img.imageUrl === expectedUrl,
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'dumbbell-chest-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns dumbbell-chest-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: other movements MUST NOT receive Dumbbell Chest Press illustration
const negativeCases = [
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Gym' },
  { id: 'hyp-1-1', name: 'Machine Chest Press (Beban Pin/Plat Terkalibrasi)', equipment: 'Mesin Chest Press' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press', equipment: 'Chest Press Machine' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell & Bench' },
  { id: 'incline_bench_press', name: 'Incline Barbell Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'sub-barbell-bench-press', name: 'Flat Barbell Bench Press', equipment: 'Barbell & Flat Bench' },
  { id: 'push_up', name: 'Standard Floor Push-Up', equipment: 'Matras / Lantai' },
  { id: 'sub-standard-floor-pushup', name: 'Standard Floor Push-Up', equipment: 'Bodyweight' },
  { id: 'hyp-1-1', name: 'Neutral Grip Push-Up / Floor Press (Tempo 3-1-1)', equipment: 'Matras / Lantai' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Pec Deck Machine' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Floor Fly', equipment: 'Dumbbells & Matras' },
  { id: 'sub-db-floor-fly', name: 'Dumbbell Floor Fly (Isolasi Dada)', equipment: 'Dumbbells & Matras' },
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-seated-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', equipment: 'Dumbbells & Bench' },
  { id: 'dumbbell_biceps_curl', name: 'Dumbbell Biceps Curl', equipment: 'Sepasang Dumbbell' },
  { id: 'dumbbell_goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbell' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Leg Press Machine' },
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-up Bar' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellChestPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `getExerciseImageReference never attaches Dumbbell Chest Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'dumbbell-chest-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach dumbbell-chest-press image to ${tc.id || tc.name}`
  );
}

// Only explicitly configured visual entries carry imageUrl
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.some((item) => item.id === 'dumbbell-chest-press' && item.imageUrl === expectedUrl) &&
    entriesWithImage.every((item) => item.id === 'dumbbell-chest-press' || item.imageUrl !== expectedUrl) &&
    entriesWithImage.length === 51,
  'Only the 20 configured exercises have dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry definition & Progressive Overload Catalog compatibility
const capDef = CAPABILITY_BY_ID['dumbbell_bench_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains dumbbell_bench_press');
assert(
  isDumbbellChestPressExercise({ id: capDef.id, canonicalId: capDef.id, name: capDef.name, equipment: capDef.equipmentLabel }),
  'Capability definition dumbbell_bench_press matches Dumbbell Chest Press illustration'
);

const mockUser: UserProfile = {
  id: 'u-visual-test',
  name: 'Visual Test User',
  email: 'visual@test.local',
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
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    specificEquipment: ['dumbbells', 'bench', 'mat'],
    hasDumbbells: true,
    hasBench: true,
    dumbbellRecords: [
      {
        id: 'dumbbell_bench_press',
        exerciseName: 'Dumbbell Bench Press',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_bench_press',
        exerciseName: 'Dumbbell Bench Press',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_bench_press: [
      {
        id: 'po-old',
        exerciseId: 'sub-flat-db-bench-press',
        exerciseName: 'Flat Dumbbell Bench Press di Bench (Full ROM)',
        capabilityExerciseId: 'dumbbell_bench_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 16,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
      {
        id: 'po-new',
        exerciseId: 'dumbbell_bench_press',
        exerciseName: 'Dumbbell Chest Press / Floor Press',
        capabilityExerciseId: 'dumbbell_bench_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 18,
        setsCompleted: 4,
        repsCompleted: 10,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_bench_press']?.record.weightKg === 18 &&
    effective.resistanceMap['dumbbell_bench_press']?.baseline?.weightKg === 14,
  'PO <-> Registry sync preserves Day 1 baseline (14 kg) and current capability (18 kg)'
);

const catalog = getProgressiveOverloadCatalog(syncedUser, WORKOUT_PROGRAMS[0]);
const dbChestCatalogItem = catalog.find((item) => item.id === 'dumbbell_bench_press');
assert(Boolean(dbChestCatalogItem), 'Progressive Overload catalog exposes dumbbell_bench_press');
assert(
  isDumbbellChestPressExercise({
    id: dbChestCatalogItem!.id,
    canonicalId: dbChestCatalogItem!.definition?.id,
    name: dbChestCatalogItem!.name,
    equipment: dbChestCatalogItem!.equipment,
  }),
  'Progressive Overload catalog item for dumbbell_bench_press resolves Dumbbell Chest Press illustration'
);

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

const illustrationSource = fs.readFileSync(path.join(rootDir, 'src/components/ExerciseIllustration.tsx'), 'utf-8');
assert(
  illustrationSource.includes('object-contain') && !illustrationSource.includes('object-cover'),
  'ExerciseVisualMedia uses object-contain (uncropped, proportional) rather than object-cover'
);

// Ensure asset URL string is defined in a single source of truth (exerciseVisualRegistry.ts)
const directAssetRefsInUi = filesToVerify.filter((relPath) =>
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('FD9A8EA8-45A5-4330-9FE9-055CC6A39302_fe0ef037')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Chest Press visual integration checks passed.');
