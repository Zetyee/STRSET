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
const expectedUrl = '/assets/aistudio/Ilustrasi_Dip__Posisi_Awal_dan_Turun_79be29a3.png';
assert(
  PARALLEL_BAR_DIPS_IMAGE_URL === expectedUrl,
  `PARALLEL_BAR_DIPS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Dip__Posisi_Awal_dan_Turun_79be29a3.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Parallel Bar Dips image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Parallel Bar Dips PNG asset is valid non-empty file'
);

// Ensure all 20 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 20,
  'All 20 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Parallel Bar Dips (`bodyweight_dips` / `parallel_bar_dips`)
const positiveCases = [
  {
    id: 'bodyweight_dips',
    name: 'Dips (Parallel Bar / Bench)',
    equipment: 'Parallel Bars / Bangku Stabil',
  },
  { id: 'bodyweight_dips' },
  { id: 'bodyweight_dips', name: 'Bodyweight Triceps Dips', equipment: 'Dip Station' },
  { id: 'parallel_bar_dips', name: 'Parallel Bar Dips', equipment: 'Parallel Bars' },
  { id: 'parallel-bar-dips', name: 'Parallel Bar Dips', equipment: 'Dip Station' },
  { id: 'chest_dips', name: 'Chest Dips (Parallel Bars)', equipment: 'Parallel Bars' },
];

for (const tc of positiveCases) {
  assert(
    isParallelBarDipsExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Parallel Bar Dips',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'parallel-bar-dips' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns parallel-bar-dips with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Floor Tricep Dips, Bench-only Dips, Assisted Chin/Dip Pull-Up,
// Machine Dip, Cable Triceps Pushdown, Overhead Triceps Extension, and Diamond Push-Up MUST NOT receive Parallel Bar Dips image
const negativeCases = [
  { id: 'cal-1-3', name: 'Floor Tricep Dips di Lantai Rata (Tanpa Kursi Goyang)', equipment: 'Matras / Lantai' },
  { id: 'bp-1-4', name: 'Floor Tricep Dips di Lantai / Diamond Push-Up', equipment: 'Matras / Lantai Rata' },
  { id: 'ppl-1-4', name: 'Floor Tricep Dips / Diamond Push-Up', equipment: 'Matras / Lantai Rata' },
  { id: 'bench_dips', name: 'Bench Dips (Kaki Ditekuk)', equipment: 'Bangku' },
  { id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Chin/Dip' },
  { id: 'machine_dip', name: 'Seated Machine Triceps Dip', equipment: 'Gym Machine' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Cable Machine' },
  { id: 'sub-diamond-pushup', name: 'Diamond Push-Up di Lantai (Fokus Triceps & Dada Tengah)', equipment: 'Matras' },
  { id: 'push_up', name: 'Push-Up', equipment: 'Tanpa Alat (Lantai / Matras)' },
];

for (const tc of negativeCases) {
  assert(
    isParallelBarDipsExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Parallel Bar Dips image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'parallel-bar-dips' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach parallel-bar-dips image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'parallel-bar-dips' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'glute-bridge' && i.imageUrl === GLUTE_BRIDGE_IMAGE_URL),
  'All 20 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`bodyweight_dips`), Progressive Overload Catalog & PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['bodyweight_dips'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical bodyweight_dips');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition bodyweight_dips resolves Parallel Bar Dips illustration'
);

const mockDipsUser: UserProfile = {
  id: 'u-dips-visual-test',
  name: 'Parallel Bar Dips Visual Tester',
  email: 'dips@test.local',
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
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-dips-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'bodyweight_dips',
        name: 'Dips (Parallel Bar / Bench)',
        category: 'upper_body',
        status: 'completed',
        reps: 10,
        sets: 3,
        movementVariation: 'Parallel Bar Dips',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    bodyweight_dips: [
      {
        id: 'po-dips-old',
        exerciseId: 'bodyweight_dips',
        exerciseName: 'Parallel Bar Dips',
        capabilityExerciseId: 'bodyweight_dips',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dips-new',
        exerciseId: 'bodyweight_dips',
        exerciseName: 'Dips (Parallel Bar / Bench)',
        capabilityExerciseId: 'bodyweight_dips',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 5,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockDipsUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['bodyweight_dips']?.record.reps === 10 &&
    effective.bodyweightMap['bodyweight_dips']?.record.workingWeightKg === 5 &&
    effective.bodyweightMap['bodyweight_dips']?.baseline?.reps === 10,
  'PO <-> Registry sync preserves Parallel Bar Dips baseline (10 reps) and current loaded capability (+5kg x 10 reps)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const dipsCatalogItem = catalog.find((item) => item.id === 'bodyweight_dips');
assert(Boolean(dipsCatalogItem), 'Progressive Overload catalog exposes bodyweight_dips');
assert(
  getExerciseImageReference({
    id: dipsCatalogItem!.id,
    canonicalId: dipsCatalogItem!.definition?.id,
    name: dipsCatalogItem!.name,
    equipment: dipsCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for bodyweight_dips resolves Parallel Bar Dips illustration'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Dip__Posisi_Awal_dan_Turun_79be29a3')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Parallel Bar Dips visual integration checks passed.');
