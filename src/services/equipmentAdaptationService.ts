import {
  AdaptiveDayExerciseChange,
  AdaptiveProgramProposal,
  AvailableEquipment,
  DumbbellLoadType,
  Exercise,
  ResistanceBandLevel,
  SpecificEquipment,
  UserAssessment,
  UserEquipmentInventory,
  UserProfile,
  WorkoutProgram,
} from '../types';
import {
  ExerciseCapabilityDefinition,
  getAvailableCapabilities,
} from '../data/capabilitiesRegistry';
import { resolveCapabilityMapping } from './capabilitySyncService';
import {
  adaptProgramToUser,
  determineExerciseLoad,
  findRelevantOtherRecordedLoads,
  findUserRecordedLoad,
  getUserEquippedTools,
  validateDumbbellInputs,
} from './programEngine';

export interface EquipmentInventoryValidationResult {
  isValid: boolean;
  error: string | null;
}

export interface EquipmentDiffSummary {
  addedTools: SpecificEquipment[];
  removedTools: SpecificEquipment[];
  updatedSpecs: SpecificEquipment[];
  hasMeaningfulChange: boolean;
  previousTools: SpecificEquipment[];
  nextTools: SpecificEquipment[];
  previousToolsLabel: string;
  nextToolsLabel: string;
}

export interface InitialLoadRecommendation {
  weightKg?: number;
  loadType: DumbbellLoadType;
  reps: number;
  sets: number;
  rationale: string;
  basedOnSummary: string;
  confidence: 'high' | 'moderate' | 'conservative';
}

const TOOL_LABELS_ID: Record<SpecificEquipment, string> = {
  bodyweight: 'Bodyweight (Berat Tubuh)',
  mat: 'Matras Latihan',
  dumbbells: 'Dumbbell',
  bench: 'Workout Bench',
  pull_up_bar: 'Pull-Up Bar',
  resistance_bands: 'Resistance Band',
  barbell: 'Barbell & Weight Plates',
  cable_machine: 'Cable Machine',
  gym_machine: 'Gym Machines',
};

const TOOL_LABELS_EN: Record<SpecificEquipment, string> = {
  bodyweight: 'Bodyweight',
  mat: 'Exercise Mat',
  dumbbells: 'Dumbbells',
  bench: 'Workout Bench',
  pull_up_bar: 'Pull-Up Bar',
  resistance_bands: 'Resistance Bands',
  barbell: 'Barbell & Weight Plates',
  cable_machine: 'Cable Machine',
  gym_machine: 'Gym Machines',
};

export function formatToolName(tool: SpecificEquipment, language: 'id' | 'en' = 'id'): string {
  return (language === 'en' ? TOOL_LABELS_EN : TOOL_LABELS_ID)[tool] || tool;
}

/**
 * Reconstructs a normalized UserEquipmentInventory from either `user.equipmentInventory`
 * or legacy `user.assessment` fields without dropping any details.
 */
