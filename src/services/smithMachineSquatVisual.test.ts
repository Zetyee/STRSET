import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_LATERAL_RAISE_IMAGE_URL,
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
  REVERSE_PEC_DECK_IMAGE_URL,
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
  SMITH_MACHINE_SQUAT_IMAGE_URL,
  STANDING_CALF_RAISE_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
  isCableTricepsPushdownExercise,
  isCalfRaiseMachineExercise,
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
  isReversePecDeckExercise,
  isSingleLegRdlExercise,
  isSkullCrusherExercise,
  isSmithMachineSquatExercise,
} from '../data/exerciseVisualRegistry';
import {
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Squat_Smith_Machine_Anatomi_80075c83.png';
assert(
  SMITH_MACHINE_SQUAT_IMAGE_URL === expectedUrl,
  `SMITH_MACHINE_SQUAT_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Squat_Smith_Machine_Anatomi_80075c83.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Smith Machine Squat image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Smith Machine Squat PNG asset is valid non-empty file'
);

// Ensure all 32 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(SMITH_MACHINE_SQUAT_IMAGE_URL),
  String(STANDING_CALF_RAISE_IMAGE_URL),
  String(REVERSE_PEC_DECK_IMAGE_URL),
  String(CABLE_LATERAL_RAISE_IMAGE_URL),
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
  distinctUrls.size === 32,
  'All 32 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Smith Machine Squat (`smith_machine_squat` & substitutions)
const positiveCases = [
  {
    id: 'smith_machine_squat',
    name: 'Smith Machine Squat',
    equipment: 'Smith Machine',
  },
  { id: 'smith_machine_squat' },
  {
    id: 'sub-smith-squat',
    canonicalId: 'smith_machine_squat',
    name: 'Smith Machine Squat (Kontrol Kuadrisep Terpandu)',
    equipment: 'Smith Machine',
  },
  {
    id: 'smith-machine-squat',
    name: 'Smith Machine Parallel Squat',
    equipment: 'Smith Machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isSmithMachineSquatExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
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
      isCableChestFlyExercise(tc) === false &&
      isPecDeckFlyExercise(tc) === false &&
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
      img.captionTitle === 'Smith Machine Squat',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'smith-machine-squat' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns smith-machine-squat with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Bodyweight Squat, Barbell Back Squat, Goblet Squat, Split/Bulgarian/Pistol/Sumo Squat,
// Leg Press, Leg Extension, Inverted Row on Smith, Smith Calf Raise, and Smith Press variations MUST NOT receive Smith Machine Squat image
const negativeCases = [
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Lantai Rata' },
  { id: 'squat-bodyweight', name: 'Bodyweight Squat Terkontrol', equipment: 'Bodyweight' },
  { id: 'barbell_squat', name: 'Barbell Back Squat', equipment: 'Barbell & Squat Rack' },
  { id: 'sub-barbell-back-squat', name: 'Barbell Back Squat', equipment: 'Barbell' },
  { id: 'goblet_squat', name: 'Dumbbell Goblet Squat', equipment: 'Dumbbells' },
  { id: 'kettlebell_goblet_squat', name: 'Kettlebell Goblet Squat', equipment: 'Kettlebell' },
  { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', equipment: 'Dumbbells & Bench' },
  { id: 'pistol_squat', name: 'Pistol Squat', equipment: 'Bodyweight' },
  { id: 'sumo_squat', name: 'Sumo Squat', equipment: 'Dumbbells' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Mesin Leg Press' },
  { id: 'leg_extension', name: 'Seated Leg Extension', equipment: 'Mesin Leg Extension' },
  { id: 'inverted_row', name: 'Inverted Row (Australian Pull-Up)', equipment: 'Palang Rendah / Smith Machine / Meja Kokoh' },
  { id: 'standing_calf_raise', name: 'Calf Raise (Mesin / Beban)', equipment: 'Mesin Standing Calf Raise / Smith / Dumbbell' },
  { id: 'incline_bench_press', name: 'Incline Smith Machine Press', equipment: 'Smith Machine' },
  { id: 'squat-variant', name: 'Variasi Squat (Goblet / Barbell Back Squat / Smith / Single-Leg)', equipment: 'bodyweight' },
];

for (const tc of negativeCases) {
  assert(
    isSmithMachineSquatExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Smith Machine Squat image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'smith-machine-squat' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach smith-machine-squat image to ${tc.id || tc.name}`
  );
}

