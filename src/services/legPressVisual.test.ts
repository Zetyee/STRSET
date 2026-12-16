import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BARBELL_RDL_IMAGE_URL,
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
  LEG_PRESS_IMAGE_URL,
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
  SEATED_LEG_CURL_IMAGE_URL,
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
  SMITH_MACHINE_SQUAT_IMAGE_URL,
  STANDING_CALF_RAISE_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBarbellRomanianDeadliftExercise,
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
  isLegPressExercise,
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
  isSeatedLegCurlExercise,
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
const expectedUrl = '/assets/aistudio/Ilustrasi_Anatomi_Leg_Press_Dua_Posisi_400944fc.png';
assert(
  LEG_PRESS_IMAGE_URL === expectedUrl,
  `LEG_PRESS_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Anatomi_Leg_Press_Dua_Posisi_400944fc.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Leg Press image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Leg Press PNG asset is valid non-empty file'
);

// Ensure all 35 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(LEG_PRESS_IMAGE_URL),
  String(SEATED_LEG_CURL_IMAGE_URL),
  String(BARBELL_RDL_IMAGE_URL),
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
  distinctUrls.size === 35,
  'All 35 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Leg Press (`leg_press`, `sub-leg-press`, `leg-press`)
const positiveCases = [
  {
    id: 'leg_press',
    name: 'Leg Press',
    equipment: 'Mesin Leg Press 45°',
  },
  { id: 'leg_press' },
  {
    id: 'sub-leg-press',
    canonicalId: 'leg_press',
    name: 'Leg Press Machine (Kekuatan Beban Berat Ramah Pinggang)',
    equipment: 'Mesin Leg Press 45°',
  },
  {
    id: 'ppl-3-1',
    name: 'Leg Press 45° Mesin (Quadriceps & Glute Overload Terpandu)',
    equipment: 'Mesin Leg Press 45°',
  },
  {
    id: 'leg-press',
    name: 'Leg Press 45° / Squat Mesin',
    equipment: 'machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isLegPressExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isSeatedLegCurlExercise(tc) === false &&
      isBarbellRomanianDeadliftExercise(tc) === false &&
      isBarbellConventionalDeadliftExercise(tc) === false &&
      isSingleLegRdlExercise(tc) === false &&
      isSmithMachineSquatExercise(tc) === false &&
      isCalfRaiseMachineExercise(tc) === false &&
      isReversePecDeckExercise(tc) === false &&
      isCableLateralRaiseExercise(tc) === false &&
      isSkullCrusherExercise(tc) === false &&
      isAssistedPullUpExercise(tc) === false &&
      isDumbbellShoulderPressExercise(tc) === false &&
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
      img.captionTitle === 'Leg Press',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'leg-press' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns leg-press with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Smith Machine Squat, Calf Press on Leg Press, Hack Squat,
// Barbell/Goblet/Bodyweight Squat, Leg Extension, Seated Leg Curl, and Upper-Body Presses MUST NOT receive Leg Press image
const negativeCases = [
  { id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' },
  { id: 'sub-smith-squat', name: 'Smith Machine Squat (Kontrol Kuadrisep Terpandu)', equipment: 'Smith Machine' },
  { id: 'sub-seated-calf-press', name: 'Seated Calf Press on Leg Press Machine', equipment: 'Mesin Leg Press' },
  { id: 'standing_calf_raise', name: 'Standing Calf Raise Machine', equipment: 'Mesin Standing Calf Raise' },
  { id: 'hack_squat', name: 'Hack Squat Machine', equipment: 'Gym Machine' },
  { id: 'barbell_back_squat', name: 'Barbell Back Squat', equipment: 'Barbell' },
  { id: 'bodyweight_squat', name: 'Bodyweight Squat', equipment: 'Tanpa Alat' },
  { id: 'leg_extension', name: 'Seated Leg Extension Machine', equipment: 'Mesin Leg Extension' },
  { id: 'seated_leg_curl', name: 'Seated Leg Curl', equipment: 'Mesin Seated Leg Curl' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Gym Machine' },
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Gym Machine' },
];

for (const tc of negativeCases) {
  assert(
    isLegPressExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Leg Press image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'leg-press' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach leg-press image to ${tc.id || tc.name}`
  );
}

