// -------------------------------------------------------------
// STARTSET Strict Exercise Image Disambiguation Matchers
// Used by Exercise Image Registry (single source of truth) and
// re-exported by exerciseVisualRegistry.ts for compatibility.
// -------------------------------------------------------------

export interface ExerciseVisualLookupInput {
  id?: string;
  exerciseId?: string;
  canonicalId?: string;
  capabilityExerciseId?: string;
  name?: string;
  exerciseName?: string;
  equipment?: string;
  movementPattern?: string;
  targetMuscle?: string;
}

export interface ExerciseVisualImageReference {
  imageUrl: string;
  imageAlt: string;
  captionTitle: string;
  subtitle: string;
}

const DUMBBELL_CHEST_PRESS_EXACT_IDS = new Set([
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
]);

const NON_DUMBBELL_CHEST_PRESS_EXACT_IDS = new Set([
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'barbell_bench_press',
  'incline_bench_press',
  'sub-barbell-bench-press',
  'sub-incline-barbell-press',
  'push_up',
  'pike_push_up',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'cable_chest_fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'dumbbell_shoulder_press',
  'sub-seated-db-shoulder-press',
  'sub-db-standing-press',
  'overhead-press-db',
  'overhead_dumbbell_triceps_extension',
  'dumbbell_pullover',
  'sub-db-pullover',
]);

/**
 * Strictly identifies ONLY Dumbbell Chest Press / Dumbbell Bench Press / Dumbbell Floor Press
 * exercises by canonical ID, substitution ID, or unambiguous exercise name/equipment.
 * Explicitly excludes Machine Chest Press, Barbell Bench Press, Push-Ups, Flyes, and Shoulder Press.
 */
export function isDumbbellChestPressExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('machine chest press') ||
    name.includes('mesin chest press') ||
    name.includes('barbell') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('arnold press') ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('pallof press') ||
    name.includes('tricep extension') ||
    name.includes('triceps extension') ||
    name.includes('tricep kickback') ||
    name.includes('triceps kickback') ||
    name.includes('tricep dips') ||
    name.includes('triceps dips') ||
    name.includes('overhead triceps') ||
    name.includes('overhead tricep') ||
    name.includes('pushdown') ||
    name.includes('skull crusher') ||
    name.includes('kettlebell');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_CHEST_PRESS_EXACT_IDS.has(id) ||
      id.includes('pushup') ||
      id.includes('push-up')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_CHEST_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const isChestPressPattern =
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    (name.includes('incline') && name.includes('press'));

  if (hasDumbbellContext && isChestPressPattern) {
    return true;
  }

  return false;
}

const BARBELL_BENCH_PRESS_EXACT_IDS = new Set([
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
]);

const NON_BARBELL_BENCH_PRESS_EXACT_IDS = new Set([
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'push_up',
  'pike_push_up',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'cable_chest_fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'seated_shoulder_press',
  'machine_shoulder_press',
  'sub-barbell-ohp',
  'sub-machine-shoulder-press',
  'smith_machine_squat',
  'skull_crusher',
  'sub-skull-crusher',
]);

/**
 * Strictly identifies ONLY flat Barbell Bench Press exercises by canonical ID
 * (`barbell_bench_press`), substitution ID (`sub-barbell-bench-press`), or unambiguous
 * flat barbell bench press name/equipment.
 * Explicitly excludes Incline Bench Press, Decline Bench Press, Dumbbell Chest Press,
 * Machine Chest Press, Smith Machine, Flyes, Push-Ups, and Shoulder Press.
 */
export function isBarbellBenchPressExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('incline') ||
    name.includes('decline') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('floor press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('chest fly') ||
    name.includes('pec deck') ||
    name.includes('floor fly') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('skull crusher') ||
    name.includes('kettlebell');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_BENCH_PRESS_EXACT_IDS.has(id) ||
      id.includes('incline') ||
      id.includes('decline') ||
      id.includes('dumbbell') ||
      id.includes('machine') ||
      id.includes('pushup') ||
      id.includes('push-up')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_BENCH_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasBarbellContext = name.includes('barbell') || equip.includes('barbell');
  const isFlatBenchPressPattern =
    name.includes('bench press') || name.includes('flat bench press');

  if (hasBarbellContext && isFlatBenchPressPattern) {
    return true;
  }

  return false;
}

const PEC_DECK_FLY_EXACT_IDS = new Set([
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'machine_chest_fly',
  'machine-chest-fly',
]);

const NON_PEC_DECK_FLY_EXACT_IDS = new Set([
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'dumbbell_rear_delt_fly',
  'sub-db-rear-delt-fly',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'push_up',
  'pike_push_up',
]);

/**
 * Strictly identifies ONLY Pec Deck / Machine Chest Fly exercises by canonical ID
 * (`pec_deck_fly`), substitution ID (`sub-pec-deck-fly`), or unambiguous Pec Deck /
 * Machine Chest Fly name. Explicitly excludes Reverse Pec Deck, Cable Chest Fly,
 * Dumbbell Floor Fly, Machine Chest Press, Barbell Bench Press, and Dumbbell Chest Press.
 */
export function isPecDeckFlyExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('reverse') ||
    name.includes('rear delt') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('floor fly') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('leg press') ||
    name.includes('push-up') ||
    name.includes('pushup');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_PEC_DECK_FLY_EXACT_IDS.has(id) ||
      id.includes('reverse') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('cable')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (PEC_DECK_FLY_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('pec deck') || name.includes('pec-deck')) {
    return true;
  }

  const hasMachineContext =
    name.includes('machine') ||
    name.includes('mesin') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('pec deck');
  if (hasMachineContext && name.includes('chest fly')) {
    return true;
  }

  return false;
}

const MACHINE_CHEST_PRESS_EXACT_IDS = new Set([
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
]);

const NON_MACHINE_CHEST_PRESS_EXACT_IDS = new Set([
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'push_up',
  'pike_push_up',
  'machine_shoulder_press',
  'sub-machine-shoulder-press',
  'seated_shoulder_press',
  'leg_press',
]);

/**
 * Strictly identifies ONLY Machine Chest Press exercises by canonical ID
 * (`machine_chest_press`), substitution ID (`sub-machine-chest-press`), or unambiguous
 * Machine Chest Press name. Explicitly excludes Barbell Bench Press, Incline Bench Press,
 * Dumbbell Chest Press, Pec Deck / Machine Chest Fly, Push-Ups, and Shoulder/Leg Press.
 */
export function isMachineChestPressExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('barbell') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('pallof press') ||
    name.includes('floor press') ||
    name.includes('bench press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('kettlebell') ||
    name.includes('cable') ||
    name.includes('kabel');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_MACHINE_CHEST_PRESS_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('dumbbell') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('pushup') ||
      id.includes('push-up') ||
      id.includes('shoulder')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (MACHINE_CHEST_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('machine chest press') ||
    name.includes('mesin chest press') ||
    name.includes('chest press machine') ||
    name.includes('converging chest press')
  ) {
    return true;
  }

  const hasMachineContext =
    name.includes('machine') ||
    name.includes('mesin') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('chest press');
  if (hasMachineContext && name.includes('chest press') && !name.includes('incline') && !name.includes('decline')) {
    return true;
  }

  return false;
}

const INCLINE_BENCH_PRESS_EXACT_IDS = new Set([
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'incline_barbell_bench_press',
]);

const NON_INCLINE_BENCH_PRESS_EXACT_IDS = new Set([
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'push_up',
  'pike_push_up',
  'machine_shoulder_press',
  'seated_shoulder_press',
]);

/**
 * Strictly identifies ONLY Incline Barbell Bench Press exercises by canonical ID
 * (`incline_bench_press`), substitution ID (`sub-incline-barbell-press`), or unambiguous
 * incline barbell bench press name. Explicitly excludes flat Barbell Bench Press,
 * Incline Dumbbell Bench Press, Machine Chest Press, Decline Bench Press, and Flyes.
 */
export function isInclineBenchPressExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('decline') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('floor press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('kettlebell');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_INCLINE_BENCH_PRESS_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('machine') ||
      id.includes('decline') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('pushup') ||
      id.includes('push-up')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (INCLINE_BENCH_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('incline') &&
    (name.includes('bench press') || (name.includes('barbell') && name.includes('press')))
  ) {
    return true;
  }

  return false;
}

const CABLE_CHEST_FLY_EXACT_IDS = new Set([
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'standing_cable_chest_fly',
  'standing-cable-chest-fly',
]);

const NON_CABLE_CHEST_FLY_EXACT_IDS = new Set([
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'machine_chest_fly',
  'machine-chest-fly',
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'cable_rear_delt_fly',
  'sub-cable-rear-delt-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'sub-db-chest-fly-bench',
  'dumbbell_bench_fly',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'push_up',
  'pike_push_up',
]);

/**
 * Strictly identifies ONLY Standing Cable Chest Fly exercises by canonical ID
 * (`cable_chest_fly`), substitution ID (`sub-cable-chest-fly`), or unambiguous
 * cable chest fly / cable crossover name. Explicitly excludes Pec Deck / Machine Chest Fly,
 * Reverse Pec Deck, Cable Rear Delt Fly, Dumbbell Floor Fly, Machine Chest Press,
 * Barbell Bench Press, Incline Bench Press, and Dumbbell Chest Press.
 */
export function isCableChestFlyExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('pec deck') ||
    name.includes('pec-deck') ||
    name.includes('reverse') ||
    name.includes('rear delt') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('floor fly') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('leg press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('tricep') ||
    name.includes('bicep') ||
    name.includes('lateral raise') ||
    name.includes('pulldown') ||
    name.includes('kettlebell');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CABLE_CHEST_FLY_EXACT_IDS.has(id) ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('reverse') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('floor_fly') ||
      id.includes('floor-fly') ||
      id.includes('chest_press') ||
      id.includes('chest-press') ||
      id.includes('bench_press') ||
      id.includes('bench-press')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CABLE_CHEST_FLY_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasCableContext =
    name.includes('cable') ||
    name.includes('kabel') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('pulley');
  const isChestFlyPattern =
    name.includes('chest fly') || name.includes('cable fly') || name.includes('cable crossover');

  if (hasCableContext && isChestFlyPattern) {
    return true;
  }

  return false;
}

const PUSH_UP_EXACT_IDS = new Set([
  'push_up',
  'push-up',
  'pushup',
  'pushup-standard',
  'push_up:standard',
  'standard_push_up',
  'standard-push-up',
  'sub-standard-floor-pushup',
  'sub-tempo-pushup',
]);

const NON_PUSH_UP_EXACT_IDS = new Set([
  'pike_push_up',
  'pike-push-up',
  'sub-floor-pike-pushup',
  'sub-wall-overhead-reach',
  'pushup-knee',
  'pushup-wall',
  'sub-wall-pushup',
  'sub-knee-neutral-pushup',
  'dumbbell_bench_press',
  'dumbbell_chest_press',
  'dumbbell-chest-press',
  'sub-floor-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'barbell_bench_press',
  'barbell-bench-press',
  'sub-barbell-bench-press',
  'incline_bench_press',
  'incline-bench-press',
  'sub-incline-barbell-press',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'sub-db-chest-fly-bench',
]);

const CONDITIONAL_NON_STANDARD_PUSHUP_SLOT_IDS = new Set([
  'sub-archer-pushup',
  'sub-diamond-pushup',
  'sub-decline-pushup',
  'sub-deficit-decline-pushup',
]);

/**
 * Strictly identifies ONLY Standard Push-Up exercises by canonical ID
 * (`push_up` / `push_up:standard`), substitution ID (`sub-standard-floor-pushup` /
 * `sub-tempo-pushup`), or unambiguous standard push-up name.
 * Explicitly excludes Pike Push-Up, Knee/Wall/Incline/Decline/Diamond/Archer Push-Ups,
 * Neutral Grip Dumbbell Push-Up, Dumbbell/Barbell/Incline/Machine Chest Press, and Chest Flyes.
 */
export function isPushUpExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const canonicalLower = (exercise.canonicalId || '').trim().toLowerCase();
  const isCalibratedStandardSlot = canonicalLower === 'push_up:standard';

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('pike') ||
    name.includes('wall') ||
    name.includes('knee') ||
    name.includes('diamond') ||
    name.includes('close-grip') ||
    name.includes('close grip') ||
    name.includes('archer') ||
    name.includes('decline') ||
    name.includes('incline') ||
    name.includes('wide') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('smith') ||
    name.includes('kettlebell') ||
    name.includes('pec deck') ||
    name.includes('pec-deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('rear delt') ||
    name.includes('reverse') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('pallof press') ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('dips') ||
    name.includes('skull crusher') ||
    name.includes('shoulder tap') ||
    name.includes('plank');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (NON_PUSH_UP_EXACT_IDS.has(id)) {
      return false;
    }
    if (!isCalibratedStandardSlot && CONDITIONAL_NON_STANDARD_PUSHUP_SLOT_IDS.has(id)) {
      return false;
    }
    if (
      id.includes('pike') ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (PUSH_UP_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name === 'push-up' ||
    name === 'pushup' ||
    name === 'push up' ||
    name.includes('push-up 60s') ||
    name.includes('tempo push-up') ||
    name.includes('full push-up') ||
    (name.includes('standard') &&
      (name.includes('push-up') || name.includes('pushup') || name.includes('push up')))
  ) {
    return true;
  }

  return false;
}

const DUMBBELL_LATERAL_RAISE_EXACT_IDS = new Set([
  'dumbbell_lateral_raise',
  'dumbbell-lateral-raise',
  'dumbbell_lateral_raises',
  'dumbbell-lateral-raises',
  'lateral-raise-db',
  'sub-db-lateral-raises',
]);

const NON_DUMBBELL_LATERAL_RAISE_EXACT_IDS = new Set([
  'cable_lateral_raise',
  'cable-lateral-raise',
  'sub-cable-lateral-raise',
  'band_lateral_raise',
  'band-lateral-raise',
  'dumbbell_shoulder_press',
  'dumbbell-shoulder-press',
  'overhead-press-db',
  'sub-seated-db-shoulder-press',
  'sub-db-standing-press',
  'machine_shoulder_press',
  'sub-machine-shoulder-press',
  'seated_shoulder_press',
  'sub-barbell-ohp',
  'pike_push_up',
  'sub-floor-pike-pushup',
  'reverse_pec_deck',
  'sub-reverse-pec-deck',
  'sub-cable-rear-delt-fly',
  'sub-db-rear-delt-fly',
  'push_up',
  'dumbbell_bench_press',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'pec_deck_fly',
  'cable_chest_fly',
]);

/**
 * Strictly identifies ONLY Dumbbell Lateral Raise exercises by canonical ID
 * (`dumbbell_lateral_raise`), substitution ID (`sub-db-lateral-raises`), or unambiguous
 * Dumbbell Lateral Raise name. Explicitly excludes Cable Lateral Raise, Band Lateral Raise,
 * Dumbbell Shoulder Press, Machine Shoulder Press, Rear Delt Fly, and Front Raise.
 */
export function isDumbbellLateralRaiseExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('arnold press') ||
    name.includes('rear delt') ||
    name.includes('reverse') ||
    name.includes('front raise') ||
    name.includes('upright row') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    name.includes('pec deck') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pushdown') ||
    name.includes('bicep') ||
    name.includes('curl') ||
    name.includes('tricep');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_LATERAL_RAISE_EXACT_IDS.has(id) ||
      id.includes('cable') ||
      id.includes('band') ||
      id.includes('shoulder_press') ||
      id.includes('shoulder-press') ||
      id.includes('overhead') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('reverse') ||
      id.includes('front_raise') ||
      id.includes('machine') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('pike') ||
      id.includes('push_up') ||
      id.includes('push-up')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_LATERAL_RAISE_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');
  const isLateralRaisePattern = name.includes('lateral raise');

  if (hasDumbbellContext && isLateralRaisePattern) {
    return true;
  }

  return false;
}

const PULL_UP_EXACT_IDS = new Set([
  'pull_up',
  'pull-up',
  'pullup',
  'pull-up-standard',
  'pullup-standard',
  'standard_pull_up',
  'standard-pull-up',
  'sub-pullup-clean',
  'sub-weighted-pullup',
  'sub-negative-pullup',
  'sub-c2b-lsit-pullup',
  'sub-archer-pullup',
]);

const NON_PULL_UP_EXACT_IDS = new Set([
  'chin_up',
  'chin-up',
  'chinup',
  'sub-chinup-clean',
  'chin_tucks',
  'chin-tucks',
  'lat_pulldown',
  'lat-pulldown',
  'lat-pulldown-cable',
  'sub-lat-pulldown',
  'resistance_band_lat_pulldown',
  'resistance-band-lat-pulldown',
  'sub-band-lat-pulldown',
  'assisted_pull_up',
  'assisted-pull-up',
  'sub-assisted-pullup',
  'inverted_row',
  'inverted-row',
  'sub-inverted-row',
  'hanging_leg_raise',
  'hanging-leg-raise',
  'dumbbell_pullover',
  'sub-db-pullover',
  'seated_cable_row',
  'barbell_row',
  'one_arm_dumbbell_row',
  'chest_supported_row',
  'resistance_band_row',
  'push_up',
  'push-up',
  'pushup-standard',
]);

/**
 * Strictly identifies ONLY Pull-Up exercises by canonical ID (`pull_up`),
 * standard/weighted/negative/C2B pull-up substitution IDs, or unambiguous Pull-Up name.
 * Explicitly excludes Chin-Up, Lat Pulldown, Resistance Band Lat Pulldown,
 * Assisted Pull-Up (Machine/Band), Inverted Row (Australian Pull-Up), Hanging Leg Raise,
 * Chin Tucks, and Dumbbell Pullover.
 */
export function isPullUpExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('chin-up') ||
    name.includes('chin up') ||
    name.includes('chinup') ||
    name.includes('underhand') ||
    name.includes('supinated') ||
    name.includes('chin tuck') ||
    name.includes('chin-tuck') ||
    name.includes('pulldown') ||
    name.includes('pull down') ||
    name.includes('pull-down') ||
    name.includes('assisted') ||
    name.includes('counterweight') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('pullover') ||
    name.includes('row') ||
    name.includes('face pull') ||
    name.includes('cobra') ||
    name.includes('hanging') ||
    name.includes('leg raise') ||
    name.includes('knee raise') ||
    name.includes('toes-to-bar') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('push up') ||
    name.includes('pushdown') ||
    name.includes('lateral raise') ||
    name.includes('curl') ||
    name.includes('bicep') ||
    name.includes('tricep') ||
    name.includes('press') ||
    name.includes('fly') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('calf');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_PULL_UP_EXACT_IDS.has(id) ||
      id.includes('chin') ||
      id.includes('pulldown') ||
      id.includes('assisted') ||
      id.includes('inverted') ||
      id.includes('pullover') ||
      id.includes('hanging') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pushup') ||
      id.includes('row')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (PULL_UP_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name === 'pull-up' ||
    name === 'pull up' ||
    name === 'pullup' ||
    name.includes('pull-up') ||
    name.includes('pull up') ||
    name.includes('pullup')
  ) {
    return true;
  }

  return false;
}

const BODYWEIGHT_SQUAT_EXACT_IDS = new Set([
  'bodyweight_squat',
  'bodyweight-squat',
  'bodyweight_squat:standard',
  'squat',
  'air_squat',
  'air-squat',
  'squat-bodyweight',
  'sub-bodyweight-squat',
  'sub-tempo-squat',
]);

const NON_BODYWEIGHT_SQUAT_EXACT_IDS = new Set([
  'barbell_back_squat',
  'barbell-back-squat',
  'sub-barbell-back-squat',
  'dumbbell_goblet_squat',
  'dumbbell-goblet-squat',
  'sub-db-goblet-squat',
  'goblet_squat',
  'kettlebell_goblet_squat',
  'kettlebell-goblet-squat',
  'sub-kettlebell-goblet-squat',
  'smith_machine_squat',
  'smith-machine-squat',
  'sub-smith-squat',
  'assisted_deep_squat_hold',
  'assisted-deep-squat-hold',
  'squat-sumo',
  'sumo_squat',
  'sumo-squat',
  'split-squat',
  'split_squat',
  'bodyweight_lunge',
  'sub-bulgarian-split-squat',
  'sub-deficit-bulgarian',
  'sub-db-split-squat-floor',
  'sub-static-floor-split-squat',
  'sub-pistol-squat-prog',
  'pistol_squat',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'bodyweight_thruster',
  'dumbbell_thruster',
  'box_squat',
  'wall_squat',
  'jump_squat',
]);

/**
 * Strictly identifies ONLY Bodyweight Squat (Air Squat) exercises by canonical ID
 * (`bodyweight_squat`), substitution IDs (`sub-bodyweight-squat` / `sub-tempo-squat`),
 * or unambiguous Bodyweight / Air Squat name. Explicitly excludes Barbell Back Squat,
 * Dumbbell/Kettlebell Goblet Squat, Smith Machine Squat, Bulgarian Split Squat, Pistol Squat,
 * Sumo Squat, Assisted Deep Squat Hold, Thruster, and Leg Press.
 */