export function extractEquipmentInventoryFromProfile(
  user?: Partial<UserProfile> | null,
  assessmentOverride?: Partial<UserAssessment>
): UserEquipmentInventory {
  const existing = user?.equipmentInventory;
  const a = assessmentOverride || user?.assessment;
  const spec = new Set<SpecificEquipment>(a?.specificEquipment || []);

  if (existing && !assessmentOverride) {
    return {
      environment: existing.environment || (a?.equipment === 'full_gym' ? 'gym' : 'home'),
      dumbbells: {
        hasDumbbells: Boolean(existing.dumbbells?.hasDumbbells),
        dumbbellType: existing.dumbbells?.dumbbellType || 'adjustable',
        quantityMode: existing.dumbbells?.quantityMode || 'pair',
        fixedWeightKg: existing.dumbbells?.fixedWeightKg,
        hasDifferentWeights: existing.dumbbells?.hasDifferentWeights,
        fixedWeightLeftKg: existing.dumbbells?.fixedWeightLeftKg,
        fixedWeightRightKg: existing.dumbbells?.fixedWeightRightKg,
        leftWeightKg: existing.dumbbells?.leftWeightKg,
        rightWeightKg: existing.dumbbells?.rightWeightKg,
        adjustableMinWeightKg: existing.dumbbells?.adjustableMinWeightKg,
        adjustableMaxWeightKg: existing.dumbbells?.adjustableMaxWeightKg,
        adjustableStepKg: existing.dumbbells?.adjustableStepKg,
        minWeightKg: existing.dumbbells?.minWeightKg,
        maxWeightKg: existing.dumbbells?.maxWeightKg,
        weightStepKg: existing.dumbbells?.weightStepKg,
      },
      barbell: {
        hasBarbell: Boolean(existing.barbell?.hasBarbell),
        barWeightKg: existing.barbell?.barWeightKg || 20,
        maxTotalWeightKg: existing.barbell?.maxTotalWeightKg || 60,
        availablePlatesKg: existing.barbell?.availablePlatesKg,
      },
      resistanceBands: {
        hasResistanceBands: Boolean(existing.resistanceBands?.hasResistanceBands),
        levels:
          existing.resistanceBands?.levels && existing.resistanceBands.levels.length > 0
            ? existing.resistanceBands.levels
            : ['medium'],
      },
      pullUpBar: {
        hasPullUpBar: Boolean(existing.pullUpBar?.hasPullUpBar),
        mountType: existing.pullUpBar?.mountType || 'doorway',
      },
      bench: {
        hasBench: Boolean(existing.bench?.hasBench),
        benchType: existing.bench?.benchType || 'flat',
      },
      hasMat: existing.hasMat ?? true,
      hasCableMachine: Boolean(existing.hasCableMachine || a?.equipment === 'full_gym' || existing.environment === 'gym'),
      hasGymMachine: Boolean(existing.hasGymMachine || a?.equipment === 'full_gym' || existing.environment === 'gym'),
      updatedAt: existing.updatedAt || user?.equipmentUpdatedAt || new Date().toISOString(),
    };
  }

  const isGym = a?.equipment === 'full_gym';
  const hasDumbbells = Boolean(
    a?.hasDumbbells === true ||
      a?.equipment === 'home_dumbbells' ||
      isGym ||
      spec.has('dumbbells')
  );
  const dbCfg = a?.dumbbellConfig;
  const dumbbellType = dbCfg?.dumbbellType || a?.dumbbellType || 'adjustable';
  const minW = dbCfg?.adjustableMinWeightKg ?? dbCfg?.minWeightKg ?? a?.dumbbellMinWeightKg ?? 2;
  const maxW = dbCfg?.adjustableMaxWeightKg ?? dbCfg?.maxWeightKg ?? a?.dumbbellMaxWeightKg ?? 20;
  const stepW = dbCfg?.adjustableStepKg ?? dbCfg?.weightStepKg ?? a?.dumbbellStepKg ?? 2;
  const fixedW = dbCfg?.fixedWeightKg ?? a?.dumbbellFixedWeightKg ?? 6;
  const hasDiff = Boolean(dbCfg?.hasDifferentWeights ?? a?.dumbbellHasDifferentWeights);
  const leftW = dbCfg?.fixedWeightLeftKg ?? dbCfg?.leftWeightKg ?? a?.dumbbellWeightLeftKg ?? fixedW;
  const rightW = dbCfg?.fixedWeightRightKg ?? dbCfg?.rightWeightKg ?? a?.dumbbellWeightRightKg ?? fixedW;

  const hasBarbell = Boolean(a?.hasBarbell || isGym || spec.has('barbell'));
  const hasResistanceBands = Boolean(
    a?.hasResistanceBands || a?.equipment === 'resistance_bands' || isGym || spec.has('resistance_bands')
  );
  const hasPullUpBar = Boolean(a?.hasPullUpBarAccess || isGym || spec.has('pull_up_bar'));
  const hasBench = Boolean(a?.hasBench || isGym || spec.has('bench'));
  const hasCableMachine = Boolean(isGym || spec.has('cable_machine'));
  const hasGymMachine = Boolean(isGym || spec.has('gym_machine'));

  return {
    environment: isGym ? 'gym' : 'home',
    dumbbells: {
      hasDumbbells,
      dumbbellType,
      quantityMode: dbCfg?.quantityMode || 'pair',
      fixedWeightKg: fixedW,
      hasDifferentWeights: hasDiff,
      fixedWeightLeftKg: leftW,
      fixedWeightRightKg: rightW,
      leftWeightKg: leftW,
      rightWeightKg: rightW,
      adjustableMinWeightKg: minW,
      adjustableMaxWeightKg: maxW,
      adjustableStepKg: stepW,
      minWeightKg: minW,
      maxWeightKg: maxW,
      weightStepKg: stepW,
    },
    barbell: {
      hasBarbell,
      barWeightKg: 20,
      maxTotalWeightKg: isGym ? 140 : 60,
    },
    resistanceBands: {
      hasResistanceBands,
      levels: ['medium'],
    },
    pullUpBar: {
      hasPullUpBar,
      mountType: 'doorway',
    },
    bench: {
      hasBench,
      benchType: isGym ? 'adjustable_incline' : 'flat',
    },
    hasMat: a ? spec.has('mat') || !isGym || spec.size === 0 : true,
    hasCableMachine,
    hasGymMachine,
    updatedAt: user?.equipmentUpdatedAt || a?.completedAt || new Date().toISOString(),
  };
}

/**
 * Derives the specific equipment tokens owned by an inventory object.
 */
export function inventoryToSpecificEquipment(inventory: UserEquipmentInventory): SpecificEquipment[] {
  const tools: SpecificEquipment[] = ['bodyweight'];
  if (inventory.hasMat) tools.push('mat');
  if (inventory.dumbbells.hasDumbbells) tools.push('dumbbells');
  if (inventory.bench.hasBench) tools.push('bench');
  if (inventory.pullUpBar.hasPullUpBar) tools.push('pull_up_bar');
  if (inventory.resistanceBands.hasResistanceBands) tools.push('resistance_bands');
  if (inventory.barbell.hasBarbell) tools.push('barbell');
  if (inventory.hasCableMachine || inventory.environment === 'gym') {
    if (!tools.includes('cable_machine')) tools.push('cable_machine');
  }
  if (inventory.hasGymMachine || inventory.environment === 'gym') {
    if (!tools.includes('gym_machine')) tools.push('gym_machine');
  }
  return tools;
}

