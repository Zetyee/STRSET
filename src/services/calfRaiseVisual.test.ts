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
const expectedUrl = '/assets/aistudio/Ilustrasi_Angkat_Betis_Anatomi_Fitness_f7dd18fa.png';
assert(
  STANDING_CALF_RAISE_IMAGE_URL === expectedUrl,
  `STANDING_CALF_RAISE_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Angkat_Betis_Anatomi_Fitness_f7dd18fa.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Calf Raise (Machine / Weighted) image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Calf Raise PNG asset is valid non-empty file'
);

// Ensure all 31 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 31,
  'All 31 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Calf Raise (Machine / Weighted) (`standing_calf_raise` & machine slots)
const positiveCases = [
  {
    id: 'standing_calf_raise',
    name: 'Calf Raise (Mesin / Beban)',
    equipment: 'Mesin Standing Calf Raise / Smith / Dumbbell',
  },
  { id: 'standing_calf_raise' },
  {
    id: 'sub-machine-calf-raise',
    canonicalId: 'standing_calf_raise',
    name: 'Standing Calf Raise Machine (Beban Terpandu)',
    equipment: 'Mesin Calf Raise',
  },
  {
    name: 'Standing Calf Raise Machine',
    movementPattern: 'isolation',
    equipment: 'Standing Calf Raise Machine',
  },
  {
    id: 'calf-raise',
    name: 'Calf Raise (Machine / Weighted)',
    equipment: 'machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isCalfRaiseMachineExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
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
      img.captionTitle === 'Calf Raise (Machine / Weighted)',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'calf-raise' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns calf-raise with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Bodyweight floor calf raises, Dumbbell-floor calf raises,
// Seated Isometric Calf Press, and unrelated lower-body machine exercises MUST NOT receive Standing Calf Raise Machine image
const negativeCases = [
  { id: 'cal-1-4', name: 'Standing Calf Raises di Lantai Rata', equipment: 'Lantai Rata' },
  { id: 'ul-2-3', name: 'Standing Calf Raises di Lantai Rata', equipment: 'Dumbbells / Lantai' },
  { id: 'bp-5-4', name: 'Standing Calf Raises di Lantai Rata', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'ppl-3-4', name: 'Standing Calf Raises di Lantai Rata', equipment: 'Dumbbells / Lantai Rata' },
  { id: 'sub-standing-calf-raises', canonicalId: 'standing_calf_raise', name: 'Standing Calf Raises di Lantai Rata', equipment: 'Lantai Rata' },
  { id: 'sub-standing-db-calf-raise', canonicalId: 'standing_calf_raise', name: 'Standing Dumbbell Calf Raise di Lantai', equipment: 'Dumbbells' },
  { id: 'hyp-2-4', name: 'Standing Dumbbell Calf Raises di Lantai Rata', equipment: 'Dumbbells' },
  { id: 'sub-seated-calf-press', canonicalId: 'standing_calf_raise', name: 'Seated Isometric Calf Press (Bebas Hentakan Ankle)', equipment: 'Matras / Beban Dumbbell di Paha' },
  { id: 'calf-raise-bodyweight', name: 'Standing / Seated Calf Raise (Bodyweight / Lantai)', equipment: 'Lantai Rata' },
  { id: 'leg_press', name: 'Leg Press 45°', equipment: 'Mesin Leg Press' },
  { id: 'leg_extension', name: 'Seated Leg Extension', equipment: 'Mesin Leg Extension' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Leg Curl' },
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Bodyweight' },
];

for (const tc of negativeCases) {
  assert(
    isCalfRaiseMachineExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Standing Calf Raise Machine image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'calf-raise' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach calf-raise machine image to ${tc.id || tc.name}`
  );
}

// Verify generic calf-raise-bodyweight fallback remains without imageUrl and registry has 31 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['calf-raise-bodyweight']?.imageUrl,
  'Generic calf-raise-bodyweight fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'calf-raise' && i.imageUrl === expectedUrl),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`standing_calf_raise`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['standing_calf_raise'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical standing_calf_raise');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition standing_calf_raise resolves Calf Raise (Machine / Weighted) illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'standing_calf_raise');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains standing_calf_raise');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment standing_calf_raise resolves Calf Raise (Machine / Weighted) illustration'
);

const mockCalfRaiseUser: UserProfile = {
  id: 'u-calf-visual-test',
  name: 'Calf Raise Visual Tester',
  email: 'calfraise@test.local',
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
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'cable_machine', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'standing_calf_raise',
        capabilityExerciseId: 'standing_calf_raise',
        exerciseName: 'Calf Raise (Mesin / Beban)',
        loadType: 'machine_stack',
        weightKg: 45,
        reps: 15,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-calf-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'standing_calf_raise',
        capabilityExerciseId: 'standing_calf_raise',
        exerciseName: 'Calf Raise (Mesin / Beban)',
        loadType: 'machine_stack',
        weightKg: 45,
        reps: 15,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    standing_calf_raise: [
      {
        id: 'po-calf-old',
        exerciseId: 'sub-machine-calf-raise',
        exerciseName: 'Standing Calf Raise Machine (Beban Terpandu)',
        capabilityExerciseId: 'standing_calf_raise',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 50,
        setsCompleted: 4,
        repsCompleted: 14,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-calf-new',
        exerciseId: 'standing_calf_raise',
        exerciseName: 'Calf Raise (Mesin / Beban)',
        capabilityExerciseId: 'standing_calf_raise',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 60,
        setsCompleted: 4,
        repsCompleted: 15,
        loadType: 'machine_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockCalfRaiseUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['standing_calf_raise']?.record.weightKg === 60 &&
    effective.resistanceMap['standing_calf_raise']?.baseline?.weightKg === 45,
  'PO <-> Registry sync preserves Calf Raise baseline (45 kg) and latest weight (60 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const calfCatalogItem = catalog.find((item) => item.id === 'standing_calf_raise');
assert(Boolean(calfCatalogItem), 'Progressive Overload catalog exposes standing_calf_raise');
assert(
  getExerciseImageReference({
    id: calfCatalogItem!.id,
    canonicalId: calfCatalogItem!.definition?.id,
    name: calfCatalogItem!.name,
    equipment: calfCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for standing_calf_raise resolves Calf Raise (Machine / Weighted) illustration'
);

const subMachineCalfRaise = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-machine-calf-raise');
assert(Boolean(subMachineCalfRaise), 'SUBSTITUTION_EXERCISES contains sub-machine-calf-raise for Workout Menu');
assert(
  isCalfRaiseMachineExercise(subMachineCalfRaise) &&
    getExerciseImageReference(subMachineCalfRaise)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-machine-calf-raise resolves Calf Raise illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const calfMenuExercises = adaptedExercises.filter((ex) => isCalfRaiseMachineExercise(ex));
assert(
  calfMenuExercises.length > 0,
  'Workout Menu includes Standing Calf Raise Machine in full_gym adapted PPL schedule'
);
for (const calfEx of calfMenuExercises) {
  assert(
    getExerciseImageReference(calfEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${calfEx.name}) resolves Calf Raise illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !calfMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Calf Raise illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Angkat_Betis_Anatomi_Fitness_f7dd18fa')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Calf Raise (Machine / Weighted) visual integration checks passed.');
