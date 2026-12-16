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
  isCableTricepsPushdownExercise,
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
const expectedUrl = '/assets/aistudio/Perbandingan_Pushdown_Trisep_Kabel_3965ac98.png';
assert(
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL === expectedUrl,
  `CABLE_TRICEPS_PUSHDOWN_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Perbandingan_Pushdown_Trisep_Kabel_3965ac98.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Cable Triceps Pushdown image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Cable Triceps Pushdown PNG asset is valid non-empty file'
);

// Ensure all 12 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 12,
  'All 12 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Cable Triceps Pushdown (Rope / Straight Bar)
const positiveCases = [
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Mesin Kabel Atas (Straight Bar / Rope)' },
  { id: 'cable_triceps_pushdown' },
  {
    id: 'sub-cable-tricep-pushdown',
    name: 'Cable Triceps Pushdown (Rope / Straight Bar)',
    equipment: 'Cable Machine',
  },
  {
    id: 'ex-tri-1',
    canonicalId: 'cable_triceps_pushdown',
    name: 'Rope Pushdown (Pemisahan Tali di Bawah)',
    equipment: 'Cable Machine',
  },
  {
    id: 'custom-pushdown',
    name: 'Cable Triceps Pushdown',
    equipment: 'Cable Machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isCableTricepsPushdownExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Cable Triceps Pushdown',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'cable-triceps-pushdown' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns cable-triceps-pushdown with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Overhead Cable Triceps Extension, Overhead Dumbbell Extension, Kickback, Skull Crusher, Dips, Lat Pulldown, and Band Pushdown MUST NOT receive Cable Triceps Pushdown image
const negativeCases = [
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Mesin Kabel (Rope / Handle)' },
  { id: 'sub-overhead-cable-tricep-ext', name: 'Overhead Cable Triceps Extension (Rope)', equipment: 'Cable Machine' },
  { id: 'overhead_dumbbell_triceps_extension', name: 'Overhead Dumbbell Triceps Extension', equipment: 'Dumbbell' },
  { id: 'sub-overhead-db-tricep-ext', name: 'Overhead Dumbbell Triceps Extension (Satu / Dua Tangan)', equipment: 'Dumbbells' },
  { id: 'dumbbell_triceps_kickback', name: 'Dumbbell Triceps Kickback', equipment: 'Dumbbell' },
  { id: 'sub-db-tricep-kickback', name: 'Dumbbell Triceps Kickback Terkontrol', equipment: 'Dumbbells' },
  { id: 'skull_crusher', name: 'Skull Crusher / Lying EZ-Bar Triceps Extension', equipment: 'Barbell / EZ-Bar & Bench' },
  { id: 'sub-skull-crusher', name: 'Skull Crusher / Lying EZ-Bar Triceps Extension', equipment: 'Barbell / EZ-Bar & Bench' },
  { id: 'bodyweight_dips', name: 'Bodyweight Triceps Dips', equipment: 'Dip Station' },
  { id: 'band_triceps_pushdown', name: 'Resistance Band Triceps Pushdown', equipment: 'Resistance Band' },
  { id: 'lat_pulldown', name: 'Lat Pulldown Cable', equipment: 'Cable Machine' },
  { id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'cable_biceps_curl', name: 'Cable Biceps Curl', equipment: 'Cable Machine' },
  { id: 'tricep-extension', name: 'Cable Pushdown / Overhead Triceps Extension / Skull Crusher', equipment: 'Cable' },
];

for (const tc of negativeCases) {
  assert(
    isCableTricepsPushdownExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Cable Triceps Pushdown image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'cable-triceps-pushdown' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach cable-triceps-pushdown image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'cable-triceps-pushdown' && i.imageUrl === expectedUrl) &&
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
const capDef = CAPABILITY_BY_ID['cable_triceps_pushdown'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains cable_triceps_pushdown');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition cable_triceps_pushdown resolves Cable Triceps Pushdown illustration'
);

const mockGymUser: UserProfile = {
  id: 'u-ctp-visual-test',
  name: 'Cable Triceps Pushdown Visual Tester',
  email: 'ctp@test.local',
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
        id: 'cable_triceps_pushdown',
        capabilityExerciseId: 'cable_triceps_pushdown',
        exerciseName: 'Cable Triceps Pushdown',
        loadType: 'cable_stack',
        weightKg: 20,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-ctp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'cable_triceps_pushdown',
        capabilityExerciseId: 'cable_triceps_pushdown',
        exerciseName: 'Cable Triceps Pushdown',
        loadType: 'cable_stack',
        weightKg: 20,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    cable_triceps_pushdown: [
      {
        id: 'po-ctp-old',
        exerciseId: 'sub-cable-tricep-pushdown',
        exerciseName: 'Cable Triceps Pushdown (Rope / Straight Bar)',
        capabilityExerciseId: 'cable_triceps_pushdown',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 22.5,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'cable_stack',
        isValidated: true,
      },
      {
        id: 'po-ctp-new',
        exerciseId: 'cable_triceps_pushdown',
        exerciseName: 'Cable Triceps Pushdown',
        capabilityExerciseId: 'cable_triceps_pushdown',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 25,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockGymUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['cable_triceps_pushdown']?.record.weightKg === 25 &&
    effective.resistanceMap['cable_triceps_pushdown']?.record.reps === 12 &&
    effective.resistanceMap['cable_triceps_pushdown']?.baseline?.weightKg === 20,
  'PO <-> Registry sync preserves Cable Triceps Pushdown Day 1 baseline (20 kg) and current capability (25 kg x 12)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const ctpCatalogItem = catalog.find((item) => item.id === 'cable_triceps_pushdown');
assert(Boolean(ctpCatalogItem), 'Progressive Overload catalog exposes cable_triceps_pushdown');
assert(
  getExerciseImageReference({
    id: ctpCatalogItem!.id,
    canonicalId: ctpCatalogItem!.definition?.id,
    name: ctpCatalogItem!.name,
    equipment: ctpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for cable_triceps_pushdown resolves Cable Triceps Pushdown illustration'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const ctpWorkoutMenuExercises = adaptedExercises.filter((ex) => isCableTricepsPushdownExercise(ex));
assert(
  ctpWorkoutMenuExercises.length > 0,
  'Workout Menu includes Cable Triceps Pushdown in full_gym split_ppl schedule'
);
for (const ctpEx of ctpWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(ctpEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${ctpEx.name}) resolves Cable Triceps Pushdown illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !ctpWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Cable Triceps Pushdown illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Perbandingan_Pushdown_Trisep_Kabel_3965ac98')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Cable Triceps Pushdown visual integration checks passed.');
