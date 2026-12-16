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
const expectedUrl = '/assets/aistudio/Ilustrasi_Fly_Bahu_Belakang_Duduk_443c332a.png';
assert(
  REVERSE_PEC_DECK_IMAGE_URL === expectedUrl,
  `REVERSE_PEC_DECK_IMAGE_URL matches attached asset (${expectedUrl})`
);

const assetDiskPath = path.join(
  rootDir,
  'public',
  'assets',
  'aistudio',
  'Ilustrasi_Fly_Bahu_Belakang_Duduk_443c332a.png'
);
assert(
  fs.existsSync(assetDiskPath),
  'Attached Reverse Pec Deck image exists in public/assets/aistudio'
);
assert(
  fs.statSync(assetDiskPath).size > 10000,
  'Attached Reverse Pec Deck PNG asset is valid non-empty file'
);

// Ensure all 30 exercise image URLs are strictly distinct
const distinctUrls = new Set([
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
  distinctUrls.size === 30,
  'All 30 exercises use distinct image URLs'
);

// 2. Positive identification strictly for Reverse Pec Deck / Machine Rear Delt Fly (ID `reverse_pec_deck` & substitutions)
const positiveCases = [
  {
    id: 'reverse_pec_deck',
    name: 'Reverse Pec Deck / Machine Rear Delt Fly',
    equipment: 'Mesin Reverse Pec Deck / Cable',
  },
  { id: 'reverse_pec_deck' },
  {
    id: 'sub-reverse-pec-deck',
    canonicalId: 'reverse_pec_deck',
    name: 'Reverse Pec Deck / Machine Rear Delt Fly',
    equipment: 'Mesin Reverse Pec Deck',
  },
  {
    id: 'machine_rear_delt_fly',
    name: 'Machine Rear Delt Fly',
    equipment: 'Mesin Gym',
  },
  {
    id: 'custom-rpd',
    name: 'Seated Reverse Pec Deck Fly',
    equipment: 'Mesin Gym',
  },
];

for (const tc of positiveCases) {
  assert(
    isReversePecDeckExercise(tc) === true,
    `Positive match failed for ${JSON.stringify(tc)}`
  );
  assert(
    isPecDeckFlyExercise(tc) === false &&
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
      img.captionTitle === 'Reverse Pec Deck / Machine Rear Delt Fly',
    `Image reference resolved cleanly for ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id === 'reverse-pec-deck' && visual.imageUrl === expectedUrl,
    `getExerciseVisual returns reverse-pec-deck with imageUrl for ${tc.id || tc.name}`
  );
}

// 3. Strict negative identification: Pec Deck / Machine Chest Fly, Dumbbell Rear Delt Fly,
// Cable Rear Delt Reverse Fly, Cable Chest Fly, Dumbbell Floor Fly, Face Pull, Lateral Raise
// MUST NOT receive Reverse Pec Deck image
const negativeCases = [
  { id: 'pec_deck_fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'sub-pec-deck-fly', name: 'Pec Deck / Machine Chest Fly', equipment: 'Mesin Pec Deck / Fly' },
  { id: 'dumbbell_rear_delt_fly', name: 'Dumbbell Rear Delt Fly', equipment: 'Dumbbells' },
  { id: 'sub-db-rear-delt-fly', name: 'Dumbbell Bent-Over Rear Delt Fly Mandiri', equipment: 'Dumbbells' },
  { id: 'sub-cable-rear-delt-fly', name: 'Cable Rear Delt Reverse Fly (Bahu Belakang)', equipment: 'Cable Machine' },
  { id: 'cable_rear_delt_fly', name: 'Cable Rear Delt Fly', equipment: 'Cable Machine' },
  { id: 'cable_chest_fly', name: 'Standing Cable Chest Fly', equipment: 'Cable Machine' },
  { id: 'dumbbell_floor_fly', name: 'Dumbbell Floor Fly', equipment: 'Dumbbells & Matras' },
  { id: 'machine_chest_press', name: 'Machine Chest Press', equipment: 'Mesin Chest Press' },
  { id: 'cable_lateral_raise', name: 'Cable Lateral Raise', equipment: 'Cable Machine' },
  { id: 'dumbbell_lateral_raise', name: 'Dumbbell Lateral Raise', equipment: 'Dumbbells' },
  { id: 'face_pull', name: 'Cable Face Pull', equipment: 'Cable Machine' },
  { id: 'seated_cable_row', name: 'Seated Cable Row', equipment: 'Cable Machine' },
  { id: 'rear-delt-fly-variant', name: 'Rear Delt Fly (Dumbbell / Cable)', equipment: 'Cable Machine' },
];

for (const tc of negativeCases) {
  assert(
    isReversePecDeckExercise(tc) === false,
    `Negative exclusion failed (falsely matched) for ${JSON.stringify(tc)}`
  );
  const img = getExerciseImageReference(tc);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `Must NEVER attach Reverse Pec Deck image to ${tc.id || tc.name}`
  );
  const visual = getExerciseVisual(tc);
  assert(
    visual.id !== 'reverse-pec-deck' && visual.imageUrl !== expectedUrl,
    `getExerciseVisual does not attach reverse-pec-deck image to ${tc.id || tc.name}`
  );
}

// Verify generic rear-delt-fly-variant fallback remains without imageUrl and registry has 30 image entries
assert(
  !EXERCISE_VISUAL_REGISTRY['rear-delt-fly-variant']?.imageUrl,
  'Generic rear-delt-fly-variant fallback entry remains clean without imageUrl'
);
const entriesWithImage = Object.values(EXERCISE_VISUAL_REGISTRY).filter((item) => Boolean(item.imageUrl));
assert(
  entriesWithImage.length === 51 &&
    entriesWithImage.some((i) => i.id === 'reverse-pec-deck' && i.imageUrl === expectedUrl) &&
    entriesWithImage.some((i) => i.id === 'pec-deck-fly' && i.imageUrl === PEC_DECK_FLY_IMAGE_URL),
  'All 51 exercises carry their own distinct dedicated imageUrl in EXERCISE_VISUAL_REGISTRY'
);

// 4. Verify Capability Registry (`reverse_pec_deck`), Progressive Overload Catalog, PO sync, and Workout Menu integration without altering calculations
const capDef = CAPABILITY_BY_ID['reverse_pec_deck'];
assert(Boolean(capDef), 'CAPABILITY_BY_ID contains canonical reverse_pec_deck');
assert(
  getExerciseImageReference({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  })?.imageUrl === expectedUrl,
  'Capability definition reverse_pec_deck resolves Reverse Pec Deck illustration'
);

const mockReversePecDeckUser: UserProfile = {
  id: 'u-rpd-visual-test',
  name: 'Reverse Pec Deck Visual Tester',
  email: 'reversepecdeck@test.local',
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
        id: 'reverse_pec_deck',
        capabilityExerciseId: 'reverse_pec_deck',
        exerciseName: 'Reverse Pec Deck / Machine Rear Delt Fly',
        loadType: 'machine_stack',
        weightKg: 25,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  latestFitnessAssessment: {
    id: 'assess-rpd-1',
    date: '2026-04-01',
    entryType: 'manual_entry',
    tests: [],
    dumbbellRecords: [
      {
        id: 'reverse_pec_deck',
        capabilityExerciseId: 'reverse_pec_deck',
        exerciseName: 'Reverse Pec Deck / Machine Rear Delt Fly',
        loadType: 'machine_stack',
        weightKg: 25,
        reps: 12,
        sets: 3,
        measuredDate: '2026-04-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    reverse_pec_deck: [
      {
        id: 'po-rpd-old',
        exerciseId: 'sub-reverse-pec-deck',
        exerciseName: 'Reverse Pec Deck / Machine Rear Delt Fly',
        capabilityExerciseId: 'reverse_pec_deck',
        date: '2026-04-05',
        recordedAt: '2026-04-05T10:00:00.000Z',
        weightKg: 30,
        setsCompleted: 3,
        repsCompleted: 14,
        loadType: 'machine_stack',
        rirObserved: 2,
        formQuality: 'good',
        isValidated: true,
      },
      {
        id: 'po-rpd-new',
        exerciseId: 'reverse_pec_deck',
        exerciseName: 'Reverse Pec Deck / Machine Rear Delt Fly',
        capabilityExerciseId: 'reverse_pec_deck',
        date: '2026-04-12',
        recordedAt: '2026-04-12T10:00:00.000Z',
        weightKg: 35,
        setsCompleted: 3,
        repsCompleted: 15,
        loadType: 'machine_stack',
        rirObserved: 1,
        formQuality: 'good',
        isValidated: true,
      },
    ],
  },
};

const syncedUser = syncCapabilitiesFromPerformanceLogs(mockReversePecDeckUser);
const effective = getEffectiveCapabilities(syncedUser);
assert(
  effective.resistanceMap['reverse_pec_deck']?.record.weightKg === 35 &&
    effective.resistanceMap['reverse_pec_deck']?.baseline?.weightKg === 25,
  'PO <-> Registry sync preserves Reverse Pec Deck baseline (25 kg) and latest weight (35 kg)'
);

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const catalog = getProgressiveOverloadCatalog(syncedUser, pplProgram);
const rpdCatalogItem = catalog.find((item) => item.id === 'reverse_pec_deck');
assert(Boolean(rpdCatalogItem), 'Progressive Overload catalog exposes reverse_pec_deck');
assert(
  getExerciseImageReference({
    id: rpdCatalogItem!.id,
    canonicalId: rpdCatalogItem!.definition?.id,
    name: rpdCatalogItem!.name,
    equipment: rpdCatalogItem!.equipment,
  })?.imageUrl === expectedUrl,
  'Progressive Overload catalog item for reverse_pec_deck resolves Reverse Pec Deck illustration'
);

const subReversePecDeck = Object.values(SUBSTITUTION_EXERCISES)
  .flat()
  .find((ex) => ex.id === 'sub-reverse-pec-deck');
assert(Boolean(subReversePecDeck), 'SUBSTITUTION_EXERCISES contains sub-reverse-pec-deck for Workout Menu');
assert(
  isReversePecDeckExercise(subReversePecDeck) &&
    getExerciseImageReference(subReversePecDeck)?.imageUrl === expectedUrl,
  'Workout Menu substitution sub-reverse-pec-deck resolves Reverse Pec Deck illustration via shared registry'
);

const adaptedPpl = adaptProgramToUser(pplProgram, syncedUser);
const adaptedExercises = adaptedPpl.adaptedProgram.schedule.flatMap((d) => d.exercises);
const rpdMenuExercises = adaptedExercises.filter((ex) => isReversePecDeckExercise(ex));
assert(
  rpdMenuExercises.length > 0,
  'Workout Menu includes Reverse Pec Deck in full_gym adapted PPL schedule'
);
for (const rpdEx of rpdMenuExercises) {
  assert(
    getExerciseImageReference(rpdEx)?.imageUrl === expectedUrl,
    `Workout Menu exercise (${rpdEx.name}) resolves Reverse Pec Deck illustration via shared registry`
  );
}
for (const otherEx of adaptedExercises.filter((ex) => !rpdMenuExercises.includes(ex))) {
  const img = getExerciseImageReference(otherEx);
  assert(
    img === null || img.imageUrl !== expectedUrl,
    `No other Workout Menu exercise (${otherEx.name}) receives Reverse Pec Deck illustration`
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
  fs.readFileSync(path.join(rootDir, relPath), 'utf-8').includes('Ilustrasi_Fly_Bahu_Belakang_Duduk_443c332a')
);
assert(
  directAssetRefsInUi.length === 0,
  'UI components reference the shared asset via registry/ExerciseVisualMedia without duplicating raw URL strings'
);

console.log('✅ All Reverse Pec Deck / Machine Rear Delt Fly visual integration checks passed.');