/**
 * Converts a detailed UserEquipmentInventory into compatible UserAssessment fields
 * while preserving all unrelated assessment attributes (goal, level, daysPerWeek, complaints, etc.).
 */
export function inventoryToAssessmentPatch(
  inventory: UserEquipmentInventory,
  currentAssessment?: UserAssessment
): Partial<UserAssessment> {
  const specificEquipment = inventoryToSpecificEquipment(inventory);

  let derivedEquipmentCategory: AvailableEquipment = 'bodyweight_only';
  if (inventory.environment === 'gym' || inventory.hasCableMachine || inventory.hasGymMachine) {
    derivedEquipmentCategory = 'full_gym';
  } else if (
    inventory.dumbbells.hasDumbbells ||
    inventory.barbell.hasBarbell
  ) {
    derivedEquipmentCategory = 'home_dumbbells';
  } else if (inventory.resistanceBands.hasResistanceBands) {
    derivedEquipmentCategory = 'resistance_bands';
  }

  const d = inventory.dumbbells;
  const dumbbellConfig = d.hasDumbbells
    ? {
        hasDumbbells: true,
        dumbbellType: d.dumbbellType,
        quantityMode: d.quantityMode || 'pair',
        fixedWeightKg: d.fixedWeightKg,
        hasDifferentWeights: d.hasDifferentWeights,
        fixedWeightLeftKg: d.fixedWeightLeftKg ?? d.leftWeightKg,
        fixedWeightRightKg: d.fixedWeightRightKg ?? d.rightWeightKg,
        leftWeightKg: d.leftWeightKg ?? d.fixedWeightLeftKg,
        rightWeightKg: d.rightWeightKg ?? d.fixedWeightRightKg,
        adjustableMinWeightKg: d.adjustableMinWeightKg ?? d.minWeightKg,
        adjustableMaxWeightKg: d.adjustableMaxWeightKg ?? d.maxWeightKg,
        adjustableStepKg: d.adjustableStepKg ?? d.weightStepKg,
        minWeightKg: d.minWeightKg ?? d.adjustableMinWeightKg,
        maxWeightKg: d.maxWeightKg ?? d.adjustableMaxWeightKg,
        weightStepKg: d.weightStepKg ?? d.adjustableStepKg,
      }
    : undefined;

  return {
    ...(currentAssessment || {}),
    equipment: derivedEquipmentCategory,
    specificEquipment,
    hasDumbbells: d.hasDumbbells,
    hasBench: inventory.bench.hasBench,
    hasPullUpBarAccess: inventory.pullUpBar.hasPullUpBar,
    hasBarbell: inventory.barbell.hasBarbell,
    hasResistanceBands: inventory.resistanceBands.hasResistanceBands,
    dumbbellConfig,
    dumbbellType: d.hasDumbbells ? d.dumbbellType : undefined,
    dumbbellFixedWeightKg: d.hasDumbbells && d.dumbbellType === 'fixed' ? d.fixedWeightKg : undefined,
    dumbbellHasDifferentWeights:
      d.hasDumbbells && d.dumbbellType === 'fixed' ? Boolean(d.hasDifferentWeights) : undefined,
    dumbbellWeightLeftKg:
      d.hasDumbbells && d.dumbbellType === 'fixed' && d.hasDifferentWeights
        ? d.fixedWeightLeftKg ?? d.leftWeightKg
        : undefined,
    dumbbellWeightRightKg:
      d.hasDumbbells && d.dumbbellType === 'fixed' && d.hasDifferentWeights
        ? d.fixedWeightRightKg ?? d.rightWeightKg
        : undefined,
    dumbbellMinWeightKg:
      d.hasDumbbells && d.dumbbellType === 'adjustable'
        ? d.adjustableMinWeightKg ?? d.minWeightKg
        : undefined,
    dumbbellMaxWeightKg:
      d.hasDumbbells && d.dumbbellType === 'adjustable'
        ? d.adjustableMaxWeightKg ?? d.maxWeightKg
        : undefined,
    dumbbellStepKg:
      d.hasDumbbells && d.dumbbellType === 'adjustable'
        ? d.adjustableStepKg ?? d.weightStepKg
        : undefined,
  };
}

/**
 * Validates every active equipment section in UserEquipmentInventory.
 */