// Verify generic squat-variant fallback remains without imageUrl and registry has 32 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['squat-variant']?.imageUrl,
  'Generic squat-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'smith-machine-squat' && i.imageUrl === expectedUrl),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`smith_machine_squat`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['smith_machine_squat'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical smith_machine_squat');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition smith_machine_squat resolves Smith Machine Squat illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'smith_machine_squat');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains smith_machine_squat');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment smith_machine_squat resolves Smith Machine Squat illustration'
);

const mockSmithSquatUser: UserProfile = {
  id: 'u-smith-squat-visual-test',
  name: 'Smith Machine Squat Visual Tester',
  email: 'smithsquat@test.local',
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
    hasDumbbells: true,
    hasBench: true,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'cable_machine', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'smith_machine_squat',
        capabilityExerciseId: 'smith_machine_squat',
        exerciseName: 'Smith Machine Squat',
        loadType: 'machine_stack',
        weightKg: 60,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-smith-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'smith_machine_squat',
        capabilityExerciseId: 'smith_machine_squat',
        exerciseName: 'Smith Machine Squat',
        loadType: 'machine_stack',
        weightKg: 60,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    smith_machine_squat: [
      {
        id: 'po-smith-old',
        exerciseId: 'sub-smith-squat',
        exerciseName: 'Smith Machine Squat (Kontrol Kuadrisep Terpandu)',
        capabilityExerciseId: 'smith_machine_squat',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 70,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-smith-new',
        exerciseId: 'smith_machine_squat',
        exerciseName: 'Smith Machine Squat',
        capabilityExerciseId: 'smith_machine_squat',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 80,
        setsCompleted: 4,
        repsCompleted: 12,
        loadType: 'machine_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockSmithSquatUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['smith_machine_squat']?.record.weightKg === 80 &&
    effective.resistanceMap['smith_machine_squat']?.baseline?.weightKg === 60,
  'PO <-> Registry sync preserves Smith Machine Squat baseline (60 kg) and latest weight (80 kg)'
);

const ulProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_upper_lower')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, ulProgram);
const smithCatalogItem = catalog.find((item) => item.id === 'smith_machine_squat');
assert(Boolean(smithCatalogItem), 'Progressive Overload catalog exposes smith_machine_squat');
assert(
  getExerciseImageReference({
    id: smithCatalogItem!.id,
    canonicalId: smithCatalogItem!.definition?.id,
    name: smithCatalogItem!.name,
    equipment: smithCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for smith_machine_squat resolves Smith Machine Squat illustration'
);

const subSmithSquat = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-smith-squat');
assert(Boolean(subSmithSquat), 'SUBSTITUTION_EXERCISES contains sub-smith-squat for Workout Menu');
assert(
  isSmithMachineSquatExercise(subSmithSquat) &&
    getExerciseImageReference(subSmithSquat)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-smith-squat resolves Smith Machine Squat illustration via shared registry'
);

const adaptedUl = adaptProgramToUser(ulProgram, syncedUser);
const adaptedExercises = adaptedUl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const smithMenuExercises = adaptedExercises.filter((ex) => isSmithMachineSquatExercise(ex));
assert(
  smithMenuExercises.length > 0,
  'Workout Menu includes Smith Machine Squat in full_gym adapted Upper/Lower schedule'
);
for (const smithEx of smithMenuExercises) {
  assert(
    getExerciseImageReference(smithEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${smithEx.name}) resolves Smith Machine Squat illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !smithMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Smith Machine Squat illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Squat_Smith_Machine_Anatomi_80075c83')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Smith Machine Squat visual integration checks passed.');
