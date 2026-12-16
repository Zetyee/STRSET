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
  SINGLE_LEG_RDL_IMAGE_URL,
  SKULL_CRUSHER_IMAGE_URL,
  getExerciseImageReference,
  getExerciseVisual,
  isAssistedPullUpExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBodyweightSquatExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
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
const expectedUrl = '/assets/aistudio/Angkat_Samping_Kabel_dengan_Sorotan_Bahu_38b4e222.png';
assert(
  CABLE_LATERAL_RAISE_IMAGE_URL === expectedUrl,
  `CABLE_LATERAL_RAISE_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Angkat_Samping_Kabel_dengan_Sorotan_Bahu_38b4e222.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Cable Lateral Raise image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Cable Lateral Raise PNG asset is valid non-empty file'
);

// Ensure all 29 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 29,
  'All 29 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Cable Lateral Raise (ID `cable_lateral_raise` & substitutions)
const positiveCases = [
  {
    id: 'cable_lateral_raise',
    name: 'Cable Lateral Raise',
    equipment: 'Mesin Kabel Pulley Rendah',
  },
  { id: 'cable_lateral_raise' },
  {
    id: 'sub-cable-lateral-raise',
    canonicalId: 'cable_lateral_raise',
    name: 'Cable Lateral Raise (Kabel Setinggi Paha)',
    equipment: 'Cable Machine',
  },
  {
    id: 'custom-cable-lat',
    name: 'Single-Arm Cable Lateral Raise',
    equipment: 'Cable Machine',
  },
];

for (const tc of positiveCases) {
  assert(
    isCableLateralRaiseExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isDumbbellLateralRaiseExercise(tc) === false &&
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
      isPecDeckFlyExercise(tc) === false &&
      isCableChestFlyExercise(tc) === false &&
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
      img.captionTitle === 'Cable Lateral Raise',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'cable-lateral-raise' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns cable-lateral-raise with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Dumbbell Lateral Raise, Band Lateral Raise,
// Cable Rear Delt Reverse Fly, Cable Chest Fly, Shoulder Press variations MUST NOT receive Cable Lateral Raise image
const negativeCases = [
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Sepasang Dumbbell' },
  { id: 'sub-db-lateral-raises', name: 'Dumbbell Lateral Raises Terkontrol', equipment: 'Dumbbells' },
  { id: 'ppl-1-3', name: 'Dumbbell Lateral Raises (Bahu Samping)', equipment: 'Dumbbells Ringan' },
  { id: 'band_lateral_raise', name: 'Band Lateral Raises', equipment: 'Resistance Band' },
  { id: 'lateral-raise-variant', name: 'Cable / Resistance Band Lateral Raise', equipment: 'Resistance Band' },
  { id: 'sub-cable-rear-delt-fly', name: 'Cable Rear Delt Reverse Fly (Bahu Belakang)', equipment: 'Cable Machine' },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck / Rear Delt Fly', equipment: 'Mesin' },
  { id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'cable_triceps_pushdown', name: 'Cable Triceps Pushdown', equipment: 'Cable Machine' },
  { id: 'overhead_cable_triceps_extension', name: 'Overhead Cable Triceps Extension', equipment: 'Cable Machine' },
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', equipment: 'Dumbbells' },
  { id: 'machine_shoulder_press', name: 'Machine Shoulder Press', equipment: 'Mesin Gym' },
];

for (const tc of negativeCases) {
  assert(
    isCableLateralRaiseExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Cable Lateral Raise image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'cable-lateral-raise' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach cable-lateral-raise image to ${tc.id || tc.name}`
  );
}

// Verify generic lateral-raise-variant fallback remains without imageUrl and registry has 29 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['lateral-raise-variant']?.imageUrl,
  'Generic lateral-raise-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'cable-lateral-raise' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'lateral-raise-db' && i.imageUrl === DUMBBELL_LATERAL_RAISE_IMAGE_URL),
  'All 29 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`cable_lateral_raise`), Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['cable_lateral_raise'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical cable_lateral_raise');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition cable_lateral_raise resolves Cable Lateral Raise illustration'
);

const mockCableLatUser: UserProfile = {
  id: 'u-cable-lat-visual-test',
  name: 'Cable Lateral Raise Visual Tester',
  email: 'cablelat@test.local',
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
    specificEquipment: ['cable_machine', 'gym_machine', 'dumbbells', 'bench'],
    dumbbellRecords: [
      {
        id: 'cable_lateral_raise',
        capabilityExerciseId: 'cable_lateral_raise',
        exerciseName: 'Cable Lateral Raise',
        loadType: 'cable_stack',
        weightKg: 7.5,
        reps: 14,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-clr-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'cable_lateral_raise',
        capabilityExerciseId: 'cable_lateral_raise',
        exerciseName: 'Cable Lateral Raise',
        loadType: 'cable_stack',
        weightKg: 7.5,
        reps: 14,
        sets: 4,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    cable_lateral_raise: [
      {
        id: 'po-clr-old',
        exerciseId: 'sub-cable-lateral-raise',
        exerciseName: 'Cable Lateral Raise (Kabel Setinggi Paha)',
        capabilityExerciseId: 'cable_lateral_raise',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 10,
        setsCompleted: 4,
        repsCompleted: 14,
        loadType: 'cable_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-clr-new',
        exerciseId: 'cable_lateral_raise',
        exerciseName: 'Cable Lateral Raise',
        capabilityExerciseId: 'cable_lateral_raise',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 12.5,
        setsCompleted: 4,
        repsCompleted: 15,
        loadType: 'cable_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockCableLatUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['cable_lateral_raise']?.record.weightKg === 12.5 &&
    effective.resistanceMap['cable_lateral_raise']?.baseline?.weightKg === 7.5,
  'PO <-> Registry sync preserves Cable Lateral Raise baseline (7.5 kg) and latest weight (12.5 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const clrCatalogItem = catalog.find((item) => item.id === 'cable_lateral_raise');
assert(Boolean(clrCatalogItem), 'Progressive Overload catalog exposes cable_lateral_raise');
assert(
  getExerciseImageReference({
    id: clrCatalogItem!.id,
    canonicalId: clrCatalogItem!.definition?.id,
    name: clrCatalogItem!.name,
    equipment: clrCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for cable_lateral_raise resolves Cable Lateral Raise illustration'
);

const subCableLateralRaise = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-cable-lateral-raise');
assert(Boolean(subCableLateralRaise), 'SUBSTITUTION_EXERCISES contains sub-cable-lateral-raise for Workout Menu');
assert(
  isCableLateralRaiseExercise(subCableLateralRaise) &&
    getExerciseImageReference(subCableLateralRaise)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-cable-lateral-raise resolves Cable Lateral Raise illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const cableLatMenuExercises = adaptedExercises.filter((ex) => isCableLateralRaiseExercise(ex));
assert(
  cableLatMenuExercises.length > 0,
  'Workout Menu includes Cable Lateral Raise in full_gym adapted PPL schedule'
);
for (const clrEx of cableLatMenuExercises) {
  assert(
    getExerciseImageReference(clrEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${clrEx.name}) resolves Cable Lateral Raise illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !cableLatMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Cable Lateral Raise illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Angkat_Samping_Kabel_dengan_Sorotan_Bahu_38b4e222')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Cable Lateral Raise visual integration checks passed.');