export function validateEquipmentInventory(
  inventory: UserEquipmentInventory,
  language: 'id' | 'en' = 'id'
): EquipmentInventoryValidationResult {
  const isEn = language === 'en';

  if (inventory.dumbbells.hasDumbbells) {
    const d = inventory.dumbbells;
    const dbCheck = validateDumbbellInputs(
      true,
      d.dumbbellType,
      String(d.fixedWeightKg ?? ''),
      Boolean(d.hasDifferentWeights),
      String(d.fixedWeightLeftKg ?? d.leftWeightKg ?? ''),
      String(d.fixedWeightRightKg ?? d.rightWeightKg ?? ''),
      String(d.adjustableMinWeightKg ?? d.minWeightKg ?? ''),
      String(d.adjustableMaxWeightKg ?? d.maxWeightKg ?? ''),
      String(d.adjustableStepKg ?? d.weightStepKg ?? ''),
      language
    );
    if (!dbCheck.isValid) return dbCheck;
  }

  if (inventory.barbell.hasBarbell) {
    const { barWeightKg, maxTotalWeightKg } = inventory.barbell;
    if (!Number.isFinite(barWeightKg) || barWeightKg <= 0) {
      return {
        isValid: false,
        error: isEn
          ? 'Barbell shaft weight must be greater than 0 kg.'
          : 'Berat batang barbell harus lebih dari 0 kg.',
      };
    }
    if (!Number.isFinite(maxTotalWeightKg) || maxTotalWeightKg < barWeightKg) {
      return {
        isValid: false,
        error: isEn
          ? 'Maximum total barbell load must be greater than or equal to the bar weight.'
          : 'Total beban maksimal barbell tidak boleh lebih kecil daripada berat batang barbel.',
      };
    }
  }

  if (
    inventory.resistanceBands.hasResistanceBands &&
    (!inventory.resistanceBands.levels || inventory.resistanceBands.levels.length === 0)
  ) {
    return {
      isValid: false,
      error: isEn
        ? 'Select at least one resistance band tension level.'
        : 'Pilih minimal satu tingkat tahanan resistance band.',
    };
  }

  return { isValid: true, error: null };
}

/**
 * Compares two inventories / snapshots and returns added tools, removed tools, and spec updates.
 */
export function diffEquipmentInventory(
  before: UserEquipmentInventory,
  after: UserEquipmentInventory,
  language: 'id' | 'en' = 'id'
): EquipmentDiffSummary {
  const prevTools = inventoryToSpecificEquipment(before);
  const nextTools = inventoryToSpecificEquipment(after);

  const addedTools = nextTools.filter((t) => !prevTools.includes(t) && t !== 'bodyweight' && t !== 'mat');
  const removedTools = prevTools.filter((t) => !nextTools.includes(t) && t !== 'bodyweight' && t !== 'mat');
  const updatedSpecs: SpecificEquipment[] = [];

  if (
    before.dumbbells.hasDumbbells &&
    after.dumbbells.hasDumbbells &&
    JSON.stringify({ ...before.dumbbells, hasDumbbells: true }) !==
      JSON.stringify({ ...after.dumbbells, hasDumbbells: true })
  ) {
    updatedSpecs.push('dumbbells');
  }
  if (
    before.bench.hasBench &&
    after.bench.hasBench &&
    before.bench.benchType !== after.bench.benchType
  ) {
    updatedSpecs.push('bench');
  }
  if (
    before.barbell.hasBarbell &&
    after.barbell.hasBarbell &&
    (before.barbell.barWeightKg !== after.barbell.barWeightKg ||
      before.barbell.maxTotalWeightKg !== after.barbell.maxTotalWeightKg)
  ) {
    updatedSpecs.push('barbell');
  }
  if (
    before.resistanceBands.hasResistanceBands &&
    after.resistanceBands.hasResistanceBands &&
    JSON.stringify(before.resistanceBands.levels) !== JSON.stringify(after.resistanceBands.levels)
  ) {
    updatedSpecs.push('resistance_bands');
  }

  const formatSummaryList = (list: SpecificEquipment[]) => {
    const visible = list.filter((t) => t !== 'bodyweight' && t !== 'mat');
    if (visible.length === 0) {
      return language === 'en' ? 'Bodyweight Only' : 'Hanya Berat Tubuh (Bodyweight)';
    }
    return visible.map((t) => formatToolName(t, language)).join(', ');
  };

  return {
    addedTools,
    removedTools,
    updatedSpecs,
    hasMeaningfulChange:
      addedTools.length > 0 ||
      removedTools.length > 0 ||
      updatedSpecs.length > 0 ||
      before.environment !== after.environment,
    previousTools: prevTools,
    nextTools,
    previousToolsLabel: formatSummaryList(prevTools),
    nextToolsLabel: formatSummaryList(nextTools),
  };
}

/**
 * Formats crisp concise chips for Profile & Quick Access equipment display.
 */