export function isBodyweightSquatExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('barbell') ||
    name.includes('goblet') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    name.includes('smith') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('hack') ||
    name.includes('split squat') ||
    name.includes('bulgarian') ||
    name.includes('lunge') ||
    name.includes('pistol') ||
    name.includes('single-leg') ||
    name.includes('single leg') ||
    name.includes('satu kaki') ||
    name.includes('sumo') ||
    name.includes('thruster') ||
    name.includes('jump') ||
    name.includes('explosive') ||
    name.includes('eksplosif') ||
    name.includes('wall') ||
    name.includes('dinding') ||
    name.includes('hold') ||
    name.includes('box') ||
    name.includes('quarter') ||
    name.includes('assisted') ||
    name.includes('press') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('bridge') ||
    name.includes('curl') ||
    name.includes('extension') ||
    name.includes('calf') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('row') ||
    name.includes('plank') ||
    name.includes('lateral raise') ||
    name.includes('fly');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BODYWEIGHT_SQUAT_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('goblet') ||
      id.includes('dumbbell') ||
      id.includes('kettlebell') ||
      id.includes('smith') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('split') ||
      id.includes('bulgarian') ||
      id.includes('lunge') ||
      id.includes('pistol') ||
      id.includes('sumo') ||
      id.includes('thruster') ||
      id.includes('jump') ||
      id.includes('wall') ||
      id.includes('hold') ||
      id.includes('box') ||
      id.includes('assisted') ||
      id.includes('leg_press') ||
      id.includes('leg-press')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BODYWEIGHT_SQUAT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name === 'squat' ||
    name === 'air squat' ||
    name === 'bodyweight squat' ||
    name.includes('bodyweight squat') ||
    name.includes('bodyweight squats') ||
    name.includes('air squat') ||
    name.includes('tempo squat') ||
    name.includes('deep bodyweight squat')
  ) {
    return true;
  }

  return false;
}

const MACHINE_SHOULDER_PRESS_EXACT_IDS = new Set([
  'machine_shoulder_press',
  'machine-shoulder-press',
  'shoulder_press_machine',
  'shoulder-press-machine',
  'sub-machine-shoulder-press',
]);

const NON_MACHINE_SHOULDER_PRESS_EXACT_IDS = new Set([
  'dumbbell_shoulder_press',
  'dumbbell-shoulder-press',
  'sub-seated-db-shoulder-press',
  'sub-db-standing-press',
  'overhead-press-db',
  'seated_shoulder_press',
  'barbell_shoulder_press',
  'barbell-shoulder-press',
  'sub-barbell-ohp',
  'kettlebell_overhead_press',
  'sub-kettlebell-ohp',
  'machine_chest_press',
  'machine-chest-press',
  'sub-machine-chest-press',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'reverse_pec_deck',
  'sub-reverse-pec-deck',
  'dumbbell_lateral_raise',
  'cable_lateral_raise',
  'lateral-raise-db',
  'sub-db-lateral-raises',
  'sub-cable-lateral-raise',
  'pike_push_up',
  'sub-floor-pike-pushup',
  'barbell_bench_press',
  'incline_bench_press',
  'dumbbell_bench_press',
  'push_up',
  'pull_up',
  'bodyweight_squat',
]);

/**
 * Strictly identifies ONLY Machine Shoulder Press exercises by canonical ID
 * (`machine_shoulder_press`), substitution ID (`sub-machine-shoulder-press`),
 * or unambiguous Machine Shoulder Press name/equipment context.
 * Explicitly excludes Dumbbell Shoulder Press, Barbell Shoulder Press / OHP,
 * Kettlebell Overhead Press, Pike Push-Up, Machine Chest Press, and Lateral Raises.
 */
export function isMachineShoulderPressExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bohp\b/.test(name) ||
    name.includes('arnold') ||
    name.includes('pike') ||
    name.includes('wall') ||
    name.includes('smith') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('pallof press') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('rear delt') ||
    name.includes('reverse fly') ||
    name.includes('lateral raise') ||
    name.includes('front raise') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('pulldown') ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_MACHINE_SHOULDER_PRESS_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('smith') ||
      id.includes('chest') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('lateral') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('pike') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('squat') ||
      id.includes('leg_press') ||
      id.includes('leg-press') ||
      id.includes('calf')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (MACHINE_SHOULDER_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('machine shoulder press') ||
    name.includes('shoulder press machine') ||
    name.includes('mesin shoulder press') ||
    name.includes('shoulder press mesin')
  ) {
    return true;
  }

  const hasMachineContext =
    name.includes('machine') ||
    name.includes('mesin') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('shoulder press');
  if (hasMachineContext && (name.includes('shoulder press') || name.includes('overhead press'))) {
    return true;
  }

  return false;
}

const CABLE_TRICEPS_PUSHDOWN_EXACT_IDS = new Set([
  'cable_triceps_pushdown',
  'cable-triceps-pushdown',
  'cable_tricep_pushdown',
  'cable-tricep-pushdown',
  'sub-cable-tricep-pushdown',
  'sub-cable-triceps-pushdown',
  'triceps_pushdown',
  'triceps-pushdown',
]);

const NON_CABLE_TRICEPS_PUSHDOWN_EXACT_IDS = new Set([
  'overhead_cable_triceps_extension',
  'overhead-cable-triceps-extension',
  'sub-overhead-cable-tricep-ext',
  'overhead_dumbbell_triceps_extension',
  'overhead-dumbbell-triceps-extension',
  'sub-overhead-db-tricep-ext',
  'dumbbell_triceps_kickback',
  'dumbbell-triceps-kickback',
  'sub-db-tricep-kickback',
  'skull_crusher',
  'skull-crusher',
  'sub-skull-crusher',
  'bodyweight_dips',
  'bodyweight-dips',
  'tricep-extension',
  'cable_chest_fly',
  'cable-chest-fly',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'sub-cable-bicep-curl',
  'cable_lateral_raise',
  'sub-cable-lateral-raise',
  'lat_pulldown',
  'seated_cable_row',
  'face_pull',
  'machine_shoulder_press',
  'bodyweight_squat',
  'pull_up',
  'dumbbell_lateral_raise',
  'push_up',
  'incline_bench_press',
  'machine_chest_press',
  'pec_deck_fly',
  'barbell_bench_press',
  'dumbbell_bench_press',
]);

/**
 * Strictly identifies ONLY Cable Triceps Pushdown exercises by canonical ID
 * (`cable_triceps_pushdown`), substitution ID (`sub-cable-tricep-pushdown`),
 * or unambiguous Cable Triceps Pushdown name/equipment context.
 * Explicitly excludes Overhead Cable Triceps Extension, Overhead Dumbbell Triceps Extension,
 * Dumbbell Triceps Kickback, Skull Crusher, Dips, Lat Pulldown, and Resistance Band pushdowns.
 */
export function isCableTricepsPushdownExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('overhead') ||
    name.includes('skull crusher') ||
    name.includes('skullcrusher') ||
    name.includes('lying') ||
    name.includes('kickback') ||
    /\bdips?\b/.test(name) ||
    name.includes('pulldown') ||
    name.includes('pull-down') ||
    name.includes('curl') ||
    name.includes('row') ||
    name.includes('fly') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('shoulder press') ||
    name.includes('lateral raise') ||
    name.includes('face pull') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('kettlebell') ||
    name.includes('band') ||
    name.includes('karet');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CABLE_TRICEPS_PUSHDOWN_EXACT_IDS.has(id) ||
      id.includes('overhead') ||
      id.includes('skull') ||
      id.includes('kickback') ||
      id.includes('dip') ||
      id.includes('pulldown') ||
      id.includes('curl') ||
      id.includes('row') ||
      id.includes('fly') ||
      id.includes('chest') ||
      id.includes('bench') ||
      id.includes('shoulder') ||
      id.includes('lateral') ||
      id.includes('squat') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('band')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CABLE_TRICEPS_PUSHDOWN_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('triceps pushdown') ||
    name.includes('tricep pushdown') ||
    name.includes('trisep pushdown') ||
    name.includes('pushdown trisep')
  ) {
    return true;
  }

  const hasCableContext =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('rope') ||
    name.includes('straight bar') ||
    name.includes('v-bar') ||
    equip.includes('cable') ||
    equip.includes('kabel');

  if (hasCableContext && name.includes('pushdown')) {
    return true;
  }

  return false;
}

const OVERHEAD_CABLE_TRICEPS_EXTENSION_EXACT_IDS = new Set([
  'overhead_cable_triceps_extension',
  'overhead-cable-triceps-extension',
  'overhead_cable_tricep_extension',
  'overhead-cable-tricep-extension',
  'sub-overhead-cable-tricep-ext',
  'sub-overhead-cable-triceps-ext',
  'sub-overhead-cable-tricep-extension',
  'sub-overhead-cable-triceps-extension',
]);

const NON_OVERHEAD_CABLE_TRICEPS_EXTENSION_EXACT_IDS = new Set([
  'cable_triceps_pushdown',
  'cable-triceps-pushdown',
  'sub-cable-tricep-pushdown',
  'overhead_dumbbell_triceps_extension',
  'overhead-dumbbell-triceps-extension',
  'sub-overhead-db-tricep-ext',
  'dumbbell_triceps_kickback',
  'dumbbell-triceps-kickback',
  'sub-db-tricep-kickback',
  'skull_crusher',
  'skull-crusher',
  'sub-skull-crusher',
  'bodyweight_dips',
  'bodyweight-dips',
  'tricep-extension',
  'cable_chest_fly',
  'cable-chest-fly',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'sub-cable-bicep-curl',
  'cable_lateral_raise',
  'sub-cable-lateral-raise',
  'lat_pulldown',
  'seated_cable_row',
  'face_pull',
  'machine_shoulder_press',
  'seated_shoulder_press',
  'dumbbell_shoulder_press',
  'overhead-press-db',
  'bodyweight_squat',
  'pull_up',
  'dumbbell_lateral_raise',
  'push_up',
  'incline_bench_press',
  'machine_chest_press',
  'pec_deck_fly',
  'barbell_bench_press',
  'dumbbell_bench_press',
]);

/**
 * Strictly identifies ONLY Overhead Cable Triceps Extension exercises by canonical ID
 * (`overhead_cable_triceps_extension`), substitution ID (`sub-overhead-cable-tricep-ext`),
 * or unambiguous Overhead Cable Triceps Extension name/equipment context.
 * Explicitly excludes Cable Triceps Pushdown, Overhead Dumbbell Triceps Extension,
 * Dumbbell Triceps Kickback, Skull Crusher, Dips, and Overhead Shoulder Presses.
 */
export function isOverheadCableTricepsExtensionExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('pushdown') ||
    name.includes('push-down') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('kettlebell') ||
    name.includes('skull crusher') ||
    name.includes('skullcrusher') ||
    name.includes('lying') ||
    name.includes('kickback') ||
    /\bdips?\b/.test(name) ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('pulldown') ||
    name.includes('pull-down') ||
    name.includes('curl') ||
    name.includes('row') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('face pull') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('squat') ||
    name.includes('deadlift');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_OVERHEAD_CABLE_TRICEPS_EXTENSION_EXACT_IDS.has(id) ||
      id.includes('pushdown') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('skull') ||
      id.includes('kickback') ||
      id.includes('dip') ||
      id.includes('band') ||
      id.includes('shoulder') ||
      id.includes('chest') ||
      id.includes('bench') ||
      id.includes('pulldown') ||
      id.includes('curl') ||
      id.includes('row') ||
      id.includes('fly') ||
      id.includes('lateral') ||
      id.includes('squat') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pull_up') ||
      id.includes('pull-up')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (OVERHEAD_CABLE_TRICEPS_EXTENSION_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasOverhead = name.includes('overhead');
  const hasCableContext =
    name.includes('cable') ||
    name.includes('kabel') ||
    equip.includes('cable') ||
    equip.includes('kabel');
  const hasTricepExtension =
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('extension') ||
    name.includes('ekstensi');

  if (hasOverhead && hasCableContext && hasTricepExtension) {
    return true;
  }

  return false;
}

const FOREARM_PLANK_EXACT_IDS = new Set([
  'plank',
  'forearm_plank',
  'forearm-plank',
  'sub-forearm-plank',
  'plank_forearm',
  'plank-forearm',
  'standard_plank',
  'standard-plank',
]);

const NON_FOREARM_PLANK_EXACT_IDS = new Set([
  'side_plank',
  'side-plank',
  'sub-side-plank',
  'high_plank',
  'high-plank',
  'sub-high-plank',
  'plank_shoulder_taps',
  'plank-shoulder-taps',
  'sub-plank-shoulder-taps',
  'knee_plank',
  'knee-plank',
  'long_lever_plank',
  'long-lever-plank',
  'sub-long-lever-plank',
  'reverse_plank',
  'reverse-plank',
  'plank-variant',
  'dead_bug',
  'dead-bug',
  'sub-dead-bug',
  'bird_dog',
  'bird-dog',
  'sub-bird-dog',
  'hanging_leg_raise',
  'sub-hanging-knee-raise',
  'push_up',
  'pushup-standard',
]);

/**
 * Strictly identifies ONLY standard Forearm Plank exercises by canonical ID (`plank`),
 * substitution ID (`sub-forearm-plank`), or unambiguous Forearm Plank name.
 * Explicitly excludes High Plank, Side Plank, Knee Plank, Plank Shoulder Taps,
 * Long-Lever Plank, Reverse Plank, and other core exercises.
 */
export function isForearmPlankExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('side plank') ||
    name.includes('side-plank') ||
    name.includes('high plank') ||
    name.includes('high-plank') ||
    name.includes('palm plank') ||
    name.includes('shoulder tap') ||
    name.includes('knee plank') ||
    name.includes('on knees') ||
    name.includes('lutut') ||
    name.includes('knee tap') ||
    name.includes('long-lever') ||
    name.includes('long lever') ||
    name.includes('reverse plank') ||
    name.includes('plank terbalik') ||
    name.includes('incline') ||
    name.includes('desk plank') ||
    name.includes('wall plank') ||
    name.includes('plank jack') ||
    name.includes('walking plank') ||
    name.includes('up-down plank') ||
    name.includes('commando') ||
    name.includes('hanging') ||
    name.includes('dead bug') ||
    name.includes('bird dog') ||
    name.includes('mountain climber') ||
    name.includes('crunch') ||
    name.includes('row') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('squat') ||
    name.includes('press') ||
    name.includes('fly') ||
    name.includes('raise') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('curl') ||
    name.includes('variasi plank');

  if (hasDisqualifyingName) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_FOREARM_PLANK_EXACT_IDS.has(id) ||
      id.includes('side') ||
      id.includes('high') ||
      id.includes('palm') ||
      id.includes('shoulder') ||
      id.includes('tap') ||
      id.includes('knee') ||
      id.includes('long_lever') ||
      id.includes('long-lever') ||
      id.includes('reverse') ||
      id.includes('incline') ||
      id.includes('jack') ||
      id.includes('walking') ||
      id.includes('variant') ||
      id.includes('dead_bug') ||
      id.includes('dead-bug') ||
      id.includes('bird_dog') ||
      id.includes('bird-dog') ||
      id.includes('hanging') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('squat') ||
      id.includes('press') ||
      id.includes('fly') ||
      id.includes('raise') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('curl')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (FOREARM_PLANK_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('forearm plank') ||
    name.includes('forearm isometric plank') ||
    name.includes('plank siku')
  ) {
    return true;
  }

  if (
    name === 'plank' ||
    name === 'plank hold' ||
    name === 'isometric plank' ||
    name === 'plank di matras'
  ) {
    return true;
  }

  void equip;
  return false;
}

const DUMBBELL_BICEPS_CURL_EXACT_IDS = new Set([
  'dumbbell_biceps_curl',
  'dumbbell-biceps-curl',
  'dumbbell_bicep_curl',
  'dumbbell-bicep-curl',
  'bicep-curl-db',
  'sub-db-bicep-curl',
  'sub-db-concentration-curl',
]);

const NON_DUMBBELL_BICEPS_CURL_EXACT_IDS = new Set([
  'hammer_curl',
  'hammer-curl',
  'sub-db-hammer-curls',
  'preacher_curl',
  'preacher-curl',
  'sub-preacher-curl-machine',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'cable_bicep_curl',
  'cable-bicep-curl',
  'sub-cable-bicep-curl',
  'barbell_ez_biceps_curl',
  'barbell-ez-biceps-curl',
  'barbell_biceps_curl',
  'barbell-biceps-curl',
  'sub-barbell-bicep-curl',
  'band_bicep_curl',
  'resistance_band_biceps_curl',
  'sub-band-bicep-curl',
  'bicep-curl-variant',
  'seated_leg_curl',
  'seated-leg-curl',
  'sliding_hamstring_curl',
  'sliding-hamstring-curl',
  'sliding_floor_hamstring_curl',
  'sub-overhead-db-tricep-ext',
  'sub-db-tricep-kickback',
  'overhead_dumbbell_triceps_extension',
  'dumbbell_triceps_kickback',
  'dumbbell_chest_press',
  'dumbbell_lateral_raise',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'plank',
]);

/**
 * Strictly identifies ONLY Dumbbell Biceps Curl exercises by canonical ID
 * (`dumbbell_biceps_curl`), substitution IDs (`sub-db-bicep-curl`, `sub-db-concentration-curl`),
 * or unambiguous Dumbbell Biceps Curl name/equipment context.
 * Explicitly excludes Hammer Curl, Preacher Curl, Cable Biceps Curl, Barbell/EZ-Bar Biceps Curl,
 * Resistance Band Biceps Curl, Leg Curls, and Wrist Curls.
 */
export function isDumbbellBicepsCurlExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('hammer') ||
    name.includes('preacher') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('kettlebell') ||
    name.includes('leg curl') ||
    name.includes('hamstring') ||
    name.includes('wrist curl') ||
    name.includes('reverse curl') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('chest') ||
    name.includes('bench press') ||
    name.includes('shoulder press') ||
    name.includes('lateral raise') ||
    name.includes('fly') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('plank') ||
    name.includes('calf') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('barbell') ||
    equip.includes('ez-bar') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_BICEPS_CURL_EXACT_IDS.has(id) ||
      id.includes('hammer') ||
      id.includes('preacher') ||
      id.includes('cable') ||
      id.includes('barbell') ||
      id.includes('ez_bar') ||
      id.includes('ez-bar') ||
      id.includes('machine') ||
      id.includes('band') ||
      id.includes('kettlebell') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('hamstring') ||
      id.includes('wrist') ||
      id.includes('variant') ||
      id.includes('tricep') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('kickback') ||
      id.includes('squat') ||
      id.includes('plank') ||
      id.includes('chest') ||
      id.includes('lateral')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_BICEPS_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasDumbbellContext =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    equip.includes('dumbbell');

  if (hasDumbbellContext && (name.includes('bicep') || name.includes('curl'))) {
    return true;
  }

  if (
    name === 'biceps curl' ||
    name === 'bicep curl' ||
    name.includes('concentration curl')
  ) {
    return true;
  }

  return false;
}

const HAMMER_CURL_EXACT_IDS = new Set([
  'hammer_curl',
  'hammer-curl',
  'dumbbell_hammer_curl',
  'dumbbell-hammer-curl',
  'hammer-curl-db',
  'sub-db-hammer-curls',
  'sub-db-hammer-curl',
]);

const NON_HAMMER_CURL_EXACT_IDS = new Set([
  'dumbbell_biceps_curl',
  'dumbbell-biceps-curl',
  'dumbbell_bicep_curl',
  'dumbbell-bicep-curl',
  'bicep-curl-db',
  'sub-db-bicep-curl',
  'sub-db-concentration-curl',
  'preacher_curl',
  'preacher-curl',
  'sub-preacher-curl-machine',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'cable_bicep_curl',
  'cable-bicep-curl',
  'sub-cable-bicep-curl',
  'barbell_ez_biceps_curl',
  'barbell-ez-biceps-curl',
  'barbell_biceps_curl',
  'barbell-biceps-curl',
  'sub-barbell-bicep-curl',
  'band_bicep_curl',
  'resistance_band_biceps_curl',
  'sub-band-bicep-curl',
  'bicep-curl-variant',
  'seated_leg_curl',
  'seated-leg-curl',
  'sliding_hamstring_curl',
  'sliding-hamstring-curl',
  'sliding_floor_hamstring_curl',
  'sub-overhead-db-tricep-ext',
  'sub-db-tricep-kickback',
  'overhead_dumbbell_triceps_extension',
  'dumbbell_triceps_kickback',
  'dumbbell_chest_press',
  'dumbbell_lateral_raise',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'plank',
]);

/**
 * Strictly identifies ONLY Dumbbell Hammer Curl exercises by canonical ID
 * (`hammer_curl`), substitution ID (`sub-db-hammer-curls`), or unambiguous Dumbbell Hammer Curl
 * name/equipment context. Explicitly excludes Dumbbell Biceps Curl (supinated), Preacher Curl,
 * Cable Biceps Curl, Barbell/EZ-Bar Biceps Curl, Resistance Band Hammer Curl, and Leg Curls.
 */
