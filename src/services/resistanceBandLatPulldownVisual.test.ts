import fs from 'fs';
import path from 'path';
import {
  ASSISTED_PULL_UP_IMAGE_URL,
  BARBELL_BACK_SQUAT_IMAGE_URL,
  BARBELL_BENCH_PRESS_IMAGE_URL,
  BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
  BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
  BARBELL_RDL_IMAGE_URL,
  BARBELL_ROW_IMAGE_URL,
  BODYWEIGHT_SQUAT_IMAGE_URL,
  CABLE_BICEPS_CURL_IMAGE_URL,
  CABLE_CHEST_FLY_IMAGE_URL,
  CABLE_LATERAL_RAISE_IMAGE_URL,
  CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
  CHEST_SUPPORTED_ROW_IMAGE_URL,
  DUMBBELL_BICEPS_CURL_IMAGE_URL,
  DUMBBELL_CHEST_FLY_IMAGE_URL,
  DUMBBELL_CHEST_PRESS_IMAGE_URL,
  DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
  DUMBBELL_LATERAL_RAISE_IMAGE_URL,
  DUMBBELL_PULLOVER_IMAGE_URL,
  DUMBBELL_RDL_IMAGE_URL,
  DUMBBELL_REAR_DELT_FLY_IMAGE_URL,
  DUMBBELL_SHOULDER_PRESS_IMAGE_URL,
  DUMBBELL_SUMO_DEADLIFT_IMAGE_URL,
  EXERCISE_VISUAL_REGISTRY,
  FOREARM_PLANK_IMAGE_URL,
  FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL,
  GLUTE_BRIDGE_IMAGE_URL,
  HAMMER_CURL_IMAGE_URL,
  INCLINE_BENCH_PRESS_IMAGE_URL,
  INVERTED_ROW_IMAGE_URL,
  LAT_PULLDOWN_IMAGE_URL,
  LEG_EXTENSION_IMAGE_URL,
  LEG_PRESS_IMAGE_URL,
  MACHINE_CHEST_PRESS_IMAGE_URL,
  MACHINE_PREACHER_CURL_IMAGE_URL,
  MACHINE_SHOULDER_PRESS_IMAGE_URL,
  ONE_ARM_DUMBBELL_ROW_IMAGE_URL,
  OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
  OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL,
  PARALLEL_BAR_DIPS_IMAGE_URL,
  PEC_DECK_FLY_IMAGE_URL,
  PIKE_PUSH_UP_IMAGE_URL,
  PULL_UP_IMAGE_URL,
  PUSH_UP_IMAGE_URL,
  RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL,
  REVERSE_PEC_DECK_IMAGE_URL,
  SEATED_CABLE_ROW_IMAGE_URL,
  SEATED_LEG_CURL_IMAGE_URL,
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
  SMITH_MACHINE_SQUAT_IMAGE_URL,
  STANDING_CALF_RAISE_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBackSquatExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBarbellEzBicepsCurlExercise,
  isBarbellRomanianDeadliftExercise,
  isBarbellRowExercise,
  isBodyweightSquatExercise,
  isCableBicepsCurlExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
  isCableTricepsPushdownExercise,
  isCalfRaiseMachineExercise,
  isChestSupportedRowExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestFlyExercise,
  isDumbbellChestPressExercise,
  isDumbbellGobletSquatExercise,
  isDumbbellLateralRaiseExercise,
  isDumbbellPulloverExercise,
  isDumbbellRearDeltFlyExercise,
  isDumbbellRomanianDeadliftExercise,
  isDumbbellShoulderPressExercise,
  isDumbbellSumoDeadliftExercise,
  isForearmPlankExercise,
  isForwardBodyweightLungeExercise,
  isGluteBridgeExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isInvertedRowExercise,
  isLatPulldownExercise,
  isLegExtensionExercise,
  isLegPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOneArmDumbbellRowExercise,
  isOverheadCableTricepsExtensionExercise,
  isOverheadDumbbellTricepsExtensionExercise,
  isParallelBarDipsExercise,
  isPecDeckFlyExercise,
  isPikePushUpExercise,
  isPullUpExercise,
  isPushUpExercise,
  isResistanceBandLatPulldownExercise,
  isReversePecDeckExercise,
  isSeatedCableRowExercise,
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
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { SUBSTITUTION_EXERCISES } from './programEngine';
import { UserProfile } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();

// 1. Verify latest uploaded PNG asset exists on disk and constant URL matches
const expectedUrl =
  '/assets/aistudio/Ilustrasi_Lat_Pulldown_dengan_Resistance_Band__1__ee07c0a0.png';
assert(
  RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL === expectedUrl,
  `RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL matches latest attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Lat_Pulldown_dengan_Resistance_Band__1__ee07c0a0.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Seated Resistance Band Lat Pulldown image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Seated Resistance Band Lat Pulldown PNG asset is valid non-empty file'
);

// Ensure all 51 exercise image URLs are strictly distinct
const distinctUrls = new Set([
  String(RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL),
  String(DUMBBELL_SUMO_DEADLIFT_IMAGE_URL),
  String(DUMBBELL_PULLOVER_IMAGE_URL),
  String(DUMBBELL_REAR_DELT_FLY_IMAGE_URL),
  String(OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL),
  String(DUMBBELL_RDL_IMAGE_URL),
  String(DUMBBELL_GOBLET_SQUAT_IMAGE_URL),
  String(DUMBBELL_CHEST_FLY_IMAGE_URL),
  String(BARBELL_BACK_SQUAT_IMAGE_URL),
  String(CHEST_SUPPORTED_ROW_IMAGE_URL),
  String(SEATED_CABLE_ROW_IMAGE_URL),
  String(BARBELL_ROW_IMAGE_URL),
  String(CABLE_BICEPS_CURL_IMAGE_URL),
  String(BARBELL_EZ_BICEPS_CURL_IMAGE_URL),
  String(LEG_EXTENSION_IMAGE_URL),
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
assert(distinctUrls.size === 51, 'All 51 exercises use distinct image URLs');

// 2. Strict positive identification for Seated Resistance Band Lat Pulldown
const positiveCases = [
  {
    id: 'resistance_band_lat_pulldown',
    name: 'Resistance Band Overhead Lat Pulldown',
    equipment: 'Resistance Band',
  },
  {
    id: 'resistance_band_lat_pulldown',
    name: 'Seated Resistance Band Lat Pulldown',
    equipment: 'Resistance Band',
  },
  {
    id: 'sub-band-lat-pulldown',
    canonicalId: 'resistance_band_lat_pulldown',
    name: 'Kneeling Resistance Band Overhead Lat Pulldown',
    equipment: 'Resistance Band',
  },
  {
    name: 'Resistance Band Lat Pulldown',
    equipment: 'Resistance Band',
  },
  {
    name: 'Seated Resistance Band Lat Pulldown',
    equipment: 'Karet Latihan',
  },
];

for (const tc of positiveCases) {
  assert(
    isResistanceBandLatPulldownExercise(tc),
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img !== null && img.imageUrl === expectedUrl,
    `getExerciseImageReference returns Resistance Band Lat Pulldown asset for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'resistance-band-lat-pulldown' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns resistance-band-lat-pulldown with imageUrl for ${tc.id || tc.name}`
  );
  // Ensure NO cross-contamination into any other dedicated exercise matcher
  assert(!isLatPulldownExercise(tc), `Must NOT match Cable Lat Pulldown for ${tc.name}`);
  assert(!isPullUpExercise(tc), `Must NOT match Pull-Up for ${tc.name}`);
  assert(!isAssistedPullUpExercise(tc), `Must NOT match Assisted Pull-Up for ${tc.name}`);
  assert(!isSeatedCableRowExercise(tc), `Must NOT match Seated Cable Row for ${tc.name}`);
  assert(!isChestSupportedRowExercise(tc), `Must NOT match Chest-Supported Row for ${tc.name}`);
  assert(!isBarbellRowExercise(tc), `Must NOT match Barbell Row for ${tc.name}`);
  assert(!isOneArmDumbbellRowExercise(tc), `Must NOT match One-Arm DB Row for ${tc.name}`);
  assert(!isInvertedRowExercise(tc), `Must NOT match Inverted Row for ${tc.name}`);
  assert(!isDumbbellPulloverExercise(tc), `Must NOT match Dumbbell Pullover for ${tc.name}`);
  assert(!isMachineShoulderPressExercise(tc), `Must NOT match Machine Shoulder Press for ${tc.name}`);
  assert(!isDumbbellShoulderPressExercise(tc), `Must NOT match DB Shoulder Press for ${tc.name}`);
  assert(!isCableTricepsPushdownExercise(tc), `Must NOT match Cable Triceps Pushdown for ${tc.name}`);
  assert(!isOverheadCableTricepsExtensionExercise(tc), `Must NOT match Overhead Cable Triceps Ext for ${tc.name}`);
  assert(!isOverheadDumbbellTricepsExtensionExercise(tc), `Must NOT match Overhead DB Triceps Ext for ${tc.name}`);
  assert(!isDumbbellChestPressExercise(tc), `Must NOT match DB Chest Press for ${tc.name}`);
  assert(!isBarbellBenchPressExercise(tc), `Must NOT match BB Bench Press for ${tc.name}`);
  assert(!isPecDeckFlyExercise(tc), `Must NOT match Pec Deck for ${tc.name}`);
  assert(!isMachineChestPressExercise(tc), `Must NOT match Machine Chest Press for ${tc.name}`);
  assert(!isInclineBenchPressExercise(tc), `Must NOT match Incline Bench Press for ${tc.name}`);
  assert(!isCableChestFlyExercise(tc), `Must NOT match Cable Chest Fly for ${tc.name}`);
  assert(!isDumbbellChestFlyExercise(tc), `Must NOT match DB Chest Fly for ${tc.name}`);
  assert(!isPushUpExercise(tc), `Must NOT match Push-Up for ${tc.name}`);
  assert(!isDumbbellLateralRaiseExercise(tc), `Must NOT match DB Lateral Raise for ${tc.name}`);
  assert(!isCableLateralRaiseExercise(tc), `Must NOT match Cable Lateral Raise for ${tc.name}`);
  assert(!isDumbbellRearDeltFlyExercise(tc), `Must NOT match DB Rear Delt Fly for ${tc.name}`);
  assert(!isReversePecDeckExercise(tc), `Must NOT match Reverse Pec Deck for ${tc.name}`);
  assert(!isBodyweightSquatExercise(tc), `Must NOT match Bodyweight Squat for ${tc.name}`);
  assert(!isBarbellBackSquatExercise(tc), `Must NOT match Barbell Back Squat for ${tc.name}`);
  assert(!isSmithMachineSquatExercise(tc), `Must NOT match Smith Machine Squat for ${tc.name}`);
  assert(!isDumbbellGobletSquatExercise(tc), `Must NOT match DB Goblet Squat for ${tc.name}`);
  assert(!isForearmPlankExercise(tc), `Must NOT match Forearm Plank for ${tc.name}`);
  assert(!isDumbbellBicepsCurlExercise(tc), `Must NOT match DB Biceps Curl for ${tc.name}`);
  assert(!isHammerCurlExercise(tc), `Must NOT match Hammer Curl for ${tc.name}`);
  assert(!isMachinePreacherCurlExercise(tc), `Must NOT match Machine Preacher Curl for ${tc.name}`);
  assert(!isBarbellEzBicepsCurlExercise(tc), `Must NOT match Barbell Biceps Curl for ${tc.name}`);
  assert(!isCableBicepsCurlExercise(tc), `Must NOT match Cable Biceps Curl for ${tc.name}`);
  assert(!isPikePushUpExercise(tc), `Must NOT match Pike Push-Up for ${tc.name}`);
  assert(!isGluteBridgeExercise(tc), `Must NOT match Glute Bridge for ${tc.name}`);
  assert(!isParallelBarDipsExercise(tc), `Must NOT match Parallel Bar Dips for ${tc.name}`);
  assert(!isForwardBodyweightLungeExercise(tc), `Must NOT match Forward Lunge for ${tc.name}`);
  assert(!isBarbellConventionalDeadliftExercise(tc), `Must NOT match BB Deadlift for ${tc.name}`);
  assert(!isBarbellRomanianDeadliftExercise(tc), `Must NOT match Barbell RDL for ${tc.name}`);
  assert(!isDumbbellRomanianDeadliftExercise(tc), `Must NOT match DB RDL for ${tc.name}`);
  assert(!isDumbbellSumoDeadliftExercise(tc), `Must NOT match DB Sumo Deadlift for ${tc.name}`);
  assert(!isSingleLegRdlExercise(tc), `Must NOT match Single-Leg RDL for ${tc.name}`);
  assert(!isSkullCrusherExercise(tc), `Must NOT match Skull Crusher for ${tc.name}`);
  assert(!isCalfRaiseMachineExercise(tc), `Must NOT match Calf Raise for ${tc.name}`);
  assert(!isSeatedLegCurlExercise(tc), `Must NOT match Seated Leg Curl for ${tc.name}`);
  assert(!isLegPressExercise(tc), `Must NOT match Leg Press for ${tc.name}`);
  assert(!isLegExtensionExercise(tc), `Must NOT match Leg Extension for ${tc.name}`);
}

// 3. Strict negative identification: Lat Pulldown Machine, Pull-Up, Seated Cable Row,
// Resistance Band Shoulder Press, Resistance Band Row, Assisted Pull-Up, Inverted Row, and Pullovers
// MUST NOT receive Seated Resistance Band Lat Pulldown image
const negativeCases = [
  { id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Cable Machine' },
  { id: 'sub-lat-pulldown', name: 'Lat Pulldown Cable Machine (Rentang Penuh & Kontrol Negatif)', equipment: 'Cable Machine / Lat Pulldown' },
  { id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar' },
  { id: 'sub-pullup-clean', name: 'Pull-Up Bersih di Palang (Overhand Grip)', equipment: 'Palang Tarik (Pull-up Bar)' },
  { id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Chin/Dip' },
  { id: 'sub-assisted-pullup', name: 'Assisted Pull-Up dengan Resistance Band di Palang', equipment: 'Palang Tarik & Resistance Band' },
  { id: 'chin_up', name: 'Chin-Up', equipment: 'Palang Tarik' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Mesin Cable Row' },
  { id: 'sub-cable-seated-row', name: 'Seated Cable Row (Tarik Horizontal)', equipment: 'Cable Machine' },
  { id: 'resistance_band_row', name: 'Seated Resistance Band Row', equipment: 'Resistance Band' },
  { id: 'sub-band-row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band' },
  { id: 'band_shoulder_press', name: 'Resistance Band Shoulder Press', equipment: 'Resistance Band' },
  { id: 'resistance_band_shoulder_press', name: 'Seated Resistance Band Overhead Press', equipment: 'Resistance Band' },
  { id: 'inverted_row', name: 'Inverted Row / Australian Pull-Up', equipment: 'Palang Rendah' },
  { id: 'dumbbell_pullover', name: 'Dumbbell Pullover', equipment: 'Dumbbell' },
  { id: 'straight_arm_pulldown', name: 'Straight-Arm Cable Pulldown', equipment: 'Cable Machine' },
  { id: 'floor-lat-pull', name: 'Floor Lat Pull / Y-T-W Raise', equipment: 'Matras' },
  { id: 'sub-band-overhead-tricep-ext', name: 'Overhead Resistance Band Triceps Extension', equipment: 'Resistance Band' },
];

for (const tc of negativeCases) {
  assert(
    isResistanceBandLatPulldownExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Resistance Band Lat Pulldown image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'resistance-band-lat-pulldown' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach resistance-band-lat-pulldown image to ${tc.id || tc.name}`
  );
}

