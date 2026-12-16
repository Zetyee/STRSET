import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  DUMBBELL_SHOULDER_PRESS_IMAGE_URL,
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
  isAssistedPullUpExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableTricepsPushdownExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestPressExercise,
  isDumbbellLateralRaiseExercise,
  isDumbbellShoulderPressExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Lat_Pulldown_Berbantuan_7b4ef31d.png';
assert(
  ASSISTED_PULL_UP_IMAGE_URL === expectedUrl,
  `ASSISTED_PULL_UP_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Lat_Pulldown_Berbantuan_7b4ef31d.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Assisted Pull-Up image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Assisted Pull-Up PNG asset is valid non-empty file'
);

// Ensure all 26 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(ASSISTED_PULL_UP_IMAGE_URL),
  String(DUMBBELL_SHOULDER_PRESS_IMAGE_URL),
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
  distinctUrls.size === 26,
  'All 26 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Assisted Pull-Up (Mesin Counterweight)
const positiveCases = [
  {
    id: 'assisted_pull_up',
    name: 'Assisted Pull-Up (Mesin Counterweight)',
    equipment: 'Mesin Assisted Chin/Dip',
  },
  { id: 'assisted_pull_up' },
  {
    id: 'assisted-pull-up',
    canonicalId: 'assisted_pull_up',
    name: 'Assisted Pull-Up',
    equipment: 'Mesin Assisted Chin/Dip',
  },
  {
    id: 'assisted_pull_up_machine',
    name: 'Overhand Assisted Pull-Up Machine',
    equipment: 'Mesin Assisted Chin/Dip',
  },
];

for (const tc of positiveCases) {
  assert(
    isAssistedPullUpExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellShoulderPressExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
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
      img.captionTitle === 'Assisted Pull-Up (Mesin Counterweight)',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'assisted-pull-up' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns assisted-pull-up with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Standard Pull-Up, Weighted/Archer/Negative/Chest-to-Bar Pull-Up,
// Resistance Band Assisted Pull-Up, Chin-Up, Lat Pulldown (Cable & Resistance Band), Inverted Row,
// and Assisted/Parallel Bar Dips MUST NOT receive Assisted Pull-Up (Counterweight) image
const negativeCases = [
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Palang Pull-Up Bar' },
  { id: 'sub-pullup-clean', canonicalId: 'pull_up', name: 'Strict Dead-Hang Pull-Up Bersih', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'sub-weighted-pullup', canonicalId: 'pull_up', name: 'Weighted Pull-Up di Palang (Overload Beban Eksternal)', equipment: 'Palang Tarik + Dumbbell Beban' },
  { id: 'sub-c2b-lsit-pullup', canonicalId: 'pull_up', name: 'Chest-to-Bar L-Sit Pull-Up di Palang', equipment: 'Palang Tarik' },
  { id: 'sub-archer-pullup', canonicalId: 'pull_up', name: 'Archer Pull-Up', equipment: 'Palang Tarik' },
  { id: 'sub-negative-pullup', canonicalId: 'pull_up', name: 'Strict Pull-Up + 2 Negative Dropset di Palang', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'sub-assisted-pullup', canonicalId: 'pull_up', name: 'Assisted Pull-Up dengan Resistance Band di Palang', equipment: 'Palang Tarik & Resistance Band' },
  { id: 'sub-chinup-clean', canonicalId: 'pull_up', name: 'Chin-Up di Palang (Underhand Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'chin_up', name: 'Chin-Up', equipment: 'Palang Tarik' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Mesin Lat Pulldown Kabel' },
  { id: 'sub-lat-pulldown', name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)', equipment: 'Cable Machine / Lat Pulldown' },
  { id: 'resistance_band_lat_pulldown', name: 'Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'sub-band-lat-pulldown', name: 'Kneeling Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'inverted_row', name: 'Inverted Row (Australian Pull-Up)', equipment: 'Palang Rendah / Smith Machine / Meja Kokoh' },
  { id: 'bodyweight_dips', name: 'Parallel Bar Dips', equipment: 'Parallel Bars / Dip Station' },
  { id: 'assisted_dips', name: 'Assisted Dip Machine', equipment: 'Mesin Assisted Chin/Dip' },
];

for (const tc of negativeCases) {
  assert(
    isAssistedPullUpExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Assisted Pull-Up image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'assisted-pull-up' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach assisted-pull-up image to ${tc.id || tc.name}`
  );
}

// Verify generic pull-up-variant fallback remains without imageUrl and registry has 26 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['pull-up-variant']?.imageUrl,
  'Generic pull-up-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'assisted-pull-up' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === PULL_UP_IMAGE_URL),
  'All 26 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`assisted_pull_up`), Progressive Overload Catalog & counterweight PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['assisted_pull_up'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical assisted_pull_up');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition assisted_pull_up resolves Assisted Pull-Up illustration'
);

const mockAssistedPullUpUser: UserProfile = {
  id: 'u-assisted-pullup-visual-test',
  name: 'Assisted Pull-Up Visual Tester',
  email: 'assistedpullup@test.local',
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
    level: 'beginner',
    equipment: 'full_gym',
    hasBarbell: true,
    hasDumbbells: true,
    hasBench: true,
    hasPullUpBarAccess: true,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'cable_machine', 'barbell', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'assisted_pull_up',
        capabilityExerciseId: 'assisted_pull_up',
        exerciseName: 'Assisted Pull-Up (Mesin Counterweight)',
        loadType: 'bodyweight_plus_assist',
        weightKg: 25,
        reps: 8,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-apu-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'assisted_pull_up',
        capabilityExerciseId: 'assisted_pull_up',
        exerciseName: 'Assisted Pull-Up (Mesin Counterweight)',
        loadType: 'bodyweight_plus_assist',
        weightKg: 25,
        reps: 8,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    assisted_pull_up: [
      {
        id: 'po-apu-old',
        exerciseId: 'assisted_pull_up',
        exerciseName: 'Assisted Pull-Up (Mesin Counterweight)',
        capabilityExerciseId: 'assisted_pull_up',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 20,
        setsCompleted: 3,
        repsCompleted: 9,
        loadType: 'bodyweight_plus_assist',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-apu-new',
        exerciseId: 'assisted_pull_up',
        exerciseName: 'Assisted Pull-Up (Mesin Counterweight)',
        capabilityExerciseId: 'assisted_pull_up',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 15,
        setsCompleted: 3,
        repsCompleted: 10,
        loadType: 'bodyweight_plus_assist',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockAssistedPullUpUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['assisted_pull_up']?.record.weightKg === 15 &&
    effective.resistanceMap['assisted_pull_up']?.record.loadType === 'bodyweight_plus_assist' &&
    effective.resistanceMap['assisted_pull_up']?.baseline?.weightKg === 25,
  'PO <-> Registry sync preserves Assisted Pull-Up counterweight baseline (25 kg) and latest reduced assistance (15 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl') || WORKOUT_PROGRAMS[0];
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const apuCatalogItem = catalog.find((item) => item.id === 'assisted_pull_up');
assert(Boolean(apuCatalogItem), 'Progressive Overload catalog exposes assisted_pull_up');
assert(
  getExerciseImageReference({
    id: apuCatalogItem!.id,
    canonicalId: apuCatalogItem!.definition?.id,
    name: apuCatalogItem!.name,
    equipment: apuCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for assisted_pull_up resolves Assisted Pull-Up illustration'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Lat_Pulldown_Berbantuan_7b4ef31d')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Assisted Pull-Up (Mesin Counterweight) visual integration checks passed.');
