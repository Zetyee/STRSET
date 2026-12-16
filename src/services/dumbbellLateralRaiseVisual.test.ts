import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isCableChestFlyExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
  isPecDeckFlyExercise,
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
const expectedUrl = '/assets/aistudio/Lateral_Raises_65ba3e3c.png';
assert(
  DUMBBELL_LATERAL_RAISE_IMAGE_URL === expectedUrl,
  `DUMBBELL_LATERAL_RAISE_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Lateral_Raises_65ba3e3c.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Dumbbell Lateral Raise image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Dumbbell Lateral Raise PNG asset is valid non-empty file'
);

// Ensure all 8 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 8,
  'All 8 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Dumbbell Lateral Raise
const positiveCases = [
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Sepasang Dumbbell' },
  { id: 'dumbbell_lateral_raise' },
  { id: 'sub-db-lateral-raises', name: 'Dumbbell Lateral Raises Terkontrol', equipment: 'Dumbbells' },
  {
    id: 'ppl-1-3',
    canonicalId: 'dumbbell_lateral_raise',
    name: 'Dumbbell Lateral Raises (Bahu Samping)',
    equipment: 'Dumbbells Ringan',
  },
  {
    id: 'ppl-5-3',
    canonicalId: 'dumbbell_lateral_raise',
    name: 'Dumbbell Lateral Raises (Tempo 3-1-1)',
    equipment: 'Dumbbells Ringan',
  },
];

for (const tc of positiveCases) {
  assert(
    isDumbbellLateralRaiseExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Dumbbell Lateral Raise',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'lateral-raise-db' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns lateral-raise-db with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Cable Lateral Raise, Band Lateral Raise, Dumbbell Shoulder Press, Rear Delt Fly MUST NOT receive Dumbbell Lateral Raise image
const negativeCases = [
  { id: 'cable_lateral_raise', name: 'Cable Lateral Raise', equipment: 'Cable Machine' },
  { id: 'sub-cable-lateral-raise', name: 'Cable Lateral Raise (Kabel Setinggi Paha)', equipment: 'Cable Machine' },
  { id: 'band_lateral_raise', name: 'Band Lateral Raises', equipment: 'Resistance Band' },
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', equipment: 'Dumbbells' },
  { id: 'sub-seated-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', equipment: 'Dumbbells & Bench' },
  { id: 'sub-db-standing-press', name: 'Standing Dumbbell Overhead Press', equipment: 'Dumbbells' },
  { id: 'machine_shoulder_press', name: 'Shoulder Press Machine', equipment: 'Mesin' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Machine Rear Delt Fly', equipment: 'Mesin' },
  { id: 'sub-db-rear-delt-fly', name: 'Dumbbell Rear Delt Fly', equipment: 'Dumbbells' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat' },
];

for (const tc of negativeCases) {
  assert(
    isDumbbellLateralRaiseExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Dumbbell Lateral Raise image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'lateral-raise-db' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach lateral-raise-db image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'lateral-raise-db' && i.imageUrl === expectedUrl) &&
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
const capDef = CAPABILITY_BY_ID['dumbbell_lateral_raise'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains dumbbell_lateral_raise');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition dumbbell_lateral_raise resolves Dumbbell Lateral Raise illustration'
);

const mockLateralUser: UserProfile = {
  id: 'u-lat-raise-visual-test',
  name: 'Lateral Raise Visual Tester',
  email: 'latraise@test.local',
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
    dumbbellRecords: [
      {
        id: 'dumbbell_lateral_raise',
        capabilityExerciseId: 'dumbbell_lateral_raise',
        exerciseName: 'Dumbbell Lateral Raise',
        loadType: 'per_dumbbell',
        weightKg: 6,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-lat-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'dumbbell_lateral_raise',
        capabilityExerciseId: 'dumbbell_lateral_raise',
        exerciseName: 'Dumbbell Lateral Raise',
        loadType: 'per_dumbbell',
        weightKg: 6,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    dumbbell_lateral_raise: [
      {
        id: 'po-lat-old',
        exerciseId: 'sub-db-lateral-raises',
        exerciseName: 'Dumbbell Lateral Raises Terkontrol',
        capabilityExerciseId: 'dumbbell_lateral_raise',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 7,
        setsCompleted: 4,
        repsCompleted: 12,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
      {
        id: 'po-lat-new',
        exerciseId: 'dumbbell_lateral_raise',
        exerciseName: 'Dumbbell Lateral Raise',
        capabilityExerciseId: 'dumbbell_lateral_raise',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 8,
        setsCompleted: 4,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'per_dumbbell',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockLateralUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['dumbbell_lateral_raise']?.record.weightKg === 8 &&
    effective.resistanceMap['dumbbell_lateral_raise']?.baseline?.weightKg === 6,
  'PO <-> Registry sync preserves Dumbbell Lateral Raise Day 1 baseline (6 kg) and current capability (8 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const latCatalogItem = catalog.find((item) => item.id === 'dumbbell_lateral_raise');
assert(Boolean(latCatalogItem), 'Progressive Overload catalog exposes dumbbell_lateral_raise');
assert(
  getExerciseImageReference({
    id: latCatalogItem!.id,
    canonicalId: latCatalogItem!.definition?.id,
    name: latCatalogItem!.name,
    equipment: latCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for dumbbell_lateral_raise resolves Dumbbell Lateral Raise illustration'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const latWorkoutMenuExercises = adaptedExercises.filter(
  (ex) => ex.canonicalId === 'dumbbell_lateral_raise' || ex.id === 'sub-db-lateral-raises'
);
assert(
  latWorkoutMenuExercises.length > 0,
  'Workout Menu includes Dumbbell Lateral Raise in home_dumbbells adapted PPL schedule'
);
for (const latEx of latWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(latEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${latEx.name}) resolves Dumbbell Lateral Raise illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !latWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Dumbbell Lateral Raise illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Lateral_Raises_65ba3e3c')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Dumbbell Lateral Raise visual integration checks passed.');
