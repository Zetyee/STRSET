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
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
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
  isMachineShoulderPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171.png';
assert(
  MACHINE_SHOULDER_PRESS_IMAGE_URL === expectedUrl,
  `MACHINE_SHOULDER_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Machine Shoulder Press image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Machine Shoulder Press PNG asset is valid non-empty file'
);

// Ensure all 11 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 11,
  'All 11 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Machine Shoulder Press
const positiveCases = [
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Mesin Shoulder Press Terpandu' },
  { id: 'machine_shoulder_press' },
  {
    id: 'sub-machine-shoulder-press',
    name: 'Shoulder Press Machine (Overhead Press Mesin Terpandu)',
    equipment: 'Mesin Shoulder Press',
  },
  { id: 'shoulder_press_machine', name: 'Shoulder Press Machine', equipment: 'Gym Machine' },
  {
    id: 'ex-sp-1',
    canonicalId: 'machine_shoulder_press',
    name: 'Seated Machine Shoulder Press (Pin Stack)',
    equipment: 'Mesin Shoulder Press',
  },
];

for (const tc of positiveCases) {
  assert(
    isMachineShoulderPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Machine Shoulder Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'machine-shoulder-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns machine-shoulder-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell/Barbell/Kettlebell OHP, Pike Push-Up, Machine Chest Press, Lateral Raise MUST NOT receive Machine Shoulder Press image
const negativeCases = [
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', equipment: 'Dumbbell' },
  { id: 'sub-seated-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press (Duduk Bersandar)', equipment: 'Dumbbells & Bench' },
  { id: 'sub-db-standing-press', name: 'Standing Dumbbell Overhead Press (Bahu)', equipment: 'Dumbbells' },
  { id: 'overhead-press-db', name: 'Dumbbell Shoulder Press', equipment: 'Dumbbell' },
  { id: 'seated_shoulder_press', name: 'Barbell Overhead Press', equipment: 'Barbell' },
  { id: 'sub-barbell-ohp', name: 'Standing Barbell Overhead Press (OHP Strict)', equipment: 'Barbell' },
  { id: 'kettlebell_overhead_press', name: 'Kettlebell Overhead Press', equipment: 'Kettlebell' },
  { id: 'pike_push_up', name: 'Pike Push-Up', equipment: 'Tanpa Alat' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'sub-machine-chest-press', name: 'Machine Chest Press (Mesin Duduk Terpandu)', equipment: 'Mesin Chest Press' },
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck', equipment: 'Mesin Pec Deck' },
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Dumbbell' },
  { id: 'smith_shoulder_press', name: 'Smith Machine Shoulder Press', equipment: 'Smith Machine' },
];

for (const tc of negativeCases) {
  assert(
    isMachineShoulderPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Machine Shoulder Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'machine-shoulder-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach machine-shoulder-press image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'machine-shoulder-press' && i.imageUrl === expectedUrl) &&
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
const capDef = CAPABILITY_BY_ID['machine_shoulder_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains machine_shoulder_press');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition machine_shoulder_press resolves Machine Shoulder Press illustration'
);

const mockGymUser: UserProfile = {
  id: 'u-msp-visual-test',
  name: 'Machine Shoulder Press Visual Tester',
  email: 'msp@test.local',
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
    hasPullUpBarAccess: true,
    specificEquipment: ['gym_machine', 'cable_machine', 'barbell', 'dumbbells', 'bench'],
    hasBarbell: true,
    hasBench: true,
    hasDumbbells: true,
    dumbbellRecords: [
      {
        id: 'machine_shoulder_press',
        capabilityExerciseId: 'machine_shoulder_press',
        exerciseName: 'Machine Shoulder Press',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-msp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'machine_shoulder_press',
        capabilityExerciseId: 'machine_shoulder_press',
        exerciseName: 'Machine Shoulder Press',
        loadType: 'machine_stack',
        weightKg: 35,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    machine_shoulder_press: [
      {
        id: 'po-msp-old',
        exerciseId: 'sub-machine-shoulder-press',
        exerciseName: 'Shoulder Press Machine (Overhead Press Mesin Terpandu)',
        capabilityExerciseId: 'machine_shoulder_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 40,
        setsCompleted: 4,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'machine_stack',
        isValidated: true,
      },
      {
        id: 'po-msp-new',
        exerciseId: 'machine_shoulder_press',
        exerciseName: 'Machine Shoulder Press',
        capabilityExerciseId: 'machine_shoulder_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 45,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockGymUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['machine_shoulder_press']?.record.weightKg === 45 &&
    effective.resistanceMap['machine_shoulder_press']?.record.reps === 10 &&
    effective.resistanceMap['machine_shoulder_press']?.baseline?.weightKg === 35,
  'PO <-> Registry sync preserves Machine Shoulder Press Day 1 baseline (35 kg) and current capability (45 kg x 10)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const mspCatalogItem = catalog.find((item) => item.id === 'machine_shoulder_press');
assert(Boolean(mspCatalogItem), 'Progressive Overload catalog exposes machine_shoulder_press');
assert(
  getExerciseImageReference({
    id: mspCatalogItem!.id,
    canonicalId: mspCatalogItem!.definition?.id,
    name: mspCatalogItem!.name,
    equipment: mspCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for machine_shoulder_press resolves Machine Shoulder Press illustration'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const mspWorkoutMenuExercises = adaptedExercises.filter((ex) => isMachineShoulderPressExercise(ex));
assert(
  mspWorkoutMenuExercises.length > 0,
  'Workout Menu includes Machine Shoulder Press in full_gym split_ppl schedule'
);
for (const mspEx of mspWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(mspEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${mspEx.name}) resolves Machine Shoulder Press illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !mspWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Machine Shoulder Press illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Machine Shoulder Press visual integration checks passed.');
