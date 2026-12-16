import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  FOREARM_PLANK_IMAGE_URL,
  HAMMER_CURL_IMAGE_URL,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PIKE_PUSH_UP_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableTricepsPushdownExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isForearmPlankExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOverheadCableTricepsExtensionExercise,
  isPecDeckFlyExercise,
  isPikePushUpExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Pike_Push-Up_Dua_Tahap_5edf20ed.png';
assert(
  PIKE_PUSH_UP_IMAGE_URL === expectedUrl,
  `PIKE_PUSH_UP_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Pike_Push-Up_Dua_Tahap_5edf20ed.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Pike Push-Up image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Pike Push-Up PNG asset is valid non-empty file'
);

// Ensure all 18 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(PIKE_PUSH_UP_IMAGE_URL),
  String(MACHINE_PREACHER_CURL_IMAGE_URL),
  String(HAMMER_CURL_IMAGE_URL),
  String(DUMBBELL_BICEPS_CURL_IMAGE_URL),
  String(FOREARM_PLANK_IMAGE_URL),
  String(OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL),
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
  distinctUrls.size === 18,
  'All 18 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Pike Push-Up (`pike_push_up`, `sub-floor-pike-pushup`, `fb-3-3`)
const positiveCases = [
  {
    id: 'pike_push_up',
    name: 'Pike Push-Up & Bodyweight Overhead Press',
    equipment: 'Tanpa Alat (Lantai / Dinding)',
  },
  { id: 'pike_push_up' },
  { id: 'pike-push-up', name: 'Pike Push-Up' },
  {
    id: 'sub-floor-pike-pushup',
    name: 'Pike Push-Up di Lantai (Bodyweight Overhead Press)',
    equipment: 'Matras / Lantai Rata',
  },
  {
    id: 'fb-3-3',
    name: 'Pike Push-Up di Lantai (Kaki di Matras)',
    equipment: 'Matras',
  },
  {
    id: 'ex-custom-slot',
    canonicalId: 'pike_push_up',
    name: 'Elevated Pike Push-Up (Kaki di Bangku)',
    equipment: 'Tanpa Alat',
  },
];

for (const tc of positiveCases) {
  assert(
    isPikePushUpExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isPushUpExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isForearmPlankExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Pike Push-Up',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'pike-push-up' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns pike-push-up with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Standard/Wall/Knee/Diamond/Archer Push-Ups,
// Standing Wall Overhead Press (`sub-wall-overhead-reach`), and Weighted Overhead Press MUST NOT receive Pike Push-Up image
const negativeCases = [
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat (Lantai / Matras)' },
  { id: 'sub-standard-floor-pushup', name: 'Standard Floor Push-Up Terkontrol', equipment: 'Matras / Lantai' },
  { id: 'pushup-knee', name: 'Knee Push-Up di Matras', equipment: 'Matras' },
  { id: 'sub-wall-pushup', name: 'Incline Wall Push-Up (Sangat Rendah Tekanan Sendi)', equipment: 'Dinding' },
  { id: 'sub-diamond-pushup', name: 'Diamond Push-Up di Lantai (Fokus Triceps & Dada Tengah)', equipment: 'Matras' },
  { id: 'sub-archer-pushup', name: 'Archer Push-Up di Lantai (Overload Unilateral & Full ROM)', equipment: 'Matras' },
  { id: 'sub-decline-pushup', name: 'Decline Push-Up (Kaki Terangkat di Balok / Elevasi)', equipment: 'Matras' },
  {
    id: 'sub-wall-overhead-reach',
    canonicalId: 'pike_push_up',
    name: 'Standing Wall Overhead Press (Tanpa Beban / Ramah Bahu)',
    equipment: 'Dinding Datar',
  },
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', equipment: 'Dumbbell' },
  {
    id: 'fb-split-3-2',
    name: 'Dumbbell Overhead Shoulder Press / Pike Push-Up',
    equipment: 'Dumbbells / Lantai',
  },
  { id: 'sub-seated-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', equipment: 'Dumbbells & Bench' },
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Mesin Shoulder Press' },
  { id: 'seated_shoulder_press', name: 'Barbell Overhead Press', equipment: 'Barbell' },
  { id: 'sub-kettlebell-ohp', name: 'Kettlebell Overhead Press', equipment: 'Kettlebell' },
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Dumbbell' },
];

for (const tc of negativeCases) {
  assert(
    isPikePushUpExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Pike Push-Up image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'pike-push-up' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach pike-push-up image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'pike-push-up' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'preacher-curl-machine' && i.imageUrl === MACHINE_PREACHER_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'hammer-curl-db' && i.imageUrl === HAMMER_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'bicep-curl-db' && i.imageUrl === DUMBBELL_BICEPS_CURL_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'plank-forearm' && i.imageUrl === FOREARM_PLANK_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'overhead-cable-triceps-extension' && i.imageUrl === OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'cable-triceps-pushdown' && i.imageUrl === CABLE_TRICEPS_PUSHDOWN_IMAGE_URL) &&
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
  'All 18 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`pike_push_up`), Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['pike_push_up'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical pike_push_up');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition pike_push_up resolves Pike Push-Up illustration'
);

const mockPikeUser: UserProfile = {
  id: 'u-pike-visual-test',
  name: 'Pike Push-Up Visual Tester',
  email: 'pike@test.local',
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
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-pike-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'pike_push_up',
        name: 'Pike Push-Up',
        category: 'upper_body',
        status: 'completed',
        reps: 8,
        sets: 3,
        movementVariation: 'Pike Push-Up di Lantai',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    pike_push_up: [
      {
        id: 'po-pike-old',
        exerciseId: 'sub-floor-pike-pushup',
        exerciseName: 'Pike Push-Up di Lantai (Bodyweight Overhead Press)',
        capabilityExerciseId: 'pike_push_up',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 9,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-pike-new',
        exerciseId: 'pike_push_up',
        exerciseName: 'Pike Push-Up',
        capabilityExerciseId: 'pike_push_up',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 11,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockPikeUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['pike_push_up']?.record.reps === 11 &&
    effective.bodyweightMap['pike_push_up']?.baseline?.reps === 8,
  'PO <-> Registry sync preserves Pike Push-Up Day 1 baseline (8 reps) and current capability (11 reps)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const metabolicProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'metabolic_fat_burn')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, metabolicProgram);
const pikeCatalogItem = catalog.find((item) => item.id === 'pike_push_up');
assert(Boolean(pikeCatalogItem), 'Progressive Overload catalog exposes pike_push_up');
assert(
  getExerciseImageReference({
    id: pikeCatalogItem!.id,
    canonicalId: pikeCatalogItem!.definition?.id,
    name: pikeCatalogItem!.name,
    equipment: pikeCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for pike_push_up resolves Pike Push-Up illustration'
);

const adaptedMetabolic = adaptProgramToUser(metabolicProgram, syncedUser);
const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const allAdaptedExercises = [
  ...adaptedMetabolic.adaptedProgram.schedule.flatMap((d) => d.exercises),
  ...adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises),
];
const pikeWorkoutMenuExercises = allAdaptedExercises.filter((ex) => isPikePushUpExercise(ex));
assert(
  pikeWorkoutMenuExercises.length > 0,
  'Workout Menu includes Pike Push-Up in bodyweight_only adapted schedules'
);
for (const pikeEx of pikeWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(pikeEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${pikeEx.name}) resolves Pike Push-Up illustration via shared registry`
  );
}
for (const otherEx of allAdaptedExercises.filter((ex) => !pikeWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Pike Push-Up illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Pike_Push-Up_Dua_Tahap_5edf20ed')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Pike Push-Up visual integration checks passed.');