// Confirm Lat Pulldown Machine, Pull-Up, Seated Cable Row, and Assisted Pull-Up retain their own illustrations
assert(
  getExerciseImageReference({ id: 'lat_pulldown', name: 'Lat Pulldown', equipment: 'Cable Machine' })?.imageUrl ===
    LAT_PULLDOWN_IMAGE_URL,
  'Lat Pulldown Machine retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'pull_up', name: 'Pull-Up', equipment: 'Pull-Up Bar' })?.imageUrl ===
    PULL_UP_IMAGE_URL,
  'Pull-Up retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' })?.imageUrl ===
    SEATED_CABLE_ROW_IMAGE_URL,
  'Seated Cable Row retains its own separate illustration'
);
assert(
  getExerciseImageReference({ id: 'assisted_pull_up', name: 'Assisted Pull-Up (Mesin Counterweight)', equipment: 'Mesin Assisted Pull-Up' })?.imageUrl ===
    ASSISTED_PULL_UP_IMAGE_URL,
  'Assisted Pull-Up retains its own separate illustration'
);

// Verify generic lat-pulldown-variant fallback remains without imageUrl and registry has 51 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['lat-pulldown-variant']?.imageUrl,
  'Generic lat-pulldown-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'resistance-band-lat-pulldown' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'lat-pulldown-cable' && i.imageUrl === LAT_PULLDOWN_IMAGE_URL) &&
    entriesWithImage.some((i) => i.id === 'pull-up-standard' && i.imageUrl === PULL_UP_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`resistance_band_lat_pulldown`), Progressive Overload Catalog, PO sync, and Workout Menu substitution (`sub-band-lat-pulldown`) without altering calculations