export function formatInventoryChips(
  inventory: UserEquipmentInventory,
  language: 'id' | 'en' = 'id'
): Array<{ tool: SpecificEquipment; label: string; detail: string }> {
  const isEn = language === 'en';
  const chips: Array<{ tool: SpecificEquipment; label: string; detail: string }> = [];

  if (inventory.dumbbells.hasDumbbells) {
    const d = inventory.dumbbells;
    const modeText = d.quantityMode === 'single' ? (isEn ? 'Single' : 'Tunggal') : isEn ? 'Pair' : 'Sepasang';
    let detail = modeText;
    if (d.dumbbellType === 'fixed') {
      detail = d.hasDifferentWeights
        ? `${modeText} • Fixed ${d.fixedWeightLeftKg || d.leftWeightKg || 0}/${d.fixedWeightRightKg || d.rightWeightKg || 0} kg`
        : `${modeText} • Fixed ${d.fixedWeightKg || 0} kg`;
    } else {
      detail = `${modeText} • Adjustable ${d.adjustableMinWeightKg ?? d.minWeightKg ?? 2}–${d.adjustableMaxWeightKg ?? d.maxWeightKg ?? 20} kg`;
    }
    chips.push({ tool: 'dumbbells', label: 'Dumbbell', detail });
  }

  if (inventory.bench.hasBench) {
    chips.push({
      tool: 'bench',
      label: isEn ? 'Workout Bench' : 'Bench Latihan',
      detail: inventory.bench.benchType === 'adjustable_incline' ? 'Flat & Incline' : 'Flat Bench',
    });
  }

  if (inventory.pullUpBar.hasPullUpBar) {
    const mountMap = {
      doorway: isEn ? 'Doorway Bar' : 'Pintu (Doorway)',
      wall: isEn ? 'Wall-Mounted' : 'Dinding',
      tower: 'Power Tower',
    };
    chips.push({
      tool: 'pull_up_bar',
      label: 'Pull-Up Bar',
      detail: mountMap[inventory.pullUpBar.mountType || 'doorway'],
    });
  }

  if (inventory.resistanceBands.hasResistanceBands) {
    const bandLabels: Record<ResistanceBandLevel, string> = {
      light: isEn ? 'Light' : 'Ringan',
      medium: isEn ? 'Medium' : 'Sedang',
      heavy: isEn ? 'Heavy' : 'Berat',
    };
    chips.push({
      tool: 'resistance_bands',
      label: 'Resistance Band',
      detail: (inventory.resistanceBands.levels || ['medium']).map((l) => bandLabels[l]).join(', '),
    });
  }

  if (inventory.barbell.hasBarbell) {
    chips.push({
      tool: 'barbell',
      label: 'Barbell & Plates',
      detail: `Bar ${inventory.barbell.barWeightKg} kg • Maks ${inventory.barbell.maxTotalWeightKg} kg`,
    });
  }

  if (inventory.hasCableMachine || inventory.environment === 'gym') {
    chips.push({
      tool: 'cable_machine',
      label: 'Cable Machine',
      detail: isEn ? 'Pulley Stack' : 'Kabel Pulley',
    });
  }

  if (inventory.hasGymMachine || inventory.environment === 'gym') {
    chips.push({
      tool: 'gym_machine',
      label: isEn ? 'Gym Machines' : 'Mesin Gym',
      detail: isEn ? 'Pin & Plate Loaded' : 'Mesin Terpandu',
    });
  }

  if (inventory.hasMat) {
    chips.push({
      tool: 'mat',
      label: isEn ? 'Exercise Mat' : 'Matras',
      detail: isEn ? 'Floor Support' : 'Alas Lantai',
    });
  }

  return chips;
}

/**
 * Recommends a realistic, conservative starting load & rep scheme for an unrecorded exercise
 * using the user's owned equipment specs, bodyweight baseline, experience, and related movement logs.
 * IMPORTANT: Read-only advisory hint — NEVER creates fake recorded capabilities or fake workout logs.
 */
