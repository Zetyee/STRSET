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
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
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
  isSingleLegRdlExercise,
  isSkullCrusherExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { SUBSTITUTION_EXERCISES, adaptProgramToUser } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify attached PNG asset exists on disk and single constant URL matches
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Latihan_Pinggul_Monokrom_5407723c.png';
assert(
  SINGLE_LEG_RDL_IMAGE_URL === expectedUrl,
  `SINGLE_LEG_RDL_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Latihan_Pinggul_Monokrom_5407723c.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Single-Leg RDL image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Single-Leg RDL PNG asset is valid non-empty file'
);

// Ensure all 28 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(SINGLE_LEG_RDL_IMAGE_URL),
  String(SKULL_CRUSHER_IMAGE_URL),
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
  distinctUrls.size === 28,
  'All 28 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Single-Leg Romanian Deadlift (Single-Leg RDL)
const positiveCases = [
  {
    id: 'bodyweight_rdl_hinge',
    name: 'Single-Leg RDL & Bodyweight Hip Hinge',
    equipment: 'Tanpa Alat (Lantai / Matras)',
  },
  { id: 'bodyweight_rdl_hinge' },
  {
    id: 'cal-3-4',
    name: 'Single-Leg Romanian Deadlift (Hip Hinge & Hamstring Keseimbangan)',
    equipment: 'Lantai Rata / Matras',
  },
  {
    id: 'sub-single-leg-rdl',
    canonicalId: 'bodyweight_rdl_hinge',
    name: 'Single-Leg Romanian Deadlift (Keseimbangan & Hamstring Bodyweight)',
    equipment: 'Lantai Rata / Matras',
  },
  {
    id: 'single_leg_rdl',
    name: 'Single-Leg Romanian Deadlift',
    equipment: 'Tanpa Alat',
  },
  {
    id: 'custom-single-leg-rdl',
    name: 'Single-Leg RDL Bodyweight',
    equipment: 'Matras',
  },
];

for (const tc of positiveCases) {
  assert(
    isSingleLegRdlExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isSkullCrusherExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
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
      img.captionTitle === 'Single-Leg Romanian Deadlift (Single-Leg RDL)',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'single-leg-rdl' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns single-leg-rdl with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Conventional Deadlift, Barbell/Dumbbell Romanian Deadlift,
// standalone Bodyweight Hip Hinge / Bodyweight RDL (`ex-1-3`), Good Morning, Glute Bridge hybrids,
// Sumo Deadlift, Kettlebell Swing, Sliding Leg Curl MUST NOT receive Single-Leg RDL image
const negativeCases = [
  { id: 'barbell_conventional_deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-deadlift', name: 'Barbell Conventional Deadlift', equipment: 'Barbell' },
  { id: 'romanian_deadlift', name: 'Romanian Deadlift (Barbell)', equipment: 'Barbell Olympic' },
  { id: 'sub-barbell-rdl', name: 'Barbell Romanian Deadlift (RDL Beban Terkontrol)', equipment: 'Barbell' },
  { id: 'dumbbell_romanian_deadlift', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'sub-db-rdl-floor', name: 'Dumbbell Romanian Deadlift (RDL)', equipment: 'Dumbbells' },
  { id: 'ex-1-3', name: 'Bodyweight Romanian Deadlift (Hip Hinge Terkontrol)', equipment: 'Lantai Rata / Matras' },
  { id: 'ex-1-3', canonicalId: 'bodyweight_rdl_hinge', name: 'Bodyweight Romanian Deadlift (Hip Hinge Terkontrol)', equipment: 'Lantai Rata / Matras' },
  { id: 'custom-bw-hip-hinge', name: 'Bodyweight Hip Hinge', equipment: 'Tanpa Alat' },
  { id: 'sub-bodyweight-good-morning', name: 'Standing Good Morning (Engsel Pinggul Mandiri)', equipment: 'Bodyweight' },
  { id: 'fb-split-3-1', name: 'Dumbbell Romanian Deadlift (RDL) / Single-Leg RDL', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'ppl-6-2', name: 'Single Leg Romanian Deadlift / Glute Bridge di Matras', equipment: 'Matras / Lantai Rata' },
  { id: 'dumbbell_sumo_deadlift', name: 'Dumbbell Sumo Deadlift', equipment: 'Dumbbells' },
  { id: 'kettlebell_swing', name: 'Kettlebell Swing', equipment: 'Kettlebell' },
  { id: 'glute_bridge', name: 'Glute Bridge', equipment: 'Matras' },
  { id: 'sliding_hamstring_curl', name: 'Sliding Floor Hamstring Curl', equipment: 'Matras' },
  { id: 'deadlift-rdl', name: 'Romanian Deadlift (Hinge Beban / Dumbbell RDL)', equipment: 'Dumbbells' },
];

for (const tc of negativeCases) {
  assert(
    isSingleLegRdlExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Single-Leg RDL image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'single-leg-rdl' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach single-leg-rdl image to ${tc.id || tc.name}`
  );
}