// Confirm Smith Machine Squat still retains its own separate illustration
assert(
  getExerciseImageReference({ id: 'smith_machine_squat', name: 'Smith Machine Squat', equipment: 'Smith Machine' })?.imageUrl ===
    SMITH_MACHINE_SQUAT_IMAGE_URL,
  'Smith Machine Squat retains its own separate illustration'
);

// Verify generic leg-press-variant fallback remains without imageUrl and registry has 35 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['leg-press-variant']?.imageUrl,
  'Generic leg-press-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'leg-press' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'smith-machine-squat' && i.imageUrl === SMITH_MACHINE_SQUAT_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`leg_press`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['leg_press'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical leg_press');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition leg_press resolves Leg Press illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'leg_press');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains leg_press');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment leg_press resolves Leg Press illustration'
);

const mockLegPressUser: UserProfile = {
  id: 'u-leg-press-visual-test',
  name: 'Leg Press Visual Tester',
  email: 'legpress@test.local',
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
    hasBarbell: true,
    hasBench: true,
    daysPerWeek: 5,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['gym_machine', 'cable_machine', 'barbell', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'leg_press',
        capabilityExerciseId: 'leg_press',
        exerciseName: 'Leg Press',
        loadType: 'machine_stack',
        weightKg: 100,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-lp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'leg_press',
        capabilityExerciseId: 'leg_press',
        exerciseName: 'Leg Press',
        loadType: 'machine_stack',
        weightKg: 100,
        reps: 12,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    leg_press: [
      {
        id: 'po-lp-old',
        exerciseId: 'sub-leg-press',
        exerciseName: 'Leg Press Machine (Kekuatan Beban Berat Ramah Pinggang)',
        capabilityExerciseId: 'leg_press',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 120,
        setsCompleted: 4,
        repsCompleted: 12,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-lp-new',
        exerciseId: 'leg_press',
        exerciseName: 'Leg Press',
        capabilityExerciseId: 'leg_press',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 140,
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

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockLegPressUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['leg_press']?.record.weightKg === 140 &&
    effective.resistanceMap['leg_press']?.baseline?.weightKg === 100,
  'PO <-> Registry sync preserves Leg Press baseline (100 kg) and latest weight (140 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const legPressCatalogItem = catalog.find((item) => item.id === 'leg_press');
assert(Boolean(legPressCatalogItem), 'Progressive Overload catalog exposes leg_press');
assert(
  getExerciseImageReference({
    id: legPressCatalogItem!.id,
    canonicalId: legPressCatalogItem!.definition?.id,
    name: legPressCatalogItem!.name,
    equipment: legPressCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for leg_press resolves Leg Press illustration'
);

const subLegPress = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-leg-press');
assert(Boolean(subLegPress), 'SUBSTITUTION_EXERCISES contains sub-leg-press for Workout Menu');
assert(
  isLegPressExercise(subLegPress) &&
    getExerciseImageReference(subLegPress)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-leg-press resolves Leg Press illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const legPressMenuExercises = adaptedExercises.filter((ex) => isLegPressExercise(ex));
assert(
  legPressMenuExercises.length > 0,
  'Workout Menu includes Leg Press in full_gym adapted PPL schedule'
);
for (const legPressEx of legPressMenuExercises) {
  assert(
    getExerciseImageReference(legPressEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${legPressEx.name}) resolves Leg Press illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !legPressMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Leg Press illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Anatomi_Leg_Press_Dua_Posisi_400944fc')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Leg Press visual integration checks passed.');