export function isHammerCurlExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('rope') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('preacher') ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('kettlebell') ||
    name.includes('supinated') ||
    name.includes('supinasi') ||
    name.includes('concentration') ||
    name.includes('leg curl') ||
    name.includes('hamstring') ||
    name.includes('wrist curl') ||
    name.includes('reverse curl') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('chest') ||
    name.includes('bench press') ||
    name.includes('shoulder press') ||
    name.includes('lateral raise') ||
    name.includes('fly') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('plank') ||
    name.includes('calf') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('barbell') ||
    equip.includes('ez-bar') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_HAMMER_CURL_EXACT_IDS.has(id) ||
      id.includes('cable') ||
      id.includes('band') ||
      id.includes('preacher') ||
      id.includes('barbell') ||
      id.includes('ez_bar') ||
      id.includes('ez-bar') ||
      id.includes('machine') ||
      id.includes('kettlebell') ||
      id.includes('concentration') ||
      id.includes('supinat') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('hamstring') ||
      id.includes('wrist') ||
      id.includes('variant') ||
      id.includes('tricep') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('kickback') ||
      id.includes('squat') ||
      id.includes('plank') ||
      id.includes('chest') ||
      id.includes('lateral')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (HAMMER_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('hammer curl') || name.includes('hammer curls')) {
    return true;
  }

  return false;
}

const MACHINE_PREACHER_CURL_EXACT_IDS = new Set([
  'preacher_curl',
  'preacher-curl',
  'machine_preacher_curl',
  'machine-preacher-curl',
  'preacher_curl_machine',
  'preacher-curl-machine',
  'sub-preacher-curl-machine',
]);

const NON_MACHINE_PREACHER_CURL_EXACT_IDS = new Set([
  'dumbbell_biceps_curl',
  'dumbbell-biceps-curl',
  'dumbbell_bicep_curl',
  'dumbbell-bicep-curl',
  'bicep-curl-db',
  'sub-db-bicep-curl',
  'sub-db-concentration-curl',
  'hammer_curl',
  'hammer-curl',
  'hammer-curl-db',
  'sub-db-hammer-curls',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'cable_bicep_curl',
  'cable-bicep-curl',
  'sub-cable-bicep-curl',
  'barbell_ez_biceps_curl',
  'barbell-ez-biceps-curl',
  'barbell_biceps_curl',
  'barbell-biceps-curl',
  'sub-barbell-bicep-curl',
  'band_bicep_curl',
  'resistance_band_biceps_curl',
  'sub-band-bicep-curl',
  'bicep-curl-variant',
  'seated_leg_curl',
  'seated-leg-curl',
  'sliding_hamstring_curl',
  'sliding-hamstring-curl',
  'sliding_floor_hamstring_curl',
  'dumbbell_preacher_curl',
  'dumbbell-preacher-curl',
  'sub-db-preacher-curl',
  'dumbbell_chest_press',
  'dumbbell_lateral_raise',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'plank',
]);

/**
 * Strictly identifies ONLY Machine Preacher Curl exercises by canonical ID
 * (`preacher_curl` / `machine_preacher_curl`), substitution ID (`sub-preacher-curl-machine`),
 * or unambiguous Machine Preacher Curl name/equipment context.
 * Explicitly excludes Dumbbell Preacher Curl (preacher bench with dumbbell),
 * Dumbbell Biceps Curl, Hammer Curl, Cable Biceps Curl, Barbell/EZ-Bar Curl, and Leg Curls.
 */
export function isMachinePreacherCurlExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const isPureBarbellPreacher =
    (name.includes('barbell') || name.includes('ez-bar') || name.includes('ez bar')) &&
    !name.includes('machine') &&
    !name.includes('mesin') &&
    !equip.includes('machine') &&
    !equip.includes('mesin');

  const hasDisqualifyingNameOrEquip =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    isPureBarbellPreacher ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('hammer') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('kettlebell') ||
    name.includes('concentration') ||
    name.includes('leg curl') ||
    name.includes('hamstring') ||
    name.includes('wrist curl') ||
    name.includes('reverse curl') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('chest') ||
    name.includes('bench press') ||
    name.includes('shoulder press') ||
    name.includes('lateral raise') ||
    name.includes('fly') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('plank') ||
    name.includes('calf') ||
    equip.includes('dumbbell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_MACHINE_PREACHER_CURL_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('hammer') ||
      id.includes('cable') ||
      id.includes('band') ||
      id.includes('kettlebell') ||
      id.includes('concentration') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('hamstring') ||
      id.includes('wrist') ||
      id.includes('variant') ||
      id.includes('tricep') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('kickback') ||
      id.includes('squat') ||
      id.includes('plank') ||
      id.includes('chest') ||
      id.includes('lateral')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (MACHINE_PREACHER_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('preacher curl') || name.includes('preacher machine')) {
    return true;
  }

  return false;
}

const PIKE_PUSH_UP_EXACT_IDS = new Set([
  'pike_push_up',
  'pike-push-up',
  'pike_pushup',
  'pike-pushup',
  'sub-floor-pike-pushup',
  'fb-3-3',
]);

const NON_PIKE_PUSH_UP_EXACT_IDS = new Set([
  'push_up',
  'push-up',
  'pushup-standard',
  'push_up:standard',
  'standard_push_up',
  'standard-push-up',
  'sub-standard-floor-pushup',
  'sub-tempo-pushup',
  'pushup-knee',
  'pushup-wall',
  'sub-wall-pushup',
  'sub-diamond-pushup',
  'sub-archer-pushup',
  'sub-decline-pushup',
  'sub-deficit-decline-pushup',
  'sub-knee-neutral-pushup',
  'sub-wall-overhead-reach',
  'dumbbell_shoulder_press',
  'dumbbell-shoulder-press',
  'sub-seated-db-shoulder-press',
  'sub-db-standing-press',
  'overhead-press-db',
  'machine_shoulder_press',
  'machine-shoulder-press',
  'sub-machine-shoulder-press',
  'shoulder_press_machine',
  'seated_shoulder_press',
  'sub-barbell-ohp',
  'sub-kettlebell-ohp',
  'kettlebell_overhead_press',
  'dumbbell_chest_press',
  'dumbbell_bench_press',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'pec_deck_fly',
  'cable_chest_fly',
  'dumbbell_lateral_raise',
]);

/**
 * Strictly identifies ONLY Pike Push-Up exercises by canonical ID
 * (`pike_push_up`), workout slot/substitution ID (`sub-floor-pike-pushup`, `fb-3-3`),
 * or unambiguous floor Pike Push-Up name.
 * Explicitly excludes Standard/Knee/Wall/Diamond/Archer/Decline Push-Ups,
 * Standing Wall Overhead Press (`sub-wall-overhead-reach`), and Dumbbell/Barbell/Machine/Kettlebell Overhead Press.
 */
export function isPikePushUpExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('wall') ||
    name.includes('dinding') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('smith') ||
    name.includes('diamond') ||
    name.includes('archer') ||
    name.includes('decline') ||
    name.includes('knee') ||
    name.includes('lutut') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('lateral raise') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('plank') ||
    name.includes('tricep') ||
    name.includes('pushdown') ||
    name.includes('bicep') ||
    name.includes('curl') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('row') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('pulldown') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('smith');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_PIKE_PUSH_UP_EXACT_IDS.has(id) ||
      id.includes('wall') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('diamond') ||
      id.includes('archer') ||
      id.includes('decline') ||
      id.includes('knee')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (PIKE_PUSH_UP_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('pike') &&
    (name.includes('push-up') || name.includes('pushup') || name.includes('push up'))
  ) {
    return true;
  }

  return false;
}

const GLUTE_BRIDGE_EXACT_IDS = new Set([
  'glute_bridge',
  'glute-bridge',
  'sub-glute-bridge',
  'sub-glute-bridge-hinge',
  'ex-5-3',
  'js-1-1',
  'pos-3-2',
  'ul-5-3',
]);

const NON_GLUTE_BRIDGE_EXACT_IDS = new Set([
  'cal-5-3',
  'ppl-6-2',
  'warmup-glute-bridge-activation',
  'bodyweight_rdl_hinge',
  'sliding_hamstring_curl',
  'bodyweight_squat',
  'plank',
]);

/**
 * Strictly identifies ONLY standard two-leg Glute Bridge exercises by canonical ID
 * (`glute_bridge`), workout slot/substitution ID (`sub-glute-bridge`, `sub-glute-bridge-hinge`,
 * `ex-5-3`, `js-1-1`, `pos-3-2`, `ul-5-3`), or unambiguous Glute Bridge name.
 * Explicitly excludes Single-Leg Glute Bridge, Barbell Hip Thrust, Single-Leg RDL,
 * Clamshells, Warm-Up Primers, and unrelated lower-body/core movements.
 */
export function isGluteBridgeExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('single leg') ||
    name.includes('single-leg') ||
    name.includes('satu kaki') ||
    name.includes('romanian') ||
    /\brdl\b/.test(name) ||
    name.includes('hip thrust') ||
    name.includes('clamshell') ||
    name.includes('warmup') ||
    name.includes('primer') ||
    name.includes('barbell') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('plank') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('dips') ||
    /\bdip\b/.test(name) ||
    name.includes('curl') ||
    name.includes('press') ||
    name.includes('row') ||
    equip.includes('barbell') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_GLUTE_BRIDGE_EXACT_IDS.has(id) ||
      id.includes('single') ||
      id.includes('rdl') ||
      id.includes('hip_thrust') ||
      id.includes('hip-thrust') ||
      id.includes('warmup') ||
      id.includes('clamshell') ||
      id.includes('barbell') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('machine') ||
      id.includes('cable')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (GLUTE_BRIDGE_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('glute bridge')) {
    return true;
  }

  return false;
}

const PARALLEL_BAR_DIPS_EXACT_IDS = new Set([
  'bodyweight_dips',
  'bodyweight-dips',
  'parallel_bar_dips',
  'parallel-bar-dips',
  'parallel_dips',
  'parallel-dips',
  'bar_dips',
  'bar-dips',
  'chest_dips',
  'chest-dips',
  'dip_station',
  'sub-parallel-bar-dips',
]);

const NON_PARALLEL_BAR_DIPS_EXACT_IDS = new Set([
  'cal-1-3',
  'bp-1-4',
  'ppl-1-4',
  'assisted_pull_up',
  'assisted-pull-up',
  'pull_up',
  'cable_triceps_pushdown',
  'sub-cable-tricep-pushdown',
  'overhead_cable_triceps_extension',
  'sub-overhead-cable-tricep-ext',
  'push_up',
  'dumbbell_chest_press',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'glute_bridge',
]);

/**
 * Strictly identifies ONLY Parallel Bar Dips / Dip Station exercises by canonical ID
 * (`bodyweight_dips` / `parallel_bar_dips`), or unambiguous Parallel Bar / Bar / Chest Dips name.
 * Explicitly excludes Floor Tricep Dips (`cal-1-3`, `bp-1-4`, `ppl-1-4`), Bench-only Dips,
 * Assisted Chin/Dip Pull-Ups, Machine Dip, Cable Pushdown, Overhead Triceps Extension, and Diamond Push-Up.
 */
export function isParallelBarDipsExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const isPureBenchDip =
    name.includes('bench dip') && !name.includes('parallel');

  const hasDisqualifyingNameOrEquip =
    name.includes('floor') ||
    name.includes('lantai') ||
    name.includes('diamond') ||
    name.includes('chair') ||
    name.includes('kursi') ||
    isPureBenchDip ||
    name.includes('assisted') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chin/dip') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('glute') ||
    name.includes('bridge') ||
    name.includes('squat') ||
    name.includes('plank') ||
    name.includes('curl') ||
    name.includes('row') ||
    equip.includes('mesin') ||
    equip.includes('machine') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('lantai') ||
    equip.includes('chin/dip');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_PARALLEL_BAR_DIPS_EXACT_IDS.has(id) ||
      id.includes('floor') ||
      id.includes('diamond') ||
      id.includes('assisted') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('pushdown') ||
      id.includes('extension')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (PARALLEL_BAR_DIPS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('parallel bar dip') ||
    name.includes('parallel dip') ||
    name.includes('bar dip') ||
    name.includes('chest dip') ||
    name.includes('bodyweight triceps dip') ||
    name.includes('dips (parallel bar')
  ) {
    return true;
  }

  return false;
}

const FORWARD_BODYWEIGHT_LUNGE_EXACT_IDS = new Set([
  'bodyweight_lunge',
  'bodyweight-lunge',
  'lunge',
  'forward_lunge',
  'forward-lunge',
  'forward_bodyweight_lunge',
  'forward-bodyweight-lunge',
  'bodyweight_forward_lunge',
  'bodyweight-forward-lunge',
]);

const NON_FORWARD_BODYWEIGHT_LUNGE_EXACT_IDS = new Set([
  'split-squat',
  'split_squat',
  'sub-static-floor-split-squat',
  'sub-bulgarian-split-squat',
  'sub-bulgarian-bench-lunge',
  'sub-deficit-bulgarian',
  'sub-db-split-squat-floor',
  'sub-walking-db-lunges',
  'sub-reverse-lunge-floor',
  'sub-glute-march-lunge-alt',
  'ex-3-3',
  'cal-5-1',
  'ul-5-2',
  'fb-1-2',
  'fb-split-5-1',
  'hyp-5-2',
  'warmup-worlds-greatest',
  'bodyweight_squat',
  'glute_bridge',
]);

/**
 * Strictly identifies ONLY Forward Bodyweight Lunge exercises by canonical ID
 * (`bodyweight_lunge` / `forward_bodyweight_lunge` / `forward_lunge`), or unambiguous
 * Forward Bodyweight Lunge name. Explicitly excludes Bulgarian Split Squat, Static Split Squat,
 * Reverse Lunge, Side/Lateral/Curtsy Lunge, Dumbbell/Barbell/Kettlebell Lunge, Jumping Lunge,
 * and Warm-Up Runner Lunge stretches.
 */
export function isForwardBodyweightLungeExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('reverse') ||
    name.includes('mundur') ||
    name.includes('bulgarian') ||
    name.includes('split squat') ||
    name.includes('static') ||
    name.includes('diam') ||
    name.includes('side') ||
    name.includes('lateral') ||
    name.includes('samping') ||
    name.includes('curtsy') ||
    name.includes('jump') ||
    name.includes('plyo') ||
    name.includes('lompat') ||
    name.includes('eksplosif') ||
    name.includes('stretch') ||
    name.includes('runner') ||
    name.includes('greatest') ||
    name.includes('warmup') ||
    name.includes('pemanasan') ||
    name.includes('mobilitas') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('smith') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('weighted') ||
    name.includes('goblet') ||
    name.includes('overhead') ||
    name.includes('bench') ||
    name.includes('kursi') ||
    name.includes('elevated') ||
    name.includes('elevasi') ||
    name.includes('deficit') ||
    name.includes('glute bridge') ||
    name.includes('march') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('plank') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('dips') ||
    name.includes('curl') ||
    name.includes('press') ||
    name.includes('row') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('smith') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('band') ||
    equip.includes('bench');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_FORWARD_BODYWEIGHT_LUNGE_EXACT_IDS.has(id) ||
      id.includes('reverse') ||
      id.includes('bulgarian') ||
      id.includes('split') ||
      id.includes('static') ||
      id.includes('side') ||
      id.includes('lateral') ||
      id.includes('curtsy') ||
      id.includes('jump') ||
      id.includes('stretch') ||
      id.includes('warmup') ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('bench') ||
      id.includes('deficit')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (FORWARD_BODYWEIGHT_LUNGE_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name === 'lunge' ||
    name === 'lunges' ||
    name === 'bodyweight lunge' ||
    name === 'bodyweight lunges' ||
    name === 'forward lunge' ||
    name === 'forward lunges' ||
    name === 'forward bodyweight lunge' ||
    name === 'bodyweight forward lunge' ||
    name.includes('forward lunge') ||
    name.includes('forward bodyweight lunge') ||
    name.includes('bodyweight forward lunge') ||
    (name.includes('bodyweight') && name.includes('lunge'))
  ) {
    return true;
  }

  return false;
}

const INVERTED_ROW_EXACT_IDS = new Set([
  'inverted_row',
  'inverted-row',
  'australian_pull_up',
  'australian-pull-up',
  'australian_pullup',
  'australian-pullup',
  'sub-inverted-row',
  'sub-inverted-row-horizontal',
  'sub-deficit-elevated-row',
  'cal-3-2',
]);

const NON_INVERTED_ROW_EXACT_IDS = new Set([
  'pull_up',
  'pull-up',
  'pullup',
  'pull-up-standard',
  'pull-up-variant',
  'sub-pullup-clean',
  'sub-weighted-pullup',
  'sub-negative-pullup',
  'sub-c2b-lsit-pullup',
  'sub-archer-pullup',
  'chin_up',
  'chin-up',
  'chinup',
  'sub-chinup-clean',
  'assisted_pull_up',
  'assisted-pull-up',
  'sub-assisted-pullup',
  'lat_pulldown',
  'lat-pulldown',
  'sub-lat-pulldown',
  'resistance_band_lat_pulldown',
  'sub-band-lat-pulldown',
  'one_arm_dumbbell_row',
  'sub-one-arm-db-row',
  'sub-heavy-db-row',
  'sub-standing-hinge-row',
  'barbell_row',
  'sub-barbell-row',
  'seated_cable_row',
  'sub-cable-seated-row',
  'chest_supported_row',
  'sub-chest-supported-machine-row',
  'sub-chest-supported-db-row',
  'resistance_band_row',
  'sub-band-row',
  'sub-doorway-row',
  'fb-split-1-3',
  'ul-4-1',
  'ppl-6-1',
]);

/**
 * Strictly identifies ONLY Inverted Row / Australian Pull-Up exercises by canonical ID
 * (`inverted_row`), horizontal inverted row substitution/program IDs (`sub-inverted-row-horizontal`,
 * `sub-deficit-elevated-row`, `cal-3-2`), or unambiguous Inverted Row / Australian Pull-Up name.
 * Explicitly excludes Standard Pull-Up, Chin-Up, Assisted Pull-Up, Lat Pulldown, Doorway Row,
 * Dumbbell/Barbell/Cable/Resistance-Band Rows, and combined Dumbbell/Pull-Up primary slots.
 */
export function isInvertedRowExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasPullUpWithoutAustralianOrInverted =
    (name.includes('pull-up') || name.includes('pull up') || name.includes('pullup')) &&
    !name.includes('australian') &&
    !name.includes('inverted');

  const hasDisqualifyingNameOrEquip =
    hasPullUpWithoutAustralianOrInverted ||
    name.includes('assisted') ||
    name.includes('counterweight') ||
    name.includes('chin-up') ||
    name.includes('chin up') ||
    name.includes('chinup') ||
    name.includes('pulldown') ||
    name.includes('pull down') ||
    name.includes('pull-down') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('bent-over') ||
    name.includes('bent over') ||
    name.includes('chest-supported') ||
    name.includes('chest supported') ||
    name.includes('seated') ||
    name.includes('t-bar') ||
    name.includes('meadows') ||
    name.includes('doorway bodyweight row') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('curl') ||
    name.includes('press') ||
    name.includes('fly') ||
    name.includes('dips') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('chin/dip') ||
    equip.includes('lat pulldown');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_INVERTED_ROW_EXACT_IDS.has(id) ||
      id.includes('assisted') ||
      id.includes('chin') ||
      id.includes('pulldown') ||
      id.includes('dumbbell') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('cable') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('doorway') ||
      id.includes('band')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (INVERTED_ROW_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('inverted row') ||
    name.includes('inverted horizontal bodyweight row') ||
    name.includes('australian pull-up') ||
    name.includes('australian pull up') ||
    name.includes('australian pullup')
  ) {
    return true;
  }

  return false;
}

const ONE_ARM_DUMBBELL_ROW_EXACT_IDS = new Set([
  'one_arm_dumbbell_row',
  'one-arm-dumbbell-row',
  'one_arm_db_row',
  'one-arm-db-row',
  'single_arm_dumbbell_row',
  'single-arm-dumbbell-row',
  'sub-one-arm-db-row',
  'sub-heavy-db-row',
]);

const NON_ONE_ARM_DUMBBELL_ROW_EXACT_IDS = new Set([
  'bent-row-db',
  'sub-standing-hinge-row',
  'sub-chest-supported-db-row',
  'chest_supported_row',
  'sub-chest-supported-machine-row',
  'barbell_row',
  'sub-barbell-row',
  'seated_cable_row',
  'sub-cable-seated-row',
  'resistance_band_row',
  'sub-band-row',
  'inverted_row',
  'sub-inverted-row-horizontal',
  'sub-doorway-row',
  'kettlebell_row',
  'sub-kettlebell-row',
  'fb-split-1-3',
  'ppl-6-1',
  'dumbbell_pullover',
  'sub-db-pullover',
]);

/**
 * Strictly identifies ONLY One-Arm Dumbbell Row exercises by canonical ID
 * (`one_arm_dumbbell_row`), one-arm dumbbell row substitution IDs (`sub-one-arm-db-row`,
 * `sub-heavy-db-row`), or unambiguous One-Arm / Single-Arm Dumbbell Row name.
 * Explicitly excludes Two-Arm / Dumbbell Bent-Over Row (`bent-row-db`, `sub-standing-hinge-row`),
 * Chest-Supported Dumbbell/Machine Row, Barbell Row, Seated Cable Row, Resistance Band Row,
 * Inverted Row, Kettlebell Row, and Dumbbell Pullover.
 */
export function isOneArmDumbbellRowExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('bent-over') ||
    name.includes('bent over') ||
    name.includes('two-arm') ||
    name.includes('two arm') ||
    name.includes('dua tangan') ||
    name.includes('standing') ||
    name.includes('berdiri') ||
    name.includes('chest-supported') ||
    name.includes('chest supported') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('t-bar') ||
    name.includes('meadows') ||
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('inverted') ||
    name.includes('doorway') ||
    name.includes('australian') ||
    name.includes('seated') ||
    name.includes('pullover') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('face pull') ||
    name.includes('rear delt') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('curl') ||
    name.includes('press') ||
    name.includes('fly') ||
    name.includes('dips') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('band');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_ONE_ARM_DUMBBELL_ROW_EXACT_IDS.has(id) ||
      id.includes('bent_over') ||
      id.includes('bent-over') ||
      id.includes('standing') ||
      id.includes('chest_supported') ||
      id.includes('chest-supported') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('band') ||
      id.includes('inverted') ||
      id.includes('doorway') ||
      id.includes('pullover') ||
      id.includes('pulldown')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (ONE_ARM_DUMBBELL_ROW_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    (name.includes('one-arm') ||
      name.includes('one arm') ||
      name.includes('single-arm') ||
      name.includes('single arm') ||
      name.includes('satu tangan')) &&
    (name.includes('dumbbell') || /\bdb\b/.test(name)) &&
    name.includes('row')
  ) {
    return true;
  }

  return false;
}

const BARBELL_CONVENTIONAL_DEADLIFT_EXACT_IDS = new Set([
  'barbell_conventional_deadlift',
  'barbell-conventional-deadlift',
  'conventional_deadlift',
  'conventional-deadlift',
  'barbell_deadlift',
  'barbell-deadlift',
  'sub-barbell-deadlift',
]);

const NON_BARBELL_CONVENTIONAL_DEADLIFT_EXACT_IDS = new Set([
  'deadlift-rdl',
  'romanian_deadlift',
  'romanian-deadlift',
  'sub-barbell-rdl',
  'dumbbell_romanian_deadlift',
  'dumbbell-romanian-deadlift',
  'sub-db-rdl-floor',
  'bodyweight_rdl_hinge',
  'sub-single-leg-rdl',
  'sub-bodyweight-good-morning',
  'dumbbell_sumo_deadlift',
  'dumbbell-sumo-deadlift',
  'sumo_deadlift',
  'trap_bar_deadlift',
  'kettlebell_swing',
  'glute_bridge',
  'sliding_hamstring_curl',
]);

/**
 * Strictly identifies ONLY Barbell Conventional Deadlift exercises by canonical ID
 * (`barbell_conventional_deadlift`), substitution ID (`sub-barbell-deadlift`), or
 * unambiguous Barbell Conventional Deadlift name. Explicitly excludes Romanian Deadlift (Barbell/Dumbbell),
 * Single-Leg RDL, Dumbbell Sumo Deadlift, Sumo Barbell Deadlift, Trap-Bar Deadlift,
 * Stiff-Leg Deadlift, Good Morning, and Kettlebell Deadlift/Swing.
 */
export function isBarbellConventionalDeadliftExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('romanian') ||
    /\brdl\b/.test(name) ||
    name.includes('single leg') ||
    name.includes('single-leg') ||
    name.includes('satu kaki') ||
    name.includes('sumo') ||
    name.includes('trap bar') ||
    name.includes('trap-bar') ||
    name.includes('hex bar') ||
    name.includes('stiff') ||
    name.includes('straight leg') ||
    name.includes('straight-leg') ||
    /\bsldl\b/.test(name) ||
    name.includes('rack pull') ||
    name.includes('block pull') ||
    name.includes('good morning') ||
    name.includes('swing') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('smith') ||
    name.includes('squat') ||
    name.includes('bench') ||
    name.includes('press') ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('bridge') ||
    name.includes('plank') ||
    name.includes('lunge') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('band') ||
    equip.includes('smith') ||
    equip.includes('tanpa alat') ||
    equip.includes('matras');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_CONVENTIONAL_DEADLIFT_EXACT_IDS.has(id) ||
      id.includes('rdl') ||
      id.includes('romanian') ||
      id.includes('sumo') ||
      id.includes('single') ||
      id.includes('dumbbell') ||
      id.includes('kettlebell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('bodyweight') ||
      id.includes('trap') ||
      id.includes('smith') ||
      id.includes('cable') ||
      id.includes('band')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_CONVENTIONAL_DEADLIFT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    (name.includes('barbell') && name.includes('conventional') && name.includes('deadlift')) ||
    name === 'conventional deadlift' ||
    name === 'barbell deadlift' ||
    name === 'conventional barbell deadlift'
  ) {
    return true;
  }

  return false;
}

const DUMBBELL_SHOULDER_PRESS_EXACT_IDS = new Set([
  'dumbbell_shoulder_press',
  'dumbbell-shoulder-press',
  'dumbbell_overhead_press',
  'dumbbell-overhead-press',
  'sub-seated-db-shoulder-press',
  'sub-db-standing-press',
  'hyp-1-3',
]);

const NON_DUMBBELL_SHOULDER_PRESS_EXACT_IDS = new Set([
  'machine_shoulder_press',
  'machine-shoulder-press',
  'shoulder_press_machine',
  'shoulder-press-machine',
  'sub-machine-shoulder-press',
  'seated_shoulder_press',
  'barbell_shoulder_press',
  'barbell-shoulder-press',
  'sub-barbell-ohp',
  'kettlebell_overhead_press',
  'sub-kettlebell-ohp',
  'smith_shoulder_press',
  'arnold_press',
  'pike_push_up',
  'pike-push-up',
  'sub-floor-pike-pushup',
  'sub-wall-overhead-reach',
  'fb-3-3',
  'fb-split-3-2',
  'ex-5-2',
  'dumbbell_lateral_raise',
  'lateral-raise-db',
  'sub-db-lateral-raises',
  'cable_lateral_raise',
  'dumbbell_rear_delt_fly',
  'dumbbell_bench_press',
  'dumbbell-chest-press',
  'sub-flat-db-bench-press',
  'sub-incline-db-bench-press',
  'sub-floor-press',
  'dumbbell_thruster',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'push_up',
  'pull_up',
]);

/**
 * Strictly identifies ONLY Dumbbell Shoulder Press exercises by canonical ID
 * (`dumbbell_shoulder_press`), Dumbbell Shoulder Press substitution IDs
 * (`sub-seated-db-shoulder-press`, `sub-db-standing-press`), or unambiguous
 * Dumbbell Shoulder/Overhead Press name. Explicitly excludes Machine Shoulder Press,
 * Barbell Shoulder Press / OHP (`seated_shoulder_press`, `sub-barbell-ohp`),
 * Smith Machine Shoulder Press, Kettlebell Overhead Press, Arnold Press,
 * Pike Push-Up, Standing Wall Overhead Press, Dumbbell Chest Press, Dumbbell Lateral Raise,
 * and Dumbbell Thruster.
 */
export function isDumbbellShoulderPressExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('pike') ||
    name.includes('wall') ||
    name.includes('dinding') ||
    name.includes('arnold') ||
    name.includes('thruster') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('floor press') ||
    name.includes('leg press') ||
    name.includes('calf press') ||
    name.includes('pallof press') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('rear delt') ||
    name.includes('reverse fly') ||
    name.includes('lateral raise') ||
    name.includes('front raise') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('push up') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('pulldown') ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('dips') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('smith') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('band') ||
    equip.includes('tanpa alat');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_SHOULDER_PRESS_EXACT_IDS.has(id) ||
      id.includes('machine') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('smith') ||
      id.includes('arnold') ||
      id.includes('pike') ||
      id.includes('wall') ||
      id.includes('thruster') ||
      id.includes('chest') ||
      id.includes('bench_press') ||
      id.includes('bench-press') ||
      id.includes('floor_press') ||
      id.includes('floor-press') ||
      id.includes('lateral') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('push_up') ||
      id.includes('push-up') ||
      id.includes('pushup') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('squat') ||
      id.includes('leg_press') ||
      id.includes('leg-press') ||
      id.includes('calf') ||
      id.includes('pallof') ||
      id.includes('curl') ||
      id.includes('row') ||
      id.includes('deadlift') ||
      id.includes('lunge') ||
      id.includes('plank')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_SHOULDER_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');
  if (
    hasDumbbellContext &&
    (name.includes('shoulder press') ||
      name.includes('overhead press') ||
      /\bohp\b/.test(name))
  ) {
    return true;
  }

  return false;
}

const ASSISTED_PULL_UP_EXACT_IDS = new Set([
  'assisted_pull_up',
  'assisted-pull-up',
  'assisted_pull_up_machine',
  'assisted-pull-up-machine',
  'machine_assisted_pull_up',
  'machine-assisted-pull-up',
  'sub-assisted-pull-up-machine',
]);

const NON_ASSISTED_PULL_UP_EXACT_IDS = new Set([
  'pull_up',
  'pull-up',
  'pull-up-standard',
  'pull-up-variant',
  'sub-assisted-pullup',
  'sub-pullup-clean',
  'sub-chinup-clean',
  'sub-negative-pullup',
  'sub-weighted-pullup',
  'sub-c2b-lsit-pullup',
  'sub-archer-pullup',
  'chin_up',
  'chin-up',
  'lat_pulldown',
  'lat-pulldown',
  'sub-lat-pulldown',
  'resistance_band_lat_pulldown',
  'resistance-band-lat-pulldown',
  'sub-band-lat-pulldown',
  'inverted_row',
  'inverted-row',
  'sub-inverted-row-horizontal',
  'sub-deficit-elevated-row',
  'cal-3-2',
  'bodyweight_dips',
  'parallel-bar-dips',
  'sub-parallel-bar-dips',
  'assisted_dips',
]);

/**
 * Strictly identifies ONLY Counterweight Machine Assisted Pull-Up exercises by canonical ID
 * (`assisted_pull_up`) or unambiguous counterweight/machine Assisted Pull-Up name.
 * Explicitly excludes Standard Pull-Up, Weighted/Archer/Negative/Chest-to-Bar Pull-Up,
 * Resistance Band Assisted Pull-Up (`sub-assisted-pullup`), Chin-Up, Lat Pulldown
 * (cable & resistance band), Inverted Row, and Assisted/Parallel Bar Dips.
 */
export function isAssistedPullUpExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('pulldown') ||
    name.includes('lat pull') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('palang tarik') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('doorway') ||
    name.includes('chest-to-bar') ||
    name.includes('chest to bar') ||
    name.includes('weighted') ||
    name.includes('negative') ||
    name.includes('archer') ||
    name.includes('l-sit') ||
    name.includes('chin-up') ||
    name.includes('chin up') ||
    name.includes('dips') ||
    /\bdip\b/.test(name) ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('push up') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('press') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('palang') ||
    equip.includes('tanpa alat') ||
    equip.includes('lat pulldown') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_ASSISTED_PULL_UP_EXACT_IDS.has(id) ||
      id.includes('pulldown') ||
      id.includes('band') ||
      id.includes('chin_up') ||
      id.includes('chin-up') ||
      id.includes('chinup') ||
      id.includes('dip') ||
      id.includes('inverted') ||
      id.includes('row') ||
      id.includes('weighted') ||
      id.includes('negative') ||
      id.includes('archer') ||
      id.includes('c2b') ||
      id.includes('lsit') ||
      id.includes('dumbbell') ||
      id.includes('barbell')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (ASSISTED_PULL_UP_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('assisted pull-up') ||
    name.includes('assisted pull up') ||
    name.includes('assisted pullup')
  ) {
    return true;
  }

  return false;
}

const SKULL_CRUSHER_EXACT_IDS = new Set([
  'skull_crusher',
  'skull-crusher',
  'sub-skull-crusher',
  'lying_ez_bar_triceps_extension',
  'lying-ez-bar-triceps-extension',
  'lying_barbell_triceps_extension',
  'lying-barbell-triceps-extension',
]);

const NON_SKULL_CRUSHER_EXACT_IDS = new Set([
  'tricep-extension',
  'cable_triceps_pushdown',
  'cable-triceps-pushdown',
  'sub-cable-tricep-pushdown',
  'overhead_cable_triceps_extension',
  'overhead-cable-triceps-extension',
  'sub-overhead-cable-tricep-ext',
  'overhead_dumbbell_triceps_extension',
  'overhead-dumbbell-triceps-extension',
  'sub-overhead-db-tricep-ext',
  'dumbbell_triceps_kickback',
  'dumbbell-triceps-kickback',
  'sub-db-tricep-kickback',
  'band_overhead_triceps_extension',
  'bodyweight_dips',
  'parallel-bar-dips',
  'sub-parallel-bar-dips',
  'barbell_biceps_curl',
  'barbell_bench_press',
  'incline_bench_press',
  'dumbbell_bench_press',
]);

/**
 * Strictly identifies ONLY Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)
 * exercises by canonical ID (`skull_crusher`), substitution ID (`sub-skull-crusher`),
 * or unambiguous lying EZ-bar / barbell triceps extension name.
 * Explicitly excludes Cable Triceps Pushdown, Overhead Cable Triceps Extension,
 * Overhead Dumbbell Triceps Extension, Dumbbell Triceps Kickback, Resistance Band
 * Triceps Extensions, Dips, and Barbell/EZ-Bar Biceps Curls.
 */
export function isSkullCrusherExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('pushdown') ||
    name.includes('push-down') ||
    name.includes('overhead') ||
    name.includes('kickback') ||
    /\bdips?\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('rope') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('curl') ||
    name.includes('bicep') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('floor press') ||
    name.includes('shoulder press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pulldown') ||
    name.includes('row') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('dumbbell') ||
    equip.includes('band') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_SKULL_CRUSHER_EXACT_IDS.has(id) ||
      id.includes('pushdown') ||
      id.includes('overhead') ||
      id.includes('kickback') ||
      id.includes('cable') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('band') ||
      id.includes('dip') ||
      id.includes('curl') ||
      id.includes('bicep') ||
      id.includes('bench_press') ||
      id.includes('bench-press')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (SKULL_CRUSHER_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('skull crusher') || name.includes('skullcrusher')) {
    return true;
  }

  if (
    name.includes('lying') &&
    (name.includes('tricep') || name.includes('trisep')) &&
    (name.includes('extension') || name.includes('ekstensi')) &&
    (name.includes('barbell') ||
      name.includes('ez-bar') ||
      name.includes('ez bar') ||
      equip.includes('barbell') ||
      equip.includes('ez-bar') ||
      equip.includes('ez bar'))
  ) {
    return true;
  }

  return false;
}

const SINGLE_LEG_RDL_EXACT_IDS = new Set([
  'bodyweight_rdl_hinge',
  'sub-single-leg-rdl',
  'cal-3-4',
  'single_leg_rdl',
  'single-leg-rdl',
  'single_leg_romanian_deadlift',
  'single-leg-romanian-deadlift',
]);

const NON_SINGLE_LEG_RDL_EXACT_IDS = new Set([
  'barbell_conventional_deadlift',
  'barbell-conventional-deadlift',
  'conventional_deadlift',
  'conventional-deadlift',
  'barbell_deadlift',
  'barbell-deadlift',
  'sub-barbell-deadlift',
  'romanian_deadlift',
  'romanian-deadlift',
  'sub-barbell-rdl',
  'dumbbell_romanian_deadlift',
  'dumbbell-romanian-deadlift',
  'sub-db-rdl-floor',
  'deadlift-rdl',
  'ex-1-3',
  'fb-split-3-1',
  'ppl-6-2',
  'sub-bodyweight-good-morning',
  'dumbbell_sumo_deadlift',
  'dumbbell-sumo-deadlift',
  'sumo_deadlift',
  'trap_bar_deadlift',
  'stiff_leg_deadlift',
  'kettlebell_swing',
  'glute_bridge',
  'sub-glute-bridge',
  'sub-glute-bridge-hinge',
  'cal-5-3',
  'sliding_hamstring_curl',
  'sub-sliding-leg-curl',
]);

/**
 * Strictly identifies ONLY Single-Leg Romanian Deadlift (Single-Leg RDL) exercises
 * by canonical capability ID (`bodyweight_rdl_hinge`), Workout Menu ID (`cal-3-4`),
 * substitution ID (`sub-single-leg-rdl`), or unambiguous Single-Leg RDL name.
 * Explicitly excludes Barbell Conventional Deadlift, Romanian Deadlift (Barbell/Dumbbell),
 * standalone Bodyweight Hip Hinge / Bodyweight Romanian Deadlift (`ex-1-3`),
 * Standing Good Morning (`sub-bodyweight-good-morning`), hybrid Dumbbell/Glute Bridge slots
 * (`fb-split-3-1`, `ppl-6-2`), Sumo Deadlift, Trap-Bar Deadlift, Kettlebell Swing,
 * Glute Bridge, and Sliding Hamstring Curl.
 */
export function isSingleLegRdlExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasSingleLegMarker =
    name.includes('single-leg') ||
    name.includes('single leg') ||
    name.includes('satu kaki');

  const hasDisqualifyingNameOrEquip =
    name.includes('conventional') ||
    name.includes('good morning') ||
    name.includes('bodyweight romanian deadlift') ||
    (name.includes('hip hinge') && !hasSingleLegMarker) ||
    (name.includes('romanian deadlift') && !hasSingleLegMarker) ||
    name.includes('glute bridge') ||
    name.includes('sliding') ||
    name.includes('leg curl') ||
    name.includes('hamstring curl') ||
    name.includes('sumo') ||
    name.includes('trap bar') ||
    name.includes('trap-bar') ||
    name.includes('hex bar') ||
    name.includes('stiff') ||
    name.includes('straight leg') ||
    name.includes('straight-leg') ||
    /\bsldl\b/.test(name) ||
    name.includes('swing') ||
    name.includes('barbell') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('squat') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('row') ||
    name.includes('press') ||
    name.includes('curl') ||
    equip.includes('barbell') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('smith');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_SINGLE_LEG_RDL_EXACT_IDS.has(id) ||
      id.includes('conventional') ||
      id.includes('good_morning') ||
      id.includes('good-morning') ||
      id.includes('barbell') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('kettlebell') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('smith') ||
      id.includes('sumo') ||
      id.includes('trap') ||
      id.includes('sliding') ||
      id.includes('glute') ||
      id.includes('bridge') ||
      id.includes('swing') ||
      id.includes('squat') ||
      id.includes('lunge')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (SINGLE_LEG_RDL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (hasSingleLegMarker && (name.includes('romanian deadlift') || /\brdl\b/.test(name))) {
    return true;
  }

  return false;
}

const CABLE_LATERAL_RAISE_EXACT_IDS = new Set([
  'cable_lateral_raise',
  'cable-lateral-raise',
  'cable_lateral_raises',
  'cable-lateral-raises',
  'sub-cable-lateral-raise',
]);

const NON_CABLE_LATERAL_RAISE_EXACT_IDS = new Set([
  'dumbbell_lateral_raise',
  'dumbbell-lateral-raise',
  'dumbbell_lateral_raises',
  'dumbbell-lateral-raises',
  'lateral-raise-db',
  'sub-db-lateral-raises',
  'band_lateral_raise',
  'band-lateral-raise',
  'lateral-raise-variant',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'cable_rear_delt_fly',
  'sub-cable-rear-delt-fly',
  'reverse_pec_deck',
  'sub-reverse-pec-deck',
  'dumbbell_rear_delt_fly',
  'sub-db-rear-delt-fly',
  'dumbbell_shoulder_press',
  'machine_shoulder_press',
  'seated_shoulder_press',
  'sub-barbell-ohp',
  'pike_push_up',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'cable_biceps_curl',
  'seated_cable_row',
  'lat_pulldown',
  'pallof_press',
]);

/**
 * Strictly identifies ONLY Cable Lateral Raise exercises by canonical ID
 * (`cable_lateral_raise`), substitution ID (`sub-cable-lateral-raise`), or unambiguous
 * Cable Lateral Raise name/equipment. Explicitly excludes Dumbbell Lateral Raise
 * (`dumbbell_lateral_raise`, `sub-db-lateral-raises`), Resistance Band Lateral Raise,
 * Cable Rear Delt Reverse Fly, Cable Chest Fly, and Shoulder Press variations.
 */
export function isCableLateralRaiseExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('arnold') ||
    name.includes('rear delt') ||
    name.includes('reverse') ||
    name.includes('front raise') ||
    name.includes('upright row') ||
    name.includes('pec deck') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('bicep') ||
    name.includes('curl') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pallof') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('dips') ||
    equip.includes('dumbbell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CABLE_LATERAL_RAISE_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('band') ||
      id.includes('kettlebell') ||
      id.includes('barbell') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('reverse') ||
      id.includes('front_raise') ||
      id.includes('front-raise') ||
      id.includes('chest_fly') ||
      id.includes('chest-fly') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('shoulder_press') ||
      id.includes('shoulder-press') ||
      id.includes('pushdown') ||
      id.includes('tricep') ||
      id.includes('curl') ||
      id.includes('row') ||
      id.includes('pulldown') ||
      id.includes('pallof')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CABLE_LATERAL_RAISE_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    (name.includes('cable') || name.includes('kabel') || equip.includes('cable') || equip.includes('kabel')) &&
    (name.includes('lateral raise') || name.includes('lateral raises'))
  ) {
    return true;
  }

  return false;
}

