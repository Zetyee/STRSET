import {
  CapabilityHistoryEntry,
  DumbbellExerciseRecord,
  DumbbellLoadType,
  Exercise,
  ExercisePerformanceLog,
  FitnessAssessmentSession,
  FitnessTestRecord,
  ResistanceEquipmentType,
  ResistanceExerciseCategory,
  UserProfile,
  WorkoutProgram,
} from '../types';
import {
  ALL_CAPABILITY_EXERCISES,
  CAPABILITY_BY_ID,
  CapabilityCategory,
  CapabilityMeasurementMode,
  ExerciseCapabilityDefinition,
  getAvailableCapabilities,
  getCapabilityMeasurementMode,
} from '../data/capabilitiesRegistry';
import { GymAssessmentExerciseDefinition } from '../data/gymAssessmentExercises';
import { getLocalDateString, resolveLocalDateString } from './dateService';

export type CapabilityRecordSource =
  | 'progressive_overload'
  | 'manual_capability'
  | 'initial_assessment';

export interface CapabilityBaselineReference {
  reps?: number;
  durationSeconds?: number;
  weightKg?: number;
  sets?: number;
  loadType?: DumbbellLoadType;
  movementVariation?: string;
  measuredDate?: string;
}

export interface ResolvedBodyweightCapability {
  definition: ExerciseCapabilityDefinition;
  record: FitnessTestRecord;
  source: CapabilityRecordSource;
  measuredDate: string;
  baseline?: CapabilityBaselineReference;
}

export interface ResolvedResistanceCapability {
  definition: ExerciseCapabilityDefinition;
  record: DumbbellExerciseRecord;
  source: CapabilityRecordSource;
  measuredDate: string;
  baseline?: CapabilityBaselineReference;
}

export interface EffectiveCapabilitiesSummary {
  bodyweightMap: Record<string, ResolvedBodyweightCapability>;
  resistanceMap: Record<string, ResolvedResistanceCapability>;
  recordedCount: number;
  lastUpdatedDate: string;
  progressiveOverloadSyncedCount: number;
}

export interface CapabilityMappingResult {
  definition: ExerciseCapabilityDefinition;
  capabilityExerciseId: string;
  movementVariation?: string;
  loadType?: DumbbellLoadType;
}

const DIRECT_ID_ALIASES: Record<string, string> = {
  // Assessment / legacy IDs
  push_up: 'push_up',
  pushup: 'push_up',
  pull_up: 'pull_up',
  pullup: 'pull_up',
  bodyweight_squat: 'bodyweight_squat',
  squat: 'bodyweight_squat',
  bodyweight_lunge: 'bodyweight_lunge',
  lunge: 'bodyweight_lunge',
  plank: 'plank',
  glute_bridge: 'glute_bridge',
  inverted_row: 'inverted_row',
  bodyweight_dips: 'bodyweight_dips',
  dumbbell_shoulder_press: 'dumbbell_shoulder_press',
  dumbbell_lateral_raise: 'dumbbell_lateral_raise',
  dumbbell_bench_press: 'dumbbell_bench_press',
  dumbbell_chest_press: 'dumbbell_bench_press',
  dumbbell_biceps_curl: 'dumbbell_biceps_curl',
  hammer_curl: 'hammer_curl',
  one_arm_dumbbell_row: 'one_arm_dumbbell_row',
  dumbbell_romanian_deadlift: 'dumbbell_romanian_deadlift',
  dumbbell_goblet_squat: 'dumbbell_goblet_squat',
  overhead_dumbbell_triceps_extension: 'overhead_dumbbell_triceps_extension',
  barbell_bench_press: 'barbell_bench_press',
  incline_bench_press: 'incline_bench_press',
  machine_chest_press: 'machine_chest_press',
  pec_deck_fly: 'pec_deck_fly',
  seated_shoulder_press: 'seated_shoulder_press',
  cable_lateral_raise: 'cable_lateral_raise',
  lat_pulldown: 'lat_pulldown',
  seated_cable_row: 'seated_cable_row',
  barbell_row: 'barbell_row',
  chest_supported_row: 'chest_supported_row',
  cable_triceps_pushdown: 'cable_triceps_pushdown',
  barbell_ez_biceps_curl: 'barbell_ez_biceps_curl',
  preacher_curl: 'preacher_curl',
  cable_biceps_curl: 'cable_biceps_curl',
  barbell_back_squat: 'barbell_back_squat',
  leg_press: 'leg_press',
  leg_extension: 'leg_extension',
  seated_leg_curl: 'seated_leg_curl',
  romanian_deadlift: 'romanian_deadlift',
  standing_calf_raise: 'standing_calf_raise',
  pike_push_up: 'pike_push_up',
  bodyweight_rdl_hinge: 'bodyweight_rdl_hinge',
  sliding_hamstring_curl: 'sliding_hamstring_curl',
  standing_side_leg_lift: 'standing_side_leg_lift',
  bodyweight_thruster: 'bodyweight_thruster',
  mountain_climbers: 'mountain_climbers',
  bicycle_crunches: 'bicycle_crunches',
  russian_twist: 'russian_twist',
  weighted_crunch: 'weighted_crunch',
  pallof_press: 'pallof_press',
  hanging_leg_raise: 'hanging_leg_raise',
  lying_leg_raise: 'lying_leg_raise',
  resistance_band_row: 'resistance_band_row',
  resistance_band_lat_pulldown: 'resistance_band_lat_pulldown',
  dumbbell_floor_fly: 'dumbbell_floor_fly',
  dumbbell_rear_delt_fly: 'dumbbell_rear_delt_fly',
  dumbbell_triceps_kickback: 'dumbbell_triceps_kickback',
  dumbbell_pullover: 'dumbbell_pullover',
  dumbbell_sumo_deadlift: 'dumbbell_sumo_deadlift',
  dumbbell_thruster: 'dumbbell_thruster',
  machine_shoulder_press: 'machine_shoulder_press',
  overhead_cable_triceps_extension: 'overhead_cable_triceps_extension',
  assisted_pull_up: 'assisted_pull_up',
  barbell_conventional_deadlift: 'barbell_conventional_deadlift',

  // Program engine substitution IDs
  'sub-archer-pushup': 'push_up',
  'sub-deficit-decline-pushup': 'push_up',
  'sub-decline-pushup': 'push_up',
  'sub-diamond-pushup': 'push_up',
  'sub-tempo-pushup': 'push_up',
  'sub-standard-floor-pushup': 'push_up',
  'sub-knee-neutral-pushup': 'push_up',
  'sub-wall-pushup': 'push_up',
  'sub-floor-press': 'dumbbell_bench_press',
  'sub-flat-db-bench-press': 'dumbbell_bench_press',
  'sub-incline-db-bench-press': 'dumbbell_bench_press',
  'sub-db-floor-fly': 'dumbbell_floor_fly',
  'sub-machine-chest-press': 'machine_chest_press',
  'sub-pec-deck-fly': 'pec_deck_fly',
  'sub-barbell-bench-press': 'barbell_bench_press',
  'sub-deficit-elevated-row': 'inverted_row',
  'sub-inverted-row-horizontal': 'inverted_row',
  'sub-doorway-row': 'inverted_row',
  'sub-band-row': 'resistance_band_row',
  'sub-db-rear-delt-fly': 'dumbbell_rear_delt_fly',
  'sub-db-pullover': 'dumbbell_pullover',
  'sub-heavy-db-row': 'one_arm_dumbbell_row',
  'sub-one-arm-db-row': 'one_arm_dumbbell_row',
  'sub-standing-hinge-row': 'one_arm_dumbbell_row',
  'sub-barbell-row': 'barbell_row',
  'sub-cable-seated-row': 'seated_cable_row',
  'sub-chest-supported-machine-row': 'chest_supported_row',
  'sub-chest-supported-db-row': 'chest_supported_row',
  'sub-c2b-lsit-pullup': 'pull_up',
  'sub-archer-pullup': 'pull_up',
  'sub-weighted-pullup': 'pull_up',
  'sub-pullup-clean': 'pull_up',
  'sub-chinup-clean': 'pull_up',
  'sub-negative-pullup': 'pull_up',
  'sub-assisted-pullup': 'pull_up',
  'sub-band-lat-pulldown': 'resistance_band_lat_pulldown',
  'sub-lat-pulldown': 'lat_pulldown',
  'sub-machine-shoulder-press': 'machine_shoulder_press',
  'sub-barbell-ohp': 'seated_shoulder_press',
  'sub-seated-db-shoulder-press': 'dumbbell_shoulder_press',
  'sub-db-standing-press': 'dumbbell_shoulder_press',
  'sub-floor-pike-pushup': 'pike_push_up',
  'sub-wall-overhead-reach': 'pike_push_up',
  'sub-reverse-lunge-floor': 'bodyweight_lunge',
  'sub-static-floor-split-squat': 'bodyweight_lunge',
  'sub-bulgarian-split-squat': 'bodyweight_lunge',
  'sub-barbell-deadlift': 'barbell_conventional_deadlift',
  'sub-barbell-rdl': 'romanian_deadlift',
  'sub-seated-leg-curl': 'seated_leg_curl',
  'sub-db-rdl-floor': 'dumbbell_romanian_deadlift',
  'sub-single-leg-rdl': 'bodyweight_rdl_hinge',
  'sub-sliding-leg-curl': 'sliding_hamstring_curl',
  'sub-bodyweight-good-morning': 'bodyweight_rdl_hinge',
  'sub-leg-press': 'leg_press',
  'sub-leg-extension': 'leg_extension',
  'sub-barbell-back-squat': 'barbell_back_squat',
  'sub-db-goblet-squat': 'dumbbell_goblet_squat',
  'sub-tempo-squat': 'bodyweight_squat',
  'sub-bodyweight-squat': 'bodyweight_squat',
  'sub-glute-bridge': 'glute_bridge',
  'sub-glute-bridge-hinge': 'glute_bridge',
  'sub-long-lever-plank': 'plank',
  'sub-plank-shoulder-taps': 'plank',
  'sub-forearm-plank': 'plank',
  'sub-straight-leg-raise': 'lying_leg_raise',
  'sub-hanging-toes-bar': 'hanging_leg_raise',
  'sub-hanging-knee-raise': 'hanging_leg_raise',
  'sub-cable-lateral-raise': 'cable_lateral_raise',
  'sub-cable-tricep-pushdown': 'cable_triceps_pushdown',
  'sub-barbell-bicep-curl': 'barbell_ez_biceps_curl',
  'sub-cable-bicep-curl': 'cable_biceps_curl',
  'sub-preacher-curl-machine': 'preacher_curl',
  'sub-db-lateral-raises': 'dumbbell_lateral_raise',
  'sub-db-hammer-curls': 'hammer_curl',
  'sub-db-bicep-curl': 'dumbbell_biceps_curl',
  'sub-db-concentration-curl': 'dumbbell_biceps_curl',
  'sub-overhead-db-tricep-ext': 'overhead_dumbbell_triceps_extension',
  'sub-db-tricep-kickback': 'dumbbell_triceps_kickback',
  'sub-standing-db-calf-raise': 'standing_calf_raise',
  'sub-standing-calf-raises': 'standing_calf_raise',
  'sub-seated-calf-press': 'standing_calf_raise',
  'sub-incline-barbell-press': 'incline_bench_press',
  'sub-cable-rear-delt-fly': 'reverse_pec_deck',
  'sub-overhead-cable-tricep-ext': 'overhead_cable_triceps_extension',
  'sub-weighted-crunch': 'weighted_crunch',
  'sub-russian-twist': 'russian_twist',
  'sub-pallof-press': 'pallof_press',
  cable_chest_fly: 'cable_chest_fly',
  reverse_pec_deck: 'reverse_pec_deck',
  skull_crusher: 'skull_crusher',
  smith_machine_squat: 'smith_machine_squat',
  'sub-cable-chest-fly': 'cable_chest_fly',
  'sub-reverse-pec-deck': 'reverse_pec_deck',
  'sub-skull-crusher': 'skull_crusher',
  'sub-smith-squat': 'smith_machine_squat',
  'sub-machine-calf-raise': 'standing_calf_raise',
  'sub-db-chest-fly-bench': 'dumbbell_floor_fly',
  'sub-forward-bodyweight-lunge': 'bodyweight_lunge',
  'sub-bodyweight-thruster': 'bodyweight_thruster',
  'sub-mountain-climbers': 'mountain_climbers',
  'sub-bicycle-crunches': 'bicycle_crunches',
  'sub-db-sumo-deadlift': 'dumbbell_sumo_deadlift',
  'sub-assisted-pull-up-machine': 'assisted_pull_up',
  'sub-parallel-bar-dips': 'bodyweight_dips',
  'sub-seated-shoulder-press': 'seated_shoulder_press',
  'sub-glute-march-lunge-alt': 'glute_bridge',
};

