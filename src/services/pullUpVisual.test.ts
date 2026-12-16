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
  PULL_UP_IMAGE_URL,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Pull-Up_Dua_Fase_9e39f174.png';
assert(
  PULL_UP_IMAGE_URL === expectedUrl,
  `PULL_UP_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Pull-Up_Dua_Fase_9e39f174.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Pull-Up image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Pull-Up PNG asset is valid non-empty file'
);

// Ensure all 9 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 9,
  'All 9 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Pull-Up
const positiveCases = [
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Palang Pull-Up Bar' },
  { id: 'pull_up' },
  { id: 'sub-pullup-clean', name: 'Pull-Up Bersih di Palang (Overhand Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  {
    id: 'ppl-2-1',
    canonicalId: 'pull_up',
    name: 'Pull-Up Bersih di Palang (Full ROM & Tempo 2-1-2)',
    equipment: 'Palang Tarik (Pull-up Bar)',
  },
  {
    id: 'ppl-2-1',
    canonicalId: 'pull_up',
    name: 'Chest-to-Bar L-Sit Pull-Up di Palang (Full ROM & High Pull Overload)',
    equipment: 'Palang Tarik (Pull-up Bar)',
  },
  {
    id: 'sub-weighted-pullup',
    canonicalId: 'pull_up',
    name: 'Weighted Pull-Up di Palang (Overload Beban Eksternal)',
    equipment: 'Palang Tarik + Dumbbell Beban',
  },
];

for (const tc of positiveCases) {
  assert(
    isPullUpExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Pull-Up',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'pull-up-standard' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns pull-up-standard with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Chin-Up, Lat Pulldown, Assisted Pull-Up, Inverted Row MUST NOT receive Pull-Up image
const negativeCases = [
  { id: 'sub-chinup-clean', canonicalId: 'pull_up', name: 'Chin-Up di Palang (Underhand Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'chin_up', name: 'Chin-Up', equipment: 'Palang Tarik' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Mesin Lat Pulldown Kabel' },
  { id: 'sub-lat-pulldown', name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)', equipment: 'Cable Machine / Lat Pulldown' },
  { id: 'resistance_band_lat_pulldown', name: 'Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'sub-band-lat-pulldown', name: 'Kneeling Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Chin/Dip' },
  { id: 'sub-assisted-pullup', canonicalId: 'pull_up', name: 'Assisted Pull-Up dengan Resistance Band di Palang', equipment: 'Palang Tarik & Resistance Band' },
  { id: 'inverted_row', name: 'Inverted Row (Australian Pull-Up)', equipment: 'Palang Rendah / Smith Machine / Meja Kokoh' },
  { id: 'chin_tucks', name: 'Chin Tucks & Neck Retraction', equipment: 'Tanpa Alat' },
  { id: 'hanging_leg_raise', name: 'Hanging Knee / Leg Raise', equipment: 'Palang Pull-Up Bar' },
  { id: 'dumbbell_pullover', name: 'Dumbbell Pullover di Matras / Lantai', equipment: 'Dumbbells & Matras' },
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat' },
];

for (const tc of negativeCases) {
  assert(
    isPullUpExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Pull-Up image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'pull-up-standard' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach pull-up-standard image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === expectedUrl) &&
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
const capDef = CAPABILITY_BY_ID['pull_up'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains pull_up');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition pull_up resolves Pull-Up illustration'
);

const mockPullUpUser: UserProfile = {
  id: 'u-pullup-visual-test',
  name: 'Pull-Up Visual Tester',
  email: 'pullup@test.local',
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
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    hasPullUpBarAccess: true,
    specificEquipment: ['bodyweight', 'pull_up_bar'],
  },
  latestFitnessAssessment: {
    id: 'assess-pull-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'pull_up',
        name: 'Jumlah Pull-up Bersih dalam 60 Detik',
        category: 'pull',
        reps: 10,
        status: 'completed',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    pull_up: [
      {
        id: 'po-pull-old',
        exerciseId: 'sub-pullup-clean',
        exerciseName: 'Pull-Up Bersih di Palang (Overhand Grip)',
        capabilityExerciseId: 'pull_up',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 4,
        repsCompleted: 11,
        rirObserved: 2,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
      {
        id: 'po-pull-new',
        exerciseId: 'pull_up',
        exerciseName: 'Pull-Up',
        capabilityExerciseId: 'pull_up',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 4,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        loadType: 'bodyweight',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPullUpUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['pull_up']?.record.reps === 12 &&
    effective.bodyweightMap['pull_up']?.baseline?.reps === 10,
  'PO <-> Registry sync preserves Pull-Up Day 1 baseline (10 reps) and current capability (12 reps)'
);

const calisthenicsProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'home_calisthenics')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, calisthenicsProgram);
const pullUpCatalogItem = catalog.find((item) => item.id === 'pull_up');
assert(Boolean(pullUpCatalogItem), 'Progressive Overload catalog exposes pull_up');
assert(
  getExerciseImageReference({
    id: pullUpCatalogItem!.id,
    canonicalId: pullUpCatalogItem!.definition?.id,
    name: pullUpCatalogItem!.name,
    equipment: pullUpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for pull_up resolves Pull-Up illustration'
);

const adaptedCalisthenics = adaptProgramToUser(calisthenicsProgram, syncedUser);
const adaptedCalExercises = adaptedCalisthenics.adaptedProgram.schedule.flatMap((d) => d.exercises);
const pullUpCalExercises = adaptedCalExercises.filter((ex) => isPullUpExercise(ex));
assert(
  pullUpCalExercises.length > 0,
  'Workout Menu includes Pull-Up in bodyweight_only + pull_up_bar home_calisthenics schedule'
);
for (const pullEx of pullUpCalExercises) {
  assert(
    getExerciseImageReference(pullEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${pullEx.name}) resolves Pull-Up illustration via shared registry`
  );
}
for (const otherEx of adaptedCalExercises.filter((ex) => !pullUpCalExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Pull-Up illustration`
  );
}

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const adaptedPpl = adaptProgramToUser(pplProgram, {
  ...syncedUser,
  assessment: {
    ...syncedUser.assessment!,
    equipment: 'home_dumbbells',
    hasDumbbells: true,
    specificEquipment: ['bodyweight', 'dumbbells', 'pull_up_bar'],
  },
});
const adaptedPplExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const pullUpPplExercises = adaptedPplExercises.filter((ex) => isPullUpExercise(ex));
assert(
  pullUpPplExercises.length > 0,
  'Workout Menu includes Pull-Up in home_dumbbells + pull_up_bar split_ppl schedule'
);
for (const pullEx of pullUpPplExercises) {
  assert(
    getExerciseImageReference(pullEx)?.imageUrl === expectedUrl,
    `Workout Menu PPL exercise (${pullEx.name}) resolves Pull-Up illustration via shared registry`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Pull-Up_Dua_Fase_9e39f174')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Pull-Up visual integration checks passed.');
