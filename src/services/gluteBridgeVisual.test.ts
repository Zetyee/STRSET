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
import { adaptProgramToUser } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Glute_Bridge_eb01f602.png';
assert(
  GLUTE_BRIDGE_IMAGE_URL === expectedUrl,
  `GLUTE_BRIDGE_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Glute_Bridge_eb01f602.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Glute Bridge image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Glute Bridge PNG asset is valid non-empty file'
);

// Ensure all 20 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(GLUTE_BRIDGE_IMAGE_URL),
  String(PARALLEL_BAR_DIPS_IMAGE_URL),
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

// 2. Positive identification strictly for standard two-leg Glute Bridge
const positiveCases = [
  { id: 'glute_bridge', name: 'Glute Bridge', equipment: 'Tanpa Alat (Matras)' },
  { id: 'glute_bridge' },
  { id: 'glute-bridge', name: 'Glute Bridge di Lantai' },
  { id: 'sub-glute-bridge', name: 'Floor Glute Bridge (Ramah Sendi Lutut & Ankle)', equipment: 'Matras' },
  { id: 'sub-glute-bridge-hinge', name: 'Floor Glute Bridge (Aman untuk Punggung Bawah)', equipment: 'Matras' },
  { id: 'ex-5-3', name: 'Glute Bridge di Matras (Penguatan Bokong & Pinggul)', equipment: 'Matras / Lantai' },
  { id: 'ul-5-3', name: 'Glute Bridge dengan Tahanan 3 Detik di Puncak', equipment: 'Matras' },
];

for (const tc of positiveCases) {
  assert(
    isGluteBridgeExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isParallelBarDipsExercise(tc) === false &&
      isPikePushUpExercise(tc) === false &&
      isPushUpExercise(tc) === false &&
      isBodyweightSquatExercise(tc) === false &&
      isForearmPlankExercise(tc) === false &&
      isMachinePreacherCurlExercise(tc) === false &&
      isHammerCurlExercise(tc) === false &&
      isDumbbellBicepsCurlExercise(tc) === false &&
      isOverheadCableTricepsExtensionExercise(tc) === false &&
      isCableTricepsPushdownExercise(tc) === false &&
      isMachineShoulderPressExercise(tc) === false &&
      isPullUpExercise(tc) === false &&
      isDumbbellLateralRaiseExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
      isMachineChestPressExercise(tc) === false &&
      isInclineBenchPressExercise(tc) === false &&
      isBarbellBenchPressExercise(tc) === false &&
      isDumbbellChestPressExercise(tc) === false,
    `Must not match other exercises for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null &&
      img.imageUrl === expectedUrl &&
      img.captionTitle === 'Glute Bridge',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'glute-bridge' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns glute-bridge with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Single-Leg Glute Bridge, Barbell Hip Thrust,
// Single-Leg RDL, Clamshells, Warmup Primer MUST NOT receive Glute Bridge image
const negativeCases = [
  { id: 'cal-5-3', name: 'Single Leg Glute Bridge di Lantai', equipment: 'Matras' },
  { id: 'ppl-6-2', name: 'Single Leg Romanian Deadlift / Glute Bridge di Matras', equipment: 'Matras / Lantai Rata' },
  { id: 'warmup-glute-bridge-activation', name: 'Isometric Glute Bridge Primer (Aktivasi Bokong)', equipment: 'Matras' },
  { id: 'barbell_hip_thrust', name: 'Barbell Hip Thrust', equipment: 'Barbell & Bench' },
  { id: 'dumbbell_glute_bridge', name: 'Dumbbell Glute Bridge', equipment: 'Dumbbell' },
  { id: 'bodyweight_rdl_hinge', name: 'Single-Leg RDL & Bodyweight Hip Hinge', equipment: 'Tanpa Alat' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Tanpa Alat' },
  { id: 'plank', name: 'Plank (Core Endurance)', equipment: 'Matras' },
];

for (const tc of negativeCases) {
  assert(
    isGluteBridgeExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Glute Bridge image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach Glute Bridge imageUrl to ${tc.id || tc.name}`
  );
}

// Verify registry image entries count & exact mapping
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'glute-bridge' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'parallel-bar-dips' && i.imageUrl === PARALLEL_BAR_DIPS_IMAGE_URL),
  'All 20 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`glute_bridge`), Progressive Overload Catalog, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['glute_bridge'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical glute_bridge');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition glute_bridge resolves Glute Bridge illustration'
);

const mockGluteUser: UserProfile = {
  id: 'u-glute-visual-test',
  name: 'Glute Bridge Visual Tester',
  email: 'glute@test.local',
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
    id: 'assess-gb-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'glute_bridge',
        name: 'Glute Bridge',
        category: 'lower_body',
        status: 'completed',
        reps: 15,
        sets: 3,
        movementVariation: 'Standard Two-Leg Glute Bridge',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    glute_bridge: [
      {
        id: 'po-gb-old',
        exerciseId: 'ex-5-3',
        exerciseName: 'Glute Bridge di Matras (Penguatan Bokong & Pinggul)',
        capabilityExerciseId: 'glute_bridge',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 18,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-gb-new',
        exerciseId: 'glute_bridge',
        exerciseName: 'Glute Bridge',
        capabilityExerciseId: 'glute_bridge',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 20,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockGluteUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['glute_bridge']?.record.reps === 20 &&
    effective.bodyweightMap['glute_bridge']?.baseline?.reps === 15,
  'PO <-> Registry sync preserves Glute Bridge baseline (15 reps) and current capability (20 reps)'
);

const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, beginnerProgram);
const gbCatalogItem = catalog.find((item) => item.id === 'glute_bridge');
assert(Boolean(gbCatalogItem), 'Progressive Overload catalog exposes glute_bridge');
assert(
  getExerciseImageReference({
    id: gbCatalogItem!.id,
    canonicalId: gbCatalogItem!.definition?.id,
    name: gbCatalogItem!.name,
    equipment: gbCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for glute_bridge resolves Glute Bridge illustration'
);

const adaptedBeginner = adaptProgramToUser(beginnerProgram, syncedUser);
const adaptedExercises = adaptedBeginner.adaptedProgram.schedule.flatMap((d) => d.exercises);
const gbWorkoutMenuExercises = adaptedExercises.filter((ex) => isGluteBridgeExercise(ex));
assert(
  gbWorkoutMenuExercises.length > 0,
  'Workout Menu includes Glute Bridge in beginner_foundation schedule'
);
for (const gbEx of gbWorkoutMenuExercises) {
  assert(
    getExerciseImageReference(gbEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${gbEx.name}) resolves Glute Bridge illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !gbWorkoutMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Glute Bridge illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Glute_Bridge_eb01f602')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Glute Bridge visual integration checks passed.');