function normalizeText(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isCombinedSupersetName(rawName?: string): boolean {
  const n = normalizeText(rawName);
  if (!n) return false;
  if (n.includes('superset')) return true;

  // Strip parenthetical explanatory cues such as "(Fokus Triceps & Dada Tengah)" or "(Brachialis & Lengan Bawah)"
  // so genuine single exercises never get flagged falsely as combined multi-movement slots.
  const mainTitle = normalizeText((rawName || '').replace(/\([^)]*\)/g, ' '));
  if (!mainTitle.includes(' & ')) return false;

  const [left, right] = mainTitle.split(' & ').map((s) => s.trim());
  if (!left || !right) return false;

  const exerciseKeywords = [
    'curl',
    'kickback',
    'tricep',
    'calf',
    'plank',
    'twist',
    'crunch',
    'dip',
    'extension',
    'press',
    'squat',
    'row',
    'raise',
  ];
  const leftLooksLikeExercise = exerciseKeywords.some((kw) => left.includes(kw));
  const rightLooksLikeExercise = exerciseKeywords.some((kw) => right.includes(kw));

  // Distinguish single drills with descriptive compound phrasing (e.g. "Chin Tucks & Neck Retraction", "Chest & Shoulder Stretch")
  if (
    mainTitle.includes('chin tucks & neck retraction') ||
    mainTitle.includes('chest & shoulder stretch') ||
    mainTitle.includes('cobra & lat squeeze') ||
    mainTitle.includes('torso twists & side stretch') ||
    mainTitle.includes('row & scapular squeeze')
  ) {
    return false;
  }

  return leftLooksLikeExercise && rightLooksLikeExercise;
}

export function classifyUnmappedExerciseReason(
  rawName?: string
): 'combined_superset' | 'unrecognized_exercise' {
  return isCombinedSupersetName(rawName) ? 'combined_superset' : 'unrecognized_exercise';
}

export function getCapabilityDefinitionById(id?: string): ExerciseCapabilityDefinition | undefined {
  if (!id) return undefined;
  return CAPABILITY_BY_ID[id];
}

export const FORBIDDEN_OUT_OF_CATALOG_EXERCISE_KEYWORDS = [
  'diamond push',
  'archer push',
  'decline push',
  'wall push',
  'knee push',
  'floor tricep dip',
  'bulgarian split',
  'pistol squat',
  'long-lever',
  'long lever',
  'shoulder tap',
  'doorway row',
  'chest-supported dumbbell row',
  'reverse lunge',
  'walking lunge',
  'walking dumbbell lunge',
  'static floor split squat',
  'static split squat',
  'bodyweight calf',
  'dumbbell calf',
  'seated calf',
  'clamshell',
  'cat-cow',
  'cat cow',
  'wall angel',
  'prone cobra',
  'scapular cobra',
  'y-t-w',
  'ytw',
  'thread the needle',
  'dead bug',
  'bird dog',
  'high knees',
  'step jack',
  'hip flexor stretch',
  'pigeon pose',
  'figure-4 stretch',
  'deep squat hold',
  'chest & shoulder stretch',
  'wall chest stretch',
  'chin tuck',
  'neck retraction',
  'torso twist',
] as const;

export function isOfficialCapabilityExerciseId(id?: string): boolean {
  return Boolean(id && CAPABILITY_BY_ID[id]);
}

export function hasForbiddenOutOfCatalogKeyword(name?: string): boolean {
  const lower = (name || '').toLowerCase();
  if (!lower) return false;
  return FORBIDDEN_OUT_OF_CATALOG_EXERCISE_KEYWORDS.some((kw) => lower.includes(kw));
}

export interface OfficialCatalogValidationResult {
  valid: boolean;
  canonicalId?: string;
  reason?: string;
}

export function validateOfficialCatalogExercise(exercise: {
  id?: string;
  capabilityExerciseId?: string;
  name?: string;
  exerciseCategory?: string;
}): OfficialCatalogValidationResult {
  if (!exercise) {
    return { valid: false, reason: 'Empty exercise payload' };
  }
  if (exercise.exerciseCategory === 'warmup_mobility') {
    return {
      valid: false,
      reason: `Forbidden exerciseCategory "warmup_mobility" on "${exercise.name || exercise.id}"`,
    };
  }
  if (hasForbiddenOutOfCatalogKeyword(exercise.name)) {
    return {
      valid: false,
      reason: `Out-of-catalog variation name "${exercise.name}"`,
    };
  }

  const candidateId = exercise.capabilityExerciseId || exercise.id;
  if (!candidateId || !CAPABILITY_BY_ID[candidateId]) {
    return {
      valid: false,
      reason: `Unregistered capabilityExerciseId "${candidateId || 'missing'}" on "${exercise.name || exercise.id}"`,
    };
  }

  return { valid: true, canonicalId: candidateId };
}

export function validateProgramCatalogCompliance(program: WorkoutProgram): {
  valid: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  for (const day of program.schedule || []) {
    if (day.isRestDay) continue;
    for (const ex of day.exercises || []) {
      const check = validateOfficialCatalogExercise(ex);
      if (!check.valid) {
        violations.push(`${program.id} Day ${day.dayNumber} [${ex.id}]: ${check.reason}`);
      }
    }
    for (const w of day.warmupRoutine || []) {
      const check = validateOfficialCatalogExercise({
        id: w.id,
        capabilityExerciseId: w.capabilityExerciseId,
        name: w.name,
      });
      if (!check.valid) {
        violations.push(`${program.id} Day ${day.dayNumber} Warmup [${w.id}]: ${check.reason}`);
      }
    }
  }
  return {
    valid: violations.length === 0,
    violations,
  };
}

