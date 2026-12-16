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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Dumbbell_Row_Dua_Posisi_b6669f1d.png';
assert(
  ONE_ARM_DUMBBELL_ROW_IMAGE_URL === expectedUrl,
  `ONE_ARM_DUMBBELL_ROW_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Dumbbell_Row_Dua_Posisi_b6669f1d.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached One-Arm Dumbbell Row image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached One-Arm Dumbbell Row PNG asset is valid non-empty file'
);

// Ensure all 23 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 23,
  'All 23 exercises use distinct image URLs'
);

// 2. Positive identification strictly for One-Arm Dumbbell Row
const positiveCases = [
  {
    id: 'one_arm_dumbbell_row',
    name: 'One-Arm Dumbbell Row',
    equipment: 'Dumbbell + Tumpuan Bangku / Lutut',
  },
  { id: 'one_arm_dumbbell_row' },
  {
    id: 'sub-one-arm-db-row',
    canonicalId: 'one_arm_dumbbell_row',
    name: 'One-Arm Dumbbell Row Terkontrol',
    equipment: 'Dumbbells',
  },
  {
    id: 'sub-heavy-db-row',
    canonicalId: 'one_arm_dumbbell_row',
    name: 'One-Arm Heavy Dumbbell Row (Beban Berat & Jeda Kontraksi 2 Detik)',
    equipment: 'Dumbbells',
  },
  { id: 'db-one-arm-row', name: 'One-Arm Dumbbell Row', equipment: 'Dumbbell & Bench' },
  { id: 'custom-single-arm-db-row', name: 'Single-Arm Dumbbell Row di Bench', equipment: 'Dumbbells' },
];

for (const tc of positiveCases) {
  assert(
    isOneArmDumbbellRowExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'One-Arm Dumbbell Row',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'one-arm-dumbbell-row' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns one-arm-dumbbell-row with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Bent-Over Row, Standing Hinge Row, Chest-Supported Row,
// Barbell Row, Seated Cable Row, Resistance Band Row, Inverted Row, Kettlebell Row, Dumbbell Pullover
// MUST NOT receive One-Arm Dumbbell Row image
const negativeCases = [
  { id: 'sub-standing-hinge-row', canonicalId: 'one_arm_dumbbell_row', name: 'Dumbbell Standing Bent-Over Row Mandiri', equipment: 'Dumbbells' },
  { id: 'bent-row-db', name: 'Dumbbell Bent-Over Row Mandiri (Tanpa Butuh Sandaran)', equipment: 'Dumbbells' },
  { id: 'fb-split-1-3', name: 'Dumbbell Bent-Over Row Mandiri / Inverted Row', equipment: 'Dumbbells / Kusen Pintu' },
  { id: 'ppl-6-1', name: 'Heavy Dumbbell Row Mandiri / Inverted Row Defisit', equipment: 'Dumbbells / Kusen' },
  { id: 'sub-chest-supported-db-row', name: 'Incline Chest-Supported Dumbbell Row', equipment: 'Dumbbells & Bench' },
  { id: 'chest_supported_row', name: 'Chest-Supported Machine Row', equipment: 'Gym Machine' },
  { id: 'barbell_row', name: 'Barbell Bent-Over Row', equipment: 'Barbell' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' },
  { id: 'resistance_band_row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band' },
  { id: 'inverted_row', name: 'Inverted Row (Australian Pull-Up)', equipment: 'Palang Rendah / Smith Machine / Meja Kokoh' },
  { id: 'kettlebell_row', name: 'One-Arm Kettlebell Row', equipment: 'Kettlebell' },
  { id: 'dumbbell_pullover', name: 'Dumbbell Pullover', equipment: 'Dumbbells' },
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar' },
];

for (const tc of negativeCases) {
  assert(
    isOneArmDumbbellRowExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach One-Arm Dumbbell Row image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'one-arm-dumbbell-row' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach one-arm-dumbbell-row image to ${tc.id || tc.name}`
  );
}

// Verify generic bent-row-db fallback remains without imageUrl and registry has 23 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['bent-row-db']?.imageUrl,
  'Generic bent-row-db fallback entry remains clean without imageUrl'
);
assert(
  EXERCISE_VISUAL_REGISTRY['inverted-row']?.imageUrl === INVERTED_ROW_IMAGE_URL,
  'inverted-row retains its own dedicated imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'one-arm-dumbbell-row' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'inverted-row' && i.imageUrl === INVERTED_ROW_IMAGE_URL),
  'All 23 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`one_arm_dumbbell_row`), Progressive Overload Catalog & PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['one_arm_dumbbell_row'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical one_arm_dumbbell_row');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition one_arm_dumbbell_row resolves One-Arm Dumbbell Row illustration'
);

const mockOneArmRowUser: UserProfile = {
  id: 'u-one-arm-row-visual-test',
  name: 'One-Arm Dumbbell Row Visual Tester',
  email: 'one-arm-row@test.local',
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
    hasDumbbells: true,
    hasBench: true,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    dumbbellRecords: [
      {
        id: 'one_arm_dumbbell_row',
        capabilityExerciseId: 'one_arm_dumbbell_row',
        exerciseName: 'One-Arm Dumbbell Row',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-oadr-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'one_arm_dumbbell_row',
        capabilityExerciseId: 'one_arm_dumbbell_row',
        exerciseName: 'One-Arm Dumbbell Row',
        loadType: 'per_dumbbell',
        weightKg: 14,
        reps: 10,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    one_arm_dumbbell_row: [
      {
        id: 'po-oadr-old',
        exerciseId: 'one_arm_dumbbell_row',
        exerciseName: 'One-Arm Dumbbell Row',
        capabilityExerciseId: 'one_arm_dumbbell_row',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 16,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-oadr-new',
        exerciseId: 'one_arm_dumbbell_row',
        exerciseName: 'One-Arm Dumbbell Row',
        capabilityExerciseId: 'one_arm_dumbbell_row',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 18,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'per_dumbbell',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockOneArmRowUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['one_arm_dumbbell_row']?.record.weightKg === 18 &&
    effective.resistanceMap['one_arm_dumbbell_row']?.baseline?.weightKg === 14,
  'PO <-> Registry sync preserves One-Arm Dumbbell Row baseline (14 kg) and latest weight (18 kg)'
);

const hypertrophyProgram =
  WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_split') || WORKOUT_PROGRAMS[0];
const catalog = getProgressiveOverloadCatalog(syncedUser, hypertrophyProgram);
const rowCatalogItem = catalog.find((item) => item.id === 'one_arm_dumbbell_row');
assert(Boolean(rowCatalogItem), 'Progressive Overload catalog exposes one_arm_dumbbell_row');
assert(
  getExerciseImageReference({
    id: rowCatalogItem!.id,
    canonicalId: rowCatalogItem!.definition?.id,
    name: rowCatalogItem!.name,
    equipment: rowCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for one_arm_dumbbell_row resolves One-Arm Dumbbell Row illustration'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Dumbbell_Row_Dua_Posisi_b6669f1d')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All One-Arm Dumbbell Row visual integration checks passed.');