const REVERSE_PEC_DECK_EXACT_IDS = new Set([
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'machine_rear_delt_fly',
  'machine-rear-delt-fly',
]);

const NON_REVERSE_PEC_DECK_EXACT_IDS = new Set([
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'ppl-1-4',
  'dumbbell_rear_delt_fly',
  'dumbbell-rear-delt-fly',
  'sub-db-rear-delt-fly',
  'cable_rear_delt_fly',
  'cable-rear-delt-fly',
  'sub-cable-rear-delt-fly',
  'rear-delt-fly-variant',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_floor_fly',
  'sub-db-floor-fly',
  'sub-db-chest-fly-bench',
  'machine_chest_press',
  'sub-machine-chest-press',
  'dumbbell_lateral_raise',
  'sub-db-lateral-raises',
  'cable_lateral_raise',
  'sub-cable-lateral-raise',
  'face_pull',
  'seated_cable_row',
  'sub-cable-seated-row',
]);

/**
 * Strictly identifies ONLY Reverse Pec Deck / Machine Rear Delt Fly exercises
 * by canonical ID (`reverse_pec_deck`), substitution ID (`sub-reverse-pec-deck`),
 * or unambiguous Reverse Pec Deck / Machine Rear Delt Fly name.
 * Explicitly excludes Pec Deck / Machine Chest Fly (`pec_deck_fly`),
 * Dumbbell Rear Delt Fly (`dumbbell_rear_delt_fly`, `sub-db-rear-delt-fly`),
 * Cable Rear Delt Reverse Fly (`sub-cable-rear-delt-fly`), Cable Chest Fly,
 * Dumbbell Floor Fly, Face Pull, and Lateral Raises.
 */
export function isReversePecDeckExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bent-over') ||
    name.includes('bent over') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    (name.includes('pec deck') && !name.includes('reverse')) ||
    name.includes('lateral raise') ||
    name.includes('face pull') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('push-up') ||
    name.includes('pushdown') ||
    name.includes('curl') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    equip.includes('dumbbell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    ((equip.includes('cable') || equip.includes('kabel')) &&
      !equip.includes('reverse pec deck') &&
      !equip.includes('mesin reverse'));

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_REVERSE_PEC_DECK_EXACT_IDS.has(id) ||
      id === 'pec_deck_fly' ||
      id === 'pec-deck-fly' ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('cable') ||
      id.includes('band') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('chest_fly') ||
      id.includes('chest-fly') ||
      id.includes('floor_fly') ||
      id.includes('floor-fly') ||
      id.includes('chest_press') ||
      id.includes('chest-press') ||
      id.includes('lateral') ||
      id.includes('face_pull') ||
      id.includes('face-pull') ||
      id.includes('row') ||
      id.includes('pulldown')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (REVERSE_PEC_DECK_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('reverse pec deck') ||
    ((name.includes('machine') || name.includes('mesin')) &&
      name.includes('rear delt') &&
      name.includes('fly'))
  ) {
    return true;
  }

  return false;
}

const CALF_RAISE_MACHINE_EXACT_IDS = new Set([
  'standing_calf_raise',
  'standing-calf-raise',
  'sub-machine-calf-raise',
  'machine_calf_raise',
  'machine-calf-raise',
  'standing_calf_raise_machine',
  'standing-calf-raise-machine',
  'calf-raise',
  'calf_raise',
]);

const NON_CALF_RAISE_MACHINE_EXACT_IDS = new Set([
  'calf-raise-bodyweight',
  'sub-standing-calf-raises',
  'sub-standing-db-calf-raise',
  'sub-seated-calf-press',
  'cal-1-4',
  'hyp-2-4',
  'ul-2-3',
  'bp-5-4',
  'ppl-3-4',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'seated_leg_curl',
  'seated-leg-curl',
  'bodyweight_squat',
  'barbell_squat',
]);

/**
 * Strictly identifies ONLY Calf Raise (Machine / Weighted) (`standing_calf_raise`,
 * `sub-machine-calf-raise`, `calf-raise`, or Standing Calf Raise Machine) exercises.
 * Explicitly excludes bodyweight floor calf raises (`cal-1-4`, `sub-standing-calf-raises`,
 * `ul-2-3`, `bp-5-4`, `ppl-3-4`), Dumbbell-floor calf raises (`sub-standing-db-calf-raise`,
 * `hyp-2-4`), Seated Isometric Calf Press (`sub-seated-calf-press`), and Leg Press/Extension/Squat.
 */
export function isCalfRaiseMachineExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasMachineEquip =
    equip.includes('mesin') ||
    equip.includes('machine') ||
    equip.includes('smith') ||
    equip.includes('standing calf raise');

  const hasDisqualifyingNameOrEquip =
    name.includes('lantai') ||
    name.includes('floor') ||
    name.includes('matras') ||
    name.includes('mat') ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('seated') ||
    name.includes('duduk') ||
    name.includes('isometric') ||
    name.includes('calf press') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('band') ||
    name.includes('leg press') ||
    name.includes('leg extension') ||
    name.includes('leg curl') ||
    name.includes('squat') ||
    name.includes('lunge') ||
    name.includes('deadlift') ||
    name.includes('bridge') ||
    ((equip.includes('dumbbell') ||
      equip.includes('lantai') ||
      equip.includes('floor') ||
      equip.includes('matras') ||
      equip.includes('bodyweight')) &&
      !hasMachineEquip);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CALF_RAISE_MACHINE_EXACT_IDS.has(id) ||
      id.includes('seated') ||
      id.includes('calf-press') ||
      id.includes('calf_press') ||
      id.includes('db-calf') ||
      id.includes('db_calf') ||
      id.includes('calf-raises') ||
      id.includes('bodyweight') ||
      id.includes('leg_press') ||
      id.includes('leg-press') ||
      id.includes('squat')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CALF_RAISE_MACHINE_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    name.includes('calf raise (mesin / beban)') ||
    name.includes('calf raise (machine / weighted)')
  ) {
    return true;
  }

  if (
    (name.includes('calf raise') || name.includes('calf raises')) &&
    (name.includes('machine') || name.includes('mesin') || name.includes('smith') || hasMachineEquip)
  ) {
    return true;
  }

  return false;
}

const SMITH_MACHINE_SQUAT_EXACT_IDS = new Set([
  'smith_machine_squat',
  'smith-machine-squat',
  'sub-smith-squat',
  'sub-smith-machine-squat',
]);

const NON_SMITH_MACHINE_SQUAT_EXACT_IDS = new Set([
  'bodyweight_squat',
  'squat-bodyweight',
  'sub-bodyweight-squat',
  'sub-tempo-squat',
  'squat-variant',
  'barbell_squat',
  'barbell_back_squat',
  'sub-barbell-back-squat',
  'goblet_squat',
  'dumbbell_goblet_squat',
  'kettlebell_goblet_squat',
  'sub-goblet-squat',
  'sub-kettlebell-goblet-squat',
  'bulgarian_split_squat',
  'sub-bulgarian-split-squat',
  'split_squat',
  'split-squat',
  'pistol_squat',
  'sub-pistol-squat-prog',
  'sumo_squat',
  'squat-sumo',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'standing_calf_raise',
  'sub-machine-calf-raise',
  'inverted_row',
  'incline_bench_press',
  'machine_shoulder_press',
  'smith_shoulder_press',
]);

/**
 * Strictly identifies ONLY Smith Machine Squat exercises by canonical ID
 * (`smith_machine_squat`), substitution ID (`sub-smith-squat`), visual key
 * (`smith-machine-squat`), or unambiguous Smith Machine Squat name.
 * Explicitly excludes Bodyweight Squat, Barbell Back Squat, Goblet Squat,
 * Bulgarian Split Squat, Pistol Squat, Sumo Squat, Leg Press, Leg Extension,
 * Smith Calf Raise, Inverted Row, and Smith Press variations.
 */
export function isSmithMachineSquatExercise(exercise?: ExerciseVisualLookupInput | null): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingNameOrEquip =
    name.includes('calf') ||
    name.includes('jinjit') ||
    name.includes('row') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('incline') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    name.includes('shrug') ||
    name.includes('hip thrust') ||
    name.includes('bridge') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('lunge') ||
    name.includes('split squat') ||
    name.includes('bulgarian') ||
    name.includes('pistol') ||
    name.includes('sumo') ||
    name.includes('goblet') ||
    name.includes('leg press') ||
    name.includes('leg extension') ||
    name.includes('leg curl') ||
    name.includes('bodyweight') ||
    name.includes('air squat') ||
    name.includes('tempo squat') ||
    name.includes('box squat') ||
    name.includes('wall squat') ||
    name.includes('jump squat') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('back squat') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('band') ||
    equip.includes('bodyweight') ||
    equip.includes('matras');

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_SMITH_MACHINE_SQUAT_EXACT_IDS.has(id) ||
      id.includes('calf') ||
      id.includes('row') ||
      id.includes('press') ||
      id.includes('bench') ||
      id.includes('goblet') ||
      id.includes('bulgarian') ||
      id.includes('split') ||
      id.includes('pistol') ||
      id.includes('sumo') ||
      id.includes('bodyweight') ||
      id.includes('barbell') ||
      id.includes('dumbbell') ||
      id.includes('kettlebell') ||
      id.includes('lunge') ||
      id.includes('deadlift')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (SMITH_MACHINE_SQUAT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('smith') && name.includes('squat')) {
    return true;
  }

  return false;
}

const BARBELL_RDL_EXACT_IDS = new Set([
  'romanian_deadlift',
  'romanian-deadlift',
  'barbell_romanian_deadlift',
  'barbell-romanian-deadlift',
  'barbell_rdl',
  'barbell-rdl',
  'sub-barbell-rdl',
  'sub-romanian-deadlift',
]);

const NON_BARBELL_RDL_EXACT_IDS = new Set([
  'barbell_conventional_deadlift',
  'barbell-conventional-deadlift',
  'conventional_deadlift',
  'conventional-deadlift',
  'barbell_deadlift',
  'barbell-deadlift',
  'sub-barbell-deadlift',
  'dumbbell_romanian_deadlift',
  'dumbbell-romanian-deadlift',
  'sub-db-rdl-floor',
  'bodyweight_rdl_hinge',
  'sub-single-leg-rdl',
  'single-leg-rdl',
  'single_leg_romanian_deadlift',
  'sub-bodyweight-good-morning',
  'deadlift-rdl',
  'dumbbell_sumo_deadlift',
  'dumbbell-sumo-deadlift',
  'sumo_deadlift',
  'trap_bar_deadlift',
  'kettlebell_swing',
  'glute_bridge',
  'sliding_hamstring_curl',
  'ex-1-3',
  'ex-3-1',
  'cal-3-4',
  'hyp-2-2',
  'fb-split-3-1',
  'ul-5-1',
  'bp-5-2',
  'ppl-3-2',
  'ppl-6-2',
]);

/**
 * Strictly identifies ONLY Barbell Romanian Deadlift (RDL) exercises by canonical ID
 * (`romanian_deadlift`), substitution ID (`sub-barbell-rdl`), visual key (`barbell-rdl`),
 * or unambiguous Barbell Romanian Deadlift name.
 * Explicitly excludes Barbell Conventional Deadlift (`barbell_conventional_deadlift`),
 * Dumbbell Romanian Deadlift (`dumbbell_romanian_deadlift`, `sub-db-rdl-floor`),
 * Single-Leg RDL (`bodyweight_rdl_hinge`, `sub-single-leg-rdl`), Bodyweight Hip Hinge (`ex-1-3`),
 * Good Morning, Sumo Deadlift, Trap-Bar Deadlift, and Kettlebell Swing.
 */
export function isBarbellRomanianDeadliftExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasBarbellEquip = equip.includes('barbell') || equip.includes('barbel');

  const hasDisqualifyingNameOrEquip =
    name.includes('conventional') ||
    name.includes('single leg') ||
    name.includes('single-leg') ||
    name.includes('satu kaki') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('good morning') ||
    name.includes('sumo') ||
    name.includes('trap bar') ||
    name.includes('trap-bar') ||
    name.includes('hex bar') ||
    name.includes('swing') ||
    name.includes('glute bridge') ||
    name.includes('sliding') ||
    name.includes('leg curl') ||
    name.includes('smith') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('squat') ||
    name.includes('bench') ||
    name.includes('press') ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    ((equip.includes('dumbbell') ||
      equip.includes('kettlebell') ||
      equip.includes('tanpa alat') ||
      equip.includes('bodyweight') ||
      equip.includes('matras') ||
      equip.includes('cable') ||
      equip.includes('band')) &&
      !hasBarbellEquip);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_RDL_EXACT_IDS.has(id) ||
      id.includes('conventional') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('single') ||
      id.includes('bodyweight') ||
      id.includes('kettlebell') ||
      id.includes('good_morning') ||
      id.includes('good-morning') ||
      id.includes('sumo') ||
      id.includes('trap') ||
      id.includes('glute') ||
      id.includes('bridge') ||
      id.includes('sliding')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_RDL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    (name.includes('romanian deadlift') || /\brdl\b/.test(name)) &&
    (name.includes('barbell') || hasBarbellEquip || name === 'romanian deadlift')
  ) {
    return true;
  }

  return false;
}

const SEATED_LEG_CURL_EXACT_IDS = new Set([
  'seated_leg_curl',
  'sub-seated-leg-curl',
  'seated-leg-curl',
]);

const NON_SEATED_LEG_CURL_EXACT_IDS = new Set([
  'lying_leg_curl',
  'lying-leg-curl',
  'prone_leg_curl',
  'prone-leg-curl',
  'sliding_hamstring_curl',
  'sub-sliding-leg-curl',
  'nordic_hamstring_curl',
  'nordic-hamstring-curl',
  'nordic_curl',
  'nordic-curl',
  'standing_leg_curl',
  'standing-leg-curl',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'romanian_deadlift',
  'sub-barbell-rdl',
  'dumbbell_romanian_deadlift',
  'sub-db-rdl-floor',
  'bodyweight_rdl_hinge',
  'sub-single-leg-rdl',
  'barbell_conventional_deadlift',
  'sub-barbell-deadlift',
  'glute_bridge',
  'sub-glute-bridge',
  'standing_calf_raise',
  'sub-machine-calf-raise',
]);

/**
 * Strictly identifies ONLY Seated Leg Curl exercises by canonical ID
 * (`seated_leg_curl`), substitution ID (`sub-seated-leg-curl`), visual key (`seated-leg-curl`),
 * or unambiguous Seated Leg Curl name.
 * Explicitly excludes Lying Leg Curl, Prone Leg Curl, Sliding Floor Hamstring Curl
 * (`sliding_hamstring_curl`, `sub-sliding-leg-curl`), Nordic Hamstring Curl, Standing Leg Curl,
 * Leg Extension, Leg Press, Dumbbell/Band/Cable Leg Curl, and all arm curls.
 */
export function isSeatedLegCurlExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasMachineEquip =
    equip.includes('machine') || equip.includes('mesin') || equip.includes('gym_machine');

  const hasDisqualifyingName =
    name.includes('lying') ||
    name.includes('prone') ||
    name.includes('tengkurap') ||
    name.includes('sliding') ||
    name.includes('slider') ||
    name.includes('matras') ||
    name.includes('floor') ||
    name.includes('lantai') ||
    name.includes('nordic') ||
    name.includes('standing') ||
    name.includes('swiss ball') ||
    name.includes('stability ball') ||
    name.includes('bicep') ||
    name.includes('preacher') ||
    name.includes('hammer') ||
    name.includes('wrist') ||
    name.includes('concentration') ||
    name.includes('spider') ||
    name.includes('leg extension') ||
    name.includes('leg press') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('lunge') ||
    name.includes('calf') ||
    name.includes('glute bridge') ||
    name.includes('hip thrust') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('band') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat');

  const hasDisqualifyingEquip =
    (equip.includes('lying') && !equip.includes('seated')) ||
    equip.includes('prone') ||
    equip.includes('sliding') ||
    equip.includes('slider') ||
    equip.includes('matras') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('barbell') ||
    equip.includes('resistance band') ||
    (equip.includes('cable') && !hasMachineEquip);

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_SEATED_LEG_CURL_EXACT_IDS.has(id) ||
      id.includes('lying') ||
      id.includes('prone') ||
      id.includes('sliding') ||
      id.includes('nordic') ||
      id.includes('standing') ||
      id.includes('extension') ||
      id.includes('press') ||
      id.includes('bicep') ||
      id.includes('hammer') ||
      id.includes('preacher') ||
      id.includes('deadlift') ||
      id.includes('rdl')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (SEATED_LEG_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('seated leg curl') || (name.includes('leg curl') && name.includes('seated'))) {
    return true;
  }

  return false;
}

const LEG_PRESS_EXACT_IDS = new Set([
  'leg_press',
  'sub-leg-press',
  'leg-press',
]);

const NON_LEG_PRESS_EXACT_IDS = new Set([
  'smith_machine_squat',
  'sub-smith-squat',
  'smith-machine-squat',
  'barbell_back_squat',
  'sub-barbell-back-squat',
  'squat-barbell',
  'bodyweight_squat',
  'squat-bodyweight',
  'sub-db-goblet-squat',
  'sub-kettlebell-goblet-squat',
  'leg_extension',
  'sub-leg-extension',
  'leg-extension',
  'seated_leg_curl',
  'sub-seated-leg-curl',
  'seated-leg-curl',
  'lying_leg_curl',
  'lying-leg-curl',
  'standing_calf_raise',
  'sub-machine-calf-raise',
  'calf-raise',
  'sub-seated-calf-press',
  'seated_calf_press',
  'machine_chest_press',
  'sub-machine-chest-press',
  'machine-chest-press',
  'machine_shoulder_press',
  'sub-machine-shoulder-press',
  'machine-shoulder-press',
  'barbell_bench_press',
  'sub-barbell-bench-press',
  'romanian_deadlift',
  'sub-barbell-rdl',
  'barbell_conventional_deadlift',
  'sub-barbell-deadlift',
]);

/**
 * Strictly identifies ONLY Leg Press exercises by canonical ID (`leg_press`),
 * substitution ID (`sub-leg-press`), visual key (`leg-press`), or unambiguous Leg Press name.
 * Explicitly excludes Smith Machine Squat, Barbell/Goblet/Bodyweight/Hack Squat,
 * Leg Extension, Leg Curl, Calf Press / Calf Raise, and upper-body press exercises.
 */
export function isLegPressExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('smith') ||
    name.includes('hack squat') ||
    name.includes('hack-squat') ||
    name.includes('back squat') ||
    name.includes('goblet squat') ||
    name.includes('bodyweight squat') ||
    name.includes('split squat') ||
    name.includes('sumo squat') ||
    name.includes('calf') ||
    name.includes('betis') ||
    name.includes('leg extension') ||
    name.includes('leg curl') ||
    name.includes('hamstring curl') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('floor press') ||
    name.includes('pallof') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('lunge');

  const hasDisqualifyingEquip =
    equip.includes('smith') ||
    equip.includes('barbell') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('resistance band') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_LEG_PRESS_EXACT_IDS.has(id) ||
      id.includes('smith') ||
      id.includes('squat') ||
      id.includes('calf') ||
      id.includes('extension') ||
      id.includes('curl') ||
      id.includes('chest') ||
      id.includes('shoulder') ||
      id.includes('bench') ||
      id.includes('deadlift') ||
      id.includes('rdl')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (LEG_PRESS_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('leg press')) {
    return true;
  }

  return false;
}

const LAT_PULLDOWN_EXACT_IDS = new Set([
  'lat_pulldown',
  'sub-lat-pulldown',
  'lat-pulldown-cable',
  'lat-pulldown',
]);

const NON_LAT_PULLDOWN_EXACT_IDS = new Set([
  'pull_up',
  'sub-pull-up',
  'pull-up-standard',
  'assisted_pull_up',
  'sub-assisted-pullup',
  'assisted-pull-up',
  'chin_up',
  'sub-chin-up',
  'inverted_row',
  'sub-inverted-row',
  'inverted-row',
  'resistance_band_lat_pulldown',
  'sub-band-lat-pulldown',
  'floor-lat-pull',
  'seated_cable_row',
  'sub-seated-cable-row',
  'one_arm_dumbbell_row',
  'sub-one-arm-db-row',
  'cable_triceps_pushdown',
  'sub-cable-tricep-pushdown',
]);

/**
 * Strictly identifies ONLY Cable Lat Pulldown exercises by canonical ID (`lat_pulldown`),
 * substitution ID (`sub-lat-pulldown`), visual key (`lat-pulldown-cable`), or unambiguous Lat Pulldown name.
 * Explicitly excludes Standard Pull-Up, Assisted Pull-Up (Counterweight / Band), Chin-Up,
 * Inverted Row, Resistance Band Overhead Lat Pulldown, Straight-Arm Pulldown, Floor Lat Pull,
 * and all Row / Pushdown / Arm exercises.
 */
