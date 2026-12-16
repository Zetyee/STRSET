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
const expectedUrl = '/assets/aistudio/Diagram_Anatomi_Inverted_Row_Dua_Posisi_a27a725f.png';
assert(
  INVERTED_ROW_IMAGE_URL === expectedUrl,
  `INVERTED_ROW_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Diagram_Anatomi_Inverted_Row_Dua_Posisi_a27a725f.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Inverted Row image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Inverted Row PNG asset is valid non-empty file'
);

// Ensure all 22 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 22,
  'All 22 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Inverted Row / Australian Pull-Up
const positiveCases = [
  {
    id: 'inverted_row',
    name: 'Inverted Row (Australian Pull-Up)',
    equipment: 'Palang Rendah / Smith Machine / Meja Kokoh',
  },
  { id: 'inverted_row' },
  {
    id: 'sub-inverted-row-horizontal',
    canonicalId: 'inverted_row',
    name: 'Inverted Horizontal Bodyweight Row (Kusen / Palang Rendah)',
    equipment: 'Tumpuan Rendah / Kusen Pintu Kokoh',
  },
  {
    id: 'cal-3-2',
    name: 'Inverted Horizontal Bodyweight Row (atau Doorway Row)',
    equipment: 'Palang Rendah / Kusen Pintu / Tumpuan Kokoh',
  },
  { id: 'australian_pull_up', name: 'Australian Pull-Up', equipment: 'Low Bar' },
  { id: 'sub-deficit-elevated-row', canonicalId: 'inverted_row', name: 'Feet-Elevated Inverted Row', equipment: 'Palang Rendah' },
];

for (const tc of positiveCases) {
  assert(
    isInvertedRowExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Inverted Row / Australian Pull-Up',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'inverted-row' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns inverted-row with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Pull-Up, Assisted Pull-Up, Chin-Up, Lat Pulldown,
// Doorway Row, Dumbbell/Barbell/Cable/Resistance-Band Rows MUST NOT receive Inverted Row image
const negativeCases = [
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar / Palang Tarik' },
  { id: 'sub-pullup-clean', canonicalId: 'pull_up', name: 'Pull-Up Bersih di Palang Tarik (Pronated Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Chin/Dip' },
  { id: 'sub-assisted-pullup', canonicalId: 'pull_up', name: 'Assisted Pull-Up dengan Resistance Band di Palang', equipment: 'Palang Tarik & Resistance Band' },
  { id: 'chin_up', name: 'Chin-Up', equipment: 'Palang Tarik' },
  { id: 'sub-chinup-clean', canonicalId: 'pull_up', name: 'Chin-Up di Palang (Underhand Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Mesin Lat Pulldown Kabel' },
  { id: 'sub-lat-pulldown', name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)', equipment: 'Cable Machine / Lat Pulldown' },
  { id: 'resistance_band_lat_pulldown', name: 'Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'sub-doorway-row', canonicalId: 'inverted_row', name: 'Doorway Bodyweight Row & Scapular Squeeze', equipment: 'Kusen Pintu Kokoh' },
  { id: 'one_arm_dumbbell_row', name: 'One-Arm Dumbbell Row', equipment: 'Dumbbells' },
  { id: 'barbell_row', name: 'Barbell Bent-Over Row', equipment: 'Barbell' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' },
  { id: 'resistance_band_row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band' },
  { id: 'fb-split-1-3', name: 'Dumbbell Bent-Over Row Mandiri / Inverted Row', equipment: 'Dumbbells / Kusen Pintu' },
  { id: 'ul-4-1', name: 'Pull-Up di Palang / Inverted Row Kaki Terangkat', equipment: 'Palang Tarik / Kusen / Dumbbells' },
  { id: 'ppl-6-1', name: 'Heavy Dumbbell Row Mandiri / Inverted Row Defisit', equipment: 'Dumbbells / Kusen' },
];

for (const tc of negativeCases) {
  assert(
    isInvertedRowExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Inverted Row image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'inverted-row' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach inverted-row image to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping, keeping bent-row-db & pull-up-standard intact
assert(
  !EXERCISE_VISUAL_REGISTRY['bent-row-db']?.imageUrl,
  'bent-row-db remains without dedicated imageUrl'
);
assert(
  EXERCISE_VISUAL_REGISTRY['pull-up-standard']?.imageUrl === PULL_UP_IMAGE_URL,
  'pull-up-standard retains its own dedicated Pull-Up imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'inverted-row' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'bodyweight-forward-lunge' && i.imageUrl === FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL),
  'All 22 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`inverted_row`), Progressive Overload Catalog & PO sync without altering calculations
const capDef = CAPABILITY_BY_ID['inverted_row'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical inverted_row');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition inverted_row resolves Inverted Row illustration'
);

const mockInvertedRowUser: UserProfile = {
  id: 'u-inverted-row-visual-test',
  name: 'Inverted Row Visual Tester',
  email: 'inverted-row@test.local',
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
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-ir-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'inverted_row',
        name: 'Inverted Row (Australian Pull-Up)',
        category: 'upper_body',
        status: 'completed',
        reps: 10,
        sets: 3,
        movementVariation: 'Straight-Leg Inverted Row (Kaki Lurus)',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    inverted_row: [
      {
        id: 'po-ir-old',
        exerciseId: 'inverted_row',
        exerciseName: 'Inverted Row (Australian Pull-Up)',
        capabilityExerciseId: 'inverted_row',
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
        id: 'po-ir-new',
        exerciseId: 'inverted_row',
        exerciseName: 'Inverted Row',
        capabilityExerciseId: 'inverted_row',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 14,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockInvertedRowUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['inverted_row']?.record.reps === 14 &&
    effective.bodyweightMap['inverted_row']?.baseline?.reps === 10,
  'PO <-> Registry sync preserves Inverted Row baseline (10 reps) and latest capability (14 reps)'
);

const calisthenicsProgram =
  WORKOUT_PROGRAMS.find((p) => p.id === 'calisthenics_strength') || WORKOUT_PROGRAMS[0];
const catalog = getProgressiveOverloadCatalog(syncedUser, calisthenicsProgram);
const irCatalogItem = catalog.find((item) => item.id === 'inverted_row');
assert(Boolean(irCatalogItem), 'Progressive Overload catalog exposes inverted_row');
assert(
  getExerciseImageReference({
    id: irCatalogItem!.id,
    canonicalId: irCatalogItem!.definition?.id,
    name: irCatalogItem!.name,
    equipment: irCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for inverted_row resolves Inverted Row illustration'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Diagram_Anatomi_Inverted_Row_Dua_Posisi_a27a725f')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Inverted Row / Australian Pull-Up visual integration checks passed.');