const capDef = CAPABILITY_BY_ID['resistance_band_lat_pulldown'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical resistance_band_lat_pulldown');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition resistance_band_lat_pulldown resolves Resistance Band Lat Pulldown illustration'
);

const mockBandPulldownUser: UserProfile = {
  id: 'u-band-lat-pulldown-visual-test',
  name: 'Band Lat Pulldown Visual Tester',
  email: 'bandpulldown@test.local',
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
    equipment: 'resistance_bands',
    hasResistanceBands: true,
    hasDumbbells: false,
    hasBarbell: false,
    hasBench: false,
    hasPullUpBarAccess: false,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    specificEquipment: ['resistance_bands', 'mat'],
  },
  latestFitnessAssessment: {
    id: 'assess-rblp-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'resistance_band_lat_pulldown',
        name: 'Resistance Band Overhead Lat Pulldown',
        category: 'upper_body',
        status: 'completed',
        reps: 12,
        sets: 3,
        movementVariation: 'Kneeling Band Overhead Pulldown',
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    resistance_band_lat_pulldown: [
      {
        id: 'po-rblp-old',
        exerciseId: 'sub-band-lat-pulldown',
        exerciseName: 'Kneeling Resistance Band Overhead Lat Pulldown',
        capabilityExerciseId: 'resistance_band_lat_pulldown',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 14,
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-rblp-new',
        exerciseId: 'resistance_band_lat_pulldown',
        exerciseName: 'Resistance Band Overhead Lat Pulldown',
        capabilityExerciseId: 'resistance_band_lat_pulldown',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 0,
        setsCompleted: 3,
        repsCompleted: 16,
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockBandPulldownUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.bodyweightMap['resistance_band_lat_pulldown']?.record.reps === 16 &&
    effective.bodyweightMap['resistance_band_lat_pulldown']?.baseline?.reps === 12,
  'PO <-> Registry sync preserves Resistance Band Lat Pulldown baseline (12 reps) and latest capability (16 reps)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const rblpCatalogItem = catalog.find((item) => item.id === 'resistance_band_lat_pulldown');
assert(Boolean(rblpCatalogItem), 'Progressive Overload catalog exposes resistance_band_lat_pulldown');
assert(
  getExerciseImageReference({
    id: rblpCatalogItem!.id,
    canonicalId: rblpCatalogItem!.definition?.id,
    name: rblpCatalogItem!.name,
    equipment: rblpCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for resistance_band_lat_pulldown resolves Resistance Band Lat Pulldown illustration'
);

const subBandLatPulldown = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-band-lat-pulldown');
assert(
  Boolean(subBandLatPulldown),
  'SUBSTITUTION_EXERCISES contains sub-band-lat-pulldown for Workout Menu'
);
assert(
  isResistanceBandLatPulldownExercise(subBandLatPulldown) &&
    getExerciseImageReference(subBandLatPulldown)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-band-lat-pulldown resolves Resistance Band Lat Pulldown illustration via shared registry'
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Lat_Pulldown_dengan_Resistance_Band__1__ee07c0a0')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Seated Resistance Band Lat Pulldown visual integration checks passed.');