// Verify generic deadlift-rdl fallback remains without imageUrl and registry has 28 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['deadlift-rdl']?.imageUrl,
  'Generic deadlift-rdl fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'single-leg-rdl' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'barbell-conventional-deadlift' && i.imageUrl === BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL),
  'All 28 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`bodyweight_rdl_hinge`), Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['bodyweight_rdl_hinge'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical bodyweight_rdl_hinge');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition bodyweight_rdl_hinge resolves Single-Leg RDL illustration'
);

const mockSingleLegRdlUser: UserProfile = {
  id: 'u-single-leg-rdl-visual-test',
  name: 'Single-Leg RDL Visual Tester',
  email: 'singlelegrdl@test.local',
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
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
  },
  latestFitnessAssessment: {
    id: 'assess-slrdl-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'bodyweight_rdl_hinge',
        name: 'Single-Leg RDL & Bodyweight Hip Hinge',
        category: 'lower_body',
        status: 'completed',
        reps: 8,
        sets: 3,
        movementVariation: 'Single-Leg Romanian Deadlift (Bodyweight)',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    bodyweight_rdl_hinge: [
      {
        id: 'po-slrdl-old',
        exerciseId: 'cal-3-4',
        exerciseName: 'Single-Leg Romanian Deadlift (Hip Hinge & Hamstring Keseimbangan)',
        capabilityExerciseId: 'bodyweight_rdl_hinge',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 10,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-slrdl-new',
        exerciseId: 'sub-single-leg-rdl',
        exerciseName: 'Single-Leg Romanian Deadlift (Keseimbangan & Hamstring Bodyweight)',
        capabilityExerciseId: 'bodyweight_rdl_hinge',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 12,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSingleLegRdlUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['bodyweight_rdl_hinge']?.record.reps === 12 &&
    effective.bodyweightMap['bodyweight_rdl_hinge']?.baseline?.reps === 8,
  'PO <-> Registry sync preserves Single-Leg RDL baseline (8 reps) and latest capability (12 reps)'
);

const calisthenicsProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'home_calisthenics')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, calisthenicsProgram);
const slrdlCatalogItem = catalog.find((item) => item.id === 'bodyweight_rdl_hinge');
assert(Boolean(slrdlCatalogItem), 'Progressive Overload catalog exposes bodyweight_rdl_hinge');
assert(
  getExerciseImageReference({
    id: slrdlCatalogItem!.id,
    canonicalId: slrdlCatalogItem!.definition?.id,
    name: slrdlCatalogItem!.name,
    equipment: slrdlCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for bodyweight_rdl_hinge resolves Single-Leg RDL illustration'
);

const subSingleLegRdl = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-single-leg-rdl');
assert(Boolean(subSingleLegRdl), 'SUBSTITUTION_EXERCISES contains sub-single-leg-rdl for Workout Menu');
assert(
  isSingleLegRdlExercise(subSingleLegRdl) &&
    getExerciseImageReference(subSingleLegRdl)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-single-leg-rdl resolves Single-Leg RDL illustration via shared registry'
);

const adaptedCalisthenics = adaptProgramToUser(calisthenicsProgram, syncedUser);
const adaptedCalExercises = adaptedCalisthenics.adaptedProgram.schedule.flatMap((d) => d.exercises);
const singleLegRdlMenuExercises = adaptedCalExercises.filter((ex) => isSingleLegRdlExercise(ex));
assert(
  singleLegRdlMenuExercises.length > 0,
  'Workout Menu includes Single-Leg RDL in home_calisthenics schedule'
);
for (const slEx of singleLegRdlMenuExercises) {
  assert(
    getExerciseImageReference(slEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${slEx.name}) resolves Single-Leg RDL illustration via shared registry`
  );
}
for (const otherEx of adaptedCalExercises.filter((ex) => !singleLegRdlMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Single-Leg RDL illustration`
  );
}

// Verify beginner_foundation ex-1-3 (Bodyweight Romanian Deadlift) never receives Single-Leg RDL illustration
const beginnerProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;
const adaptedBeginner = adaptProgramToUser(beginnerProgram, syncedUser);
const beginnerExercises = adaptedBeginner.adaptedProgram.schedule.flatMap((d) => d.exercises);
for (const ex of beginnerExercises) {
  const img = getExerciseImageReference(ex);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Beginner foundation exercise (${ex.id}: ${ex.name}) does not receive Single-Leg RDL illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Latihan_Pinggul_Monokrom_5407723c')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Single-Leg Romanian Deadlift (Single-Leg RDL) visual integration checks passed.');