export function isLatPulldownExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('pull-up') ||
    name.includes('pull up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chin up') ||
    name.includes('chinup') ||
    name.includes('assisted') ||
    name.includes('berbantuan') ||
    name.includes('counterweight') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('karet') ||
    name.includes('floor') ||
    name.includes('lantai') ||
    name.includes('cobra') ||
    name.includes('y-t-w') ||
    name.includes('straight-arm') ||
    name.includes('straight arm') ||
    name.includes('pullover') ||
    name.includes('face pull') ||
    name.includes('cable row') ||
    name.includes('seated row') ||
    name.includes('bent-over') ||
    name.includes('bent over') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('curl') ||
    name.includes('fly') ||
    name.includes('press') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name);

  const hasDisqualifyingEquip =
    equip.includes('resistance band') ||
    /\bband\b/.test(equip) ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('matras') ||
    equip.includes('pull-up bar') ||
    equip.includes('pull up bar') ||
    equip.includes('palang') ||
    equip.includes('counterweight') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_LAT_PULLDOWN_EXACT_IDS.has(id) ||
      id.includes('band') ||
      id.includes('assisted') ||
      id.includes('pullup') ||
      id.includes('pull-up') ||
      id.includes('pull_up') ||
      id.includes('chin') ||
      id.includes('inverted') ||
      id.includes('floor') ||
      id.includes('row') ||
      id.includes('pushdown') ||
      id.includes('pullover') ||
      id.includes('straight')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (LAT_PULLDOWN_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('lat pulldown') || name.includes('lat-pulldown')) {
    return true;
  }

  return false;
}

const LEG_EXTENSION_EXACT_IDS = new Set([
  'leg_extension',
  'sub-leg-extension',
  'leg-extension',
]);

const NON_LEG_EXTENSION_EXACT_IDS = new Set([
  'seated_leg_curl',
  'sub-seated-leg-curl',
  'seated-leg-curl',
  'lying_leg_curl',
  'lying-leg-curl',
  'sliding_hamstring_curl',
  'sub-sliding-leg-curl',
  'leg_press',
  'sub-leg-press',
  'leg-press',
  'smith_machine_squat',
  'sub-smith-squat',
  'smith-machine-squat',
  'standing_calf_raise',
  'sub-machine-calf-raise',
  'calf-raise',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'skull_crusher',
  'triceps_extension',
]);

/**
 * Strictly identifies ONLY Seated Leg Extension Machine exercises by canonical ID
 * (`leg_extension`), substitution ID (`sub-leg-extension`), visual key (`leg-extension`),
 * or unambiguous Leg Extension name.
 * Explicitly excludes Seated Leg Curl, Lying Leg Curl, Sliding Floor Hamstring Curl,
 * Leg Press, Smith Machine Squat, Calf Raise, Triceps Extension, and Back/Hip Extensions.
 */
export function isLegExtensionExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasMachineEquip =
    equip.includes('machine') || equip.includes('mesin') || equip.includes('gym_machine');

  const hasDisqualifyingName =
    name.includes('leg curl') ||
    name.includes('hamstring curl') ||
    name.includes('curl') ||
    name.includes('lying') ||
    name.includes('prone') ||
    name.includes('leg press') ||
    name.includes('calf') ||
    name.includes('betis') ||
    name.includes('squat') ||
    name.includes('lunge') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('tricep') ||
    name.includes('overhead') ||
    name.includes('skull crusher') ||
    name.includes('kickback') ||
    name.includes('pushdown') ||
    name.includes('back extension') ||
    name.includes('hyperextension') ||
    name.includes('hip extension') ||
    name.includes('glute') ||
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat');

  const hasDisqualifyingEquip =
    equip.includes('resistance band') ||
    /\bband\b/.test(equip) ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('matras') ||
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    (equip.includes('cable') && !hasMachineEquip);

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_LEG_EXTENSION_EXACT_IDS.has(id) ||
      id.includes('curl') ||
      id.includes('press') ||
      id.includes('squat') ||
      id.includes('calf') ||
      id.includes('tricep') ||
      id.includes('skull') ||
      id.includes('overhead') ||
      id.includes('kickback') ||
      id.includes('pushdown') ||
      id.includes('back_extension') ||
      id.includes('hyperextension') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('band')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (LEG_EXTENSION_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('leg extension')) {
    return true;
  }

  return false;
}

const BARBELL_EZ_BICEPS_CURL_EXACT_IDS = new Set([
  'barbell_ez_biceps_curl',
  'barbell-ez-biceps-curl',
  'barbell_biceps_curl',
  'barbell-biceps-curl',
  'barbell_bicep_curl',
  'barbell-bicep-curl',
  'ez_bar_biceps_curl',
  'ez-bar-biceps-curl',
  'ez_bar_curl',
  'ez-bar-curl',
  'sub-barbell-bicep-curl',
  'sub-barbell-biceps-curl',
]);

const NON_BARBELL_EZ_BICEPS_CURL_EXACT_IDS = new Set([
  'dumbbell_biceps_curl',
  'dumbbell-biceps-curl',
  'dumbbell_bicep_curl',
  'dumbbell-bicep-curl',
  'bicep-curl-db',
  'sub-db-bicep-curl',
  'sub-db-concentration-curl',
  'hammer_curl',
  'hammer-curl',
  'dumbbell_hammer_curl',
  'hammer-curl-db',
  'sub-db-hammer-curls',
  'preacher_curl',
  'preacher-curl',
  'machine_preacher_curl',
  'machine-preacher-curl',
  'preacher_curl_machine',
  'preacher-curl-machine',
  'sub-preacher-curl-machine',
  'dumbbell_preacher_curl',
  'ez_bar_preacher_curl',
  'cable_biceps_curl',
  'cable-biceps-curl',
  'cable_bicep_curl',
  'cable-bicep-curl',
  'sub-cable-bicep-curl',
  'band_bicep_curl',
  'resistance_band_biceps_curl',
  'sub-band-bicep-curl',
  'bicep-curl-variant',
  'skull_crusher',
  'skull-crusher',
  'sub-skull-crusher',
  'lying_ez_bar_triceps_extension',
  'lying-ez-bar-triceps-extension',
  'lying_barbell_triceps_extension',
  'seated_leg_curl',
  'seated-leg-curl',
  'sub-seated-leg-curl',
  'lying_leg_curl',
  'sliding_hamstring_curl',
  'sub-sliding-leg-curl',
  'barbell_bench_press',
  'incline_bench_press',
  'barbell_row',
  'barbell_back_squat',
  'barbell_conventional_deadlift',
  'romanian_deadlift',
]);

/**
 * Strictly identifies ONLY Barbell / EZ-Bar Biceps Curl exercises by canonical ID
 * (`barbell_ez_biceps_curl`), substitution ID (`sub-barbell-bicep-curl`), visual key
 * (`barbell-ez-biceps-curl`), or unambiguous standing Barbell / EZ-Bar curl name/equipment.
 * Explicitly excludes Dumbbell Biceps Curl, Hammer Curl, Cable Biceps Curl, Preacher Curl,
 * Resistance Band Biceps Curl, Skull Crusher / Triceps Extensions, Wrist Curl, Reverse Curl,
 * and Leg Curls.
 */
export function isBarbellEzBicepsCurlExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('hammer') ||
    name.includes('preacher') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('rope') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('concentration') ||
    name.includes('bayesian') ||
    name.includes('leg curl') ||
    name.includes('hamstring') ||
    name.includes('wrist curl') ||
    name.includes('reverse curl') ||
    name.includes('spider curl') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('skull') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('lying') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('shoulder press') ||
    /\bohp\b/.test(name) ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('calf') ||
    name.includes('plank') ||
    name.includes('lunge');

  const hasDisqualifyingEquip =
    equip.includes('dumbbell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_EZ_BICEPS_CURL_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('hammer') ||
      id.includes('preacher') ||
      id.includes('cable') ||
      id.includes('band') ||
      id.includes('kettlebell') ||
      id.includes('machine') ||
      id.includes('concentration') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('hamstring') ||
      id.includes('wrist') ||
      id.includes('reverse') ||
      id.includes('spider') ||
      id.includes('variant') ||
      id.includes('tricep') ||
      id.includes('skull') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('kickback') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('row') ||
      id.includes('bench') ||
      id.includes('plank') ||
      id.includes('calf')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_EZ_BICEPS_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasBarbellOrEzBarContext =
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    equip.includes('barbell') ||
    equip.includes('ez-bar') ||
    equip.includes('ez bar');

  if (hasBarbellOrEzBarContext && (name.includes('curl') || name.includes('bicep'))) {
    return true;
  }

  return false;
}

const CABLE_BICEPS_CURL_EXACT_IDS = new Set([
  'cable_biceps_curl',
  'cable-biceps-curl',
  'cable_bicep_curl',
  'cable-bicep-curl',
  'sub-cable-bicep-curl',
  'sub-cable-biceps-curl',
  'straight_bar_cable_curl',
  'straight-bar-cable-curl',
  'cable_curl',
  'cable-curl',
]);

const NON_CABLE_BICEPS_CURL_EXACT_IDS = new Set([
  'barbell_ez_biceps_curl',
  'barbell-ez-biceps-curl',
  'barbell_biceps_curl',
  'barbell-biceps-curl',
  'sub-barbell-bicep-curl',
  'dumbbell_biceps_curl',
  'dumbbell-biceps-curl',
  'dumbbell_bicep_curl',
  'dumbbell-bicep-curl',
  'bicep-curl-db',
  'sub-db-bicep-curl',
  'sub-db-concentration-curl',
  'hammer_curl',
  'hammer-curl',
  'dumbbell_hammer_curl',
  'hammer-curl-db',
  'sub-db-hammer-curls',
  'preacher_curl',
  'preacher-curl',
  'machine_preacher_curl',
  'machine-preacher-curl',
  'preacher_curl_machine',
  'preacher-curl-machine',
  'sub-preacher-curl-machine',
  'dumbbell_preacher_curl',
  'ez_bar_preacher_curl',
  'band_bicep_curl',
  'resistance_band_biceps_curl',
  'sub-band-bicep-curl',
  'bicep-curl-variant',
  'cable_triceps_pushdown',
  'cable-triceps-pushdown',
  'sub-cable-tricep-pushdown',
  'overhead_cable_triceps_extension',
  'overhead-cable-triceps-extension',
  'sub-overhead-cable-tricep-ext',
  'cable_lateral_raise',
  'cable-lateral-raise',
  'sub-cable-lateral-raise',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'seated_cable_row',
  'sub-cable-seated-row',
  'lat_pulldown',
  'lat-pulldown-cable',
  'sub-lat-pulldown',
  'seated_leg_curl',
  'seated-leg-curl',
  'sub-seated-leg-curl',
  'lying_leg_curl',
  'sliding_hamstring_curl',
  'sub-sliding-leg-curl',
  'skull_crusher',
  'sub-skull-crusher',
]);

/**
 * Strictly identifies ONLY Cable Biceps Curl exercises by canonical ID
 * (`cable_biceps_curl`), substitution ID (`sub-cable-bicep-curl`), visual key
 * (`cable-biceps-curl`), or unambiguous Cable Biceps Curl name/equipment context.
 * Explicitly excludes Barbell / EZ-Bar Biceps Curl, Dumbbell Biceps Curl, Hammer Curl,
 * Preacher Curl, Resistance Band Biceps Curl, Cable Triceps Pushdown, Overhead Cable
 * Triceps Extension, Cable Lateral Raise, Cable Chest Fly, and Leg Curls.
 */
export function isCableBicepsCurlExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('hammer') ||
    name.includes('preacher') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('smith') ||
    name.includes('concentration') ||
    name.includes('leg curl') ||
    name.includes('hamstring') ||
    name.includes('wrist curl') ||
    name.includes('reverse curl') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('chest') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('shoulder press') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('plank') ||
    name.includes('calf') ||
    name.includes('lunge');

  const hasDisqualifyingEquip =
    equip.includes('barbell') ||
    equip.includes('ez-bar') ||
    equip.includes('ez bar') ||
    equip.includes('dumbbell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CABLE_BICEPS_CURL_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('ez_bar') ||
      id.includes('ez-bar') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('hammer') ||
      id.includes('preacher') ||
      id.includes('band') ||
      id.includes('kettlebell') ||
      id.includes('concentration') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('hamstring') ||
      id.includes('wrist') ||
      id.includes('reverse') ||
      id.includes('variant') ||
      id.includes('tricep') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('kickback') ||
      id.includes('skull') ||
      id.includes('chest') ||
      id.includes('fly') ||
      id.includes('lateral') ||
      id.includes('row') ||
      id.includes('pulldown') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('plank') ||
      id.includes('calf')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CABLE_BICEPS_CURL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasCableContext =
    name.includes('cable') ||
    name.includes('kabel') ||
    equip.includes('cable') ||
    equip.includes('kabel');

  if (hasCableContext && (name.includes('curl') || name.includes('bicep'))) {
    return true;
  }

  return false;
}

const BARBELL_ROW_EXACT_IDS = new Set([
  'barbell_row',
  'barbell-row',
  'barbell_bent_over_row',
  'barbell-bent-over-row',
  'sub-barbell-row',
  'pendlay_row',
  'pendlay-row',
  'yates_row',
  'yates-row',
]);

const NON_BARBELL_ROW_EXACT_IDS = new Set([
  'one_arm_dumbbell_row',
  'one-arm-dumbbell-row',
  'sub-one-arm-db-row',
  'sub-heavy-db-row',
  'sub-standing-hinge-row',
  'bent-row-db',
  'dumbbell_bent_over_row',
  'dumbbell-bent-over-row',
  'chest_supported_row',
  'chest-supported-row',
  'sub-chest-supported-db-row',
  'sub-chest-supported-machine-row',
  'seated_cable_row',
  'seated-cable-row',
  'sub-cable-seated-row',
  'seated-band-row',
  'resistance_band_row',
  'resistance-band-row',
  'sub-band-row',
  'inverted_row',
  'inverted-row',
  'sub-inverted-row-horizontal',
  'sub-deficit-elevated-row',
  'sub-doorway-row',
  'kettlebell_row',
  'kettlebell-row',
  'sub-kettlebell-row',
  'barbell_bench_press',
  'incline_bench_press',
  'barbell_back_squat',
  'barbell_conventional_deadlift',
  'romanian_deadlift',
  'barbell_ez_biceps_curl',
  'skull_crusher',
]);

/**
 * Strictly identifies ONLY Barbell Row (Bent-Over Barbell Row / Pendlay Row / Yates Row)
 * exercises by canonical ID (`barbell_row`), substitution ID (`sub-barbell-row`), visual key
 * (`barbell-row`), or unambiguous Barbell Row name/equipment context.
 * Explicitly excludes Dumbbell Bent-Over Row, One-Arm Dumbbell Row, Chest-Supported Row,
 * Seated Cable Row, Resistance Band Row, Inverted Row, Kettlebell Row, and Upright Row.
 */
export function isBarbellRowExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('one-arm') ||
    name.includes('one arm') ||
    name.includes('satu tangan') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('smith') ||
    name.includes('chest-supported') ||
    name.includes('chest supported') ||
    name.includes('t-bar') ||
    name.includes('t bar') ||
    name.includes('landmine') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('doorway') ||
    name.includes('kusen') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('upright row') ||
    name.includes('upright-row') ||
    name.includes('face pull') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chinup') ||
    name.includes('pullover') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('shoulder press') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('squat') ||
    name.includes('curl') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('plank') ||
    name.includes('calf') ||
    name.includes('lunge') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('tricep') ||
    name.includes('skull');

  const hasDisqualifyingEquip =
    equip.includes('dumbbell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('kettlebell') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('smith') ||
    equip.includes('kusen') ||
    equip.includes('pull-up bar') ||
    equip.includes('pull up bar');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_ROW_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('one_arm') ||
      id.includes('one-arm') ||
      id.includes('kettlebell') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('chest_supported') ||
      id.includes('chest-supported') ||
      id.includes('inverted') ||
      id.includes('doorway') ||
      id.includes('band') ||
      id.includes('upright') ||
      id.includes('pulldown') ||
      id.includes('pullup') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('pullover') ||
      id.includes('bench') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('squat') ||
      id.includes('curl') ||
      id.includes('tricep') ||
      id.includes('skull') ||
      id.includes('plank') ||
      id.includes('calf') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_ROW_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasBarbellContext = name.includes('barbell') || equip.includes('barbell');

  if (
    (hasBarbellContext && name.includes('row')) ||
    name.includes('pendlay row') ||
    name.includes('yates row')
  ) {
    return true;
  }

  return false;
}

const SEATED_CABLE_ROW_EXACT_IDS = new Set([
  'seated_cable_row',
  'seated-cable-row',
  'sub-cable-seated-row',
  'sub-seated-cable-row',
  'cable_seated_row',
  'cable-seated-row',
  'cable_row',
  'cable-row',
  'low_row_cable',
  'low-row-cable',
  'seated_low_row',
  'seated-low-row',
]);

const NON_SEATED_CABLE_ROW_EXACT_IDS = new Set([
  'barbell_row',
  'sub-barbell-row',
  'barbell-row',
  'barbell_bent_over_row',
  'one_arm_dumbbell_row',
  'one-arm-dumbbell-row',
  'sub-one-arm-db-row',
  'bent-row-db',
  'sub-standing-hinge-row',
  'dumbbell_row',
  'dumbbell_bent_over_row',
  'chest_supported_row',
  'chest-supported-row',
  'sub-chest-supported-machine-row',
  'sub-chest-supported-db-row',
  'machine_row',
  'sub-machine-row',
  'resistance_band_row',
  'resistance-band-row',
  'sub-band-row',
  'seated-band-row',
  'band_row',
  'inverted_row',
  'inverted-row',
  'sub-inverted-row-horizontal',
  'sub-doorway-row',
  'doorway_row',
  'kettlebell_row',
  'barbell_upright_row',
  'upright_row',
  'face_pull',
  'lat_pulldown',
  'sub-lat-pulldown',
  'sub-band-lat-pulldown',
  'lat-pulldown-cable',
  'lat-pulldown-variant',
  'pull_up',
  'pull-up-standard',
  'assisted_pull_up',
  'chin_up',
  'reverse_pec_deck',
  'cable_biceps_curl',
  'sub-cable-bicep-curl',
  'cable-biceps-curl',
  'cable_triceps_pushdown',
  'sub-cable-pushdown',
  'overhead_cable_triceps_extension',
  'sub-overhead-cable-tricep',
  'cable_chest_fly',
  'sub-cable-chest-fly',
  'cable_lateral_raise',
  'sub-cable-lateral-raise',
  'barbell_ez_biceps_curl',
  'sub-barbell-bicep-curl',
]);

/**
 * Strictly identifies ONLY Seated Cable Row (Seated Cable Row / V-Bar / Wide Grip Cable Row)
 * exercises by canonical ID (`seated_cable_row`), substitution ID (`sub-cable-seated-row`),
 * visual key (`seated-cable-row`), or unambiguous Seated Cable Row name/equipment context.
 * Explicitly excludes Barbell Row, One-Arm Dumbbell Row, Dumbbell Bent-Over Row,
 * Chest-Supported Row, Resistance Band Row, Inverted Row, Kettlebell Row, Lat Pulldown,
 * and non-row cable exercises.
 */