export function recommendInitialCapabilityForExercise(
  target: Exercise | ExerciseCapabilityDefinition | { id: string; name: string; equipment?: string; movementPattern?: any },
  user?: UserProfile | null,
  inventoryOverride?: UserEquipmentInventory,
  language: 'id' | 'en' = 'id'
): InitialLoadRecommendation {
  const isEn = language === 'en';
  const inventory = inventoryOverride || extractEquipmentInventoryFromProfile(user);
  const patchedAssessment = inventoryToAssessmentPatch(inventory, user?.assessment);
  const effectiveUser: UserProfile | undefined = user
    ? {
        ...user,
        assessment: patchedAssessment as UserAssessment,
        equipmentInventory: inventory,
      }
    : undefined;

  const userTools = getUserEquippedTools(patchedAssessment as UserAssessment, effectiveUser);

  const syntheticExercise: Exercise = {
    id: target.id,
    name: target.name,
    targetMuscle: 'targetMuscle' in target ? target.targetMuscle : (target as ExerciseCapabilityDefinition).targetMuscleGroup || '',
    equipment:
      'equipment' in target && target.equipment
        ? target.equipment
        : (target as ExerciseCapabilityDefinition).equipmentLabel || 'Dumbbells',
    requiredEquipment: (target as any).requiredEquipment,
    sets: (target as any).sets || 3,
    reps: (target as any).reps || '8-12',
    restSeconds: (target as any).restSeconds || 60,
    coachingCue: '',
    movementPattern: (target as any).movementPattern,
  };

  const goal = user?.assessment?.goal || 'general_wellness';
  const exp = user?.assessment?.trainingExperience || 'beginner_under_6m';
  const isHypertrophy = goal === 'muscle_building';
  const defaultSets = isHypertrophy ? 3 : 3;
  const defaultReps = isHypertrophy ? 10 : 10;

  // Check if user already recorded this exact movement
  const directRecord = findUserRecordedLoad(syntheticExercise.name, syntheticExercise.id, effectiveUser);
  if (directRecord) {
    return {
      weightKg: directRecord.weightKg,
      loadType: (directRecord.loadType as DumbbellLoadType) || 'per_dumbbell',
      reps: directRecord.reps || defaultReps,
      sets: directRecord.sets || defaultSets,
      rationale: isEn
        ? `Based on your recorded verified history (${directRecord.weightKg} kg × ${directRecord.reps} reps).`
        : `Berdasarkan catatan kemampuan terverifikasi Anda (${directRecord.weightKg} kg × ${directRecord.reps} reps).`,
      basedOnSummary: isEn ? 'Verified User History' : 'Data Terverifikasi Anda',
      confidence: 'high',
    };
  }

  // Bodyweight-only exercise
  const isTimeBased = 'isTimeBased' in target && Boolean(target.isTimeBased);
  const eqType = 'equipmentType' in target ? target.equipmentType : undefined;
  if (
    eqType === 'bodyweight' ||
    ((syntheticExercise.equipment || '').toLowerCase().includes('bodyweight') &&
      !syntheticExercise.name.toLowerCase().includes('dumbbell') &&
      !syntheticExercise.name.toLowerCase().includes('barbell'))
  ) {
    return {
      weightKg: undefined,
      loadType: 'bodyweight',
      reps: isTimeBased ? 35 : 10,
      sets: 3,
      rationale: isEn
        ? 'Conservative bodyweight benchmark; log your clean reps/duration after the first set.'
        : 'Target awal konservatif berbasis berat tubuh; catat repetisi atau durasi bersih setelah set pertama.',
      basedOnSummary: isEn ? 'Bodyweight Baseline' : 'Baseline Berat Tubuh',
      confidence: 'conservative',
    };
  }

  const loadRes = determineExerciseLoad(syntheticExercise, effectiveUser, userTools);
  let recommendedKg = loadRes.workingWeightKg;

  // Subtle realistic scale for experienced users on compound DB/Barbell lifts (keeping shoulder/lateral raise conservative)
  const lowerName = syntheticExercise.name.toLowerCase();
  const isShoulderOrIsolation =
    lowerName.includes('lateral') ||
    lowerName.includes('rear delt') ||
    lowerName.includes('shoulder press') ||
    lowerName.includes('overhead press') ||
    lowerName.includes('curl') ||
    lowerName.includes('tricep') ||
    lowerName.includes('kickback');

  if (
    recommendedKg !== undefined &&
    !isShoulderOrIsolation &&
    (exp === '1_to_2y' || exp === 'above_2y') &&
    inventory.dumbbells.hasDumbbells &&
    !lowerName.includes('barbell')
  ) {
    const step = inventory.dumbbells.adjustableStepKg ?? inventory.dumbbells.weightStepKg ?? 2;
    const minKg = inventory.dumbbells.adjustableMinWeightKg ?? inventory.dumbbells.minWeightKg ?? 2;
    const maxKg = inventory.dumbbells.adjustableMaxWeightKg ?? inventory.dumbbells.maxWeightKg ?? 20;
    const bumped = recommendedKg + 2;
    if (inventory.dumbbells.dumbbellType === 'adjustable') {
      const snapped = minKg + Math.round((Math.min(maxKg, bumped) - minKg) / step) * step;
      recommendedKg = Math.max(minKg, Math.min(maxKg, snapped));
    }
  }

  const related = findRelevantOtherRecordedLoads(syntheticExercise.name, effectiveUser);
  const bwTests = user?.latestFitnessAssessment?.tests || [];
  const pushReps = bwTests.find((t) => t.id === 'push_up' && t.status === 'completed')?.reps;
  const squatReps = bwTests.find((t) => t.id === 'bodyweight_squat' && t.status === 'completed')?.reps;
  const pullReps = bwTests.find((t) => t.id === 'pull_up' && t.status === 'completed')?.reps;

  const clueParts: string[] = [];
  if (related) {
    clueParts.push(
      isEn ? `related lift (${related.weightKg} kg)` : `pola gerak serumpun (${related.weightKg} kg)`
    );
  }
  if (pushReps !== undefined && (lowerName.includes('press') || lowerName.includes('fly'))) {
    clueParts.push(`Push-Up ${pushReps} reps`);
  }
  if (squatReps !== undefined && (lowerName.includes('squat') || lowerName.includes('rdl') || lowerName.includes('deadlift'))) {
    clueParts.push(`Squat ${squatReps} reps`);
  }
  if (pullReps !== undefined && lowerName.includes('row')) {
    clueParts.push(`Pull-Up ${pullReps} reps`);
  }
  if (inventory.dumbbells.hasDumbbells && lowerName.includes('dumbbell')) {
    const d = inventory.dumbbells;
    clueParts.push(
      d.dumbbellType === 'fixed'
        ? `DB Fixed ${d.fixedWeightKg || d.fixedWeightLeftKg || 0} kg`
        : `DB ${d.adjustableMinWeightKg ?? d.minWeightKg ?? 2}–${d.adjustableMaxWeightKg ?? d.maxWeightKg ?? 20} kg`
    );
  } else if (inventory.barbell.hasBarbell && lowerName.includes('barbell')) {
    clueParts.push(`Barbell maks ${inventory.barbell.maxTotalWeightKg} kg`);
  }

  const defaultLoadType: DumbbellLoadType =
    lowerName.includes('barbell')
      ? 'barbell_total'
      : lowerName.includes('cable') || lowerName.includes('pulldown')
      ? 'cable_stack'
      : lowerName.includes('machine') || lowerName.includes('leg press') || lowerName.includes('pec deck')
      ? 'machine_stack'
      : lowerName.includes('goblet') || lowerName.includes('sumo')
      ? 'total_both'
      : 'per_dumbbell';

  return {
    weightKg: recommendedKg,
    loadType: defaultLoadType,
    reps: isHypertrophy && !isShoulderOrIsolation ? 10 : isShoulderOrIsolation ? 12 : 10,
    sets: defaultSets,
    rationale: isEn
      ? `Conservative starting estimate (${recommendedKg ?? '—'} kg) based on your owned equipment${clueParts.length > 0 ? ` and ${clueParts.join(', ')}` : ''}. Confirm during Set 1 at 1–2 RIR.`
      : `Estimasi awal aman (${recommendedKg ?? '—'} kg) menyesuaikan beban alat yang dimiliki${clueParts.length > 0 ? ` serta ${clueParts.join(', ')}` : ''}. Konfirmasi rasa beban di Set 1 (1–2 RIR).`,
    basedOnSummary:
      clueParts.length > 0
        ? clueParts.join(' • ')
        : isEn
        ? 'Equipment Spec & Experience'
        : 'Spesifikasi Alat & Pengalaman',
    confidence: related ? 'moderate' : 'conservative',
  };
}

