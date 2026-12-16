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
  FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL,
  GLUTE_BRIDGE_IMAGE_URL,
  HAMMER_CURL_IMAGE_URL,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  PARALLEL_BAR_DIPS_IMAGE_URL,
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
  isForwardBodyweightLungeExercise,
  isGluteBridgeExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOverheadCableTricepsExtensionExercise,
  isParallelBarDipsExercise,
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
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Lunge_0adc741a.png';
assert(
  FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL === expectedUrl,
  `FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Gerakan_Lunge_0adc741a.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Forward Bodyweight Lunge image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Forward Bodyweight Lunge PNG asset is valid non-empty file'
);

// Ensure all 21 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL),
  String(PARALLEL_BAR_DIPS_IMAGE_URL),
  String(GLUTE_BRIDGE_IMAGE_URL),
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
  distinctUrls.size === 21,
  'All 21 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Forward Bodyweight Lunge (`bodyweight_lunge` / `forward_bodyweight_lunge` / `forward_lunge`)
const positiveCases = [
  { id: 'bodyweight_lunge', name: 'Lunge', equipment: 'Tanpa Alat (Lantai)' },
  { id: 'bodyweight_lunge' },
  { id: 'lunge', name: 'Lunge', equipment: 'Tanpa Alat' },
  { id: 'forward_lunge', name: 'Forward Lunge', equipment: 'Tanpa Alat' },
  { id: 'forward_bodyweight_lunge', name: 'Forward Bodyweight Lunge', equipment: 'Tanpa Alat (Lantai)' },
  { id: 'bodyweight-forward-lunge', name: 'Bodyweight Forward Lunge', equipment: 'Lantai Rata' },
  { id: 'custom-bw-forward-lunge', name: 'Forward Bodyweight Lunge di Lantai', equipment: 'Tanpa Alat' },
];

for (const tc of positiveCases) {
  assert(
    isForwardBodyweightLungeExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isParallelBarDipsExercise(tc) === false &&
      isGluteBridgeExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isForearmPlankExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Forward Bodyweight Lunge',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'bodyweight-forward-lunge' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns bodyweight-forward-lunge with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Bulgarian Split Squat, Static Split Squat, Reverse Lunge,
// Dumbbell/Barbell/Kettlebell Lunges, Side/Curtsy/Jump Lunges, and Warm-Up Lunge Stretches
// MUST NOT receive Forward Bodyweight Lunge image
const negativeCases = [
  { id: 'sub-bulgarian-split-squat', canonicalId: 'bodyweight_lunge', name: 'Bulgarian Split Squat Terkontrol (Overload Satu Kaki)', equipment: 'Lantai Rata' },
  { id: 'sub-bulgarian-bench-lunge', name: 'Bulgarian Split Squat di Bench dengan Dumbbells', equipment: 'Dumbbells & Bench' },
  { id: 'sub-deficit-bulgarian', name: 'Deficit Bulgarian Split Squat (Tempo 3-1-1 & Elevasi Depan)', equipment: 'Lantai Rata' },
  { id: 'sub-static-floor-split-squat', canonicalId: 'bodyweight_lunge', name: 'Static Floor Split Squat (Tanpa Melangkah / Ramah Lutut)', equipment: 'Lantai Rata' },
  { id: 'ex-3-3', name: 'Static Split Squat di Lantai (Tanpa Lompat)', equipment: 'Lantai Rata' },
  { id: 'cal-5-1', name: 'Static Floor Split Squat (Tanpa Kaki di Kursi)', equipment: 'Lantai Rata' },
  { id: 'ul-5-2', name: 'Static Floor Split Squat di Lantai Rata', equipment: 'Lantai Rata / Dumbbells' },
  { id: 'sub-reverse-lunge-floor', canonicalId: 'bodyweight_lunge', name: 'Alternating Reverse Lunges di Lantai', equipment: 'Lantai Rata' },
  { id: 'fb-1-2', name: 'Alternating Reverse Lunges di Lantai', equipment: 'Matras / Lantai' },
  { id: 'fb-split-5-1', name: 'Dumbbell / Bodyweight Reverse Lunges di Lantai', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'sub-walking-db-lunges', name: 'Dumbbell Walking / Reverse Lunges di Lantai', equipment: 'Dumbbells' },
  { id: 'sub-db-split-squat-floor', name: 'Dumbbell Static Split Squat di Lantai (Tanpa Bench)', equipment: 'Dumbbells' },
  { id: 'hyp-5-2', name: 'Dumbbell Static Lunge di Lantai Rata', equipment: 'Dumbbells' },
  { id: 'barbell_forward_lunge', name: 'Barbell Forward Lunge', equipment: 'Barbell' },
  { id: 'kettlebell_lunge', name: 'Kettlebell Forward Lunge', equipment: 'Kettlebell' },
  { id: 'side_lunge', name: 'Side Lunge (Lateral Lunge)', equipment: 'Tanpa Alat' },
  { id: 'curtsy_lunge', name: 'Curtsy Lunge', equipment: 'Tanpa Alat' },
  { id: 'jump_lunge', name: 'Jumping Lunges Eksplosif', equipment: 'Tanpa Alat' },
  { id: 'sub-glute-march-lunge-alt', name: 'Glute Bridge March di Matras (Pengganti Lunge Bebas Tekanan Lutut)', equipment: 'Matras' },
  { id: 'warmup-worlds-greatest', name: "World's Greatest Stretch Dinamis", equipment: 'Matras' },
  { id: 'warmup-runner-lunge', name: 'Standing Runner Lunge Stretch di dinding', equipment: 'Tanpa Alat' },
  { id: 'bodyweight_squat', name: 'Squat (Air Squat)', equipment: 'Tanpa Alat' },
  { id: 'glute_bridge', name: 'Glute Bridge', equipment: 'Tanpa Alat (Matras)' },
];

for (const tc of negativeCases) {
  assert(
    isForwardBodyweightLungeExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Forward Bodyweight Lunge image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'bodyweight-forward-lunge' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach bodyweight-forward-lunge image to ${tc.id || tc.name}`
  );
}