export function isSeatedCableRowExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('barbell') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('one-arm') ||
    name.includes('one arm') ||
    name.includes('satu tangan') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('chest-supported') ||
    name.includes('chest supported') ||
    name.includes('t-bar') ||
    name.includes('t bar') ||
    name.includes('landmine') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('doorway') ||
    name.includes('kusen') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('lantai') ||
    name.includes('floor') ||
    name.includes('upright row') ||
    name.includes('upright-row') ||
    name.includes('face pull') ||
    name.includes('rear delt') ||
    name.includes('reverse pec deck') ||
    name.includes('reverse fly') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chinup') ||
    name.includes('pullover') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('shoulder press') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('squat') ||
    name.includes('curl') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('plank') ||
    name.includes('calf') ||
    name.includes('lunge') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('tricep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('skull') ||
    name.includes('dip') ||
    name.includes('bridge');

  const hasDisqualifyingEquip =
    equip.includes('barbell') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('smith') ||
    equip.includes('kusen') ||
    equip.includes('pull-up bar') ||
    equip.includes('pull up bar');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_SEATED_CABLE_ROW_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('one_arm') ||
      id.includes('one-arm') ||
      id.includes('kettlebell') ||
      id.includes('chest_supported') ||
      id.includes('chest-supported') ||
      id.includes('inverted') ||
      id.includes('doorway') ||
      id.includes('band') ||
      id.includes('upright') ||
      id.includes('pulldown') ||
      id.includes('pullup') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('pullover') ||
      id.includes('bench') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('squat') ||
      id.includes('curl') ||
      id.includes('tricep') ||
      id.includes('pushdown') ||
      id.includes('extension') ||
      id.includes('fly') ||
      id.includes('lateral') ||
      id.includes('skull') ||
      id.includes('plank') ||
      id.includes('calf') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (SEATED_CABLE_ROW_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasCableContext =
    name.includes('cable') ||
    name.includes('kabel') ||
    equip.includes('cable') ||
    equip.includes('kabel');

  if (
    name.includes('seated cable row') ||
    (hasCableContext && name.includes('row'))
  ) {
    return true;
  }

  return false;
}

const CHEST_SUPPORTED_ROW_EXACT_IDS = new Set([
  'chest_supported_row',
  'chest-supported-row',
  'sub-chest-supported-machine-row',
  'sub-chest-supported-row',
  'machine_chest_supported_row',
  'machine-chest-supported-row',
  'chest_supported_machine_row',
  'chest-supported-machine-row',
  'chest_supported_t_bar_row',
  'chest-supported-t-bar-row',
]);

const NON_CHEST_SUPPORTED_ROW_EXACT_IDS = new Set([
  'sub-chest-supported-db-row',
  'chest_supported_db_row',
  'chest-supported-db-row',
  'barbell_row',
  'sub-barbell-row',
  'barbell-row',
  'barbell_bent_over_row',
  'seated_cable_row',
  'seated-cable-row',
  'sub-cable-seated-row',
  'sub-seated-cable-row',
  'one_arm_dumbbell_row',
  'one-arm-dumbbell-row',
  'sub-one-arm-db-row',
  'bent-row-db',
  'sub-standing-hinge-row',
  'dumbbell_row',
  'dumbbell_bent_over_row',
  'resistance_band_row',
  'resistance-band-row',
  'sub-band-row',
  'seated-band-row',
  'band_row',
  'inverted_row',
  'inverted-row',
  'sub-inverted-row-horizontal',
  'sub-doorway-row',
  'doorway_row',
  'kettlebell_row',
  'barbell_upright_row',
  'upright_row',
  'face_pull',
  'lat_pulldown',
  'pull_up',
  'assisted_pull_up',
  'reverse_pec_deck',
]);

/**
 * Strictly identifies ONLY Chest-Supported Row (Machine / Plate-Loaded T-Bar Chest-Supported Row)
 * exercises by canonical ID (`chest_supported_row`), substitution ID (`sub-chest-supported-machine-row`),
 * visual key (`chest-supported-row`), or unambiguous Chest-Supported Machine Row name context.
 * Explicitly excludes Barbell Row, Seated Cable Row, One-Arm Dumbbell Row, Dumbbell Bent-Over Row,
 * Chest-Supported Dumbbell Row (`sub-chest-supported-db-row`), Resistance Band Row, Inverted Row,
 * Kettlebell Row, and non-row chest-supported exercises (lateral raise / rear delt fly).
 */
export function isChestSupportedRowExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('one-arm') ||
    name.includes('one arm') ||
    name.includes('satu tangan') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('doorway') ||
    name.includes('kusen') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('lantai') ||
    name.includes('floor') ||
    name.includes('upright row') ||
    name.includes('upright-row') ||
    name.includes('face pull') ||
    name.includes('rear delt') ||
    name.includes('reverse pec deck') ||
    name.includes('reverse fly') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chinup') ||
    name.includes('pullover') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('shoulder press') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('squat') ||
    name.includes('curl') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('plank') ||
    name.includes('calf') ||
    name.includes('lunge') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('tricep') ||
    name.includes('pushdown') ||
    name.includes('extension') ||
    name.includes('skull') ||
    name.includes('dip') ||
    name.includes('bridge');

  const hasDisqualifyingEquip =
    equip.includes('dumbbell') ||
    equip.includes('barbell') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('kettlebell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('smith') ||
    equip.includes('kusen') ||
    equip.includes('pull-up bar') ||
    equip.includes('pull up bar');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_CHEST_SUPPORTED_ROW_EXACT_IDS.has(id) ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('one_arm') ||
      id.includes('one-arm') ||
      id.includes('barbell') ||
      id.includes('cable') ||
      id.includes('kettlebell') ||
      id.includes('inverted') ||
      id.includes('doorway') ||
      id.includes('band') ||
      id.includes('upright') ||
      id.includes('pulldown') ||
      id.includes('pullup') ||
      id.includes('pull_up') ||
      id.includes('pull-up') ||
      id.includes('pullover') ||
      id.includes('bench_press') ||
      id.includes('chest_press') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('squat') ||
      id.includes('curl') ||
      id.includes('tricep') ||
      id.includes('fly') ||
      id.includes('lateral') ||
      id.includes('rear_delt') ||
      id.includes('skull') ||
      id.includes('plank') ||
      id.includes('calf') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (CHEST_SUPPORTED_ROW_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    (name.includes('chest-supported') || name.includes('chest supported')) &&
    name.includes('row')
  ) {
    return true;
  }

  return false;
}

const BARBELL_BACK_SQUAT_EXACT_IDS = new Set([
  'barbell_back_squat',
  'barbell-back-squat',
  'sub-barbell-back-squat',
  'barbell_squat',
  'barbell-squat',
  'sub-barbell-squat',
  'back_squat',
  'back-squat',
]);

const NON_BARBELL_BACK_SQUAT_EXACT_IDS = new Set([
  'smith_machine_squat',
  'smith-machine-squat',
  'sub-smith-squat',
  'sub-smith-machine-squat',
  'bodyweight_squat',
  'squat-bodyweight',
  'sub-bodyweight-squat',
  'sub-tempo-squat',
  'squat-variant',
  'goblet_squat',
  'dumbbell_goblet_squat',
  'kettlebell_goblet_squat',
  'sub-goblet-squat',
  'sub-kettlebell-goblet-squat',
  'bulgarian_split_squat',
  'sub-bulgarian-split-squat',
  'split_squat',
  'split-squat',
  'sub-db-split-squat-floor',
  'sub-static-floor-split-squat',
  'pistol_squat',
  'sub-pistol-squat-prog',
  'sumo_squat',
  'squat-sumo',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'seated_leg_curl',
  'seated-leg-curl',
  'sub-leg-curl',
  'barbell_conventional_deadlift',
  'romanian_deadlift',
  'barbell_row',
  'barbell_bench_press',
  'incline_bench_press',
  'barbell_ez_biceps_curl',
]);

/**
 * Strictly identifies ONLY Barbell Back Squat exercises by canonical ID
 * (`barbell_back_squat`), substitution ID (`sub-barbell-back-squat`), visual key
 * (`barbell-back-squat`), or unambiguous Barbell Back Squat name/equipment context.
 * Explicitly excludes Smith Machine Squat, Goblet Squat, Bodyweight Squat,
 * Bulgarian Split Squat, Static Split Squat, Pistol Squat, Sumo Squat, Front Squat,
 * Leg Press, Leg Extension, Seated Leg Curl, and Barbell Deadlift/RDL/Row.
 */
export function isBarbellBackSquatExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('smith') ||
    name.includes('goblet') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('air squat') ||
    name.includes('tempo squat') ||
    name.includes('wall squat') ||
    name.includes('jump squat') ||
    name.includes('split squat') ||
    name.includes('bulgarian') ||
    name.includes('pistol') ||
    name.includes('sumo') ||
    name.includes('single-leg') ||
    name.includes('single leg') ||
    name.includes('front squat') ||
    name.includes('hack squat') ||
    name.includes('overhead squat') ||
    name.includes('pendulum') ||
    name.includes('leg press') ||
    name.includes('leg extension') ||
    name.includes('leg curl') ||
    name.includes('calf') ||
    name.includes('jinjit') ||
    name.includes('lunge') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('good morning') ||
    name.includes('hip thrust') ||
    name.includes('bridge') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('shoulder press') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('curl') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('plank') ||
    name.includes('fly') ||
    name.includes('tricep') ||
    name.includes('skull') ||
    name.includes('dip');

  const hasDisqualifyingEquip =
    equip.includes('smith') ||
    equip.includes('dumbbell') ||
    equip.includes('kettlebell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('matras') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('machine') ||
    equip.includes('mesin');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_BARBELL_BACK_SQUAT_EXACT_IDS.has(id) ||
      id.includes('smith') ||
      id.includes('goblet') ||
      id.includes('dumbbell') ||
      id.includes('_db') ||
      id.includes('-db') ||
      id.includes('kettlebell') ||
      id.includes('bodyweight') ||
      id.includes('tempo') ||
      id.includes('bulgarian') ||
      id.includes('split') ||
      id.includes('pistol') ||
      id.includes('sumo') ||
      id.includes('front_squat') ||
      id.includes('front-squat') ||
      id.includes('hack') ||
      id.includes('leg_press') ||
      id.includes('leg-press') ||
      id.includes('leg_extension') ||
      id.includes('leg-extension') ||
      id.includes('leg_curl') ||
      id.includes('leg-curl') ||
      id.includes('calf') ||
      id.includes('lunge') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('bench') ||
      id.includes('chest') ||
      id.includes('shoulder') ||
      id.includes('row') ||
      id.includes('pulldown') ||
      id.includes('curl') ||
      id.includes('pushup') ||
      id.includes('plank') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (BARBELL_BACK_SQUAT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasBarbellContext = name.includes('barbell') || equip.includes('barbell');

  if (
    name.includes('barbell back squat') ||
    name.includes('back squat') ||
    (hasBarbellContext && name.includes('squat'))
  ) {
    return true;
  }

  return false;
}

const DUMBBELL_CHEST_FLY_EXACT_IDS = new Set([
  'dumbbell_floor_fly',
  'dumbbell_chest_fly',
  'dumbbell-chest-fly',
  'sub-db-chest-fly-bench',
  'flat_bench_dumbbell_fly',
  'flat-bench-dumbbell-fly',
  'incline_dumbbell_fly',
  'incline-dumbbell-fly',
]);

const NON_DUMBBELL_CHEST_FLY_EXACT_IDS = new Set([
  'sub-db-floor-fly',
  'dumbbell-floor-fly',
  'fb-split-5-2',
  'bp-1-3',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'dumbbell_rear_delt_fly',
  'sub-db-rear-delt-fly',
  'sub-cable-rear-delt-fly',
  'rear-delt-fly-variant',
  'dumbbell_bench_press',
  'dumbbell-chest-press',
  'sub-db-chest-press',
  'sub-incline-db-bench-press',
  'sub-db-floor-press',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'dumbbell_pullover',
  'dumbbell-pullover',
  'sub-db-pullover',
]);

/**
 * Strictly identifies ONLY Dumbbell Chest Fly (Flat Bench Dumbbell Fly & canonical
 * `dumbbell_floor_fly` capability "Dumbbell Chest Fly / Floor Fly") exercises.
 * Explicitly excludes separate Floor Fly matras-only entries (`sub-db-floor-fly`, `fb-split-5-2`,
 * `bp-1-3`), Pec Deck / Machine Chest Fly, Standing Cable Chest Fly, Dumbbell Bench Press,
 * Dumbbell Pullover, and Rear Delt Fly variations.
 */
export function isDumbbellChestFlyExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const isFloorFlyOnly =
    !name.includes('chest fly') &&
    !name.includes('bench') &&
    (name.includes('floor fly') || name.includes('di matras') || name.includes('di lantai'));

  const isMatrasOnlyEquip =
    !equip.includes('bench') &&
    (equip.includes('matras') || equip.includes('lantai') || /\bmat\b/.test(equip));

  const hasDisqualifyingName =
    isFloorFlyOnly ||
    name.includes('pec deck') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('crossover') ||
    name.includes('pullover') ||
    name.includes('rear delt') ||
    name.includes('reverse') ||
    name.includes('bahu belakang') ||
    name.includes('press') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('dip') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('lateral raise') ||
    name.includes('front raise') ||
    name.includes('row') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('curl') ||
    name.includes('tricep') ||
    name.includes('extension') ||
    name.includes('kickback') ||
    name.includes('skull') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('calf') ||
    name.includes('bridge');

  const hasDisqualifyingEquip =
    isMatrasOnlyEquip ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('pec deck') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('barbell') ||
    equip.includes('kettlebell') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_CHEST_FLY_EXACT_IDS.has(id) ||
      id.includes('floor-fly') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('cable') ||
      id.includes('pullover') ||
      id.includes('rear_delt') ||
      id.includes('rear-delt') ||
      id.includes('reverse') ||
      id.includes('press') ||
      id.includes('pushup') ||
      id.includes('push-up') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('band') ||
      id.includes('lateral') ||
      id.includes('row') ||
      id.includes('curl') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_CHEST_FLY_EXACT_IDS.has(id)) {
      return true;
    }
  }

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  if (hasDumbbellContext && name.includes('fly')) {
    return true;
  }

  return false;
}

const DUMBBELL_GOBLET_SQUAT_EXACT_IDS = new Set([
  'dumbbell_goblet_squat',
  'dumbbell-goblet-squat',
  'sub-db-goblet-squat',
  'goblet_squat',
  'goblet-squat',
  'sub-goblet-squat',
  'hyp-2-1',
]);

const NON_DUMBBELL_GOBLET_SQUAT_EXACT_IDS = new Set([
  'barbell_back_squat',
  'barbell-back-squat',
  'sub-barbell-back-squat',
  'smith_machine_squat',
  'smith-machine-squat',
  'sub-smith-squat',
  'bodyweight_squat',
  'squat-bodyweight',
  'sub-bodyweight-squat',
  'sub-tempo-squat',
  'squat-variant',
  'kettlebell_goblet_squat',
  'kettlebell-goblet-squat',
  'sub-kettlebell-goblet-squat',
  'bulgarian_split_squat',
  'sub-bulgarian-split-squat',
  'sub-deficit-bulgarian',
  'sub-db-split-squat-floor',
  'sub-static-floor-split-squat',
  'sub-pistol-squat-prog',
  'pistol_squat',
  'sumo_squat',
  'squat-sumo',
  'assisted_deep_squat_hold',
  'leg_press',
  'leg-press',
  'sub-leg-press',
  'leg_extension',
  'leg-extension',
  'sub-leg-extension',
  'seated_leg_curl',
  'dumbbell_romanian_deadlift',
  'sub-db-rdl-floor',
  'romanian_deadlift',
  'sub-barbell-rdl',
  'barbell_conventional_deadlift',
  'fb-1-1',
  'fb-split-1-1',
  'ul-2-1',
  'bp-5-1',
  'ppl-3-1',
]);

/**
 * Strictly identifies ONLY Dumbbell Goblet Squat exercises by canonical ID
 * (`dumbbell_goblet_squat`), substitution ID (`sub-db-goblet-squat`), Hypertrophy Day 2 ID
 * (`hyp-2-1`), or unambiguous Dumbbell Goblet Squat name/equipment.
 * Explicitly excludes Barbell Back Squat, Smith Machine Squat, Bodyweight Squat,
 * Kettlebell Goblet Squat, Split/Bulgarian/Pistol/Sumo Squat, Leg Press, Leg Extension,
 * Dumbbell RDL, and hybrid bodyweight fallback template slots.
 */
export function isDumbbellGobletSquatExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDisqualifyingName =
    name.includes('barbell') ||
    name.includes('smith') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('deep squat') ||
    name.includes('split squat') ||
    name.includes('bulgarian') ||
    name.includes('pistol') ||
    name.includes('single-leg') ||
    name.includes('single leg') ||
    name.includes('satu kaki') ||
    name.includes('lunge') ||
    name.includes('sumo') ||
    name.includes('thruster') ||
    name.includes('jump') ||
    name.includes('explosive') ||
    name.includes('eksplosif') ||
    name.includes('wall') ||
    name.includes('dinding') ||
    name.includes('hold') ||
    name.includes('hack') ||
    name.includes('leg press') ||
    name.includes('leg extension') ||
    name.includes('leg curl') ||
    name.includes('deadlift') ||
    /\brdl\b/.test(name) ||
    name.includes('bridge') ||
    name.includes('calf') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('pulldown') ||
    name.includes('row') ||
    name.includes('press') ||
    name.includes('fly') ||
    name.includes('curl') ||
    name.includes('extension') ||
    name.includes('plank') ||
    name.includes('raise') ||
    name.includes('dip');

  const hasDisqualifyingEquip =
    equip.includes('barbell') ||
    equip.includes('smith') ||
    equip.includes('machine') ||
    equip.includes('mesin') ||
    equip.includes('cable') ||
    equip.includes('kabel') ||
    equip.includes('kettlebell') ||
    equip.includes('bodyweight') ||
    equip.includes('tanpa alat') ||
    equip.includes('band') ||
    equip.includes('karet') ||
    equip.includes('lantai rata');

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_GOBLET_SQUAT_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('smith') ||
      id.includes('bodyweight') ||
      id.includes('kettlebell') ||
      id.includes('machine') ||
      id.includes('cable') ||
      id.includes('split') ||
      id.includes('bulgarian') ||
      id.includes('pistol') ||
      id.includes('lunge') ||
      id.includes('sumo') ||
      id.includes('leg_press') ||
      id.includes('leg-press') ||
      id.includes('leg_extension') ||
      id.includes('leg-extension') ||
      id.includes('deadlift') ||
      id.includes('rdl') ||
      id.includes('bench') ||
      id.includes('chest') ||
      id.includes('shoulder') ||
      id.includes('row') ||
      id.includes('pulldown') ||
      id.includes('curl') ||
      id.includes('pushup') ||
      id.includes('plank') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_GOBLET_SQUAT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (name.includes('goblet') && name.includes('squat')) {
    return true;
  }

  return false;
}

const DUMBBELL_RDL_EXACT_IDS = new Set([
  'dumbbell_romanian_deadlift',
  'dumbbell-romanian-deadlift',
  'dumbbell_rdl',
  'dumbbell-rdl',
  'sub-db-rdl-floor',
  'hyp-2-2',
  'bp-5-2',
  'ppl-3-2',
]);

const NON_DUMBBELL_RDL_EXACT_IDS = new Set([
  'romanian_deadlift',
  'romanian-deadlift',
  'barbell_romanian_deadlift',
  'barbell-romanian-deadlift',
  'barbell_rdl',
  'barbell-rdl',
  'sub-barbell-rdl',
  'sub-romanian-deadlift',
  'barbell_conventional_deadlift',
  'barbell-conventional-deadlift',
  'conventional_deadlift',
  'conventional-deadlift',
  'barbell_deadlift',
  'sub-barbell-deadlift',
  'bodyweight_rdl_hinge',
  'sub-single-leg-rdl',
  'single-leg-rdl',
  'single_leg_rdl',
  'single_leg_romanian_deadlift',
  'cal-3-4',
  'ex-1-3',
  'ex-3-1',
  'fb-split-3-1',
  'ul-5-1',
  'ppl-6-2',
  'sub-bodyweight-good-morning',
  'deadlift-rdl',
  'dumbbell_sumo_deadlift',
  'dumbbell-sumo-deadlift',
  'sumo_deadlift',
  'trap_bar_deadlift',
  'kettlebell_swing',
  'glute_bridge',
  'sub-glute-bridge',
  'seated_leg_curl',
  'sub-seated-leg-curl',
  'sliding_hamstring_curl',
  'dumbbell_goblet_squat',
  'sub-db-goblet-squat',
]);

/**
 * Strictly identifies ONLY Dumbbell Romanian Deadlift (RDL) exercises by canonical ID
 * (`dumbbell_romanian_deadlift`), substitution ID (`sub-db-rdl-floor`), Workout Menu IDs
 * (`hyp-2-2`, `bp-5-2`, `ppl-3-2`), or unambiguous Dumbbell Romanian Deadlift name.
 * Explicitly excludes Barbell RDL (`romanian_deadlift`, `sub-barbell-rdl`), Barbell Conventional
 * Deadlift (`barbell_conventional_deadlift`), Single-Leg RDL (`bodyweight_rdl_hinge`,
 * `sub-single-leg-rdl`), Bodyweight Hip Hinge (`ex-1-3`, `ex-3-1`), hybrid slash fallback
 * slots (`fb-split-3-1`, `ul-5-1`), Good Morning, Sumo Deadlift, Kettlebell Swing, Glute Bridge,
 * and Seated Leg Curl.
 */
export function isDumbbellRomanianDeadliftExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const hasDisqualifyingNameOrEquip =
    name.includes('barbell') ||
    name.includes('conventional') ||
    name.includes('single leg') ||
    name.includes('single-leg') ||
    name.includes('satu kaki') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('bodyweight') ||
    name.includes('tanpa alat') ||
    name.includes('hinge terkontrol') ||
    name.includes('good morning') ||
    name.includes('sumo') ||
    name.includes('trap bar') ||
    name.includes('trap-bar') ||
    name.includes('hex bar') ||
    name.includes('swing') ||
    name.includes('glute bridge') ||
    name.includes('sliding') ||
    name.includes('leg curl') ||
    name.includes('smith') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('band') ||
    name.includes('squat') ||
    name.includes('bench press') ||
    name.includes('press') ||
    name.includes('row') ||
    name.includes('curl') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    ((equip.includes('barbell') ||
      equip.includes('barbel') ||
      equip.includes('kettlebell') ||
      equip.includes('tanpa alat') ||
      equip.includes('bodyweight') ||
      equip.includes('matras') ||
      equip.includes('cable') ||
      equip.includes('band')) &&
      !hasDumbbellContext);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_RDL_EXACT_IDS.has(id) ||
      id.includes('barbell') ||
      id.includes('conventional') ||
      id.includes('single') ||
      id.includes('bodyweight') ||
      id.includes('kettlebell') ||
      id.includes('sumo') ||
      id.includes('trap') ||
      id.includes('good_morning') ||
      id.includes('good-morning') ||
      id.includes('bridge') ||
      id.includes('curl') ||
      id.includes('squat') ||
      id.includes('lunge') ||
      id.includes('bench') ||
      id.includes('row') ||
      id.includes('press') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_RDL_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    hasDumbbellContext &&
    (name.includes('romanian deadlift') || /\brdl\b/.test(name))
  ) {
    return true;
  }

  return false;
}

const OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_EXACT_IDS = new Set([
  'overhead_dumbbell_triceps_extension',
  'overhead-dumbbell-triceps-extension',
  'overhead_db_tricep_ext',
  'overhead-db-tricep-ext',
  'sub-overhead-db-tricep-ext',
  'hyp-1-5',
  'ul-1-4',
]);

const NON_OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_EXACT_IDS = new Set([
  'overhead_cable_triceps_extension',
  'overhead-cable-triceps-extension',
  'sub-overhead-cable-tricep-ext',
  'cable_triceps_pushdown',
  'cable-triceps-pushdown',
  'sub-cable-tricep-pushdown',
  'skull_crusher',
  'skull-crusher',
  'sub-skull-crusher',
  'tricep-extension',
  'dumbbell_triceps_kickback',
  'dumbbell-triceps-kickback',
  'sub-db-tricep-kickback',
  'band_overhead_triceps_extension',
  'sub-band-overhead-tricep-ext',
  'parallel_bar_dips',
  'floor_tricep_dips',
  'dumbbell_shoulder_press',
  'dumbbell_biceps_curl',
  'hammer_curl',
  'dumbbell_chest_press',
  'dumbbell_chest_fly',
]);

/**
 * Strictly identifies ONLY Overhead Dumbbell Triceps Extension exercises by canonical ID
 * (`overhead_dumbbell_triceps_extension`), substitution ID (`sub-overhead-db-tricep-ext`),
 * Workout Menu IDs (`hyp-1-5`, `ul-1-4`), or unambiguous Overhead Dumbbell Triceps Extension
 * name/equipment. Explicitly excludes Overhead Cable Triceps Extension, Cable Triceps Pushdown,
 * Skull Crusher, Dumbbell Triceps Kickback, Resistance Band Overhead Extension, and Dips.
 */
export function isOverheadDumbbellTricepsExtensionExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const hasDisqualifyingNameOrEquip =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('rope') ||
    name.includes('tali') ||
    name.includes('pushdown') ||
    name.includes('push-down') ||
    name.includes('skull crusher') ||
    name.includes('skullcrusher') ||
    name.includes('lying') ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('kickback') ||
    name.includes('band') ||
    name.includes('karet') ||
    /\bdips?\b/.test(name) ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    name.includes('curl') ||
    name.includes('row') ||
    name.includes('fly') ||
    name.includes('lateral raise') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('pulldown') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    ((equip.includes('cable') ||
      equip.includes('kabel') ||
      equip.includes('rope') ||
      equip.includes('barbell') ||
      equip.includes('ez-bar') ||
      equip.includes('ez bar') ||
      equip.includes('band') ||
      equip.includes('karet') ||
      equip.includes('kettlebell') ||
      equip.includes('machine') ||
      equip.includes('mesin') ||
      equip.includes('bodyweight') ||
      equip.includes('tanpa alat') ||
      equip.includes('matras')) &&
      !hasDumbbellContext);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_EXACT_IDS.has(id) ||
      id.includes('cable') ||
      id.includes('pushdown') ||
      id.includes('skull') ||
      id.includes('kickback') ||
      id.includes('band') ||
      id.includes('barbell') ||
      id.includes('ez-bar') ||
      id.includes('ez_bar') ||
      id.includes('dips') ||
      id.includes('curl') ||
      id.includes('press') ||
      id.includes('row') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    hasDumbbellContext &&
    name.includes('overhead') &&
    (name.includes('tricep') || name.includes('trisep') || name.includes('extension'))
  ) {
    return true;
  }

  return false;
}

const DUMBBELL_REAR_DELT_FLY_EXACT_IDS = new Set([
  'dumbbell_rear_delt_fly',
  'dumbbell-rear-delt-fly',
  'dumbbell_bent_over_rear_delt_fly',
  'dumbbell-bent-over-rear-delt-fly',
  'sub-db-rear-delt-fly',
  'hyp-4-3',
  'bp-4-3',
  'ppl-2-3',
]);

const NON_DUMBBELL_REAR_DELT_FLY_EXACT_IDS = new Set([
  'reverse_pec_deck',
  'reverse-pec-deck',
  'sub-reverse-pec-deck',
  'machine_rear_delt_fly',
  'machine-rear-delt-fly',
  'cable_rear_delt_fly',
  'cable-rear-delt-fly',
  'sub-cable-rear-delt-fly',
  'rear-delt-fly-variant',
  'band_rear_delt_pull_apart',
  'dumbbell_lateral_raise',
  'dumbbell-lateral-raise',
  'sub-db-lateral-raises',
  'lateral-raise-db',
  'cable_lateral_raise',
  'cable-lateral-raise',
  'sub-cable-lateral-raise',
  'face_pull',
  'chest_supported_row',
  'chest-supported-row',
  'sub-chest-supported-db-row',
  'dumbbell_floor_fly',
  'dumbbell_chest_fly',
  'dumbbell-chest-fly',
  'sub-db-chest-fly-bench',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
]);

/**
 * Strictly identifies ONLY Dumbbell Rear Delt Fly exercises by canonical ID
 * (`dumbbell_rear_delt_fly`), substitution ID (`sub-db-rear-delt-fly`),
 * Workout Menu IDs (`hyp-4-3`, `bp-4-3`, `ppl-2-3`), or unambiguous Dumbbell Rear Delt Fly
 * name/equipment. Explicitly excludes Reverse Pec Deck / Machine Rear Delt Fly,
 * Cable Rear Delt Fly, Band Rear Delt Pull-Apart, Dumbbell Lateral Raise, Face Pull,
 * and Chest-Supported Row.
 */
export function isDumbbellRearDeltFlyExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const hasDisqualifyingNameOrEquip =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('pec deck') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('pull-apart') ||
    name.includes('pull apart') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('lateral raise') ||
    name.includes('front raise') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    name.includes('face pull') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    /\brows?\b/.test(name) ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    name.includes('push-up') ||
    name.includes('pushup') ||
    name.includes('pushdown') ||
    name.includes('curl') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('chest press') ||
    name.includes('bench press') ||
    ((equip.includes('cable') ||
      equip.includes('kabel') ||
      equip.includes('machine') ||
      equip.includes('mesin') ||
      equip.includes('pec deck') ||
      equip.includes('band') ||
      equip.includes('karet') ||
      equip.includes('barbell') ||
      equip.includes('kettlebell') ||
      equip.includes('bodyweight') ||
      equip.includes('tanpa alat') ||
      equip.includes('matras')) &&
      !hasDumbbellContext);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_REAR_DELT_FLY_EXACT_IDS.has(id) ||
      id.includes('reverse_pec') ||
      id.includes('reverse-pec') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('band') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('lateral') ||
      id.includes('face_pull') ||
      id.includes('face-pull') ||
      id.includes('chest_fly') ||
      id.includes('chest-fly') ||
      id.includes('floor_fly') ||
      id.includes('floor-fly') ||
      id.includes('row') ||
      id.includes('press') ||
      id.includes('curl') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_REAR_DELT_FLY_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    hasDumbbellContext &&
    (name.includes('rear delt') || name.includes('reverse fly') || name.includes('posterior delt'))
  ) {
    return true;
  }

  return false;
}

const DUMBBELL_PULLOVER_EXACT_IDS = new Set([
  'dumbbell_pullover',
  'dumbbell-pullover',
  'sub-db-pullover',
]);

const NON_DUMBBELL_PULLOVER_EXACT_IDS = new Set([
  'dumbbell_floor_fly',
  'dumbbell_chest_fly',
  'dumbbell-chest-fly',
  'sub-db-chest-fly-bench',
  'sub-db-floor-fly',
  'pec_deck_fly',
  'pec-deck-fly',
  'sub-pec-deck-fly',
  'cable_chest_fly',
  'cable-chest-fly',
  'sub-cable-chest-fly',
  'dumbbell_bench_press',
  'dumbbell-chest-press',
  'sub-db-chest-press',
  'sub-incline-db-bench-press',
  'sub-db-floor-press',
  'barbell_bench_press',
  'incline_bench_press',
  'machine_chest_press',
  'cable_pullover',
  'cable-pullover',
  'sub-cable-pullover',
  'straight_arm_pulldown',
  'straight-arm-pulldown',
  'sub-straight-arm-pulldown',
  'lat_pulldown',
  'sub-lat-pulldown',
  'pull_up',
  'overhead_dumbbell_triceps_extension',
  'sub-overhead-db-tricep-ext',
  'skull_crusher',
  'sub-skull-crusher',
  'dumbbell_rear_delt_fly',
  'sub-db-rear-delt-fly',
  'bent-row-db',
]);

/**
 * Strictly identifies ONLY Dumbbell Pullover exercises by canonical ID (`dumbbell_pullover`),
 * substitution ID (`sub-db-pullover`), or unambiguous Dumbbell Pullover name/equipment.
 * Explicitly excludes Dumbbell Chest Fly, Dumbbell Floor Fly, Dumbbell Bench Press,
 * Cable Pullover, Straight-Arm Pulldown, Barbell/Machine/Band Pullover, and Triceps Extensions.
 */
export function isDumbbellPulloverExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const hasDisqualifyingNameOrEquip =
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('straight arm') ||
    name.includes('straight-arm') ||
    name.includes('barbell') ||
    name.includes('ez-bar') ||
    name.includes('ez bar') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('chest fly') ||
    name.includes('floor fly') ||
    name.includes('pec deck') ||
    name.includes('rear delt') ||
    name.includes('reverse fly') ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('floor press') ||
    name.includes('shoulder press') ||
    name.includes('tricep') ||
    name.includes('trisep') ||
    name.includes('skull crusher') ||
    name.includes('pulldown') ||
    name.includes('pull-up') ||
    name.includes('pullup') ||
    /\brows?\b/.test(name) ||
    name.includes('curl') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    ((equip.includes('cable') ||
      equip.includes('kabel') ||
      equip.includes('barbell') ||
      equip.includes('kettlebell') ||
      equip.includes('machine') ||
      equip.includes('mesin') ||
      equip.includes('band') ||
      equip.includes('karet') ||
      equip.includes('bodyweight') ||
      equip.includes('tanpa alat') ||
      equip.includes('matras')) &&
      !hasDumbbellContext);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_PULLOVER_EXACT_IDS.has(id) ||
      id.includes('cable') ||
      id.includes('straight_arm') ||
      id.includes('straight-arm') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('machine') ||
      id.includes('band') ||
      id.includes('chest_fly') ||
      id.includes('chest-fly') ||
      id.includes('floor_fly') ||
      id.includes('floor-fly') ||
      id.includes('pec_deck') ||
      id.includes('pec-deck') ||
      id.includes('bench_press') ||
      id.includes('bench-press') ||
      id.includes('chest_press') ||
      id.includes('chest-press') ||
      id.includes('floor_press') ||
      id.includes('floor-press') ||
      id.includes('tricep') ||
      id.includes('skull') ||
      id.includes('pulldown') ||
      id.includes('row') ||
      id.includes('curl') ||
      id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_PULLOVER_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (hasDumbbellContext && (name.includes('pullover') || name.includes('pull-over') || name.includes('pull over'))) {
    return true;
  }

  return false;
}

const DUMBBELL_SUMO_DEADLIFT_EXACT_IDS = new Set([
  'dumbbell_sumo_deadlift',
  'dumbbell-sumo-deadlift',
  'sub-db-sumo-deadlift',
  'hyp-5-1',
]);

const NON_DUMBBELL_SUMO_DEADLIFT_EXACT_IDS = new Set([
  'dumbbell_romanian_deadlift',
  'dumbbell-rdl',
  'sub-db-rdl-floor',
  'hyp-2-2',
  'bp-5-2',
  'ppl-3-2',
  'sumo_deadlift',
  'barbell_sumo_deadlift',
  'barbell-sumo-deadlift',
  'sub-barbell-sumo-deadlift',
  'dumbbell_conventional_deadlift',
  'dumbbell-conventional-deadlift',
  'sub-db-conventional-deadlift',
  'barbell_conventional_deadlift',
  'sub-barbell-conventional-deadlift',
  'romanian_deadlift',
  'barbell-rdl',
  'sub-barbell-rdl',
  'bodyweight_rdl_hinge',
  'single-leg-rdl',
  'sub-single-leg-rdl',
  'deadlift-rdl',
  'dumbbell_goblet_squat',
  'dumbbell-goblet-squat',
  'sub-db-goblet-squat',
  'squat-sumo',
  'kettlebell_swing',
  'kettlebell_goblet_squat',
]);

/**
 * Strictly identifies ONLY Dumbbell Sumo Deadlift exercises by canonical ID
 * (`dumbbell_sumo_deadlift`), Workout Menu ID (`hyp-5-1`), or unambiguous Dumbbell Sumo Deadlift
 * name/equipment. Explicitly excludes Dumbbell Romanian Deadlift (RDL), Barbell Sumo Deadlift,
 * Dumbbell Conventional Deadlift, Barbell Conventional Deadlift, Barbell RDL, Single-Leg RDL,
 * Dumbbell Goblet Squat, and Bodyweight Sumo Squat.
 */
export function isDumbbellSumoDeadliftExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasDumbbellContext =
    name.includes('dumbbell') || /\bdb\b/.test(name) || equip.includes('dumbbell');

  const hasDisqualifyingNameOrEquip =
    name.includes('romanian') ||
    /\brdl\b/.test(name) ||
    name.includes('conventional') ||
    name.includes('single-leg') ||
    name.includes('single leg') ||
    name.includes('stiff-leg') ||
    name.includes('stiff leg') ||
    name.includes('trap bar') ||
    name.includes('trap-bar') ||
    name.includes('good morning') ||
    name.includes('squat') ||
    name.includes('lunge') ||
    name.includes('bridge') ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name) ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('band') ||
    name.includes('karet') ||
    name.includes('swing') ||
    name.includes('thruster') ||
    name.includes('row') ||
    name.includes('press') ||
    name.includes('pullover') ||
    name.includes('curl') ||
    name.includes('fly') ||
    name.includes('plank') ||
    ((equip.includes('barbell') ||
      equip.includes('kettlebell') ||
      equip.includes('cable') ||
      equip.includes('kabel') ||
      equip.includes('machine') ||
      equip.includes('mesin') ||
      equip.includes('band') ||
      equip.includes('karet') ||
      equip.includes('trap bar') ||
      equip.includes('bodyweight') ||
      equip.includes('tanpa alat') ||
      equip.includes('matras')) &&
      !hasDumbbellContext);

  if (hasDisqualifyingNameOrEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_DUMBBELL_SUMO_DEADLIFT_EXACT_IDS.has(id) ||
      id.includes('romanian') ||
      id.includes('rdl') ||
      id.includes('conventional') ||
      id.includes('single') ||
      id.includes('stiff') ||
      id.includes('trap') ||
      id.includes('barbell') ||
      id.includes('kettlebell') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('band') ||
      id.includes('squat') ||
      id.includes('lunge') ||
      id.includes('bridge') ||
      id.includes('swing') ||
      id.includes('thruster') ||
      id.includes('row') ||
      id.includes('press') ||
      id.includes('pullover') ||
      id.includes('variant')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (DUMBBELL_SUMO_DEADLIFT_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (hasDumbbellContext && name.includes('sumo') && name.includes('deadlift')) {
    return true;
  }

  return false;
}

const RESISTANCE_BAND_LAT_PULLDOWN_EXACT_IDS = new Set([
  'resistance_band_lat_pulldown',
  'resistance-band-lat-pulldown',
  'seated_resistance_band_lat_pulldown',
  'seated-resistance-band-lat-pulldown',
  'sub-band-lat-pulldown',
]);

const NON_RESISTANCE_BAND_LAT_PULLDOWN_EXACT_IDS = new Set([
  'lat_pulldown',
  'sub-lat-pulldown',
  'lat-pulldown-cable',
  'lat-pulldown',
  'lat-pulldown-variant',
  'pull_up',
  'sub-pull-up',
  'sub-pullup-clean',
  'pull-up-standard',
  'assisted_pull_up',
  'sub-assisted-pullup',
  'assisted-pull-up',
  'chin_up',
  'sub-chin-up',
  'sub-chinup-clean',
  'seated_cable_row',
  'sub-cable-seated-row',
  'seated-cable-row',
  'resistance_band_row',
  'sub-band-row',
  'seated-band-row',
  'inverted_row',
  'sub-inverted-row',
  'inverted-row',
  'barbell_row',
  'sub-barbell-row',
  'chest_supported_row',
  'one_arm_dumbbell_row',
  'dumbbell_shoulder_press',
  'seated_shoulder_press',
  'machine_shoulder_press',
  'band_shoulder_press',
  'straight_arm_pulldown',
  'floor-lat-pull',
  'dumbbell_pullover',
  'sub-db-pullover',
  'cable_triceps_pushdown',
  'overhead_cable_triceps_extension',
  'sub-band-overhead-tricep-ext',
]);

/**
 * Strictly identifies ONLY Seated / Kneeling / Overhead Resistance Band Lat Pulldown exercises
 * by canonical ID (`resistance_band_lat_pulldown`), substitution ID (`sub-band-lat-pulldown`),
 * or unambiguous Resistance Band + Pulldown name/equipment. Explicitly excludes Cable / Machine
 * Lat Pulldown (`lat_pulldown`), Pull-Up (`pull_up`, `sub-assisted-pullup`), Seated Cable Row
 * (`seated_cable_row`), Resistance Band Row (`resistance_band_row`), Resistance Band Shoulder Press,
 * Straight-Arm Cable Pulldown, Floor Lat Pull, and Pullovers.
 */
export function isResistanceBandLatPulldownExercise(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  if (!exercise) return false;

  const ids = [
    exercise.id,
    exercise.exerciseId,
    exercise.canonicalId,
    exercise.capabilityExerciseId,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);

  const name = (exercise.name || exercise.exerciseName || '').trim().toLowerCase();
  const equip = (exercise.equipment || '').trim().toLowerCase();

  const hasBandContext =
    name.includes('resistance band') ||
    /\bband\b/.test(name) ||
    name.includes('karet') ||
    equip.includes('resistance band') ||
    /\bband\b/.test(equip) ||
    equip.includes('karet');

  const hasDisqualifyingName =
    name.includes('pull-up') ||
    name.includes('pull up') ||
    name.includes('pullup') ||
    name.includes('chin-up') ||
    name.includes('chin up') ||
    name.includes('chinup') ||
    name.includes('assisted') ||
    name.includes('berbantuan') ||
    name.includes('counterweight') ||
    name.includes('cable row') ||
    name.includes('seated row') ||
    name.includes('band row') ||
    (name.includes('row') && !name.includes('pulldown')) ||
    name.includes('inverted') ||
    name.includes('australian') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    /\bohp\b/.test(name) ||
    name.includes('bench press') ||
    name.includes('chest press') ||
    name.includes('floor press') ||
    name.includes('pallof') ||
    name.includes('pushdown') ||
    name.includes('tricep') ||
    name.includes('extension') ||
    name.includes('ekstensi') ||
    name.includes('curl') ||
    name.includes('fly') ||
    name.includes('raise') ||
    name.includes('pullover') ||
    name.includes('face pull') ||
    name.includes('pull-apart') ||
    name.includes('pull apart') ||
    name.includes('floor lat pull') ||
    name.includes('cobra') ||
    name.includes('y-t-w') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('lunge') ||
    name.includes('plank') ||
    name.includes('cable') ||
    name.includes('kabel') ||
    name.includes('machine') ||
    name.includes('mesin') ||
    name.includes('dumbbell') ||
    /\bdb\b/.test(name) ||
    name.includes('barbell') ||
    name.includes('kettlebell') ||
    /\bkb\b/.test(name);

  const hasDisqualifyingEquip =
    (equip.includes('cable') ||
      equip.includes('kabel') ||
      equip.includes('machine') ||
      equip.includes('mesin') ||
      equip.includes('pull-up bar') ||
      equip.includes('pull up bar') ||
      equip.includes('palang') ||
      equip.includes('counterweight') ||
      equip.includes('dumbbell') ||
      equip.includes('barbell') ||
      equip.includes('kettlebell')) &&
    !hasBandContext;

  if (hasDisqualifyingName || hasDisqualifyingEquip) {
    return false;
  }

  for (const id of ids) {
    if (
      NON_RESISTANCE_BAND_LAT_PULLDOWN_EXACT_IDS.has(id) ||
      id.includes('pullup') ||
      id.includes('pull-up') ||
      id.includes('pull_up') ||
      id.includes('chin') ||
      id.includes('assisted') ||
      id.includes('inverted') ||
      id.includes('row') ||
      id.includes('shoulder') ||
      id.includes('press') ||
      id.includes('pushdown') ||
      id.includes('pullover') ||
      id.includes('cable') ||
      id.includes('machine') ||
      id.includes('floor-lat') ||
      id.includes('straight_arm') ||
      id.includes('straight-arm')
    ) {
      return false;
    }
  }

  for (const id of ids) {
    if (RESISTANCE_BAND_LAT_PULLDOWN_EXACT_IDS.has(id)) {
      return true;
    }
  }

  if (
    hasBandContext &&
    (name.includes('pulldown') || name.includes('pull down') || name.includes('pull-down'))
  ) {
    return true;
  }

  return false;
}