/**
 * Generates an AdaptiveProgramProposal comparing the user's currently active workout program
 * against the adapted program incorporating newly added/updated equipment — WITHOUT applying
 * changes until the user explicitly confirms.
 */
export function buildAdaptiveProgramProposal(params: {
  user: UserProfile;
  baseProgram: WorkoutProgram;
  previousInventory: UserEquipmentInventory;
  nextInventory: UserEquipmentInventory;
  language?: 'id' | 'en';
}): AdaptiveProgramProposal {
  const { user, baseProgram, previousInventory, nextInventory, language = 'id' } = params;
  const isEn = language === 'en';
  const diff = diffEquipmentInventory(previousInventory, nextInventory, language);

  const prevAssessment = {
    ...(user.appliedProgramEquipmentOverride || user.assessment),
    ...inventoryToAssessmentPatch(previousInventory, user.appliedProgramEquipmentOverride || user.assessment),
  } as UserAssessment;

  const nextAssessment = {
    ...user.assessment,
    ...inventoryToAssessmentPatch(nextInventory, user.assessment),
  } as UserAssessment;

  const prevUser: UserProfile = {
    ...user,
    assessment: prevAssessment,
    equipmentInventory: previousInventory,
    equipmentUpdatedAt: previousInventory.updatedAt,
    appliedProgramEquipmentOverride: undefined,
  };

  const nextUser: UserProfile = {
    ...user,
    assessment: nextAssessment,
    equipmentInventory: nextInventory,
    equipmentUpdatedAt: nextInventory.updatedAt,
    appliedProgramEquipmentOverride: undefined,
  };

  const { adaptedProgram: prevAdapted } = adaptProgramToUser(baseProgram, prevUser);
  const { adaptedProgram: nextAdapted } = adaptProgramToUser(baseProgram, nextUser);

  // Calculate newly unlocked capability IDs
  const prevCaps = new Set(
    getAvailableCapabilities(prevAssessment.equipment, {
      hasDumbbells: prevAssessment.hasDumbbells,
      hasBench: prevAssessment.hasBench,
      hasPullUpBarAccess: prevAssessment.hasPullUpBarAccess,
      hasBarbell: prevAssessment.hasBarbell,
      hasCableMachine: previousInventory.hasCableMachine,
      hasGymMachine: previousInventory.hasGymMachine,
      specificEquipment: prevAssessment.specificEquipment,
    }).map((c) => c.id)
  );
  const nextCaps = getAvailableCapabilities(nextAssessment.equipment, {
    hasDumbbells: nextAssessment.hasDumbbells,
    hasBench: nextAssessment.hasBench,
    hasPullUpBarAccess: nextAssessment.hasPullUpBarAccess,
    hasBarbell: nextAssessment.hasBarbell,
    hasCableMachine: nextInventory.hasCableMachine,
    hasGymMachine: nextInventory.hasGymMachine,
    specificEquipment: nextAssessment.specificEquipment,
  });
  const newlyUnlockedCapabilityIds = nextCaps
    .filter((c) => !prevCaps.has(c.id))
    .map((c) => c.id);

  // Build day-by-day exercise diff
  const dayChanges: AdaptiveDayExerciseChange[] = [];

  for (let dIdx = 0; dIdx < nextAdapted.schedule.length; dIdx++) {
    const nextDay = nextAdapted.schedule[dIdx];
    const prevDay = prevAdapted.schedule[dIdx];
    if (nextDay.isRestDay) continue;

    const prevList = prevDay?.exercises || [];
    const nextList = nextDay.exercises || [];

    for (let eIdx = 0; eIdx < nextList.length; eIdx++) {
      const nextEx = nextList[eIdx];
      const prevEx = prevList[eIdx] || prevList.find((p) => p.movementPattern === nextEx.movementPattern) || nextEx;

      const isSameExercise = prevEx.name === nextEx.name;
      let action: AdaptiveDayExerciseChange['action'] = 'kept';

      if (!isSameExercise) {
        const prevReqs = prevEx.requiredEquipment || [];
        const usedRemovedTool = prevReqs.some((r) => diff.removedTools.includes(r));
        action = usedRemovedTool ? 'removed_incompatible' : 'enhanced';
        if (prevEx.isPersonalizedSubstitution && usedRemovedTool) {
          action = 'removed_incompatible';
        } else if (!usedRemovedTool && prevEx.id !== nextEx.id) {
          action = 'substituted';
        }
      }

      const capMatch = resolveCapabilityMapping({
        exerciseId: nextEx.id,
        exerciseName: nextEx.name,
        equipment: nextEx.equipment,
        weightKg: nextEx.workingWeightKg,
      });

      const rec =
        nextEx.workingWeightKg !== undefined
          ? undefined
          : recommendInitialCapabilityForExercise(nextEx, nextUser, nextInventory, language);

      const recommendedWeightKg = nextEx.workingWeightKg ?? rec?.weightKg;
      const loadType: DumbbellLoadType | undefined =
        rec?.loadType ||
        (nextEx.name.toLowerCase().includes('barbell')
          ? 'barbell_total'
          : nextEx.name.toLowerCase().includes('goblet')
          ? 'total_both'
          : recommendedWeightKg !== undefined
          ? 'per_dumbbell'
          : 'bodyweight');

      let rationale = nextEx.substitutionReason || nextEx.selectionDiagnostic?.selectionReason || '';
      if (isSameExercise) {
        rationale = isEn
          ? 'Retained relevant movement to preserve split balance & continuity.'
          : 'Dipertahankan untuk menjaga keseimbangan otot dan kontinuitas program.';
      } else if (!rationale) {
        rationale = isEn
          ? `Upgraded from ${prevEx.name} to leverage your newly updated equipment.`
          : `Disesuaikan dari ${prevEx.name} agar memanfaatkan peralatan terbaru Anda.`;
      }

      dayChanges.push({
        dayNumber: nextDay.dayNumber,
        dayTitle: nextDay.title,
        action,
        previousExerciseName: prevEx.name,
        previousEquipment: prevEx.equipment,
        proposedExerciseId: nextEx.id,
        proposedExerciseName: nextEx.name,
        proposedEquipment: nextEx.equipment,
        sets: nextEx.sets,
        reps: nextEx.reps,
        restSeconds: nextEx.restSeconds,
        recommendedWeightKg,
        loadType,
        loadRationale: rec?.rationale || nextEx.unfilledWeightWarning,
        rationale,
        capabilityExerciseId: capMatch?.capabilityExerciseId,
      });
    }
  }

  const changedCount = dayChanges.filter((c) => c.action !== 'kept').length;
  const keptCount = dayChanges.filter((c) => c.action === 'kept').length;

  const summaryNotes: string[] = [];
  if (diff.addedTools.length > 0) {
    summaryNotes.push(
      isEn
        ? `Added equipment detected: ${diff.addedTools.map((t) => formatToolName(t, 'en')).join(', ')}.`
        : `Penambahan peralatan terdeteksi: ${diff.addedTools.map((t) => formatToolName(t, 'id')).join(', ')}.`
    );
  }
  if (diff.removedTools.length > 0) {
    summaryNotes.push(
      isEn
        ? `Removed equipment replaced safely: ${diff.removedTools.map((t) => formatToolName(t, 'en')).join(', ')}.`
        : `Peralatan yang dihapus diganti aman: ${diff.removedTools.map((t) => formatToolName(t, 'id')).join(', ')}.`
    );
  }
  if (!nextInventory.bench.hasBench && nextInventory.dumbbells.hasDumbbells) {
    summaryNotes.push(
      isEn
        ? 'No bench owned: chest press slots use shoulder-friendly Floor Press (zero bench movements included).'
        : 'Tanpa bench: gerakan dada memakai Dumbbell Floor Press yang aman tanpa memaksakan latihan bench.'
    );
  }
  summaryNotes.push(
    isEn
      ? `${changedCount} exercise slots adapted while ${keptCount} relevant movements, split schedule, streaks, and history remain preserved.`
      : `${changedCount} slot gerakan diadaptasi dan ${keptCount} gerakan relevan tetap dipertahankan. Jadwal split, streak, dan seluruh riwayat Anda aman tanpa reset.`
  );

  return {
    id: `adapt_${Date.now()}`,
    createdAt: new Date().toISOString(),
    addedTools: diff.addedTools,
    removedTools: diff.removedTools,
    updatedSpecs: diff.updatedSpecs,
    previousToolsLabel: diff.previousToolsLabel,
    nextToolsLabel: diff.nextToolsLabel,
    newlyUnlockedCapabilityIds,
    dayChanges,
    summaryNotes,
  };
}