export function inferMovementVariation(
  def: ExerciseCapabilityDefinition,
  rawName?: string
): string | undefined {
  const n = normalizeText(rawName);
  if (!n) return def.defaultVariations[0];

  switch (def.id) {
    case 'push_up': {
      if (n.includes('tempo')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'pull_up': {
      if (n.includes('chin')) return def.defaultVariations[1];
      if (n.includes('neutral')) return def.defaultVariations[2];
      if (n.includes('negative')) return def.defaultVariations[3];
      if (n.includes('dead hang')) return def.defaultVariations[4];
      if (n.includes('assisted') || n.includes('band')) return def.defaultVariations[5];
      if (n.includes('chest to bar') || n.includes('c2b')) return def.defaultVariations[6];
      if (n.includes('weighted')) return def.defaultVariations[7];
      return def.defaultVariations[0];
    }
    case 'bodyweight_squat': {
      if (n.includes('tempo')) return def.defaultVariations[2] || def.defaultVariations[0];
      if (n.includes('terkontrol')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'bodyweight_lunge': {
      return def.defaultVariations[0];
    }
    case 'plank': {
      if (n.includes('side plank')) return def.defaultVariations[2] || def.defaultVariations[0];
      if (n.includes('high plank') || n.includes('palm')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'glute_bridge': {
      if (n.includes('single leg') || n.includes('single-leg')) return def.defaultVariations[1] || def.defaultVariations[0];
      if (n.includes('elevated')) return def.defaultVariations[2] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'inverted_row': {
      if (n.includes('elevated') || n.includes('deficit')) return def.defaultVariations[1] || def.defaultVariations[0];
      if (n.includes('bent')) return def.defaultVariations[2] || def.defaultVariations[0];
      if (n.includes('straight')) return def.defaultVariations[3] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'bodyweight_dips': {
      return def.defaultVariations[0];
    }
    case 'dumbbell_shoulder_press': {
      if (n.includes('seated') || n.includes('duduk') || n.includes('bench')) return def.defaultVariations[1];
      if (n.includes('neutral')) return def.defaultVariations[2];
      if (n.includes('arnold')) return def.defaultVariations[3];
      return def.defaultVariations[0];
    }
    case 'dumbbell_bench_press': {
      if (n.includes('incline')) return def.defaultVariations[2];
      if (n.includes('floor') || n.includes('lantai') || n.includes('matras')) return def.defaultVariations[1];
      return def.defaultVariations[0];
    }
    case 'barbell_bench_press': {
      if (n.includes('close grip') || n.includes('close-grip')) return def.defaultVariations[1];
      if (n.includes('spoto') || n.includes('pause')) return def.defaultVariations[2];
      return def.defaultVariations[0];
    }
    case 'incline_bench_press': {
      if (n.includes('45')) return def.defaultVariations[1];
      if (n.includes('smith')) return def.defaultVariations[2];
      return def.defaultVariations[0];
    }
    case 'seated_shoulder_press': {
      if (n.includes('standing') || n.includes('ohp') || n.includes('military')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'dumbbell_biceps_curl': {
      if (n.includes('incline')) return def.defaultVariations[1];
      if (n.includes('alternating')) return def.defaultVariations[2];
      if (n.includes('concentration')) return def.defaultVariations[3];
      return def.defaultVariations[0];
    }
    case 'one_arm_dumbbell_row': {
      if (n.includes('terkontrol') || n.includes('mandiri')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'chest_supported_row': {
      if (n.includes('t-bar') || n.includes('t bar')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'barbell_ez_biceps_curl': {
      if (n.includes('straight') || n.includes('barbell')) return def.defaultVariations[1];
      return def.defaultVariations[0];
    }
    case 'preacher_curl': {
      if (n.includes('machine') || n.includes('mesin')) return def.defaultVariations[1];
      if (n.includes('dumbbell')) return def.defaultVariations[2];
      return def.defaultVariations[0];
    }
    case 'standing_calf_raise': {
      if (n.includes('machine')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'pike_push_up': {
      if (n.includes('elevated')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'bodyweight_rdl_hinge': {
      if (n.includes('single leg') || n.includes('single-leg')) return def.defaultVariations[0];
      return def.defaultVariations[1] || def.defaultVariations[0];
    }
    case 'russian_twist': {
      if (n.includes('beban') || n.includes('weight')) return def.defaultVariations[2] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'weighted_crunch': {
      if (n.includes('bodyweight') && !n.includes('dumbbell') && !n.includes('weighted')) {
        return def.defaultVariations[1] || def.defaultVariations[0];
      }
      return def.defaultVariations[0];
    }
    case 'hanging_leg_raise': {
      if (n.includes('toes')) return def.defaultVariations[2] || def.defaultVariations[0];
      if (n.includes('straight')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'pallof_press': {
      if (n.includes('seated')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'dumbbell_floor_fly': {
      if (n.includes('incline')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    case 'reverse_pec_deck': {
      if (n.includes('cable') || n.includes('kabel')) return def.defaultVariations[1] || 'Cable Rear Delt Fly';
      return def.defaultVariations[0];
    }
    case 'skull_crusher': {
      if (n.includes('barbell') && !n.includes('ez')) return def.defaultVariations[1] || 'Barbell Skull Crusher';
      return def.defaultVariations[0];
    }
    case 'cable_chest_fly': {
      if (n.includes('high') || n.includes('lower')) return def.defaultVariations[1] || def.defaultVariations[0];
      return def.defaultVariations[0];
    }
    default:
      return def.defaultVariations[0];
  }
}

export function inferLoadTypeForCapability(
  def: ExerciseCapabilityDefinition,
  rawName?: string,
  preferredLoadType?: DumbbellLoadType,
  rawEquipment?: string
): DumbbellLoadType {
  if (preferredLoadType) return preferredLoadType;
  const mode = getCapabilityMeasurementMode(def);
  if (mode === 'reps' || mode === 'duration') return 'bodyweight';
  if (mode === 'bodyweight_optional_load') return def.defaultLoadType || 'bodyweight';

  const n = `${normalizeText(rawName)} ${normalizeText(rawEquipment)}`;
  if (def.id === 'seated_shoulder_press') {
    if (n.includes('dumbbell') || n.includes('db')) return 'per_dumbbell';
    return n.includes('machine') || n.includes('mesin') ? 'machine_stack' : 'barbell_total';
  }
  if (def.id === 'chest_supported_row') {
    return n.includes('dumbbell') || n.includes('db') ? 'per_dumbbell' : 'machine_stack';
  }
  if (def.id === 'preacher_curl') {
    return n.includes('machine') || n.includes('mesin') ? 'machine_stack' : 'barbell_total';
  }
  if (def.id === 'standing_calf_raise') {
    if (n.includes('bodyweight') && !n.includes('dumbbell') && !n.includes('machine')) {
      return 'bodyweight';
    }
    return n.includes('dumbbell') || n.includes('db') ? 'per_dumbbell' : 'machine_stack';
  }
  return def.defaultLoadType || 'per_dumbbell';
}

/**
 * Resolves any exercise ID / name / equipment combination to its exact canonical movement
 * in Exercise Capability Registry (ALL_CAPABILITY_EXERCISES).
 * Returns null for movements that cannot be safely mapped 1:1 (e.g. combined supersets or unrecognized custom drills)
 * so they are never merged blindly into an unrelated capability and can be surfaced for audit.
 */
export function resolveCapabilityMapping(params: {
  exerciseId?: string;
  exerciseName?: string;
  equipment?: string;
  weightKg?: number;
  loadType?: DumbbellLoadType;
  movementVariation?: string;
  capabilityExerciseId?: string;
}): CapabilityMappingResult | null {
  const {
    exerciseId,
    exerciseName,
    equipment,
    weightKg,
    loadType,
    movementVariation,
    capabilityExerciseId,
  } = params;

  const nName = normalizeText(exerciseName);
  const nEquip = normalizeText(equipment);

  // Never force combined supersets or paired two-exercise drills into a single Registry capability
  if (isCombinedSupersetName(exerciseName)) {
    return null;
  }

  // 1. Explicit canonical ID already resolved
  if (capabilityExerciseId && CAPABILITY_BY_ID[capabilityExerciseId]) {
    const def = CAPABILITY_BY_ID[capabilityExerciseId];
    return {
      definition: def,
      capabilityExerciseId: def.id,
      movementVariation: movementVariation || inferMovementVariation(def, exerciseName),
      loadType: inferLoadTypeForCapability(def, exerciseName, loadType, equipment),
    };
  }

  // 2. Direct ID lookup (exact canonical ID or explicit substitution alias)
  const rawId = (exerciseId || '').trim();
  const normalizedIdKey = rawId.toLowerCase();
  const aliasId = DIRECT_ID_ALIASES[normalizedIdKey];
  if (aliasId && CAPABILITY_BY_ID[aliasId]) {
    const def = CAPABILITY_BY_ID[aliasId];
    // Preserve exact matches for canonical/substitution/gym IDs unless an adapted template slot clearly swapped exercise/equipment
    const isTemplateSlotId = /^(ex|fb|hyp|cal|ul|bp|ppl)-/i.test(rawId);
    const hasAdaptedNameMismatch =
      (nName.includes('plank') && def.id !== 'plank') ||
      (nName.includes('push up') && def.id !== 'push_up' && def.id !== 'pike_push_up') ||
      (nName.includes('bodyweight squat') && def.id !== 'bodyweight_squat');
    const isCanonOrSubOrGym = !isTemplateSlotId && !hasAdaptedNameMismatch;
    if (isCanonOrSubOrGym || (!hasAdaptedNameMismatch && (!nName || nName.includes(normalizeText(def.name.split(' ')[0]))))) {
      return {
        definition: def,
        capabilityExerciseId: def.id,
        movementVariation: movementVariation || inferMovementVariation(def, exerciseName),
        loadType: inferLoadTypeForCapability(def, exerciseName, loadType, equipment),
      };
    }
  }

  // 3. Name-based resolution (crucial because adaptProgramToUser preserves program slot IDs when substituting)
  if (!nName) return null;

  let matchedId: string | null = null;
  const hasWeightPositive = typeof weightKg === 'number' && weightKg > 0;
  const isDumbbellContext =
    nName.includes('dumbbell') ||
    nName.includes('db ') ||
    nEquip.includes('dumbbell') ||
    loadType === 'per_dumbbell' ||
    loadType === 'total_both';
  const isBarbellContext =
    nName.includes('barbell') ||
    nName.includes('ez-bar') ||
    nName.includes('ez bar') ||
    nEquip.includes('barbell') ||
    loadType === 'barbell_total';
  const isMachineContext =
    nName.includes('machine') ||
    nName.includes('mesin') ||
    nEquip.includes('machine') ||
    nEquip.includes('mesin') ||
    loadType === 'machine_stack' ||
    loadType === 'bodyweight_plus_assist';
  const isCableContext =
    nName.includes('cable') ||
    nName.includes('kabel') ||
    nEquip.includes('cable') ||
    nEquip.includes('kabel') ||
    loadType === 'cable_stack';
  const isBandContext =
    nName.includes('band') ||
    nEquip.includes('band') ||
    nEquip.includes('resistance');

  // Exact Registry Name Matches
  for (const def of ALL_CAPABILITY_EXERCISES) {
    if (normalizeText(def.name) === nName) {
      matchedId = def.id;
      break;
    }
  }

  // Dual fallback program titles (contain " / ") before/after adaptation
  if (!matchedId) {
    if (
      nName.includes('floor press') &&
      (nName.includes('push up') || nName.includes('push-up'))
    ) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_bench_press' : 'push_up';
    } else if (
      (nName.includes('goblet squat') || nName.includes('incline')) &&
      nName.includes('bodyweight squat')
    ) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_goblet_squat' : 'bodyweight_squat';
    } else if (nName.includes('decline push up') && nName.includes('incline dumbbell press')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_bench_press' : 'push_up';
    } else if (nName.includes('decline push up') && nName.includes('incline press')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_bench_press' : 'push_up';
    } else if (nName.includes('overhead shoulder press') && nName.includes('pike push')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_shoulder_press' : 'pike_push_up';
    } else if (nName.includes('wall overhead press') && nName.includes('db press')) {
      matchedId = hasWeightPositive ? 'dumbbell_shoulder_press' : 'pike_push_up';
    } else if (nName.includes('floor fly') && nName.includes('wide')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_floor_fly' : 'push_up';
    } else if (nName.includes('floor tricep dips') && nName.includes('diamond push')) {
      matchedId = 'bodyweight_dips';
    } else if (nName.includes('close grip floor press') && nName.includes('diamond push')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_bench_press' : 'push_up';
    } else if (nName.includes('dumbbell bent over row') && nName.includes('inverted row')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'one_arm_dumbbell_row' : 'inverted_row';
    } else if (nName.includes('heavy dumbbell row') && nName.includes('inverted row')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'one_arm_dumbbell_row' : 'inverted_row';
    } else if (nName.includes('inverted horizontal row') && nName.includes('dumbbell row')) {
      matchedId = hasWeightPositive ? 'one_arm_dumbbell_row' : 'inverted_row';
    } else if (nName.includes('pull up') && nName.includes('inverted')) {
      matchedId = nEquip.includes('pull up bar') || nName.startsWith('pull up') ? 'pull_up' : 'inverted_row';
    } else if (nName.includes('dumbbell') && nName.includes('romanian deadlift') && nName.includes('single leg')) {
      matchedId = hasWeightPositive || isDumbbellContext ? 'dumbbell_romanian_deadlift' : 'bodyweight_rdl_hinge';
    } else if (nName.includes('single leg romanian deadlift') && nName.includes('glute bridge')) {
      matchedId = 'glute_bridge';
    } else if (nName.includes('concentration bicep curl') && nName.includes('hammer curl')) {
      matchedId = 'dumbbell_biceps_curl';
    } else if (nName.includes('hanging knee raise') && nName.includes('long lever plank')) {
      matchedId = nEquip.includes('palang') || nEquip.includes('bar') ? 'hanging_leg_raise' : 'plank';
    } else if (nName.includes('thruster')) {
      matchedId = hasWeightPositive ? 'dumbbell_thruster' : 'bodyweight_thruster';
    }
  }

  // Specific Single Movement Pattern Matches
  if (!matchedId) {
    // 1. Main Bodyweight & Core Movements (warm-up/mobility/stretch drills are excluded from Main Registry)
    if (nName.includes('side leg lift')) {
      matchedId = 'standing_side_leg_lift';
    } else if (nName.includes('mountain climber')) {
      matchedId = 'mountain_climbers';
    } else if (nName.includes('bicycle crunch')) {
      matchedId = 'bicycle_crunches';
    } else if (
      nName.includes('weighted crunch') ||
      nName.includes('abdominal crunch') ||
      (nName.includes('weighted') && nName.includes('crunch'))
    ) {
      matchedId = 'weighted_crunch';
    } else if (nName.includes('russian twist')) {
      matchedId = 'russian_twist';
    } else if (nName.includes('pallof press')) {
      matchedId = 'pallof_press';
    } else if (nName.includes('hanging knee') || nName.includes('hanging leg') || nName.includes('toes to bar')) {
      matchedId = 'hanging_leg_raise';
    } else if (nName.includes('straight leg raise')) {
      matchedId = 'lying_leg_raise';
    } else if (nName.includes('kettlebell') || nEquip.includes('kettlebell')) {
      // Legacy kettlebell logs remain preserved in historical PO logs without re-mapping into active catalog
      return null;
    }

    // 2. Chest & Horizontal Push
    else if (nName.includes('pec deck') || nName.includes('machine chest fly')) {
      if (nName.includes('reverse')) {
        matchedId = 'reverse_pec_deck';
      } else {
        matchedId = 'pec_deck_fly';
      }
    } else if ((isCableContext || nName.includes('cable')) && nName.includes('fly') && !nName.includes('rear') && !nName.includes('reverse')) {
      matchedId = 'cable_chest_fly';
    } else if (nName.includes('floor fly') || (isDumbbellContext && nName.includes('fly') && !nName.includes('rear delt'))) {
      matchedId = 'dumbbell_floor_fly';
    } else if (nName.includes('machine chest press')) {
      matchedId = 'machine_chest_press';
    } else if (nName.includes('incline') && nName.includes('bench press') && !isDumbbellContext) {
      matchedId = 'incline_bench_press';
    } else if ((nName.includes('barbell') || nName.includes('flat barbell')) && nName.includes('bench press')) {
      matchedId = 'barbell_bench_press';
    } else if (
      (isDumbbellContext || nName.includes('floor press')) &&
      (nName.includes('bench press') || nName.includes('chest press') || nName.includes('floor press'))
    ) {
      matchedId = 'dumbbell_bench_press';
    } else if (nName.includes('bench press') && isBarbellContext) {
      matchedId = 'barbell_bench_press';
    } else if (nName.includes('pike') && nName.includes('push')) {
      matchedId = 'pike_push_up';
    } else if (nName.includes('push up') || nName.includes('pushup')) {
      matchedId = 'push_up';
    }

    // 3. Shoulders (Disambiguate Machine vs Barbell vs Dumbbell vs Bodyweight Wall/Pike)
    else if (nName.includes('reverse pec deck') || ((isCableContext || isMachineContext) && (nName.includes('rear delt') || nName.includes('reverse fly') || nName.includes('rear delt reverse')))) {
      matchedId = 'reverse_pec_deck';
    } else if (nName.includes('rear delt fly') || nName.includes('reverse fly') || nName.includes('rear delt reverse')) {
      matchedId = 'dumbbell_rear_delt_fly';
    } else if (nName.includes('cable lateral raise') || (isCableContext && nName.includes('lateral raise'))) {
      matchedId = 'cable_lateral_raise';
    } else if (nName.includes('lateral raise')) {
      matchedId = isCableContext ? 'cable_lateral_raise' : 'dumbbell_lateral_raise';
    } else if (nName.includes('machine shoulder press') || nName.includes('shoulder press machine')) {
      matchedId = 'machine_shoulder_press';
    } else if (nName.includes('wall overhead')) {
      matchedId = 'pike_push_up';
    } else if (
      nName.includes('seated shoulder press') ||
      nName.includes('overhead press') ||
      nName.includes('shoulder press') ||
      nName.includes('ohp')
    ) {
      if (isMachineContext) {
        matchedId = 'machine_shoulder_press';
      } else if (isBarbellContext || (!isDumbbellContext && nName.includes('seated shoulder press'))) {
        matchedId = 'seated_shoulder_press';
      } else {
        matchedId = 'dumbbell_shoulder_press';
      }
    }

    // 4. Back / Pull (Disambiguate Assisted Machine vs Pull-Up vs Band vs Cable vs Barbell vs DB)
    else if (nName.includes('assisted pull up') || nName.includes('assisted pullup')) {
      matchedId = isBandContext || nEquip.includes('palang') ? 'pull_up' : 'assisted_pull_up';
    } else if (isBandContext && nName.includes('pulldown')) {
      matchedId = 'resistance_band_lat_pulldown';
    } else if (nName.includes('lat pulldown') || nName.includes('pulldown')) {
      matchedId = 'lat_pulldown';
    } else if (nName.includes('pullover')) {
      matchedId = 'dumbbell_pullover';
    } else if (nName.includes('pull up') || nName.includes('chin up')) {
      matchedId = 'pull_up';
    } else if (isBandContext && nName.includes('row')) {
      matchedId = 'resistance_band_row';
    } else if (nName.includes('inverted') || nName.includes('doorway') || nName.includes('australian pull')) {
      matchedId = 'inverted_row';
    } else if (nName.includes('chest supported') || nName.includes('t bar row')) {
      matchedId = 'chest_supported_row';
    } else if (nName.includes('seated cable row') || (isCableContext && nName.includes('row'))) {
      matchedId = 'seated_cable_row';
    } else if (isBarbellContext && nName.includes('row')) {
      matchedId = 'barbell_row';
    } else if (nName.includes('row') && (isDumbbellContext || nName.includes('one arm'))) {
      matchedId = 'one_arm_dumbbell_row';
    }

    // 5. Arms (Biceps & Triceps - Disambiguate Cable vs Dumbbell vs Barbell)
    else if (nName.includes('skull crusher') || (nName.includes('lying') && nName.includes('tricep') && (nName.includes('barbell') || nName.includes('ez')))) {
      matchedId = 'skull_crusher';
    } else if (isCableContext && nName.includes('pushdown')) {
      matchedId = 'cable_triceps_pushdown';
    } else if (nName.includes('pushdown')) {
      matchedId = 'cable_triceps_pushdown';
    } else if (nName.includes('kickback')) {
      matchedId = 'dumbbell_triceps_kickback';
    } else if (
      (isCableContext && (nName.includes('tricep') || nName.includes('extension'))) ||
      nName.includes('overhead cable triceps')
    ) {
      matchedId = 'overhead_cable_triceps_extension';
    } else if (nName.includes('overhead') && nName.includes('tricep')) {
      matchedId = 'overhead_dumbbell_triceps_extension';
    } else if (nName.includes('preacher curl')) {
      matchedId = 'preacher_curl';
    } else if (isCableContext && nName.includes('curl') && !nName.includes('leg curl')) {
      matchedId = 'cable_biceps_curl';
    } else if (isBarbellContext && nName.includes('curl')) {
      matchedId = 'barbell_ez_biceps_curl';
    } else if (nName.includes('hammer curl')) {
      matchedId = 'hammer_curl';
    } else if (nName.includes('bicep') || (isDumbbellContext && nName.includes('curl'))) {
      matchedId = 'dumbbell_biceps_curl';
    } else if (nName.includes('dips') || nName.includes('tricep dip')) {
      matchedId = 'bodyweight_dips';
    }

    // 6. Legs & Hinge & Squat (Preserve Distinct Conventional Deadlift vs RDL vs Sumo vs Single-Leg Bodyweight)
    else if (nName.includes('leg press')) {
      matchedId = 'leg_press';
    } else if (nName.includes('leg extension')) {
      matchedId = 'leg_extension';
    } else if (nName.includes('sliding') && nName.includes('curl')) {
      matchedId = 'sliding_hamstring_curl';
    } else if (nName.includes('leg curl')) {
      matchedId = 'seated_leg_curl';
    } else if (nName.includes('sumo deadlift')) {
      matchedId = isBarbellContext ? 'barbell_conventional_deadlift' : 'dumbbell_sumo_deadlift';
    } else if (nName.includes('conventional deadlift') || (isBarbellContext && nName.includes('deadlift') && !nName.includes('romanian') && !nName.includes('rdl'))) {
      matchedId = 'barbell_conventional_deadlift';
    } else if (nName.includes('single leg romanian deadlift') || nName.includes('bodyweight romanian deadlift') || nName.includes('good morning')) {
      matchedId = isDumbbellContext && hasWeightPositive ? 'dumbbell_romanian_deadlift' : 'bodyweight_rdl_hinge';
    } else if (nName.includes('romanian deadlift') || nName.includes('rdl')) {
      if (isBarbellContext) {
        matchedId = 'romanian_deadlift';
      } else if (isDumbbellContext || hasWeightPositive) {
        matchedId = 'dumbbell_romanian_deadlift';
      } else {
        matchedId = 'bodyweight_rdl_hinge';
      }
    } else if (nName.includes('smith') && nName.includes('squat')) {
      matchedId = 'smith_machine_squat';
    } else if (nName.includes('barbell back squat') || (isBarbellContext && nName.includes('squat'))) {
      matchedId = 'barbell_back_squat';
    } else if (nName.includes('goblet squat')) {
      matchedId = 'dumbbell_goblet_squat';
    } else if (nName.includes('thruster')) {
      matchedId = isDumbbellContext && hasWeightPositive ? 'dumbbell_thruster' : 'bodyweight_thruster';
    } else if (nName.includes('squat') && !nName.includes('split squat') && !nName.includes('assisted deep squat')) {
      matchedId = isDumbbellContext && hasWeightPositive ? 'dumbbell_goblet_squat' : 'bodyweight_squat';
    } else if (nName.includes('lunge') || nName.includes('split squat')) {
      matchedId = 'bodyweight_lunge';
    } else if (nName.includes('glute bridge')) {
      matchedId = 'glute_bridge';
    } else if (nName.includes('calf raise') || nName.includes('calf press')) {
      matchedId = 'standing_calf_raise';
    }

    // 7. Core Fallback
    else if (nName.includes('plank')) {
      matchedId = 'plank';
    }
  }

  if (!matchedId || !CAPABILITY_BY_ID[matchedId]) {
    return null;
  }

  const def = CAPABILITY_BY_ID[matchedId];
  return {
    definition: def,
    capabilityExerciseId: def.id,
    movementVariation: movementVariation || inferMovementVariation(def, exerciseName),
    loadType: inferLoadTypeForCapability(def, exerciseName, loadType, equipment),
  };
}

/**
 * Extracts deterministic numeric timestamp (ms) from a performance log for recency comparison.
 */
export function getPerformanceLogTimestampMs(log: ExercisePerformanceLog): number {
  if (log.recordedAt) {
    const parsed = Date.parse(log.recordedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const idMatch = (log.id || '').match(/(\d{12,15})/);
  const idTs = idMatch ? parseInt(idMatch[1], 10) : 0;

  if (log.date && /^\d{4}-\d{2}-\d{2}$/.test(log.date)) {
    const dayStartMs = Date.parse(`${log.date}T00:00:00.000Z`);
    if (!Number.isNaN(dayStartMs)) {
      if (idTs > 0) {
        const idDateStr = getLocalDateString(new Date(idTs));
        if (idDateStr === log.date) {
          return idTs;
        }
        // Keep exact calendar date primary while using idTs sub-day offset for same-day deterministic tie-breaks
        return dayStartMs + (idTs % 86400000);
      }
      return dayStartMs;
    }
  }

  if (idTs > 0) return idTs;
  const fallback = Date.parse(log.date || '');
  return Number.isNaN(fallback) ? 0 : fallback;
}

/**
 * Deterministic descending sort comparator (newest first).
 * Compares YYYY-MM-DD calendar date first, then exact millisecond timestamp.
 */
export function comparePerformanceLogsDesc(
  a: ExercisePerformanceLog,
  b: ExercisePerformanceLog
): number {
  const dateA = (a.date || '').slice(0, 10);
  const dateB = (b.date || '').slice(0, 10);
  if (dateA !== dateB) {
    return dateB.localeCompare(dateA);
  }
  const tsDiff = getPerformanceLogTimestampMs(b) - getPerformanceLogTimestampMs(a);
  if (tsDiff !== 0) return tsDiff;
  return (b.id || '').localeCompare(a.id || '');
}

/**
 * Deterministic ascending sort comparator (oldest first) for chronological progress charts.
 */
export function comparePerformanceLogsAsc(
  a: ExercisePerformanceLog,
  b: ExercisePerformanceLog
): number {
  return comparePerformanceLogsDesc(b, a);
}

export type ChartTimeRange = '7d' | '30d' | '3m' | '6m' | 'all';

function toLocalDateStr(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Filters performance logs using the user's local calendar date window.
 */
export function filterPerformanceLogsByRange(
  logs: ExercisePerformanceLog[],
  range: ChartTimeRange,
  referenceDate: Date = new Date()
): ExercisePerformanceLog[] {
  if (!logs || logs.length === 0) return [];
  if (range === 'all') return [...logs].sort(comparePerformanceLogsAsc);

  const cutoff = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (range === '7d') {
    cutoff.setDate(cutoff.getDate() - 6);
  } else if (range === '30d') {
    cutoff.setDate(cutoff.getDate() - 29);
  } else if (range === '3m') {
    cutoff.setMonth(cutoff.getMonth() - 3);
  } else if (range === '6m') {
    cutoff.setMonth(cutoff.getMonth() - 6);
  }

  const cutoffStr = toLocalDateStr(cutoff);
  return logs
    .filter((l) => {
      const dStr = (l.date || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
        return dStr >= cutoffStr;
      }
      const ms = getPerformanceLogTimestampMs(l);
      return ms >= cutoff.getTime();
    })
    .sort(comparePerformanceLogsAsc);
}

/**
 * Formats a performance log's local HH:mm timestamp if recordedAt or epoch ID timestamp is available.
 */
export function getLogLocalTimeLabel(log: ExercisePerformanceLog): string {
  if (log.recordedAt) {
    const d = new Date(log.recordedAt);
    if (!Number.isNaN(d.getTime())) {
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
  }
  const idMatch = (log.id || '').match(/(\d{12,15})/);
  if (idMatch) {
    const d = new Date(parseInt(idMatch[1], 10));
    if (!Number.isNaN(d.getTime())) {
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
  }
  return '';
}

export type ProgressChartMetric = 'weight' | 'reps' | 'volume';

export interface ProgressChartPoint {
  log: ExercisePerformanceLog;
  id: string;
  dateStr: string;
  timeLabel: string;
  xShortLabel: string;
  fullDateLabel: string;
  value: number;
  unitLabel: string;
  volumeLoad: number;
  totalRepsOrSeconds: number;
  measurementMode: CapabilityMeasurementMode;
  est1RM: number | null;
}

/**
 * Transforms real stored performance logs into chronologically ordered chart points (oldest -> newest)
 * for a single metric and local date window, never generating mock or simulated points.
 */
export function buildProgressChartPoints(
  logs: ExercisePerformanceLog[],
  metric: ProgressChartMetric,
  range: ChartTimeRange,
  options?: {
    isTimeBased?: boolean;
    measurementMode?: CapabilityMeasurementMode;
    language?: 'id' | 'en';
    referenceDate?: Date;
  }
): ProgressChartPoint[] {
  const isEn = options?.language === 'en';
  const isTimeBased = Boolean(options?.isTimeBased || options?.measurementMode === 'duration');
  const mode: CapabilityMeasurementMode =
    options?.measurementMode || (isTimeBased ? 'duration' : 'load_reps');
  const filteredAsc = filterPerformanceLogsByRange(logs, range, options?.referenceDate);
  if (filteredAsc.length === 0) return [];

  // Count sessions per date to disambiguate same-day multiple sessions on X-axis
  const dateCounts: Record<string, number> = {};
  for (const log of filteredAsc) {
    const d = (log.date || '').slice(0, 10) || 'unknown';
    dateCounts[d] = (dateCounts[d] || 0) + 1;
  }

  const sameDaySeen: Record<string, number> = {};

  return filteredAsc.map((log) => {
    const dateStr = (log.date || '').slice(0, 10) || toLocalDateStr(new Date(getPerformanceLogTimestampMs(log) || Date.now()));
    const timeLabel = getLogLocalTimeLabel(log);
    sameDaySeen[dateStr] = (sameDaySeen[dateStr] || 0) + 1;

    // Format compact local calendar label DD/MM or DD MMM
    let shortDate = dateStr;
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const localD = new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, parseInt(match[3], 10));
      shortDate = localD.toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
        day: 'numeric',
        month: 'short',
      });
    }

    const hasSameDayMultiple = dateCounts[dateStr] > 1;
    const xShortLabel = hasSameDayMultiple
      ? timeLabel
        ? `${shortDate} ${timeLabel}`
        : `${shortDate} #${sameDaySeen[dateStr]}`
      : shortDate;

    const fullDateLabel = timeLabel ? `${dateStr} • ${timeLabel}` : dateStr;

    const weightVal = typeof log.weightKg === 'number' && Number.isFinite(log.weightKg) ? log.weightKg : 0;
    const repsOrDurationVal = isTimeBased
      ? log.durationSeconds !== undefined
        ? log.durationSeconds
        : log.repsCompleted
      : log.repsCompleted;
    const volumeLoad = Math.round(log.setsCompleted * log.repsCompleted * weightVal);
    const totalRepsOrSeconds = Math.round(log.setsCompleted * repsOrDurationVal);
    const est1RM =
      mode === 'load_reps' && weightVal > 0 && log.repsCompleted > 0
        ? parseFloat((weightVal * (1 + log.repsCompleted / 30)).toFixed(1))
        : null;

    let value = weightVal;
    let unitLabel = 'kg';
    if (metric === 'reps') {
      value = repsOrDurationVal;
      unitLabel = isTimeBased ? (isEn ? 'sec' : 'dtk') : 'reps';
    } else if (metric === 'volume') {
      if (mode === 'duration') {
        value = totalRepsOrSeconds;
        unitLabel = isEn ? 'sec' : 'dtk';
      } else if (mode === 'reps' || (mode === 'bodyweight_optional_load' && weightVal <= 0)) {
        value = totalRepsOrSeconds;
        unitLabel = 'reps';
      } else {
        value = volumeLoad;
        unitLabel = 'kg';
      }
    }

    return {
      log,
      id: log.id,
      dateStr,
      timeLabel,
      xShortLabel,
      fullDateLabel,
      value,
      unitLabel,
      volumeLoad,
      totalRepsOrSeconds,
      measurementMode: mode,
      est1RM,
    };
  });
}

/**
 * Deduplicates logs by `id`, skips deleted tombstones, and sorts chronologically newest-first without deleting older sessions.
 */
export function sortAndDeduplicatePerformanceLogs(
  logs: ExercisePerformanceLog[],
  deletedIds?: Record<string, string>
): ExercisePerformanceLog[] {
  const byId = new Map<string, ExercisePerformanceLog>();
  for (const log of logs) {
    if (!log || !log.id) continue;
    if (deletedIds && deletedIds[log.id]) continue;
    const existing = byId.get(log.id);
    if (!existing) {
      byId.set(log.id, log);
    } else {
      // Preserve enriched fields when deduplicating
      byId.set(log.id, {
        ...existing,
        ...log,
        capabilityExerciseId: log.capabilityExerciseId || existing.capabilityExerciseId,
        exerciseName: log.exerciseName || existing.exerciseName,
        movementVariation: log.movementVariation || existing.movementVariation,
        loadType: log.loadType || existing.loadType,
        recordedAt: log.recordedAt || existing.recordedAt,
      });
    }
  }
  return Array.from(byId.values()).sort(comparePerformanceLogsDesc);
}

/**
 * Strictly determines whether a performance log represents completed & validated performance
 * eligible to update Exercise Capability Registry.
 */
export function isPerformanceLogValidForRegistry(
  log: ExercisePerformanceLog,
  def: ExerciseCapabilityDefinition,
  activeUserId?: string
): boolean {
  if (!log) return false;
  if (activeUserId && log.userId && log.userId !== activeUserId) return false;
  if (log.isValidated === false) return false;

  if (typeof log.setsCompleted !== 'number' || !Number.isFinite(log.setsCompleted) || log.setsCompleted <= 0) {
    return false;
  }

  const mode = getCapabilityMeasurementMode(def);

  if (mode === 'duration') {
    const secs = log.durationSeconds !== undefined ? log.durationSeconds : log.repsCompleted;
    if (typeof secs !== 'number' || !Number.isFinite(secs) || secs <= 0) {
      return false;
    }
  } else {
    if (typeof log.repsCompleted !== 'number' || !Number.isFinite(log.repsCompleted) || log.repsCompleted <= 0) {
      return false;
    }
  }

  if (mode === 'reps' || mode === 'duration' || mode === 'bodyweight_optional_load') {
    if (log.weightKg !== undefined && (!Number.isFinite(log.weightKg) || log.weightKg < 0)) {
      return false;
    }
    return true;
  }

  // Load-based and counterweight-assisted movements require strictly positive numeric load
  if (typeof log.weightKg !== 'number' || !Number.isFinite(log.weightKg) || log.weightKg <= 0) {
    return false;
  }

  return true;
}

export function getRecordTimestampMs(
  measuredDate?: string,
  updatedAt?: string,
  fallbackSessionDate?: string
): number {
  if (updatedAt) {
    const parsed = Date.parse(updatedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const dateStr = measuredDate || fallbackSessionDate || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsed = Date.parse(`${dateStr}T00:00:00.000Z`);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

const MAX_CAPABILITY_HISTORY_ENTRIES = 150;

export function mergeCapabilityHistoryLists(
  listA?: CapabilityHistoryEntry[],
  listB?: CapabilityHistoryEntry[]
): CapabilityHistoryEntry[] {
  const byId = new Map<string, CapabilityHistoryEntry>();
  for (const item of [...(listA || []), ...(listB || [])]) {
    if (!item || !item.id) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''))
    .slice(0, MAX_CAPABILITY_HISTORY_ENTRIES);
}

export function recordCapabilityHistoryEntry(
  user: UserProfile,
  entry: CapabilityHistoryEntry
): UserProfile {
  const existing = user.capabilityChangeHistory || [];
  user.capabilityChangeHistory = mergeCapabilityHistoryLists([entry], existing);
  return user;
}

function findLatestManualHistoryEntry(
  user: UserProfile,
  capId: string
): CapabilityHistoryEntry | null {
  const history = user.capabilityChangeHistory;
  if (!history || history.length === 0) return null;

  const sorted = [...history]
    .filter((h) => h.capabilityExerciseId === capId)
    .sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));

  if (sorted.length === 0) return null;
  const newest = sorted[0];
  if (newest.action === 'manual_delete') return null;
  if (newest.action === 'manual_update') {
    const dismissedStr = user.capabilityDismissedAt?.[capId];
    if (dismissedStr && Date.parse(dismissedStr) >= Date.parse(newest.recordedAt)) {
      return null;
    }
    return newest;
  }
  return null;
}

function normalizeRecordMapCategory(def: ExerciseCapabilityDefinition): {
  bwCat: FitnessTestRecord['category'];
  resCat: ResistanceExerciseCategory;
  resEquip: ResistanceEquipmentType;
} {
  const bwCat: FitnessTestRecord['category'] =
    def.subcategory === 'core'
      ? 'core'
      : def.subcategory === 'back'
      ? 'pull'
      : def.subcategory === 'legs'
      ? 'lower_body'
      : 'upper_body';

  const resCat: ResistanceExerciseCategory =
    def.subcategory === 'chest' ||
    def.subcategory === 'shoulders' ||
    def.subcategory === 'triceps' ||
    def.subcategory === 'back' ||
    def.subcategory === 'biceps' ||
    def.subcategory === 'legs'
      ? def.subcategory
      : 'other';

  const resEquip: ResistanceEquipmentType =
    def.equipmentType === 'barbell' ||
    def.equipmentType === 'dumbbell' ||
    def.equipmentType === 'machine' ||
    def.equipmentType === 'cable' ||
    def.equipmentType === 'bodyweight' ||
    def.equipmentType === 'assisted_machine'
      ? def.equipmentType
      : 'dumbbell';

  return { bwCat, resCat, resEquip };
}

function cloneSession(session: FitnessAssessmentSession): FitnessAssessmentSession {
  return JSON.parse(JSON.stringify(session));
}

/**
 * Ensures `user.initialBaselineAssessment` holds an immutable snapshot of the user's
 * Day 1 initial assessment so later Progressive Overload syncs or manual capability updates
 * never erase or overwrite historical Day 1 baseline metrics.
 */
export function ensureInitialBaselineSnapshot(user: UserProfile): UserProfile {
  if (user.initialBaselineAssessment) {
    return user;
  }

  const history = user.fitnessAssessmentHistory || [];
  let baselineCandidate: FitnessAssessmentSession | undefined;

  if (history.length > 0) {
    // Earliest assessment entry in chronological order is the initial Day 1 baseline
    const sortedAsc = [...history].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    baselineCandidate = sortedAsc[0];
  } else if (user.latestFitnessAssessment) {
    baselineCandidate = user.latestFitnessAssessment;
  }

  if (!baselineCandidate) {
    return user;
  }

  const snapshot = cloneSession(baselineCandidate);
  snapshot.tests = (snapshot.tests || []).map((t) => ({
    ...t,
    source: t.source || 'initial_assessment',
  }));
  snapshot.dumbbellRecords = (snapshot.dumbbellRecords || []).map((r) => ({
    ...r,
    source: r.source || 'initial_assessment',
  }));
  user.initialBaselineAssessment = snapshot;
  return user;
}

function findMatchingAssessmentTest(
  session: FitnessAssessmentSession | undefined,
  canonicalId: string
): FitnessTestRecord | undefined {
  if (!session?.tests) return undefined;
  return session.tests.find(
    (t) =>
      t.status === 'completed' &&
      (t.capabilityExerciseId === canonicalId || t.id === canonicalId)
  );
}

function findMatchingAssessmentResistance(
  records: DumbbellExerciseRecord[] | undefined,
  def: ExerciseCapabilityDefinition
): DumbbellExerciseRecord | undefined {
  if (!records) return undefined;
  return records.find((r) => {
    if (r.capabilityExerciseId === def.id || r.id === def.id) return true;
    const resolved = resolveCapabilityMapping({
      exerciseId: r.id,
      exerciseName: r.customExerciseName || r.exerciseName,
      loadType: r.loadType,
      weightKg: r.weightKg,
    });
    return resolved?.capabilityExerciseId === def.id;
  });
}

function logToDifficultyRating(log: ExercisePerformanceLog): 1 | 2 | 3 | 4 | 5 {
  if (log.formQuality === 'struggling' || log.rirObserved === 0) return 5;
  if (log.rirObserved === 1) return 4;
  if (log.rirObserved === 2 || log.formQuality === 'fair') return 3;
  if (log.rirObserved !== undefined && log.rirObserved >= 3) return 2;
  return 3;
}

function buildCapabilityNotesFromLog(
  log: ExercisePerformanceLog,
  def: ExerciseCapabilityDefinition
): string {
  const parts: string[] = [];
  if (log.setsCompleted) {
    parts.push(`${log.setsCompleted} set`);
  }
  if (log.rirObserved !== undefined) {
    parts.push(`RIR ${log.rirObserved}`);
  }
  if (log.movementVariation) {
    parts.push(log.movementVariation);
  }
  if (log.notes && !log.notes.startsWith('Selesai ')) {
    parts.push(log.notes);
  }
  if (parts.length > 0) {
    return `Progressive Overload (${parts.join(' · ')})`;
  }
  return `Tersinkron otomatis dari Progressive Overload Tracking (${def.name}).`;
}

/**
 * Synchronizes `user.exercisePerformanceLogs` (all chronological history, validated & latest)
 * with `user.latestFitnessAssessment` and preserves `user.initialBaselineAssessment`.
 * Guarantees:
 * - Initial Day 1 Baseline is preserved immutably.
 * - All logs in `user.exercisePerformanceLogs` are kept & sorted newest-first without deletion.
 * - Unmapped exercises never force updates on Registry.
 * - Exercises never logged in Progressive Overload retain their Day 1 Baseline.
 * - Newer manual edits to Registry remain respected unless a newer Progressive Overload log occurs.
 */
export function syncCapabilitiesFromPerformanceLogs(user: UserProfile): UserProfile {
  if (!user) return user;

  // 1. Protect historical Day 1 initial baseline before applying any automatic updates
  ensureInitialBaselineSnapshot(user);

  // 2. Normalize & sort all existing Progressive Overload history chronologically without losing any entry
  const normalizedLogsMap: Record<string, ExercisePerformanceLog[]> = {};
  const validLatestByCapability = new Map<
    string,
    {
      log: ExercisePerformanceLog;
      def: ExerciseCapabilityDefinition;
      mapping: CapabilityMappingResult;
      timestampMs: number;
    }
  >();

  const deletedIds = user.deletedPerformanceLogIds;

  if (user.exercisePerformanceLogs) {
    for (const [key, rawList] of Object.entries(user.exercisePerformanceLogs)) {
      if (!Array.isArray(rawList)) continue;
      if (rawList.length === 0) {
        normalizedLogsMap[key] = [];
        continue;
      }

      const enrichedList = sortAndDeduplicatePerformanceLogs(
        rawList.map((entry) => {
          const mapping = resolveCapabilityMapping({
            exerciseId: entry.exerciseId || key,
            exerciseName: entry.exerciseName,
            weightKg: entry.weightKg,
            loadType: entry.loadType,
            movementVariation: entry.movementVariation,
            capabilityExerciseId: entry.capabilityExerciseId,
          });
          if (mapping) {
            return {
              ...entry,
              userId: entry.userId || user.id,
              capabilityExerciseId: mapping.capabilityExerciseId,
              movementVariation: entry.movementVariation || mapping.movementVariation,
              loadType: entry.loadType || mapping.loadType,
              capabilitySyncStatus: 'mapped' as const,
            };
          }
          return {
            ...entry,
            userId: entry.userId || user.id,
            capabilitySyncStatus: 'audit_required' as const,
            capabilityAuditReason: classifyUnmappedExerciseReason(entry.exerciseName || key),
          };
        }),
        deletedIds
      );

      normalizedLogsMap[key] = enrichedList;

      for (const log of enrichedList) {
        const mapping = resolveCapabilityMapping({
          exerciseId: log.exerciseId || key,
          exerciseName: log.exerciseName,
          weightKg: log.weightKg,
          loadType: log.loadType,
          movementVariation: log.movementVariation,
          capabilityExerciseId: log.capabilityExerciseId,
        });
        if (!mapping) continue;

        if (!isPerformanceLogValidForRegistry(log, mapping.definition, user.id)) {
          continue;
        }

        const tsMs = getPerformanceLogTimestampMs(log);
        const dismissedStr = user.capabilityDismissedAt?.[mapping.capabilityExerciseId];
        if (dismissedStr) {
          const dismissedMs = Date.parse(dismissedStr);
          if (!Number.isNaN(dismissedMs) && tsMs <= dismissedMs) {
            continue;
          }
        }

        const currentBest = validLatestByCapability.get(mapping.capabilityExerciseId);
        if (
          !currentBest ||
          comparePerformanceLogsDesc(log, currentBest.log) < 0
        ) {
          validLatestByCapability.set(mapping.capabilityExerciseId, {
            log,
            def: mapping.definition,
            mapping,
            timestampMs: tsMs,
          });
        }
      }
    }
    user.exercisePerformanceLogs = normalizedLogsMap;
  }

  // If user has neither baseline/session nor any synced logs, nothing further to write
  if (validLatestByCapability.size === 0 && !user.latestFitnessAssessment) {
    return user;
  }

  // Ensure session object exists once valid Progressive Overload data is present
  if (!user.latestFitnessAssessment) {
    const firstValid = Array.from(validLatestByCapability.values())[0];
    user.latestFitnessAssessment = {
      id: `fa_sync_${Date.now()}`,
      date: resolveLocalDateString(firstValid?.log.date) || getLocalDateString(),
      entryType: 'manual_entry',
      tests: [],
      dumbbellRecords: [],
      summaryBaseline: 'Kemampuan latihan tersinkronisasi otomatis dari Progressive Overload Tracking.',
    };
  }

  const session = user.latestFitnessAssessment;
  session.tests = [...(session.tests || [])];

  // Combine current session resistance records with any stray records in user.assessment.dumbbellRecords (deduped)
  const existingResistance: DumbbellExerciseRecord[] = [...(session.dumbbellRecords || [])];
  if (user.assessment?.dumbbellRecords) {
    for (const ar of user.assessment.dumbbellRecords) {
      const resolvedAr = resolveCapabilityMapping({
        exerciseId: ar.id,
        exerciseName: ar.customExerciseName || ar.exerciseName,
        loadType: ar.loadType,
        weightKg: ar.weightKg,
      });
      const alreadyExists = existingResistance.some((er) => {
        if (er.id === ar.id) return true;
        if (resolvedAr) {
          const resolvedEr = resolveCapabilityMapping({
            exerciseId: er.id,
            exerciseName: er.customExerciseName || er.exerciseName,
            loadType: er.loadType,
            weightKg: er.weightKg,
          });
          return resolvedEr?.capabilityExerciseId === resolvedAr.capabilityExerciseId;
        }
        return normalizeText(er.exerciseName) === normalizeText(ar.exerciseName);
      });
      if (!alreadyExists) {
        existingResistance.push(ar);
      }
    }
  }

  let newestSyncDate = session.date || '';

  // 3. Apply latest valid Progressive Overload performance per mapped canonical capability
  for (const [capId, entry] of validLatestByCapability.entries()) {
    const { log, def, mapping, timestampMs } = entry;
    const { bwCat, resCat, resEquip } = normalizeRecordMapCategory(def);
    const logDateStr = resolveLocalDateString(log.date) || getLocalDateString();
    const logUpdatedIso = log.recordedAt || new Date(timestampMs || Date.now()).toISOString();

    if (logDateStr > newestSyncDate) {
      newestSyncDate = logDateStr;
    }

    if (def.category === 'bodyweight') {
      const existingIdx = session.tests.findIndex(
        (t) => t.capabilityExerciseId === capId || t.id === capId
      );
      const existing = existingIdx >= 0 ? session.tests[existingIdx] : undefined;

      // Only respect manual edit over PO if manual edit happened strictly AFTER this PO log
      if (existing && existing.source === 'manual_capability') {
        const existingMs = getRecordTimestampMs(existing.measuredDate, existing.updatedAt, session.date);
        if (existingMs > timestampMs) {
          continue;
        }
      }

      const nextTest: FitnessTestRecord = {
        id: capId,
        capabilityExerciseId: capId,
        name: def.name,
        category: bwCat,
        movementVariation:
          log.movementVariation ||
          mapping.movementVariation ||
          existing?.movementVariation ||
          def.defaultVariations[0],
        reps: def.isTimeBased ? undefined : log.repsCompleted,
        durationSeconds: def.isTimeBased
          ? log.durationSeconds !== undefined
            ? log.durationSeconds
            : log.repsCompleted
          : undefined,
        sets: log.setsCompleted,
        workingWeightKg: log.weightKg && log.weightKg > 0 ? log.weightKg : undefined,
        difficultyRating: logToDifficultyRating(log),
        status: 'completed',
        notes: buildCapabilityNotesFromLog(log, def),
        measuredDate: logDateStr,
        source: 'progressive_overload',
        sourceLogId: log.id,
        updatedAt: logUpdatedIso,
      };

      if (existingIdx >= 0) {
        session.tests[existingIdx] = nextTest;
      } else {
        session.tests.push(nextTest);
      }
    } else {
      const existingIdx = existingResistance.findIndex((r) => {
        if (r.capabilityExerciseId === capId || r.id === capId) return true;
        const resolved = resolveCapabilityMapping({
          exerciseId: r.id,
          exerciseName: r.customExerciseName || r.exerciseName,
          loadType: r.loadType,
          weightKg: r.weightKg,
        });
        return resolved?.capabilityExerciseId === capId;
      });
      const existing = existingIdx >= 0 ? existingResistance[existingIdx] : undefined;

      // Only respect manual edit over PO if manual edit happened strictly AFTER this PO log
      if (existing && existing.source === 'manual_capability') {
        const existingMs = getRecordTimestampMs(existing.measuredDate, existing.updatedAt, session.date);
        if (existingMs > timestampMs) {
          continue;
        }
      }

      const resolvedLoadType =
        log.loadType ||
        mapping.loadType ||
        existing?.loadType ||
        def.defaultLoadType ||
        'per_dumbbell';

      const nextResistance: DumbbellExerciseRecord = {
        id: capId,
        capabilityExerciseId: capId,
        exerciseName: def.name,
        loadType: resolvedLoadType,
        weightKg: log.weightKg || 0,
        reps: log.repsCompleted,
        sets: log.setsCompleted,
        movementVariation:
          log.movementVariation ||
          mapping.movementVariation ||
          existing?.movementVariation ||
          def.defaultVariations[0],
        notes: buildCapabilityNotesFromLog(log, def),
        category: existing?.category || resCat,
        equipmentType: existing?.equipmentType || resEquip,
        measuredDate: logDateStr,
        difficultyRating: logToDifficultyRating(log),
        source: 'progressive_overload',
        sourceLogId: log.id,
        updatedAt: logUpdatedIso,
      };

      if (existingIdx >= 0) {
        existingResistance[existingIdx] = nextResistance;
      } else {
        existingResistance.push(nextResistance);
      }
    }
  }

  // 4. Rollback reconciliation: if a record previously came from progressive_overload
  //    but ALL valid PO logs for that capability were deleted, restore latest manual Registry update (if any)
  //    or initial Day 1 baseline (if any), else remove it cleanly.
  const reconciledTests: FitnessTestRecord[] = [];
  for (const t of session.tests) {
    const capId = t.capabilityExerciseId || t.id;
    if (t.source === 'progressive_overload' && !validLatestByCapability.has(capId)) {
      const def = getCapabilityDefinitionById(capId);
      const manualEntry = findLatestManualHistoryEntry(user, capId);
      if (manualEntry && !user.capabilityDismissedAt?.[capId]) {
        const { bwCat } = def
          ? normalizeRecordMapCategory(def)
          : { bwCat: t.category || ('upper_body' as const) };
        reconciledTests.push({
          id: capId,
          capabilityExerciseId: capId,
          name: manualEntry.exerciseName || def?.name || t.name,
          category: bwCat,
          movementVariation: manualEntry.movementVariation,
          reps: manualEntry.reps,
          durationSeconds: manualEntry.durationSeconds,
          sets: manualEntry.sets,
          difficultyRating: manualEntry.difficultyRating,
          status: 'completed',
          notes: manualEntry.notes,
          measuredDate: manualEntry.measuredDate,
          source: 'manual_capability',
          updatedAt: manualEntry.recordedAt,
        });
        continue;
      }
      const baseTest = findMatchingAssessmentTest(user.initialBaselineAssessment, capId);
      if (baseTest && !user.capabilityDismissedAt?.[capId]) {
        reconciledTests.push({
          ...baseTest,
          source: 'initial_assessment',
        });
      }
      continue;
    }
    reconciledTests.push(t);
  }
  session.tests = reconciledTests;

  const reconciledResistanceInput: DumbbellExerciseRecord[] = [];
  for (const r of existingResistance) {
    const resolved = resolveCapabilityMapping({
      exerciseId: r.id,
      exerciseName: r.customExerciseName || r.exerciseName,
      loadType: r.loadType,
      weightKg: r.weightKg,
      capabilityExerciseId: r.capabilityExerciseId,
    });
    const capId = resolved?.capabilityExerciseId || r.capabilityExerciseId || r.id;
    if (r.source === 'progressive_overload' && !validLatestByCapability.has(capId)) {
      const def = resolved?.definition || getCapabilityDefinitionById(capId);
      const manualEntry = findLatestManualHistoryEntry(user, capId);
      if (manualEntry && !user.capabilityDismissedAt?.[capId]) {
        const { resCat, resEquip } = def
          ? normalizeRecordMapCategory(def)
          : { resCat: r.category || ('other' as const), resEquip: r.equipmentType || ('dumbbell' as const) };
        reconciledResistanceInput.push({
          id: capId,
          capabilityExerciseId: capId,
          exerciseName: manualEntry.exerciseName || def?.name || r.exerciseName,
          loadType: manualEntry.loadType || def?.defaultLoadType || r.loadType,
          weightKg: manualEntry.weightKg || 0,
          reps: manualEntry.reps || 10,
          sets: manualEntry.sets || 3,
          movementVariation: manualEntry.movementVariation,
          notes: manualEntry.notes,
          category: r.category || resCat,
          equipmentType: r.equipmentType || resEquip,
          measuredDate: manualEntry.measuredDate,
          difficultyRating: manualEntry.difficultyRating,
          source: 'manual_capability',
          updatedAt: manualEntry.recordedAt,
        });
        continue;
      }
      const baseRec = def
        ? findMatchingAssessmentResistance(user.initialBaselineAssessment?.dumbbellRecords, def)
        : undefined;
      if (baseRec && !user.capabilityDismissedAt?.[capId]) {
        reconciledResistanceInput.push({
          ...baseRec,
          source: 'initial_assessment',
        });
      }
      continue;
    }
    reconciledResistanceInput.push(r);
  }

  // Deduplicate resistance array by canonical capability ID + distinct load variant so no duplicate cards exist
  const dedupedResistance: DumbbellExerciseRecord[] = [];
  const seenResistanceKeys = new Set<string>();
  for (const r of reconciledResistanceInput) {
    const resolved = resolveCapabilityMapping({
      exerciseId: r.id,
      exerciseName: r.customExerciseName || r.exerciseName,
      loadType: r.loadType,
      weightKg: r.weightKg,
      capabilityExerciseId: r.capabilityExerciseId,
    });
    const capKey = resolved?.capabilityExerciseId || r.id;
    const dedupeKey =
      r.id !== capKey && r.loadType === 'bodyweight_plus_assist'
        ? `${capKey}::assisted`
        : capKey === 'pull_up' && r.id !== capKey
        ? r.id
        : capKey;
    if (!seenResistanceKeys.has(dedupeKey)) {
      seenResistanceKeys.add(dedupeKey);
      dedupedResistance.push({
        ...r,
        capabilityExerciseId: resolved?.capabilityExerciseId || r.capabilityExerciseId,
        source: r.source || 'initial_assessment',
      });
    }
  }

  session.dumbbellRecords = dedupedResistance;
  if (newestSyncDate && (!session.date || newestSyncDate > session.date)) {
    session.date = newestSyncDate;
  }

  if (user.assessment) {
    user.assessment.dumbbellRecords = dedupedResistance;
  }

  user.capabilitySyncUpdatedAt = new Date().toISOString();
  return user;
}

/**
 * Pure read-only resolver that projects the authoritative current Exercise Capability Registry
 * view for `ProfileCapabilitiesView`, `Dashboard`, and `programEngine`.
 */
export function getEffectiveCapabilities(user: UserProfile | null | undefined): EffectiveCapabilitiesSummary {
  const bodyweightMap: Record<string, ResolvedBodyweightCapability> = {};
  const resistanceMap: Record<string, ResolvedResistanceCapability> = {};

  if (!user) {
    return {
      bodyweightMap,
      resistanceMap,
      recordedCount: 0,
      lastUpdatedDate: '',
      progressiveOverloadSyncedCount: 0,
    };
  }

  // Clone gently and compute synchronized projection without mutating caller's React state object
  const workingCopy: UserProfile = {
    ...user,
    latestFitnessAssessment: user.latestFitnessAssessment
      ? cloneSession(user.latestFitnessAssessment)
      : undefined,
    initialBaselineAssessment: user.initialBaselineAssessment
      ? cloneSession(user.initialBaselineAssessment)
      : undefined,
    assessment: user.assessment ? { ...user.assessment } : undefined,
    exercisePerformanceLogs: user.exercisePerformanceLogs
      ? { ...user.exercisePerformanceLogs }
      : undefined,
  };

  const syncedUser = syncCapabilitiesFromPerformanceLogs(workingCopy);
  const baseline = syncedUser.initialBaselineAssessment;
  const session = syncedUser.latestFitnessAssessment;

  let latestDate = session?.date || syncedUser.assessment?.completedAt?.split('T')[0] || '';
  let poCount = 0;

  for (const def of ALL_CAPABILITY_EXERCISES) {
    if (def.category === 'bodyweight') {
      const rec = findMatchingAssessmentTest(session, def.id);
      const baseTest = findMatchingAssessmentTest(baseline, def.id);

      const finalRec =
        rec ||
        (baseTest && !syncedUser.capabilityDismissedAt?.[def.id]
          ? { ...baseTest, source: 'initial_assessment' as const }
          : undefined);

      if (finalRec) {
        const source: CapabilityRecordSource =
          finalRec.source || (rec ? 'initial_assessment' : 'initial_assessment');
        if (source === 'progressive_overload') poCount++;

        const mDate = finalRec.measuredDate || session?.date || '';
        if (mDate > latestDate) latestDate = mDate;

        bodyweightMap[def.id] = {
          definition: def,
          record: finalRec,
          source,
          measuredDate: mDate,
          baseline: baseTest
            ? {
                reps: baseTest.reps,
                durationSeconds: baseTest.durationSeconds,
                movementVariation: baseTest.movementVariation,
                measuredDate: baseTest.measuredDate,
              }
            : undefined,
        };
      }
    } else {
      const rec = findMatchingAssessmentResistance(session?.dumbbellRecords, def);
      const baseRec = findMatchingAssessmentResistance(baseline?.dumbbellRecords, def);

      const finalRec =
        rec ||
        (baseRec && !syncedUser.capabilityDismissedAt?.[def.id]
          ? { ...baseRec, source: 'initial_assessment' as const }
          : undefined);

      if (finalRec) {
        const source: CapabilityRecordSource = finalRec.source || 'initial_assessment';
        if (source === 'progressive_overload') poCount++;

        const mDate = finalRec.measuredDate || session?.date || '';
        if (mDate > latestDate) latestDate = mDate;

        resistanceMap[def.id] = {
          definition: def,
          record: finalRec,
          source,
          measuredDate: mDate,
          baseline: baseRec
            ? {
                weightKg: baseRec.weightKg,
                reps: baseRec.reps,
                sets: baseRec.sets,
                loadType: baseRec.loadType,
                movementVariation: baseRec.movementVariation,
                measuredDate: baseRec.measuredDate,
              }
            : undefined,
        };
      }
    }
  }

  return {
    bodyweightMap,
    resistanceMap,
    recordedCount: Object.keys(bodyweightMap).length + Object.keys(resistanceMap).length,
    lastUpdatedDate: latestDate,
    progressiveOverloadSyncedCount: poCount,
  };
}

/**
 * Gathers all unique exercises recorded in historical `exercisePerformanceLogs` that may belong
 * to previously active programs (so switching programs never hides historical exercises in
 * Progressive Overload Tracking).
 */
export function getHistoricalLoggedExercises(
  user: UserProfile | null | undefined,
  excludeIds: Set<string>
): Array<{ id: string; name: string; targetMuscle: string; capabilityDef?: ExerciseCapabilityDefinition }> {
  if (!user?.exercisePerformanceLogs) return [];

  const result: Array<{
    id: string;
    name: string;
    targetMuscle: string;
    capabilityDef?: ExerciseCapabilityDefinition;
  }> = [];

  for (const [exId, logs] of Object.entries(user.exercisePerformanceLogs)) {
    if (!logs || logs.length === 0 || excludeIds.has(exId)) continue;
    const sorted = sortAndDeduplicatePerformanceLogs(logs);
    const newest = sorted[0];
    const mapping = resolveCapabilityMapping({
      exerciseId: exId,
      exerciseName: newest?.exerciseName,
      weightKg: newest?.weightKg,
      loadType: newest?.loadType,
      movementVariation: newest?.movementVariation,
      capabilityExerciseId: newest?.capabilityExerciseId,
    });

    const displayName =
      newest?.exerciseName ||
      mapping?.definition.name ||
      exId.replace(/[_-]+/g, ' ');
    const targetMuscle =
      mapping?.definition.targetMuscleGroup || 'Riwayat Program Sebelumnya';

    result.push({
      id: exId,
      name: displayName,
      targetMuscle,
      capabilityDef: mapping?.definition,
    });
  }

  return result;
}

export interface UnmappedPerformanceAuditEntry {
  exerciseId: string;
  exerciseName: string;
  logsCount: number;
  latestDate: string;
  reason: 'combined_superset' | 'unrecognized_exercise';
}

/**
 * Surfaces any logged exercises in Progressive Overload that cannot be safely mapped 1:1
 * into Exercise Capability Registry so they are flagged for audit instead of merged erroneously.
 */
export function getUnmappedPerformanceLogsForAudit(
  user: UserProfile | null | undefined
): UnmappedPerformanceAuditEntry[] {
  if (!user?.exercisePerformanceLogs) return [];

  const entries: UnmappedPerformanceAuditEntry[] = [];
  for (const [exId, logs] of Object.entries(user.exercisePerformanceLogs)) {
    if (!logs || logs.length === 0) continue;
    const sorted = sortAndDeduplicatePerformanceLogs(logs, user.deletedPerformanceLogIds);
    if (sorted.length === 0) continue;

    const newest = sorted[0];
    const mapping = resolveCapabilityMapping({
      exerciseId: exId,
      exerciseName: newest.exerciseName,
      weightKg: newest.weightKg,
      loadType: newest.loadType,
      movementVariation: newest.movementVariation,
      capabilityExerciseId: newest.capabilityExerciseId,
    });

    if (!mapping) {
      const displayName = newest.exerciseName || exId;
      entries.push({
        exerciseId: exId,
        exerciseName: displayName,
        logsCount: sorted.length,
        latestDate: (newest.date || '').slice(0, 10),
        reason: classifyUnmappedExerciseReason(displayName),
      });
    }
  }

  return entries;
}

export interface CatalogCoverageAuditItem {
  source: 'program' | 'substitution' | 'gym_assessment';
  programId?: string;
  exerciseId: string;
  exerciseName: string;
  equipment?: string;
  mappedCapabilityId?: string;
  auditReason?: 'combined_superset' | 'unrecognized_exercise';
}

export interface CatalogCoverageAuditReport {
  totalChecked: number;
  mappedCount: number;
  flaggedSupersets: CatalogCoverageAuditItem[];
  unmappedSingleExercises: CatalogCoverageAuditItem[];
}

/**
 * Deprecated separate warmup_mobility registry lookup.
 * Single Source of Truth enforces only the 65 official movements in CAPABILITY_BY_ID.
 */
export function resolveWarmupMobilityMapping(_params: {
  exerciseId?: string;
  exerciseName?: string;
}): ExerciseCapabilityDefinition | null {
  return null;
}

/**
 * Audits all unique movements across Workout Programs, Substitutions, and Gym Assessment
 * to confirm complete 65-movement Registry coverage.
 */
export function auditCatalogCapabilityCoverage(
  programs: WorkoutProgram[],
  substitutions: Record<string, unknown>,
  gymExercises: GymAssessmentExerciseDefinition[]
): CatalogCoverageAuditReport {
  const mapped: CatalogCoverageAuditItem[] = [];
  const flaggedSupersets: CatalogCoverageAuditItem[] = [];
  const unmappedSingleExercises: CatalogCoverageAuditItem[] = [];

  const classifyAndRecord = (item: CatalogCoverageAuditItem) => {
    if (hasForbiddenOutOfCatalogKeyword(item.exerciseName)) {
      unmappedSingleExercises.push({ ...item, auditReason: 'unrecognized_exercise' });
      return;
    }

    const mapping = resolveCapabilityMapping({
      exerciseId: item.exerciseId,
      exerciseName: item.exerciseName,
      equipment: item.equipment,
    });

    if (mapping && CAPABILITY_BY_ID[mapping.capabilityExerciseId]) {
      mapped.push({
        ...item,
        mappedCapabilityId: mapping.capabilityExerciseId,
      });
    } else {
      const reason = classifyUnmappedExerciseReason(item.exerciseName);
      if (reason === 'combined_superset') {
        flaggedSupersets.push({ ...item, auditReason: reason });
      } else {
        unmappedSingleExercises.push({ ...item, auditReason: reason });
      }
    }
  };

  for (const gym of gymExercises) {
    classifyAndRecord({
      source: 'gym_assessment',
      exerciseId: gym.id,
      exerciseName: gym.name,
      equipment: gym.equipmentType,
    });
  }

  const seenSubIds = new Set<string>();
  const walkSub = (node: unknown) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walkSub);
      return;
    }
    if (typeof node === 'object') {
      const maybeEx = node as Partial<Exercise>;
      if (maybeEx.id && maybeEx.name) {
        if (seenSubIds.has(maybeEx.id)) return;
        seenSubIds.add(maybeEx.id);
        classifyAndRecord({
          source: 'substitution',
          exerciseId: maybeEx.id,
          exerciseName: maybeEx.name,
          equipment: maybeEx.equipment,
        });
        return;
      }
      Object.values(node as Record<string, unknown>).forEach(walkSub);
    }
  };
  walkSub(substitutions);

  for (const prog of programs) {
    for (const day of prog.schedule) {
      if (day.isRestDay) continue;
      for (const ex of day.exercises) {
        classifyAndRecord({
          source: 'program',
          programId: prog.id,
          exerciseId: ex.id,
          exerciseName: ex.name,
          equipment: ex.equipment,
        });
      }
    }
  }

  return {
    totalChecked: mapped.length + flaggedSupersets.length + unmappedSingleExercises.length,
    mappedCount: mapped.length,
    flaggedSupersets,
    unmappedSingleExercises,
  };
}

/**
 * Collects all validated Progressive Overload logs matching an exercise either directly by slot `exercise.id`
 * or across programs via its canonical `capabilityExerciseId`.
 */
export function getPerformanceLogsForExercise(
  exercise: { id: string; name: string; equipment?: string },
  user: UserProfile | null | undefined
): { logs: ExercisePerformanceLog[]; mapping: CapabilityMappingResult | null } {
  const mapping = resolveCapabilityMapping({
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    equipment: exercise.equipment,
  });

  if (!user?.exercisePerformanceLogs) {
    return { logs: [], mapping };
  }

  const collected: ExercisePerformanceLog[] = [
    ...(user.exercisePerformanceLogs[exercise.id] || []),
  ];

  if (mapping) {
    for (const [key, list] of Object.entries(user.exercisePerformanceLogs)) {
      if (key === exercise.id || !Array.isArray(list)) continue;
      for (const entry of list) {
        const entryMapping = resolveCapabilityMapping({
          exerciseId: entry.exerciseId || key,
          exerciseName: entry.exerciseName,
          weightKg: entry.weightKg,
          loadType: entry.loadType,
          movementVariation: entry.movementVariation,
          capabilityExerciseId: entry.capabilityExerciseId,
        });
        if (entryMapping?.capabilityExerciseId === mapping.capabilityExerciseId) {
          collected.push(entry);
        }
      }
    }
  }

  const deduped = sortAndDeduplicatePerformanceLogs(collected, user.deletedPerformanceLogIds).filter(
    (l) => l.isValidated !== false
  );

  return { logs: deduped, mapping };
}

export interface EffectiveExerciseCapabilityMatch {
  mapping: CapabilityMappingResult;
  kind: 'bodyweight' | 'resistance';
  source: CapabilityRecordSource;
  measuredDate: string;
  updatedAtMs: number;
  bodyweight?: ResolvedBodyweightCapability;
  resistance?: ResolvedResistanceCapability;
}

/**
 * Resolves the active effective Exercise Capability Registry entry (Day 1 baseline, manual Registry update,
 * or synced Progressive Overload) for a given workout exercise.
 */
export function resolveEffectiveCapabilityForExercise(
  exercise: { id: string; name: string; equipment?: string },
  user: UserProfile | null | undefined,
  effectiveSummary?: EffectiveCapabilitiesSummary
): EffectiveExerciseCapabilityMatch | null {
  if (!user) return null;
  const mapping = resolveCapabilityMapping({
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    equipment: exercise.equipment,
  });
  if (!mapping) return null;

  const effective = effectiveSummary || getEffectiveCapabilities(user);
  const bw = effective.bodyweightMap[mapping.capabilityExerciseId];
  if (bw) {
    return {
      mapping,
      kind: 'bodyweight',
      source: bw.source,
      measuredDate: bw.measuredDate,
      updatedAtMs: getRecordTimestampMs(bw.record.measuredDate, bw.record.updatedAt, bw.measuredDate),
      bodyweight: bw,
    };
  }

  const res = effective.resistanceMap[mapping.capabilityExerciseId];
  if (res) {
    return {
      mapping,
      kind: 'resistance',
      source: res.source,
      measuredDate: res.measuredDate,
      updatedAtMs: getRecordTimestampMs(res.record.measuredDate, res.record.updatedAt, res.measuredDate),
      resistance: res,
    };
  }

  return null;
}

export interface ProgressiveOverloadCatalogItem {
  id: string;
  name: string;
  targetMuscle: string;
  equipment: string;
  category: CapabilityCategory;
  categoryLabel: string;
  measurementMode: CapabilityMeasurementMode;
  definition?: ExerciseCapabilityDefinition;
  defaultSets: number;
  defaultReps: string;
  defaultWeightKg?: number;
  inActiveProgram: boolean;
  hasDay1Baseline: boolean;
  hasCapabilityRecord: boolean;
  hasLogs: boolean;
  logsCount: number;
  matchesUserEquipment: boolean;
  isSupersetOrCustom: boolean;
  activeProgramExerciseIds: string[];
}

/**
 * Single Source of Truth catalog builder for Progressive Overload Tracking.
 * Strictly returns ONLY the 65 official exercises from ALL_CAPABILITY_EXERCISES.
 */
export function getProgressiveOverloadCatalog(
  user: UserProfile | null | undefined,
  activeProgram?: WorkoutProgram | null
): ProgressiveOverloadCatalogItem[] {
  const effective = getEffectiveCapabilities(user);
  const availableCaps = new Set(
    getAvailableCapabilities(user?.assessment?.equipment || 'bodyweight_only', {
      hasDumbbells: user?.equipmentInventory
        ? user.equipmentInventory.dumbbells.hasDumbbells
        : user?.assessment?.hasDumbbells,
      hasBench: user?.equipmentInventory
        ? user.equipmentInventory.bench.hasBench
        : user?.assessment?.hasBench,
      hasPullUpBarAccess: user?.equipmentInventory
        ? user.equipmentInventory.pullUpBar.hasPullUpBar
        : user?.assessment?.hasPullUpBarAccess,
      hasBarbell: user?.equipmentInventory
        ? user.equipmentInventory.barbell.hasBarbell
        : user?.assessment?.hasBarbell,
      hasCableMachine: user?.equipmentInventory
        ? (user.equipmentInventory.hasCableMachine || user.equipmentInventory.environment === 'gym')
        : user?.assessment?.specificEquipment?.includes('cable_machine'),
      hasGymMachine: user?.equipmentInventory
        ? (user.equipmentInventory.hasGymMachine || user.equipmentInventory.environment === 'gym')
        : user?.assessment?.specificEquipment?.includes('gym_machine'),
      specificEquipment: user?.assessment?.specificEquipment,
    }).map((c) => c.id)
  );

  // Track which canonical 65 IDs appear in the active program
  const programSlotsByCapId = new Map<
    string,
    {
      slotIds: string[];
      order: number;
      sets: number;
      reps: string;
      weightKg?: number;
    }
  >();
  let seq = 0;

  if (activeProgram?.schedule) {
    for (const day of activeProgram.schedule) {
      if (day.isRestDay) continue;
      for (const ex of day.exercises) {
        const order = seq++;
        const mapping = resolveCapabilityMapping({
          exerciseId: ex.id,
          exerciseName: ex.name,
          equipment: ex.equipment,
          weightKg: ex.workingWeightKg,
          capabilityExerciseId: ex.capabilityExerciseId,
        });
        if (mapping && CAPABILITY_BY_ID[mapping.capabilityExerciseId]) {
          const existing = programSlotsByCapId.get(mapping.capabilityExerciseId);
          if (existing) {
            if (!existing.slotIds.includes(ex.id)) existing.slotIds.push(ex.id);
          } else {
            programSlotsByCapId.set(mapping.capabilityExerciseId, {
              slotIds: [ex.id],
              order,
              sets: ex.sets || 3,
              reps: ex.reps || (mapping.definition.isTimeBased ? '30s' : '8-12'),
              weightKg: ex.workingWeightKg,
            });
          }
        }
      }
    }
  }

  const items: Array<ProgressiveOverloadCatalogItem & { sortOrder: number; sortTier: number }> = [];

  for (let i = 0; i < ALL_CAPABILITY_EXERCISES.length; i++) {
    const def = ALL_CAPABILITY_EXERCISES[i];
    const mode = getCapabilityMeasurementMode(def);
    const progInfo = programSlotsByCapId.get(def.id);
    const bwMatch = effective.bodyweightMap[def.id];
    const resMatch = effective.resistanceMap[def.id];
    const hasCapabilityRecord = Boolean(bwMatch || resMatch);
    const hasDay1Baseline = Boolean(bwMatch?.baseline || resMatch?.baseline);
    const logsResult = getPerformanceLogsForExercise(
      { id: def.id, name: def.name, equipment: def.equipmentType },
      user
    );
    const logsCount = logsResult.logs.length;
    const hasLogs = logsCount > 0;
    const inActiveProgram = Boolean(progInfo);
    const matchesUserEquipment = availableCaps.has(def.id);

    const defaultWeightKg =
      progInfo?.weightKg ??
      resMatch?.record.weightKg ??
      bwMatch?.record.workingWeightKg;

    const defaultSets =
      progInfo?.sets ??
      resMatch?.record.sets ??
      bwMatch?.record.sets ??
      3;

    const defaultReps =
      progInfo?.reps ??
      (mode === 'duration'
        ? `${bwMatch?.record.durationSeconds || 30}s`
        : `${bwMatch?.record.reps || resMatch?.record.reps || 10}`);

    const sortTier = inActiveProgram
      ? 0
      : hasLogs || hasCapabilityRecord || hasDay1Baseline
      ? 1
      : matchesUserEquipment
      ? 2
      : 3;

    items.push({
      id: def.id,
      name: def.name,
      targetMuscle: def.targetMuscleGroup,
      equipment: def.equipmentLabel,
      category: def.category,
      categoryLabel: def.categoryLabel,
      measurementMode: mode,
      definition: def,
      defaultSets,
      defaultReps,
      defaultWeightKg,
      inActiveProgram,
      hasDay1Baseline,
      hasCapabilityRecord,
      hasLogs,
      logsCount,
      matchesUserEquipment,
      isSupersetOrCustom: false,
      activeProgramExerciseIds: progInfo?.slotIds || [],
      sortTier,
      sortOrder: progInfo ? progInfo.order : i,
    });
  }

  return items
    .sort((a, b) => {
      if (a.sortTier !== b.sortTier) return a.sortTier - b.sortTier;
      return a.sortOrder - b.sortOrder;
    })
    .map(({ sortOrder: _so, sortTier: _st, ...rest }) => rest);
}

export type ProfileCapabilitiesTab = 'all' | CapabilityCategory;

export interface ActiveProgramCapabilityIndex {
  mainCapabilityIds: Set<string>;
  warmupCapabilityIds: Set<string>;
  activeNamesByCapId: Map<string, string[]>;
  activeIdsByCapId: Map<string, string[]>;
}

/**
 * Normalizes exercise names and search queries across hyphens, slashes,
 * parentheses, and punctuation so Menu Latihan titles always match Registry entries.
 */
export function normalizeCapabilitySearchText(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[-_/(),·:+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts canonical capability IDs and exact runtime exercise names present
 * in an active adapted WorkoutProgram strictly within the 65 official catalog.
 */
export function extractActiveProgramCapabilityIndex(
  activeProgram?: WorkoutProgram | null
): ActiveProgramCapabilityIndex {
  const mainCapabilityIds = new Set<string>();
  const warmupCapabilityIds = new Set<string>();
  const activeNamesByCapId = new Map<string, string[]>();
  const activeIdsByCapId = new Map<string, string[]>();

  if (!activeProgram?.schedule) {
    return { mainCapabilityIds, warmupCapabilityIds, activeNamesByCapId, activeIdsByCapId };
  }

  const pushUnique = (map: Map<string, string[]>, key: string, val?: string) => {
    const clean = (val || '').trim();
    if (!clean) return;
    const arr = map.get(key);
    if (!arr) {
      map.set(key, [clean]);
    } else if (!arr.includes(clean)) {
      arr.push(clean);
    }
  };

  for (const day of activeProgram.schedule) {
    if (day.isRestDay) continue;
    for (const ex of day.exercises || []) {
      let resolvedId: string | null = null;

      if (ex.capabilityExerciseId && CAPABILITY_BY_ID[ex.capabilityExerciseId]) {
        resolvedId = ex.capabilityExerciseId;
      }

      if (!resolvedId) {
        const mainMapping = resolveCapabilityMapping({
          exerciseId: ex.id,
          exerciseName: ex.name,
          equipment: ex.equipment,
          weightKg: ex.workingWeightKg,
          capabilityExerciseId: ex.capabilityExerciseId,
        });
        if (mainMapping && CAPABILITY_BY_ID[mainMapping.capabilityExerciseId]) {
          resolvedId = mainMapping.capabilityExerciseId;
        }
      }

      if (!resolvedId) continue;

      mainCapabilityIds.add(resolvedId);
      pushUnique(activeNamesByCapId, resolvedId, ex.name);
      pushUnique(activeIdsByCapId, resolvedId, ex.id);
    }
  }

  return { mainCapabilityIds, warmupCapabilityIds, activeNamesByCapId, activeIdsByCapId };
}

/**
 * Resolves a bodyweight capability record from effectiveCapabilities (strictly within the 65 official catalog).
 */
export function findCapabilityBodyweightRecord(
  user: UserProfile | null | undefined,
  effectiveCapabilities: EffectiveCapabilitiesSummary,
  defId: string
): {
  record: FitnessTestRecord;
  source: CapabilityRecordSource;
  baseline?: CapabilityBaselineReference;
} | null {
  if (!CAPABILITY_BY_ID[defId]) return null;
  const main = effectiveCapabilities.bodyweightMap[defId];
  if (main) {
    return {
      record: main.record,
      source: main.source,
      baseline: main.baseline,
    };
  }

  const directTest = user?.latestFitnessAssessment?.tests?.find(
    (t) => (t.capabilityExerciseId === defId || t.id === defId) && t.status === 'completed'
  );
  if (directTest) {
    return {
      record: directTest,
      source: directTest.source || 'manual_capability',
    };
  }

  return null;
}

export interface ProfileCapabilitiesVisibilityResult {
  baseExercises: ExerciseCapabilityDefinition[];
  filteredExercises: ExerciseCapabilityDefinition[];
  activeIndex: ActiveProgramCapabilityIndex;
  hasWarmupMobilityInActiveProgram: boolean;
}

/**
 * Shared Single-Source-of-Truth visibility and search filter used by ProfileCapabilitiesView
 * across the exact 65 official exercises (22 Bodyweight + 15 Dumbbell + 28 Gym/Machine).
 */
export function buildVisibleCapabilitiesForProfileView(params: {
  user: UserProfile | null | undefined;
  activeProgram?: WorkoutProgram | null;
  effectiveCapabilities: EffectiveCapabilitiesSummary;
  filterMyEquipmentOnly: boolean;
  activeTab: ProfileCapabilitiesTab;
  statusFilter: 'all' | 'recorded' | 'unrecorded';
  searchQuery: string;
}): ProfileCapabilitiesVisibilityResult {
  const {
    user,
    activeProgram,
    effectiveCapabilities,
    filterMyEquipmentOnly,
    activeTab,
    statusFilter,
    searchQuery,
  } = params;

  const activeIndex = extractActiveProgramCapabilityIndex(activeProgram);
  const assessment = user?.assessment;
  const inv = user?.equipmentInventory;
  const hasInv = Boolean(inv);

  let baseExercises: ExerciseCapabilityDefinition[];
  if (filterMyEquipmentOnly) {
    const equipAvailable = getAvailableCapabilities(assessment?.equipment || 'bodyweight_only', {
      hasDumbbells: hasInv ? inv!.dumbbells.hasDumbbells : assessment?.hasDumbbells,
      hasBench: hasInv ? inv!.bench.hasBench : assessment?.hasBench,
      hasPullUpBarAccess: hasInv ? inv!.pullUpBar.hasPullUpBar : assessment?.hasPullUpBarAccess,
      hasBarbell: hasInv ? inv!.barbell.hasBarbell : assessment?.hasBarbell,
      hasCableMachine: hasInv
        ? (inv!.hasCableMachine || inv!.environment === 'gym')
        : assessment?.specificEquipment?.includes('cable_machine'),
      hasGymMachine: hasInv
        ? (inv!.hasGymMachine || inv!.environment === 'gym')
        : assessment?.specificEquipment?.includes('gym_machine'),
      specificEquipment: assessment?.specificEquipment,
    });

    const availableIds = new Set(equipAvailable.map((e) => e.id));
    const extrasFromDataOrProgram = ALL_CAPABILITY_EXERCISES.filter(
      (ex) =>
        !availableIds.has(ex.id) &&
        (Boolean(effectiveCapabilities.bodyweightMap[ex.id]) ||
          Boolean(effectiveCapabilities.resistanceMap[ex.id]) ||
          activeIndex.mainCapabilityIds.has(ex.id))
    );

    baseExercises = [...equipAvailable, ...extrasFromDataOrProgram];
  } else {
    baseExercises = [...ALL_CAPABILITY_EXERCISES];
  }

  const nq = normalizeCapabilitySearchText(searchQuery);
  const queryTokens = nq ? nq.split(' ').filter(Boolean) : [];

  const filteredExercises = baseExercises.filter((ex) => {
    if (activeTab !== 'all' && ex.category !== activeTab) {
      return false;
    }

    const isBw = ex.category === 'bodyweight';
    const hasData = isBw
      ? Boolean(findCapabilityBodyweightRecord(user, effectiveCapabilities, ex.id))
      : Boolean(effectiveCapabilities.resistanceMap[ex.id]?.record);

    if (statusFilter === 'recorded' && !hasData) return false;
    if (statusFilter === 'unrecorded' && hasData) return false;

    if (nq) {
      const activeNames = activeIndex.activeNamesByCapId.get(ex.id) || [];
      const activeIds = activeIndex.activeIdsByCapId.get(ex.id) || [];
      const haystack = normalizeCapabilitySearchText(
        [
          ex.name,
          ex.id,
          ex.targetMuscleGroup,
          ex.categoryLabel,
          ex.equipmentLabel,
          ...(ex.defaultVariations || []),
          ...activeNames,
          ...activeIds,
        ].join(' ')
      );
      const matchesFull = haystack.includes(nq);
      const matchesTokens =
        queryTokens.length > 0 && queryTokens.every((tok) => haystack.includes(tok));
      if (!matchesFull && !matchesTokens) return false;
    }

    return true;
  });

  return {
    baseExercises,
    filteredExercises,
    activeIndex,
    hasWarmupMobilityInActiveProgram: false,
  };
}

