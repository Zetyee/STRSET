import fs from 'fs';
import path from 'path';
import {
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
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
  INVERTED_ROW_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  ONE_ARM_DUMBBELL_ROW_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  PARALLEL_BAR_DIPS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PIKE_PUSH_UP_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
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
  isInvertedRowExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOneArmDumbbellRowExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Deadlift_Dua_Pose_41f4eeb6.png';
assert(
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL === expectedUrl,
  `BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Deadlift_Dua_Pose_41f4eeb6.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Barbell Conventional Deadlift image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Barbell Conventional Deadlift PNG asset is valid non-empty file'
);

// Ensure all 24 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL),
  String(ONE_ARM_DUMBBELL_ROW_IMAGE_URL),
  String(INVERTED_ROW_IMAGE_URL),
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
  distinctUrls.size === 24,
  'All 24 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Barbell Conventional Deadlift
const positiveCases = [
  {
    id: 'barbell_conventional_deadlift',
    name: 'Barbell Conventional Deadlift',
    equipment: 'Barbell Olympic (Dari Lantai)',
  },
  { id: 'barbell_conventional_deadlift' },
  {
    id: 'sub-barbell-deadlift',
    canonicalId: 'barbell_conventional_deadlift',
    name: 'Barbell Conventional Deadlift (Kekuatan Punggung & Hip Hinge Utama)',
    equipment: 'Barbell',
  },
  { id: 'conventional_deadlift', name: 'Conventional Barbell Deadlift', equipment: 'Barbell' },
  { id: 'barbell-deadlift', name: 'Barbell Deadlift', equipment: 'Barbell' },
];

for (const tc of positiveCases) {
  assert(
    isBarbellConventionalDeadliftExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isOneArmDumbbellRowExercise(tc) === false &&
      isInvertedRowExercise(tc) === false &&
      isForwardBodyweightLungeExercise(tc) === false &&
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
      img.captionTitle === 'Barbell Conventional Deadlift',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'barbell-conventional-deadlift' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns barbell-conventional-deadlift with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Romanian Deadlift (Barbell/Dumbbell), Single-Leg RDL,
// Dumbbell Sumo Deadlift, Sumo Barbell Deadlift, Trap-Bar Deadlift, Stiff-Leg Deadlift,
// Good Morning, and Kettlebell Swing MUST NOT receive Barbell Conventional Deadlift image
const negativeCases = [
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-rdl', canonicalId: 'romanian_deadlift', name: 'Barbell Romanian Deadlift (RDL Beban Terkontrol)', equipment: 'Barbell' },
  { id: 'dumbbell_romanian_deadlift', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'sub-db-rdl-floor', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'bodyweight_rdl_hinge', name: 'Single-Leg RDL & Bodyweight Hip Hinge', equipment: 'Tanpa Alat' },
  { id: 'sub-single-leg-rdl', name: 'Single-Leg Romanian Deadlift (Keseimbangan)', equipment: 'Tanpa Alat' },
  { id: 'ppl-6-2', name: 'Single Leg Romanian Deadlift / Glute Bridge di Matras', equipment: 'Matras / Lantai Rata' },
  { id: 'dumbbell_sumo_deadlift', name: 'Dumbbell Sumo Deadlift', equipment: 'Dumbbells' },
  { id: 'sumo_deadlift', name: 'Sumo Barbell Deadlift', equipment: 'Barbell' },
  { id: 'trap_bar_deadlift', name: 'Trap-Bar Deadlift', equipment: 'Trap Bar' },
  { id: 'stiff_leg_deadlift', name: 'Stiff-Leg Barbell Deadlift', equipment: 'Barbell' },
  { id: 'sub-bodyweight-good-morning', name: 'Bodyweight Good Morning', equipment: 'Tanpa Alat' },
  { id: 'kettlebell_swing', name: 'Kettlebell Swing', equipment: 'Kettlebell' },
  { id: 'glute_bridge', name: 'Glute Bridge', equipment: 'Matras' },
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', equipment: 'Barbell & Bench' },
];

for (const tc of negativeCases) {
  assert(
    isBarbellConventionalDeadliftExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Barbell Conventional Deadlift image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'barbell-conventional-deadlift' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach barbell-conventional-deadlift image to ${tc.id || tc.name}`
  );
}

// Verify generic deadlift-rdl fallback remains without imageUrl and registry has 24 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['deadlift-rdl']?.imageUrl,
  'Generic deadlift-rdl fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'barbell-conventional-deadlift' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'one-arm-dumbbell-row' && i.imageUrl === ONE_ARM_DUMBBELL_ROW_IMAGE_URL),
  'All 24 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`barbell_conventional_deadlift`), Progressive Overload Catalog & PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['barbell_conventional_deadlift'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical barbell_conventional_deadlift');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition barbell_conventional_deadlift resolves Barbell Conventional Deadlift illustration'
);

const mockDeadliftUser: UserProfile = {
  id: 'u-deadlift-visual-test',
  name: 'Barbell Deadlift Visual Tester',
  email: 'deadlift@test.local',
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
    level: 'advanced',
    equipment: 'full_gym',
    hasBarbell: true,
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'gym_machine'],
    dumbbellRecords: [
      {
        id: 'barbell_conventional_deadlift',
        capabilityExerciseId: 'barbell_conventional_deadlift',
        exerciseName: 'Barbell Conventional Deadlift',
        loadType: 'barbell_total',
        weightKg: 80,
        reps: 6,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-dl-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'barbell_conventional_deadlift',
        capabilityExerciseId: 'barbell_conventional_deadlift',
        exerciseName: 'Barbell Conventional Deadlift',
        loadType: 'barbell_total',
        weightKg: 80,
        reps: 6,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    barbell_conventional_deadlift: [
      {
        id: 'po-dl-old',
        exerciseId: 'sub-barbell-deadlift',
        exerciseName: 'Barbell Conventional Deadlift (Kekuatan Punggung & Hip Hinge Utama)',
        capabilityExerciseId: 'barbell_conventional_deadlift',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 85,
        setsCompleted: 4,
        repsCompleted: 6,
        loadType: 'barbell_total',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-dl-new',
        exerciseId: 'barbell_conventional_deadlift',
        exerciseName: 'Barbell Conventional Deadlift',
        capabilityExerciseId: 'barbell_conventional_deadlift',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 90,
        setsCompleted: 4,
        repsCompleted: 5,
        loadType: 'barbell_total',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockDeadliftUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['barbell_conventional_deadlift']?.record.weightKg === 90 &&
    effective.resistanceMap['barbell_conventional_deadlift']?.baseline?.weightKg === 80,
  'PO <-> Registry sync preserves Barbell Conventional Deadlift baseline (80 kg) and latest weight (90 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl') || WORKOUT_PROGRAMS[0];
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const dlCatalogItem = catalog.find((item) => item.id === 'barbell_conventional_deadlift');
assert(Boolean(dlCatalogItem), 'Progressive Overload catalog exposes barbell_conventional_deadlift');
assert(
  getExerciseImageReference({
    id: dlCatalogItem!.id,
    canonicalId: dlCatalogItem!.definition?.id,
    name: dlCatalogItem!.name,
    equipment: dlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for barbell_conventional_deadlift resolves Barbell Conventional Deadlift illustration'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Deadlift_Dua_Pose_41f4eeb6')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Barbell Conventional Deadlift visual integration checks passed.');
