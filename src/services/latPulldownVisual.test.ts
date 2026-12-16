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
  LAT_PULLDOWN_IMAGE_URL,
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
  isLatPulldownExercise,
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
const expectedUrl = '/assets/aistudio/Diagram_Lat_Pulldown_dengan_Sorotan_Otot_af62d710.png';
assert(
  LAT_PULLDOWN_IMAGE_URL === expectedUrl,
  `LAT_PULLDOWN_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Diagram_Lat_Pulldown_dengan_Sorotan_Otot_af62d710.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Lat Pulldown image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Lat Pulldown PNG asset is valid non-empty file'
);

// Ensure all 36 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(LAT_PULLDOWN_IMAGE_URL),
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
  distinctUrls.size === 36,
  'All 36 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Lat Pulldown (`lat_pulldown`, `sub-lat-pulldown`, `lat-pulldown-cable`)
const positiveCases = [
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    equipment: 'Mesin Lat Pulldown Kabel',
  },
  { id: 'lat_pulldown' },
  {
    id: 'sub-lat-pulldown',
    canonicalId: 'lat_pulldown',
    name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
    equipment: 'Cable Machine / Lat Pulldown',
  },
  {
    id: 'ppl-2-1',
    name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
    equipment: 'Cable Machine / Lat Pulldown',
  },
  {
    id: 'lat-pulldown-cable',
    name: 'Lat Pulldown Cable Machine',
    equipment: 'cable',
  },
];

for (const tc of positiveCases) {
  assert(
    isLatPulldownExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isLegPressExercise(tc) === false &&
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
      img.captionTitle === 'Lat Pulldown',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'lat-pulldown-cable' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns lat-pulldown-cable with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Pull-Up, Assisted Pull-Up, Chin-Up, Inverted Row,
// Resistance Band Overhead Lat Pulldown, Straight-Arm Pulldown, Floor Lat Pull, Seated Cable Row MUST NOT receive Lat Pulldown image
const negativeCases = [
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Palang Pull-Up' },
  { id: 'sub-pull-up', name: 'Pull-Up Overhand Penuh', equipment: 'Pull-Up Bar' },
  { id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Pull-Up' },
  { id: 'sub-assisted-pullup', name: 'Resistance Band Assisted Pull-Up', equipment: 'Pull-Up Bar & Resistance Band' },
  { id: 'chin_up', name: 'Chin-Up (Underhand)', equipment: 'Pull-Up Bar' },
  { id: 'inverted_row', name: 'Inverted Row / Australian Pull-Up', equipment: 'Palang Rendah' },
  { id: 'resistance_band_lat_pulldown', name: 'Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'sub-band-lat-pulldown', name: 'Kneeling Resistance Band Overhead Lat Pulldown', equipment: 'Resistance Band' },
  { id: 'straight_arm_pulldown', name: 'Straight-Arm Cable Pulldown', equipment: 'Cable Machine' },
  { id: 'floor-lat-pull', name: 'Floor Lat Pull / Y-T-W Raise', equipment: 'Matras' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Mesin Cable Row' },
  { id: 'one_arm_dumbbell_row', name: 'One-Arm Dumbbell Row', equipment: 'Dumbbell & Bench' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
];

for (const tc of negativeCases) {
  assert(
    isLatPulldownExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Lat Pulldown image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'lat-pulldown-cable' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach lat-pulldown-cable image to ${tc.id || tc.name}`
  );
}

// Confirm Pull-Up and Assisted Pull-Up still retain their own separate illustrations
assert(
  getExerciseImageReference({ id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar' })?.imageUrl ===
    PULL_UP_IMAGE_URL,
  'Pull-Up retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Pull-Up' })?.imageUrl ===
    ASSISTED_PULL_UP_IMAGE_URL,
  'Assisted Pull-Up retains its own separate illustration'
);

// Verify generic lat-pulldown-variant fallback remains without imageUrl and registry has 36 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['lat-pulldown-variant']?.imageUrl,
  'Generic lat-pulldown-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'lat-pulldown-cable' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === PULL_UP_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'assisted-pull-up' && i.imageUrl === ASSISTED_PULL_UP_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`lat_pulldown`), Gym Assessment, Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['lat_pulldown'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical lat_pulldown');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition lat_pulldown resolves Lat Pulldown illustration'
);

const gymAssessDef = GYM_ASSESSMENT_EXERCISES.find((item) => item.id === 'lat_pulldown');
assert(Boolean(gymAssessDef), 'GYM_ASSESSMENT_EXERCISES contains lat_pulldown');
assert(
  getExerciseImageReference({
    id: gymAssessDef!.id,
    canonicalId: gymAssessDef!.id,
    name: gymAssessDef!.name,
    equipment: gymAssessDef!.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Gym Assessment lat_pulldown resolves Lat Pulldown illustration'
);

const mockLatPulldownUser: UserProfile = {
  id: 'u-lat-pulldown-visual-test',
  name: 'Lat Pulldown Visual Tester',
  email: 'latpulldown@test.local',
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
        id: 'lat_pulldown',
        capabilityExerciseId: 'lat_pulldown',
        exerciseName: 'Lat Pulldown',
        loadType: 'cable_stack',
        weightKg: 45,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-lpul-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'lat_pulldown',
        capabilityExerciseId: 'lat_pulldown',
        exerciseName: 'Lat Pulldown',
        loadType: 'cable_stack',
        weightKg: 45,
        reps: 10,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    lat_pulldown: [
      {
        id: 'po-lpul-old',
        exerciseId: 'sub-lat-pulldown',
        exerciseName: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)',
        capabilityExerciseId: 'lat_pulldown',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 50,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'cable_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-lpul-new',
        exerciseId: 'lat_pulldown',
        exerciseName: 'Lat Pulldown',
        capabilityExerciseId: 'lat_pulldown',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 55,
        setsCompleted: 4,
        repsCompleted: 10,
        loadType: 'cable_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockLatPulldownUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['lat_pulldown']?.record.weightKg === 55 &&
    effective.resistanceMap['lat_pulldown']?.baseline?.weightKg === 45,
  'PO <-> Registry sync preserves Lat Pulldown baseline (45 kg) and latest weight (55 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const latPulldownCatalogItem = catalog.find((item) => item.id === 'lat_pulldown');
assert(Boolean(latPulldownCatalogItem), 'Progressive Overload catalog exposes lat_pulldown');
assert(
  getExerciseImageReference({
    id: latPulldownCatalogItem!.id,
    canonicalId: latPulldownCatalogItem!.definition?.id,
    name: latPulldownCatalogItem!.name,
    equipment: latPulldownCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for lat_pulldown resolves Lat Pulldown illustration'
);

const subLatPulldown = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-lat-pulldown');
assert(Boolean(subLatPulldown), 'SUBSTITUTION_EXERCISES contains sub-lat-pulldown for Workout Menu');
assert(
  isLatPulldownExercise(subLatPulldown) &&
    getExerciseImageReference(subLatPulldown)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-lat-pulldown resolves Lat Pulldown illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const latPulldownMenuExercises = adaptedExercises.filter((ex) => isLatPulldownExercise(ex));
assert(
  latPulldownMenuExercises.length > 0,
  'Workout Menu includes Lat Pulldown in full_gym adapted PPL schedule'
);
for (const lpEx of latPulldownMenuExercises) {
  assert(
    getExerciseImageReference(lpEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${lpEx.name}) resolves Lat Pulldown illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !latPulldownMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Lat Pulldown illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Diagram_Lat_Pulldown_dengan_Sorotan_Otot_af62d710')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Lat Pulldown visual integration checks passed.');
