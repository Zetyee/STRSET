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
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isCableChestFlyExercise,
  isDumbbellChestPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Push-Up_Dua_Posisi_2a2f296a.png';
assert(
  PUSH_UP_IMAGE_URL === expectedUrl,
  `PUSH_UP_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Push-Up_Dua_Posisi_2a2f296a.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Standard Push-Up image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Standard Push-Up PNG asset is valid non-empty file'
);

// Ensure all 7 chest exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(PUSH_UP_IMAGE_URL),
  String(CABLE_CHEST_FLY_IMAGE_URL),
  String(PEC_DECK_FLY_IMAGE_URL),
  String(MACHINE_CHEST_PRESS_IMAGE_URL),
  String(INCLINE_BENCH_PRESS_IMAGE_URL),
  String(BARBELL_BENCH_PRESS_IMAGE_URL),
  String(DUMBBELL_CHEST_PRESS_IMAGE_URL),
]);
assert(
  distinctUrls.size === 7,
  'All 7 chest exercises (Standard Push-Up, Cable Fly, Pec Deck Fly, Machine Press, Incline Barbell, Flat Barbell, Dumbbell Press) use distinct image URLs'
);

// 2. Positive identification strictly for Standard Push-Up (ID-based & calibrated slot-based)
const positiveCases = [
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat (Lantai / Matras)' },
  { id: 'push_up' },
  { id: 'push-up', name: 'Push-Up' },
  {
    id: 'sub-standard-floor-pushup',
    name: 'Standard Floor Push-Up Terkontrol',
    equipment: 'Matras / Lantai',
  },
  {
    id: 'ex-1-2',
    canonicalId: 'push_up:standard',
    name: 'Standard Floor Push-Up Terkontrol (Tempo 2-1-2)',
    equipment: 'Matras / Lantai',
  },
  {
    id: 'sub-archer-pushup',
    canonicalId: 'push_up:standard',
    name: 'Standard Floor Push-Up Terkontrol (Tempo 2-1-2)',
    equipment: 'Matras / Lantai',
  },
  {
    id: 'sub-tempo-pushup',
    name: 'Tempo Push-Up 3-1-1 (Time Under Tension)',
    equipment: 'Matras / Lantai Rata',
  },
];

for (const tc of positiveCases) {
  assert(
    isPushUpExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false,
    `Must not match Cable/Pec Deck/Machine/Barbell/Incline/Dumbbell for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Standard Push-Up',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'pushup-standard' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns pushup-standard with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Pike, Knee, Wall, Diamond, Archer, Decline Push-Ups & all weighted chest exercises MUST NOT receive Standard Push-Up image
const negativeCases = [
  { id: 'pike_push_up', name: 'Pike Push-Up & Bodyweight Overhead Press', equipment: 'Tanpa Alat' },
  { id: 'sub-floor-pike-pushup', canonicalId: 'pike_push_up', name: 'Pike Push-Up di Lantai (Bodyweight Overhead Press)' },
  { id: 'pushup-knee', name: 'Knee Push-Up di Matras', equipment: 'Matras' },
  { id: 'pushup-wall', name: 'Incline Wall Push-Up', equipment: 'Dinding' },
  { id: 'sub-wall-pushup', name: 'Incline Wall Push-Up (Sangat Rendah Tekanan Sendi)' },
  { id: 'sub-diamond-pushup', canonicalId: 'push_up:triceps', name: 'Diamond Push-Up di Lantai (Fokus Triceps & Dada Tengah)' },
  { id: 'sub-archer-pushup', canonicalId: 'push_up:archer', name: 'Archer Push-Up di Lantai (Overload Unilateral & Full ROM)' },
  { id: 'sub-decline-pushup', canonicalId: 'push_up:decline', name: 'Decline Push-Up (Kaki Terangkat di Balok / Elevasi)' },
  { id: 'sub-knee-neutral-pushup', name: 'Neutral Grip Dumbbell Push-Up (Ramah Pergelangan Tangan)' },
  { id: 'dumbbell_bench_press', name: 'Dumbbell Chest Press / Floor Press', equipment: 'Dumbbell + Bench' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell Olympic & Flat Bench' },
  { id: 'incline_bench_press', name: 'Incline Bench Press', equipment: 'Barbell & Incline Bench' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'cable_chest_fly', name: 'Cable Chest Fly', equipment: 'Cable Machine' },
];

for (const tc of negativeCases) {
  assert(
    isPushUpExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Standard Push-Up image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'pushup-standard' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach pushup-standard image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'pushup-standard' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'cable-chest-fly' && i.imageUrl === CABLE_CHEST_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'machine-chest-press' && i.imageUrl === MACHINE_CHEST_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'incline-bench-press' && i.imageUrl === INCLINE_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'barbell-bench-press' && i.imageUrl === BARBELL_BENCH_PRESS_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'dumbbell-chest-press' && i.imageUrl === DUMBBELL_CHEST_PRESS_IMAGE_URL),
  'All 14 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry, Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['push_up'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains push_up');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition push_up resolves Standard Push-Up illustration'
);

const mockPushUpUser: UserProfile = {
  id: 'u-pushup-visual-test',
  name: 'Push-Up Visual Tester',
  email: 'pushup@test.local',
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
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-pu-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'push_up',
        name: 'Push-Up',
        category: 'upper_body',
        status: 'completed',
        reps: 15,
        sets: 3,
        movementVariation: 'Standard Floor Push-up',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    push_up: [
      {
        id: 'po-pu-old',
        exerciseId: 'sub-standard-floor-pushup',
        exerciseName: 'Standard Floor Push-Up Terkontrol',
        capabilityExerciseId: 'push_up',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 16,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-pu-new',
        exerciseId: 'push_up',
        exerciseName: 'Push-Up',
        capabilityExerciseId: 'push_up',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 18,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPushUpUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['push_up']?.record.reps === 18 &&
    effective.bodyweightMap['push_up']?.baseline?.reps === 15,
  'PO <-> Registry sync preserves Push-Up Day 1 baseline (15 reps) and current capability (18 reps)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const puCatalogItem = catalog.find((item) => item.id === 'push_up');
assert(Boolean(puCatalogItem), 'Progressive Overload catalog exposes push_up');
assert(
  getExerciseImageReference({
    id: puCatalogItem!.id,
    canonicalId: puCatalogItem!.definition?.id,
    name: puCatalogItem!.name,
    equipment: puCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for push_up resolves Standard Push-Up illustration'
);

const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;
const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedBeginner = adaptProgramToUser(beginnerProgram, syncedUser);
const allAdaptedExercises = [
  ...adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises),
  ...adaptedBeginner.adaptedProgram.schedule.flatMap((d) => d.exercises),
];
const puWorkoutMenuExercises = allAdaptedExercises.filter(
  (ex) =>
    ex.capabilityExerciseId === 'push_up' ||
    ex.canonicalId === 'push_up:standard' ||
    ex.id === 'sub-standard-floor-pushup' ||
    ex.id === 'sub-tempo-pushup'
);
assert(
  puWorkoutMenuExercises.length > 0,
  'Workout Menu includes Standard Push-Up in bodyweight_only adapted schedule'
);
for (const puEx of puWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(puEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${puEx.name}) resolves Standard Push-Up illustration via shared registry`
  );
}
for (const otherEx of allAdaptedExercises.filter((ex) => !puWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Standard Push-Up illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Push-Up_Dua_Posisi_2a2f296a')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Standard Push-Up visual integration checks passed.');