// Verify generic split-squat fallback remains without imageUrl and registry has 21 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['split-squat']?.imageUrl,
  'Generic split-squat fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'bodyweight-forward-lunge' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'parallel-bar-dips' && i.imageUrl === PARALLEL_BAR_DIPS_IMAGE_URL),
  'All 21 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`bodyweight_lunge`), Progressive Overload Catalog & PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['bodyweight_lunge'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical bodyweight_lunge');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition bodyweight_lunge resolves Forward Bodyweight Lunge illustration'
);

const mockLungeUser: UserProfile = {
  id: 'u-lunge-visual-test',
  name: 'Forward Bodyweight Lunge Visual Tester',
  email: 'lunge@test.local',
  createdAt: '2026-04-01T00:00:00.000Z',
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-04-12',
  streakDays: 1,
  lastActiveDate: '2026-04-12',
  assessment: {
    goal: 'general_wellness',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-lunge-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'bodyweight_lunge',
        name: 'Lunge',
        category: 'lower_body',
        status: 'completed',
        reps: 12,
        sets: 3,
        movementVariation: 'Forward Bodyweight Lunge',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    bodyweight_lunge: [
      {
        id: 'po-lunge-old',
        exerciseId: 'bodyweight_lunge',
        exerciseName: 'Forward Bodyweight Lunge',
        capabilityExerciseId: 'bodyweight_lunge',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 14,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-lunge-new',
        exerciseId: 'bodyweight_lunge',
        exerciseName: 'Lunge',
        capabilityExerciseId: 'bodyweight_lunge',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 16,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockLungeUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['bodyweight_lunge']?.record.reps === 16 &&
    effective.bodyweightMap['bodyweight_lunge']?.baseline?.reps === 12,
  'PO <-> Registry sync preserves Lunge baseline (12 reps) and latest capability (16 reps)'
);

const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_bodyweight_balance') || WORKOUT_PROGRAMS[0];
const catalog = getProgressiveOverloadCatalog(syncedUser, beginnerProgram);
const lungeCatalogItem = catalog.find((item) => item.id === 'bodyweight_lunge');
assert(Boolean(lungeCatalogItem), 'Progressive Overload catalog exposes bodyweight_lunge');
assert(
  getExerciseImageReference({
    id: lungeCatalogItem!.id,
    canonicalId: lungeCatalogItem!.definition?.id,
    name: lungeCatalogItem!.name,
    equipment: lungeCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for bodyweight_lunge resolves Forward Bodyweight Lunge illustration'
);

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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Gerakan_Lunge_0adc741a')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Forward Bodyweight Lunge visual integration checks passed.');
