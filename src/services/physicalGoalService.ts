import {
  AiPhysicalGoalRecommendation,
  AiWorkoutProgramRecommendation,
  AppLanguage,
  AvailableEquipment,
  FitnessLevel,
  MuscleGrowthStrategy,
  PendingGoalProgramAdjustment,
  UserAssessment,
  UserProfile,
  WorkoutDuration,
  WorkoutProgram,
  WorkoutSplitType,
} from '../types';
import {
  ActivityLevel,
  BmrCalculationResult,
  BodyCompValidityStatus,
  DailyMealLog,
  DietaryPreference,
  FoodAllergyType,
  FoodBudgetTier,
  FoodItemRecommendation,
  HalalStatus,
  MacronutrientTargets,
  NutritionSafetyGuardReport,
  SuggestedMealAlternative,
  TdeeCalculationResult,
} from '../types/nutrition';
import {
  buildRemainingMacroFoodSuggestions,
} from './mealPlanEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import {
  calculateBMR,
  calculateMacronutrientTargets,
  calculateTDEE,
} from './nutritionEngine';
import {
  evaluateBodyCompositionValidity,
  evaluateNutritionSafetyGuard,
} from './nutritionSafetyGuard';

export const PHYSICAL_GOAL_IDS: readonly MuscleGrowthStrategy[] = [
  'bulking',
  'lean_gain',
  'cutting',
  'body_recomposition',
] as const;

export interface PhysicalGoalDefinition {
  id: MuscleGrowthStrategy;
  shortTitleId: string;
  shortTitleEn: string;
  titleId: string;
  titleEn: string;
  calorieFocusId: string;
  calorieFocusEn: string;
  trainingFocusId: string;
  trainingFocusEn: string;
  overloadStyleId: string;
  overloadStyleEn: string;
  summaryId: string;
  summaryEn: string;
  badgeColor: 'amber' | 'emerald' | 'rose' | 'blue';
}

export const PHYSICAL_GOAL_DEFINITIONS: Record<MuscleGrowthStrategy, PhysicalGoalDefinition> = {
  bulking: {
    id: 'bulking',
    shortTitleId: 'Bulk',
    shortTitleEn: 'Bulk',
    titleId: 'Bulk (Massa & Kekuatan)',
    titleEn: 'Bulk (Mass & Strength)',
    calorieFocusId: 'Surplus kalori terukur sesuai TDEE',
    calorieFocusEn: 'Measured calorie surplus tailored to TDEE',
    trainingFocusId: 'Hipertrofi progresif & peningkatan beban kerja bertahap',
    trainingFocusEn: 'Progressive hypertrophy & steady workload increase',
    overloadStyleId: 'Dorong progres beban/repetisi compound pada 1–2 RIR dengan waktu pemulihan penuh.',
    overloadStyleEn: 'Drive compound load/rep progression at 1–2 RIR with full inter-set recovery.',
    summaryId: 'Fokus menaikkan berat badan dan massa otot secara terukur melalui surplus kalori terkalibrasi serta latihan hipertrofi progresif.',
    summaryEn: 'Focus on building weight and muscle mass steadily via calibrated calorie surplus and progressive hypertrophy training.',
    badgeColor: 'amber',
  },
  lean_gain: {
    id: 'lean_gain',
    shortTitleId: 'Lean Gain',
    shortTitleEn: 'Lean Gain',
    titleId: 'Lean Gain (Otot Bersih)',
    titleEn: 'Lean Gain (Clean Hypertrophy)',
    calorieFocusId: 'Surplus moderat terkontrol',
    calorieFocusEn: 'Controlled modest calorie surplus',
    trainingFocusId: 'Hipertrofi bersih dengan kontrol komposisi tubuh & pemulihan optimal',
    trainingFocusEn: 'Clean hypertrophy balancing stimulus, fat control, and recovery',
    overloadStyleId: 'Tingkatkan repetisi & beban mikro secara rapi (1–2 RIR) tanpa memicu kelelahan sistemik berlebih.',
    overloadStyleEn: 'Progress reps and micro-loads cleanly (1–2 RIR) without excessive systemic fatigue.',
    summaryId: 'Fokus menambah massa otot bersih dengan meminimalkan penumpukan lemak lewat surplus moderat dan volume latihan seimbang.',
    summaryEn: 'Focus on lean muscle gain while minimizing fat accumulation via modest surplus and balanced training volume.',
    badgeColor: 'emerald',
  },
  cutting: {
    id: 'cutting',
    shortTitleId: 'Cut',
    shortTitleEn: 'Cut',
    titleId: 'Cut (Reduksi Lemak & Retensi Otot)',
    titleEn: 'Cut (Fat Loss & Muscle Retention)',
    calorieFocusId: 'Defisit aman sesuai TDEE & profil tubuh',
    calorieFocusEn: 'Safe deficit calibrated to TDEE & body profile',
    trainingFocusId: 'Retensi kekuatan & massa otot tanpa volume kelelahan berlebih',
    trainingFocusEn: 'Strength & lean mass retention without excessive junk volume',
    overloadStyleId: 'Pertahankan intensitas mekanis (1–2 RIR) dengan volume set efisien agar pemulihan saat defisit tetap terjaga.',
    overloadStyleEn: 'Maintain mechanical tension (1–2 RIR) with efficient set volume to protect recovery in a deficit.',
    summaryId: 'Fokus menurunkan persentase lemak tubuh sambil mempertahankan otot dan kekuatan dengan defisit aman dan rasio protein lebih tinggi.',
    summaryEn: 'Focus on reducing body fat while retaining muscle and strength with a safe deficit and higher protein ratio.',
    badgeColor: 'rose',
  },
  body_recomposition: {
    id: 'body_recomposition',
    shortTitleId: 'Body Recomposition',
    shortTitleEn: 'Body Recomposition',
    titleId: 'Body Recomposition',
    titleEn: 'Body Recomposition',
    calorieFocusId: 'Maintenance / penyesuaian kalori tipis',
    calorieFocusEn: 'Maintenance / subtle calorie adjustment',
    trainingFocusId: 'Stimulasi hipertrofi menyeluruh sambil memperbaiki rasio otot-lemak',
    trainingFocusEn: 'Full hypertrophy stimulation while improving muscle-to-fat ratio',
    overloadStyleId: 'Kombinasikan teknik bersih (1–2 RIR) dan peningkatan kapasitas kerja bertahap untuk mendorong rekomposisi.',
    overloadStyleEn: 'Combine clean technique (1–2 RIR) with gradual work capacity progression to drive recomposition.',
    summaryId: 'Fokus meningkatkan massa otot sekaligus memperbaiki komposisi tubuh pada kisaran kalori pemeliharaan yang presisi.',
    summaryEn: 'Focus on simultaneously gaining muscle and improving body composition around precise maintenance calories.',
    badgeColor: 'blue',
  },
};

export function normalizePhysicalGoal(raw?: string | null): MuscleGrowthStrategy {
  if (raw === 'bulking' || raw === 'lean_gain' || raw === 'cutting' || raw === 'body_recomposition') {
    return raw;
  }
  return 'body_recomposition';
}

export function resolveActivePhysicalGoal(
  userOrAssessment?:
    | Pick<UserProfile, 'activePhysicalGoal' | 'assessment' | 'aiRecommendedGoal'>
    | Partial<UserAssessment>
    | null
): MuscleGrowthStrategy {
  if (!userOrAssessment) return 'body_recomposition';
  if ('assessment' in userOrAssessment || 'activePhysicalGoal' in userOrAssessment) {
    const u = userOrAssessment as Pick<UserProfile, 'activePhysicalGoal' | 'assessment' | 'aiRecommendedGoal'>;
    if (u.activePhysicalGoal) return normalizePhysicalGoal(u.activePhysicalGoal);
    if (u.assessment?.muscleStrategy) return normalizePhysicalGoal(u.assessment.muscleStrategy);
    return 'body_recomposition';
  }
  const a = userOrAssessment as Partial<UserAssessment>;
  return normalizePhysicalGoal(a.muscleStrategy);
}

export interface ValidBodyCompositionMetrics {
  bodyFatPercent?: number;
  fatFreeMassKg?: number;
  source?: string;
  status?: BodyCompValidityStatus;
  ageDays?: number;
  reason?: string;
}

export function extractValidBodyCompMetrics(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null,
  fallbackWeightKg?: number,
  referenceNowMs: number = Date.now()
): ValidBodyCompositionMetrics {
  const validity = evaluateBodyCompositionValidity(
    userOrAssessment,
    fallbackWeightKg,
    referenceNowMs,
    'id'
  );
  if (validity.status !== 'valid') {
    return {
      status: validity.status,
      ageDays: validity.ageDays,
      reason: validity.reason,
    };
  }
  return {
    bodyFatPercent: validity.bodyFatPercent,
    fatFreeMassKg: validity.fatFreeMassKg,
    source: validity.source,
    status: validity.status,
    ageDays: validity.ageDays,
  };
}

export function inferActivityLevelFromAssessment(assessment?: Partial<UserAssessment> | null): ActivityLevel {
  if (assessment?.activityLevel) return assessment.activityLevel;
  // Jangan mengasumsikan pengguna yang sering gym otomatis memiliki aktivitas harian tinggi.
  // Gunakan baseline gaya hidup non-olahraga yang netral jika belum dipilih.
  return 'lightly_active';
}

export interface ComputedNutritionBundle {
  goal: MuscleGrowthStrategy;
  bmr: BmrCalculationResult;
  tdee: TdeeCalculationResult;
  targets: MacronutrientTargets;
  validBodyComp: ValidBodyCompositionMetrics;
  safetyGuard: NutritionSafetyGuardReport;
}

export function computeUserNutritionTargets(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null,
  overrideGoal?: MuscleGrowthStrategy,
  lang: string = 'id',
  referenceNowMs: number = Date.now()
): ComputedNutritionBundle {
  const isUser =
    Boolean(userOrAssessment) &&
    ('assessment' in (userOrAssessment as Record<string, unknown>) ||
      'activePhysicalGoal' in (userOrAssessment as Record<string, unknown>) ||
      'latestBodyComposition' in (userOrAssessment as Record<string, unknown>) ||
      'id' in (userOrAssessment as Record<string, unknown>));

  const user = isUser ? (userOrAssessment as Partial<UserProfile>) : undefined;
  const assessment = isUser ? user?.assessment : (userOrAssessment as Partial<UserAssessment> | undefined);

  const goal = overrideGoal
    ? normalizePhysicalGoal(overrideGoal)
    : resolveActivePhysicalGoal(user || assessment);

  const rawDays = assessment?.daysPerWeek ?? user?.customWorkoutSchedule?.daysPerWeek;
  const daysPerWeek =
    typeof rawDays === 'number' && Number.isFinite(rawDays)
      ? Math.max(0, Math.min(7, Math.round(rawDays)))
      : 3;
  const preferredDuration = assessment?.preferredDuration ?? user?.customWorkoutSchedule?.preferredDuration;
  const activityLevel = inferActivityLevelFromAssessment(assessment);

  const initialSafety = evaluateNutritionSafetyGuard({
    userOrAssessment,
    strategy: goal,
    lang,
    referenceNowMs,
  });

  if (initialSafety.isCalculationPaused || !assessment) {
    const validBodyComp = extractValidBodyCompMetrics(user || assessment, assessment?.weightKg, referenceNowMs);
    const pausedTargets = calculateMacronutrientTargets({
      weightKg: assessment?.weightKg ?? 0,
      tdee: 0,
      strategy: goal,
      lang,
      isPaused: true,
      safetyPauseReason: initialSafety.pauseReason,
    });
    pausedTargets.isProvisional = false;
    pausedTargets.safetyWarnings = initialSafety.warnings;

    return {
      goal,
      bmr: {
        mifflinStJeorBmr: 0,
        chosenBmr: 0,
        formulaUsed: 'mifflin_st_jeor',
        formulaExplanation: initialSafety.pauseReason || '',
        scientificReference: 'Mifflin, M.D., St Jeor, S.T., et al. (1990).',
      },
      tdee: {
        bmr: 0,
        activityLevel,
        activityMultiplier: 1.3,
        estimatedTdee: 0,
        trainingDaysPerWeek: daysPerWeek,
        explanation: initialSafety.pauseReason || '',
        limitationsNote: initialSafety.medicalDisclaimer || '',
      },
      targets: pausedTargets,
      validBodyComp,
      safetyGuard: initialSafety,
    };
  }

  const weightKg = assessment.weightKg!;
  const heightCm = assessment.heightCm!;
  const age = assessment.age!;
  const gender = assessment.gender || 'male';
  const validBodyComp = extractValidBodyCompMetrics(user || assessment, weightKg, referenceNowMs);

  const bmr = calculateBMR({
    weightKg,
    heightCm,
    age,
    gender,
    fatFreeMassKg: validBodyComp.fatFreeMassKg,
    bodyFatPercent: validBodyComp.bodyFatPercent,
  });

  const tdee = calculateTDEE({
    bmr: bmr.chosenBmr,
    activityLevel,
    trainingDaysPerWeek: daysPerWeek,
    preferredDuration,
  });

  const targets = calculateMacronutrientTargets({
    weightKg,
    tdee: tdee.estimatedTdee,
    bmr: bmr.chosenBmr,
    strategy: goal,
    lang,
    heightCm,
    age,
    gender,
    bodyFatPercent: validBodyComp.bodyFatPercent,
    fatFreeMassKg: validBodyComp.fatFreeMassKg,
    targetWeightKg: assessment?.targetWeightKg,
    level: assessment?.level,
    trainingExperience: assessment?.trainingExperience,
    daysPerWeek,
    activityLevel,
  });

  const finalSafety = evaluateNutritionSafetyGuard({
    userOrAssessment,
    strategy: goal,
    bmr: bmr.chosenBmr,
    tdee: tdee.estimatedTdee,
    computedTargets: targets,
    lang,
    referenceNowMs,
  });

  targets.isPaused = finalSafety.isCalculationPaused;
  targets.isProvisional = finalSafety.isProvisional;
  targets.safetyWarnings = finalSafety.warnings;
  if (finalSafety.isCalculationPaused) {
    targets.safetyPauseReason = finalSafety.pauseReason;
  }

  return {
    goal,
    bmr,
    tdee,
    targets,
    validBodyComp,
    safetyGuard: finalSafety,
  };
}

/**
 * Multi-factor AI Physical Goal Recommendation Engine
 * Evaluates current/target weight, weight-change direction, height & BMI (initial screening only),
 * age & biological sex, valid BF% (if measured & <= 90 days), longitudinal weight history,
 * training experience & consistency, training frequency, physical condition/capabilities, and active Physical Goal.
 * NEVER fabricates weight/height/BF defaults, NEVER relies on a single factor, and NEVER mutates activePhysicalGoal.
 */
export function evaluateAiRecommendedPhysicalGoal(
  userOrAssessment: Partial<UserProfile> | Partial<UserAssessment>,
  lang: string = 'id',
  referenceNowMs: number = Date.now()
): AiPhysicalGoalRecommendation {
  const isEn = lang === 'en';
  const isUser =
    'assessment' in userOrAssessment ||
    'latestBodyComposition' in userOrAssessment ||
    'bodyCompositionHistory' in userOrAssessment ||
    'activePhysicalGoal' in userOrAssessment ||
    'id' in userOrAssessment;

  const user = isUser ? (userOrAssessment as Partial<UserProfile>) : undefined;
  const assessment = isUser ? user?.assessment : (userOrAssessment as Partial<UserAssessment>);
  const currentActiveGoal = resolveActivePhysicalGoal(user || assessment);

  const safetyGuard = evaluateNutritionSafetyGuard({
    userOrAssessment,
    strategy: currentActiveGoal,
    lang,
    referenceNowMs,
  });

  const rawWeight = assessment?.weightKg;
  const rawHeight = assessment?.heightCm;
  const rawTargetWeight = assessment?.targetWeightKg;
  const rawAge = assessment?.age;

  const hasValidWeight =
    typeof rawWeight === 'number' && Number.isFinite(rawWeight) && rawWeight >= 25 && rawWeight <= 300;
  const hasValidHeight =
    typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight >= 100 && rawHeight <= 250;
  const hasValidAge =
    typeof rawAge === 'number' && Number.isFinite(rawAge) && rawAge >= 10 && rawAge <= 95;
  const hasWeightAndHeight = Boolean(hasValidWeight && hasValidHeight);

  const currentWeightKg = hasValidWeight ? rawWeight! : undefined;
  const currentHeightCm = hasValidHeight ? rawHeight! : undefined;
  const currentAge = hasValidAge ? rawAge! : undefined;
  const hasValidTargetWeight =
    typeof rawTargetWeight === 'number' &&
    Number.isFinite(rawTargetWeight) &&
    rawTargetWeight >= 25 &&
    rawTargetWeight <= 300;
  const targetWeightKg = hasValidTargetWeight ? rawTargetWeight! : currentWeightKg;

  const weightDelta =
    currentWeightKg !== undefined && targetWeightKg !== undefined
      ? Number((targetWeightKg - currentWeightKg).toFixed(1))
      : undefined;

  const gender: 'male' | 'female' | 'other' =
    assessment?.gender === 'female' || assessment?.gender === 'other' ? assessment.gender : 'male';
  const isFemale = gender === 'female';
  const isMale = gender === 'male';

  const validBodyComp = extractValidBodyCompMetrics(user || assessment, currentWeightKg, referenceNowMs);
  const bodyFat = validBodyComp.bodyFatPercent;
  const hasBodyFat = bodyFat !== undefined;

  const level: FitnessLevel = assessment?.level || 'beginner';
  const trainingExp = assessment?.trainingExperience || 'beginner_under_6m';
  const consistency = assessment?.recentConsistency || 'moderate_2_3';
  const hasDays = typeof assessment?.daysPerWeek === 'number' && Number.isFinite(assessment.daysPerWeek);
  const days = hasDays ? Math.max(0, Math.min(7, Math.round(assessment!.daysPerWeek!))) : 3;
  const activity = inferActivityLevelFromAssessment(assessment);

  const hasComplaints = Boolean(
    assessment?.complaints && assessment.complaints.length > 0 && !assessment.hasNoComplaints
  );
  const severeComplaints = Boolean(
    assessment?.complaints?.some((c) => c.severityLevel === 'berat')
  );
  const hasPhysicalLimitation = Boolean(
    (assessment?.physicalLimitation && assessment.physicalLimitation !== 'none') || hasComplaints
  );

  // Extract demonstrated physical capability from Day 1 / latest fitness assessment
  const latestTests = user?.latestFitnessAssessment?.tests || [];
  const baselineTests = user?.initialBaselineAssessment?.tests || [];
  const pushReps =
    latestTests.find((t) => t.id === 'push_up' || t.capabilityExerciseId === 'push_up')?.reps ??
    Number(baselineTests.find((t) => t.id === 'push_up' || t.id === 'push_ups' || t.capabilityExerciseId === 'push_up')?.reps || 0);
  const pullReps =
    latestTests.find((t) => t.id === 'pull_up' || t.capabilityExerciseId === 'pull_up')?.reps ??
    Number(baselineTests.find((t) => t.id === 'pull_up' || t.id === 'pull_ups' || t.capabilityExerciseId === 'pull_up')?.reps || 0);
  const squatReps =
    latestTests.find((t) => t.id === 'bodyweight_squat' || t.capabilityExerciseId === 'bodyweight_squat')?.reps ??
    Number(baselineTests.find((t) => t.id === 'bodyweight_squat' || t.id === 'squats' || t.capabilityExerciseId === 'bodyweight_squat')?.reps || 0);
  const hasCapabilityData = pushReps > 0 || pullReps > 0 || squatReps > 0;
  const highStrengthCapacity = pushReps >= 30 || pullReps >= 12 || squatReps >= 30;
  const foundationalCapacity = hasCapabilityData && pushReps < 12 && pullReps < 3 && squatReps < 18;

  const isBeginnerPhase =
    level === 'beginner' ||
    trainingExp === 'beginner_under_6m' ||
    consistency === 'rare_0_1';

  const bmi =
    hasWeightAndHeight && currentWeightKg !== undefined && currentHeightCm !== undefined
      ? Number((currentWeightKg / Math.pow(currentHeightCm / 100, 2)).toFixed(1))
      : undefined;
  const targetBmi =
    hasValidTargetWeight && targetWeightKg !== undefined && currentHeightCm !== undefined
      ? Number((targetWeightKg / Math.pow(currentHeightCm / 100, 2)).toFixed(1))
      : undefined;

  const isVeryLeanByBf = hasBodyFat
    ? isMale
      ? bodyFat! < 13
      : isFemale
      ? bodyFat! < 21
      : bodyFat! < 17
    : false;
  const isAthleticByBf = hasBodyFat
    ? isMale
      ? bodyFat! <= 17
      : isFemale
      ? bodyFat! <= 25
      : bodyFat! <= 21
    : false;
  const isElevatedBf = hasBodyFat
    ? isMale
      ? bodyFat! > 21
      : isFemale
      ? bodyFat! > 29
      : bodyFat! > 25
    : false;

  const scores: Record<MuscleGrowthStrategy, number> = {
    bulking: 0,
    lean_gain: 0,
    cutting: 0,
    body_recomposition: 0,
  };

  let contextualBlockCutting = safetyGuard.blockAiCuttingRecommendation;
  let contextualBlockReason = safetyGuard.blockAiCuttingReason;

  // Evaluate whether biometrics are complete enough for full directional scoring
  if (hasWeightAndHeight && weightDelta !== undefined) {
    // 1. Target weight & direction (never sole determinant; evaluated alongside BMI, BF%, age, history)
    if (weightDelta >= 5) {
      scores.bulking += 44;
      scores.lean_gain += 28;
    } else if (weightDelta >= 2) {
      scores.lean_gain += 42;
      scores.bulking += 22;
      scores.body_recomposition += 12;
    } else if (weightDelta > 0.5) {
      // Moderate muscle/weight gain without excessive gain -> favors Lean Gain & Body Recomposition
      scores.lean_gain += 32;
      scores.body_recomposition += 26;
    } else if (weightDelta <= -4) {
      // Lower target weight: evaluate whether Cut is genuinely appropriate for body state
      const cutInappropriate =
        isVeryLeanByBf ||
        (bmi !== undefined && bmi < 19.5) ||
        (targetBmi !== undefined && targetBmi < 18.5) ||
        safetyGuard.isUnder18;
      if (cutInappropriate) {
        contextualBlockCutting = true;
        contextualBlockReason =
          contextualBlockReason ||
          (isEn
            ? 'Weight reduction target would push body weight/BMI too low for your physique; Cutting is not recommended.'
            : 'Target penurunan berat akan membawa tubuh ke rentang terlalu kurus/underweight; Cutting tidak direkomendasikan.');
        scores.body_recomposition += 38;
        scores.lean_gain += 20;
      } else {
        const strongCutFit =
          isElevatedBf ||
          (bmi !== undefined && bmi >= 23.5) ||
          (weightDelta <= -5 && targetBmi !== undefined && targetBmi >= 20 && !isVeryLeanByBf);
        scores.cutting += strongCutFit ? 48 : 26;
        scores.body_recomposition += strongCutFit ? 16 : 30;
      }
    } else if (weightDelta <= -1.5) {
      const cutInappropriate =
        isVeryLeanByBf ||
        (bmi !== undefined && bmi < 19.5) ||
        (targetBmi !== undefined && targetBmi < 18.5) ||
        safetyGuard.isUnder18;
      if (cutInappropriate) {
        contextualBlockCutting = true;
        contextualBlockReason =
          contextualBlockReason ||
          (isEn
            ? 'Lower target weight conflicts with already lean/low BMI condition; Body Recomposition is safer.'
            : 'Penurunan berat lebih lanjut tidak sesuai dengan kondisi tubuh yang sudah ramping/rendah; Body Recomposition lebih aman.');
        scores.body_recomposition += 40;
        scores.lean_gain += 18;
      } else if (isElevatedBf || (bmi !== undefined && bmi >= 25)) {
        scores.cutting += 34;
        scores.body_recomposition += 32;
      } else {
        // Normal BMI mild loss target (-1.5 to -3.9 kg): Body Recomposition competes strongly
        scores.body_recomposition += 38;
        scores.cutting += 20;
      }
    } else {
      // Weight maintenance / muscle gain without excessive weight gain (-1.4 to +0.5 kg)
      scores.body_recomposition += 38;
      scores.lean_gain += 24;
    }
  } else {
    // Incomplete or invalid height/weight: DO NOT fabricate 68kg/170cm deltas or recommend Cutting
    contextualBlockCutting = true;
    contextualBlockReason =
      contextualBlockReason ||
      (isEn
        ? 'Biometric height/weight data is incomplete; provisional maintenance/recomposition is recommended first.'
        : 'Data tinggi atau berat badan belum lengkap; rekomendasi sementara diarahkan ke opsi netral tanpa defisit agresif.');
    scores.body_recomposition += 40;
    scores.lean_gain += 16;
  }

  // 2. General fitness objective (never overrides weight-gain direction into Cutting)
  if (assessment?.goal === 'fat_loss' && (weightDelta === undefined || weightDelta <= 0.5) && !contextualBlockCutting) {
    scores.cutting += hasWeightAndHeight ? 24 : 0;
    scores.body_recomposition += 12;
  } else if (assessment?.goal === 'muscle_building') {
    const wantsCleanMuscleWithoutHeavyBulk =
      weightDelta !== undefined && weightDelta >= -1 && weightDelta <= 2.5;
    if (wantsCleanMuscleWithoutHeavyBulk) {
      scores.lean_gain += 18;
      scores.body_recomposition += 16;
    } else {
      scores.lean_gain += 12;
      scores.bulking += 10;
      scores.body_recomposition += 8;
    }
  } else if (assessment?.goal === 'stamina_cardio' || assessment?.goal === 'posture_mobility' || assessment?.goal === 'general_wellness') {
    scores.body_recomposition += 14;
  }

  // 3. Valid body fat percentage vs BMI contextual screening (never rely on BMI alone)
  if (hasBodyFat) {
    if (isVeryLeanByBf) {
      scores.bulking += 28;
      scores.lean_gain += 24;
      scores.cutting -= 120;
    } else if (isAthleticByBf) {
      scores.lean_gain += 24;
      scores.body_recomposition += 16;
      if (weightDelta !== undefined && weightDelta >= 2) {
        scores.bulking += 12;
      }
    } else if (isElevatedBf) {
      if (!contextualBlockCutting && (weightDelta === undefined || weightDelta <= 0.5)) {
        scores.cutting += 28;
      }
      scores.body_recomposition += 26;
      scores.bulking -= 34;
    } else {
      // Mid-normal healthy BF%
      scores.body_recomposition += 16;
      scores.lean_gain += 12;
    }
  } else if (bmi !== undefined) {
    // Minor screening nudge when BF% is unavailable (never sole determinant)
    if (bmi < 18.5) {
      scores.bulking += 24;
      scores.lean_gain += 24;
      scores.cutting -= 150;
    } else if (bmi < 19.8) {
      scores.lean_gain += 16;
      scores.bulking += 14;
      scores.cutting -= 45;
    } else if (bmi >= 30 && !isAdvancedAthleteShape(trainingExp, level)) {
      if (!contextualBlockCutting && (weightDelta === undefined || weightDelta <= 0.5)) {
        scores.cutting += 26;
      }
      scores.body_recomposition += 24;
      scores.bulking -= 50;
    } else if (bmi >= 25 && !isAdvancedAthleteShape(trainingExp, level)) {
      if (!contextualBlockCutting && (weightDelta === undefined || weightDelta <= 0.5)) {
        scores.cutting += 16;
      }
      scores.body_recomposition += 20;
      scores.bulking -= 26;
    }
  }

  // 4. Longitudinal weight-change history (weightTrend)
  if (safetyGuard.weightTrend.direction === 'losing' && safetyGuard.weightTrend.isRapidChange) {
    // Recent rapid weight loss -> guard against aggressive further cutting; favor recovery
    scores.cutting -= 35;
    scores.body_recomposition += 16;
    scores.lean_gain += 12;
  } else if (safetyGuard.weightTrend.direction === 'gaining' && safetyGuard.weightTrend.isRapidChange) {
    // Recent rapid weight gain -> slow down heavy bulking toward Lean Gain / Recomp
    scores.bulking -= 28;
    scores.lean_gain += 16;
    scores.body_recomposition += 14;
  } else if (safetyGuard.weightTrend.direction === 'gaining' && weightDelta !== undefined && weightDelta > 0.5) {
    scores.lean_gain += 6;
  } else if (safetyGuard.weightTrend.direction === 'losing' && weightDelta !== undefined && weightDelta < -0.5 && !contextualBlockCutting) {
    scores.cutting += 6;
  }

  // 5. Training experience, consistency, schedule frequency & daily activity
  if (isBeginnerPhase) {
    const modestDelta = weightDelta === undefined || Math.abs(weightDelta) <= 2.5;
    scores.body_recomposition += modestDelta && !isVeryLeanByBf ? 30 : 18;
    if (weightDelta !== undefined && weightDelta >= 4 && (isVeryLeanByBf || (bmi !== undefined && bmi < 20.5))) {
      scores.bulking += 22;
      scores.lean_gain += 14;
    } else if (!hasBodyFat && (weightDelta === undefined || weightDelta < 4.5)) {
      scores.bulking -= 10;
    }
  } else {
    // Intermediate / advanced with structured training history
    scores.lean_gain += 12;
    if (consistency === 'consistent_4_plus' && days >= 4) {
      scores.lean_gain += 8;
      if (weightDelta !== undefined && weightDelta >= 4 && !isElevatedBf) {
        scores.bulking += 14;
      }
    }
  }

  if (days >= 4 && activity !== 'sedentary') {
    scores.lean_gain += 8;
    if (!isElevatedBf && weightDelta !== undefined && weightDelta >= 3) scores.bulking += 8;
  } else if (days <= 2 || activity === 'sedentary') {
    // Lower training stimulus -> prefer cleaner surplus or recomposition over aggressive bulk
    scores.bulking -= 14;
    scores.lean_gain += 6;
    scores.body_recomposition += 8;
  }

  // 6. Physical capabilities & joint/injury limitations
  if (severeComplaints || hasPhysicalLimitation) {
    scores.body_recomposition += 12;
    scores.lean_gain += 6;
    scores.bulking -= 8;
    if (bmi === undefined || bmi < 27) {
      scores.cutting -= 8;
    }
  }
  if (highStrengthCapacity) {
    scores.lean_gain += 8;
    if (weightDelta !== undefined && weightDelta >= 3 && !isElevatedBf) {
      scores.bulking += 6;
    }
  } else if (foundationalCapacity) {
    scores.body_recomposition += 10;
    if (weightDelta !== undefined && weightDelta > 1) {
      scores.lean_gain += 6;
    }
  }

  // 7. Age-specific safeguards & context
  if (safetyGuard.isUnder18) {
    contextualBlockCutting = true;
    scores.cutting -= 200;
    scores.body_recomposition += 24;
    if (weightDelta !== undefined && weightDelta >= 1) {
      scores.lean_gain += 18;
    }
    scores.bulking -= 12;
  } else if (currentAge !== undefined && currentAge >= 50) {
    // Mature adults benefit from prioritizing lean mass retention & moderate shifts
    scores.body_recomposition += 10;
    scores.lean_gain += 6;
    if (!isElevatedBf && (bmi === undefined || bmi < 26)) {
      scores.cutting -= 12;
    }
  }

  // 8. Safety Guard absolute blocks (Underweight, Under-18, Weight-Gain / Lean Target Safeguards)
  if (safetyGuard.isUnderweight) {
    contextualBlockCutting = true;
    scores.cutting -= 200;
    scores.lean_gain += 20;
    scores.bulking += 22;
  }
  if (contextualBlockCutting) {
    scores.cutting -= 200;
  }

  // 9. Acknowledge currently active Physical Goal only as an ultra-light tie-breaker (<= 4 pts) when completely safe & aligned
  const activeGoalContradicts =
    (currentActiveGoal === 'cutting' && (contextualBlockCutting || (weightDelta !== undefined && weightDelta > 0.5))) ||
    (currentActiveGoal === 'bulking' && ((weightDelta !== undefined && weightDelta < -1) || isElevatedBf || (bmi !== undefined && bmi >= 28)));
  if (!activeGoalContradicts && hasWeightAndHeight) {
    scores[currentActiveGoal] += 3;
  }

  // Deterministic selection preserving Safety Guard constraints
  let recommendedGoal: MuscleGrowthStrategy = 'body_recomposition';
  let topScore = -Infinity;
  for (const candidate of PHYSICAL_GOAL_IDS) {
    if (candidate === 'cutting' && contextualBlockCutting) {
      continue;
    }
    if (scores[candidate] > topScore) {
      topScore = scores[candidate];
      recommendedGoal = candidate;
    }
  }

  const missingFactors: string[] = [];
  if (!hasBodyFat) {
    if (validBodyComp.status === 'expired') {
      missingFactors.push(
        isEn
          ? `body fat % measurement expired (${validBodyComp.ageDays ?? '>90'}d ago)`
          : `data lemak tubuh kedaluwarsa (${validBodyComp.ageDays ?? '>90'} hari lalu)`
      );
    } else if (validBodyComp.status === 'inconsistent') {
      missingFactors.push(
        isEn ? 'body composition needs re-measurement' : 'komposisi tubuh tidak konsisten dengan profil terbaru'
      );
    } else {
      missingFactors.push(isEn ? 'body fat % measurement' : 'pengukuran persentase lemak tubuh');
    }
  }
  if (!hasWeightAndHeight || !hasValidAge || safetyGuard.isCalculationPaused) {
    missingFactors.push(isEn ? 'complete/valid height, weight, and age' : 'data tinggi, berat, dan usia valid');
  }
  if (!assessment?.trainingExperience) {
    missingFactors.push(isEn ? 'training experience history' : 'riwayat pengalaman latihan');
  }
  if (!assessment?.activityLevel) {
    missingFactors.push(isEn ? 'daily activity level' : 'aktivitas harian');
  }

  const isProvisional = !hasBodyFat || !hasWeightAndHeight || !hasValidAge || safetyGuard.isCalculationPaused;
  const confidence: AiPhysicalGoalRecommendation['confidence'] =
    !hasWeightAndHeight || !hasValidAge || safetyGuard.isCalculationPaused || !hasBodyFat
      ? 'provisional'
      : assessment?.trainingExperience && assessment?.recentConsistency
      ? 'high'
      : 'moderate';

  const provisionalReason = isProvisional
    ? isEn
      ? `Provisional estimate (${missingFactors.join(', ')}). Update or verify measurements for sharper precision.`
      : `Estimasi masih bersifat sementara (${missingFactors.join(', ')}). Lengkapi atau perbarui pengukuran agar evaluasi AI lebih presisi.`
    : undefined;

  const weightHistoryNote =
    safetyGuard.weightTrend.direction !== 'unknown' && safetyGuard.weightTrend.deltaKg !== undefined
      ? isEn
        ? `Weight History: ${safetyGuard.weightTrend.deltaKg > 0 ? '+' : ''}${safetyGuard.weightTrend.deltaKg} kg over ${safetyGuard.weightTrend.daysSpan}d`
        : `Riwayat Berat Badan: ${safetyGuard.weightTrend.deltaKg > 0 ? '+' : ''}${safetyGuard.weightTrend.deltaKg} kg dalam ${safetyGuard.weightTrend.daysSpan} hari`
      : isEn
      ? 'Weight History: no longitudinal records yet'
      : 'Riwayat Berat Badan: belum ada histori pencatatan';

  const currentActiveLabel = PHYSICAL_GOAL_DEFINITIONS[currentActiveGoal][isEn ? 'shortTitleEn' : 'shortTitleId'];

  const factorsAnalyzed: string[] = [
    hasWeightAndHeight
      ? isEn
        ? `Biometrics: ${currentWeightKg} kg / ${currentHeightCm} cm · Age ${currentAge ?? '—'} · ${gender} (BMI ${bmi?.toFixed(1)} initial screening${hasValidTargetWeight ? ` · target ${targetWeightKg} kg` : ''})`
        : `Biometrik: ${currentWeightKg} kg / ${currentHeightCm} cm · Usia ${currentAge ?? '—'} · ${gender === 'female' ? 'Perempuan' : gender === 'male' ? 'Laki-laki' : 'Lainnya'} (BMI ${bmi?.toFixed(1)} skrining awal${hasValidTargetWeight ? ` · target ${targetWeightKg} kg` : ''})`
      : isEn
      ? 'Biometrics: incomplete or invalid — no default height/weight assumed'
      : 'Biometrik: belum lengkap/valid — tidak menggunakan angka default palsu',
    hasBodyFat
      ? isEn
        ? `Measured Body Fat: ${bodyFat}%`
        : `Lemak Tubuh Terukur: ${bodyFat}%`
      : validBodyComp.status === 'expired'
      ? isEn
        ? 'Body Fat %: expired (>90 days) — provisional evaluation without BF%'
        : 'Lemak Tubuh %: kedaluwarsa (>90 hari) — evaluasi sementara tanpa BF%'
      : isEn
      ? 'Body Fat %: not measured (no fabricated estimate)'
      : 'Lemak Tubuh %: belum diukur (tanpa estimasi palsu)',
    weightHistoryNote,
    isEn
      ? `Experience & Schedule: ${level} (${trainingExp}), ${days} days/wk (${activity.replace('_', ' ')})${hasCapabilityData ? `, baseline test P:${pushReps}/PU:${pullReps}/SQ:${squatReps}` : ''}`
      : `Pengalaman & Jadwal: ${level} (${trainingExp}), ${days} hr/mgg (${activity.replace('_', ' ')})${hasCapabilityData ? `, kapabilitas P:${pushReps}/PU:${pullReps}/SQ:${squatReps}` : ''}`,
    hasPhysicalLimitation
      ? isEn
        ? `Physical Condition: limitation/joint protection active (${assessment?.complaints?.length || 1})`
        : `Kondisi Fisik: perlindungan sendi/keterbatasan fisik aktif (${assessment?.complaints?.length || 1})`
      : isEn
      ? 'Physical Condition: no joint limitations reported'
      : 'Kondisi Fisik: tidak ada keterbatasan sendi dilaporkan',
    isEn
      ? `Active Physical Goal: ${currentActiveLabel} (kept independent from AI recommendation)`
      : `Active Physical Goal Saat Ini: ${currentActiveLabel} (tetap terpisah dari rekomendasi AI)`,
  ];

  if (contextualBlockReason) {
    factorsAnalyzed.push(`Safety Guard: ${contextualBlockReason}`);
  }

  const goalDef = PHYSICAL_GOAL_DEFINITIONS[recommendedGoal];
  const safetyContextBit = safetyGuard.isUnder18
    ? isEn
      ? ' Safety Guard prioritizes healthy youth growth without extreme deficit or surplus.'
      : ' Safety Guard memprioritaskan pertumbuhan sehat usia <18 tahun tanpa defisit atau surplus agresif.'
    : safetyGuard.isUnderweight
    ? isEn
      ? ' Safety Guard blocks calorie deficits due to low body weight.'
      : ' Safety Guard mencegah defisit kalori karena berat badan rendah.'
    : '';

  const biometricSummaryText = hasWeightAndHeight
    ? isEn
      ? `${currentWeightKg} kg${hasValidTargetWeight ? ` → target ${targetWeightKg} kg` : ''}, ${days} days/wk, level ${level}${hasBodyFat ? `, BF ${bodyFat}%` : ''}`
      : `BB ${currentWeightKg} kg${hasValidTargetWeight ? ` → target ${targetWeightKg} kg` : ''}, jadwal ${days} hr/mgg, level ${level}${hasBodyFat ? `, BF ${bodyFat}%` : ''}`
    : isEn
    ? `incomplete biometrics, ${days} days/wk, level ${level}`
    : `data biometrik belum lengkap, jadwal ${days} hr/mgg, level ${level}`;

  const rationale = isEn
    ? `${goalDef.titleEn} fits your multi-factor profile (${biometricSummaryText}${hasPhysicalLimitation ? ', with joint-safe recovery priority' : ''}). ${goalDef.summaryEn}${safetyContextBit}${provisionalReason ? ` ${provisionalReason}` : ''}`
    : `${goalDef.titleId} paling sesuai berdasarkan analisis multi-faktor profil Anda (${biometricSummaryText}${hasPhysicalLimitation ? ', disertai prioritas pemulihan sendi' : ''}). ${goalDef.summaryId}${safetyContextBit}${provisionalReason ? ` ${provisionalReason}` : ''}`;

  return {
    recommendedGoal,
    confidence,
    isProvisional,
    provisionalReason,
    rationale,
    factorsAnalyzed,
    evaluatedAt: new Date(referenceNowMs).toISOString(),
    goalScores: scores,
  };
}

function isAdvancedAthleteShape(
  exp?: UserAssessment['trainingExperience'],
  level?: FitnessLevel
): boolean {
  return exp === 'above_2y' || level === 'advanced';
}

export interface PhysicalGoalChangePreview {
  currentGoal: MuscleGrowthStrategy;
  nextGoal: MuscleGrowthStrategy;
  before: ComputedNutritionBundle;
  after: ComputedNutritionBundle;
  calorieDiff: number;
  proteinDiff: number;
  carbDiff: number;
  fatDiff: number;
  suggestedProgram: AiWorkoutProgramRecommendation;
  programDiffNotes: string[];
}

export function previewPhysicalGoalChangeImpact(
  userOrAssessment: Partial<UserProfile> | Partial<UserAssessment>,
  nextGoal: MuscleGrowthStrategy,
  lang: string = 'id'
): PhysicalGoalChangePreview {
  const isEn = lang === 'en';
  const currentGoal = resolveActivePhysicalGoal(userOrAssessment);
  const before = computeUserNutritionTargets(userOrAssessment, currentGoal, lang);
  const after = computeUserNutritionTargets(userOrAssessment, nextGoal, lang);

  const suggestedProgram = recommendWorkoutProgramForUser(userOrAssessment, nextGoal, lang);
  const currentGoalDef = PHYSICAL_GOAL_DEFINITIONS[currentGoal];
  const nextGoalDef = PHYSICAL_GOAL_DEFINITIONS[nextGoal];

  const programDiffNotes: string[] = [
    isEn
      ? `Training Orientation: ${currentGoalDef.trainingFocusEn} → ${nextGoalDef.trainingFocusEn}`
      : `Fokus Latihan: ${currentGoalDef.trainingFocusId} → ${nextGoalDef.trainingFocusId}`,
    isEn
      ? `Progressive Overload Guidance: ${nextGoalDef.overloadStyleEn}`
      : `Pendekatan Progressive Overload: ${nextGoalDef.overloadStyleId}`,
  ];

  if (suggestedProgram.isAdjustmentNeededFromCurrent) {
    programDiffNotes.push(
      isEn
        ? `Optional AI Split Suggestion: ${suggestedProgram.programTitle} (${suggestedProgram.weeklyFrequency} days/wk) — only applied if you choose to update the program.`
        : `Saran Opsional Split AI: ${suggestedProgram.programTitle} (${suggestedProgram.weeklyFrequency} hr/mgg) — hanya diterapkan jika Anda memilih menyetujui perubahan program.`
    );
  } else {
    programDiffNotes.push(
      isEn
        ? `Current split (${suggestedProgram.programTitle}) remains compatible; sets, RIR, and progression cues will adapt to ${nextGoalDef.shortTitleEn}.`
        : `Split Anda saat ini (${suggestedProgram.programTitle}) tetap kompatibel; fokus RIR, volume, dan progres akan menyesuaikan ke target ${nextGoalDef.shortTitleId}.`
    );
  }

  return {
    currentGoal,
    nextGoal,
    before,
    after,
    calorieDiff: after.targets.dailyCalories - before.targets.dailyCalories,
    proteinDiff: after.targets.proteinGrams - before.targets.proteinGrams,
    carbDiff: after.targets.carbGrams - before.targets.carbGrams,
    fatDiff: after.targets.fatGrams - before.targets.fatGrams,
    suggestedProgram,
    programDiffNotes,
  };
}

/**
 * AI Workout Program Recommendation Engine
 * Analyzes: active Physical Goal, weight/height, training experience, physical capabilities/assessment,
 * equipment availability, desired frequency, preferred duration, workout/overload history, and complaints.
 * Strictly maps to canonical programs in WORKOUT_PROGRAMS (100% inside 65-exercise official catalog).
 */
export function recommendWorkoutProgramForUser(
  userOrAssessment: Partial<UserProfile> | Partial<UserAssessment>,
  overrideGoal?: MuscleGrowthStrategy,
  lang: string = 'id'
): AiWorkoutProgramRecommendation {
  const isEn = lang === 'en';
  const isUser =
    'assessment' in userOrAssessment ||
    'completedWorkouts' in userOrAssessment ||
    'id' in userOrAssessment;

  const user = isUser ? (userOrAssessment as Partial<UserProfile>) : undefined;
  const assessment = isUser ? user?.assessment : (userOrAssessment as Partial<UserAssessment>);

  const activeGoal = overrideGoal
    ? normalizePhysicalGoal(overrideGoal)
    : resolveActivePhysicalGoal(user || assessment);

  const days = Math.max(2, Math.min(6, assessment?.daysPerWeek || 3));
  const duration: WorkoutDuration = assessment?.preferredDuration || '30_45_min';
  const level: FitnessLevel = assessment?.level || 'beginner';
  const exp = assessment?.trainingExperience || 'beginner_under_6m';
  const equipment: AvailableEquipment = assessment?.equipment || 'bodyweight_only';
  const hasSevereComplaint = Boolean(
    assessment?.complaints?.some((c) => c.severityLevel === 'berat')
  );
  const hasAnyComplaint = Boolean(
    assessment?.complaints && assessment.complaints.length > 0 && !assessment.hasNoComplaints
  );
  const completedCount = Object.keys(user?.completedWorkouts || {}).length;
  const poCount = Object.values(user?.exercisePerformanceLogs || {}).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0
  );
  const pullTest = user?.latestFitnessAssessment?.tests?.find(
    (t) => t.id.includes('pull') || t.name.toLowerCase().includes('pull')
  );
  const pushTest = user?.latestFitnessAssessment?.tests?.find(
    (t) => t.id.includes('push') || t.name.toLowerCase().includes('push')
  );

  // Choose optimal split & canonical programId grounded strictly in WORKOUT_PROGRAMS
  let recommendedSplit: WorkoutSplitType = 'full_body';
  let programId = 'split_full_body';

  if (hasSevereComplaint && level === 'beginner' && days <= 3) {
    recommendedSplit = 'full_body';
    programId = 'joint_safe_wellness';
  } else if (days <= 2) {
    recommendedSplit = 'full_body';
    programId = 'split_full_body';
  } else if (days === 3) {
    if (level === 'beginner' || exp === 'beginner_under_6m' || hasSevereComplaint) {
      recommendedSplit = 'full_body';
      programId = 'split_full_body';
    } else if (activeGoal === 'cutting' && duration === '20_30_min') {
      recommendedSplit = 'full_body';
      programId = 'split_full_body';
    } else {
      recommendedSplit = 'ppl';
      programId = 'split_ppl';
    }
  } else if (days === 4) {
    if (activeGoal === 'bulking' && level !== 'beginner' && equipment === 'full_gym' && duration === '45_60_min') {
      recommendedSplit = 'upper_lower';
      programId = 'split_upper_lower';
    } else {
      recommendedSplit = 'upper_lower';
      programId = 'split_upper_lower';
    }
  } else if (days === 5) {
    if (level === 'beginner' || activeGoal === 'cutting') {
      recommendedSplit = 'upper_lower';
      programId = 'split_upper_lower';
    } else {
      recommendedSplit = 'body_part';
      programId = 'split_body_part';
    }
  } else {
    recommendedSplit = 'ppl';
    programId = 'split_ppl';
  }

  const programObj: WorkoutProgram =
    WORKOUT_PROGRAMS.find((p) => p.id === programId) || WORKOUT_PROGRAMS[0];

  const muscleGroupDistribution = programObj.schedule.map((day) => ({
    dayNumber: day.dayNumber,
    dayLabel: day.title,
    focus: day.focus,
    isRestDay: day.isRestDay,
  }));

  const estimatedMinutesPerSession =
    duration === '20_30_min'
      ? isEn ? '22–30 minutes/session' : '22–30 menit/sesi'
      : duration === '45_60_min'
      ? isEn ? '46–59 minutes/session' : '46–59 menit/sesi'
      : isEn ? '34–44 minutes/session' : '34–44 menit/sesi';

  const volumeProfile =
    activeGoal === 'cutting'
      ? isEn
        ? 'Moderate-efficiency volume (3 sets/compound, controlled accessory density) to preserve strength while recovering in a deficit.'
        : 'Volume efisien terukur (3 set/compound, aksesori terkendali) untuk menjaga kekuatan dan pemulihan saat defisit kalori.'
      : activeGoal === 'bulking'
      ? isEn
        ? 'High-stimulus hypertrophy volume (3–4 sets/compound, progressive mechanical tension fueled by calorie surplus).'
        : 'Volume hipertrofi penuh (3–4 set/compound, tegangan mekanis progresif didukung surplus kalori).'
      : activeGoal === 'lean_gain'
      ? isEn
        ? 'Balanced clean hypertrophy volume (3–4 sets/compound, clean accessory pairing) with 48–72h recovery.'
        : 'Volume hipertrofi bersih seimbang (3–4 set/compound + aksesori terarah) dengan pemulihan 48–72 jam.'
      : isEn
        ? 'Stimulating recomposition volume (3–4 quality sets, full-pattern coverage) calibrated to maintenance recovery.'
        : 'Volume rekomposisi menyeluruh (3–4 set berkualitas, cakupan seluruh pola gerak) sesuai kapasitas pemulihan.';

  const progressiveOverloadApproach = PHYSICAL_GOAL_DEFINITIONS[activeGoal][
    isEn ? 'overloadStyleEn' : 'overloadStyleId'
  ];

  const capabilitySummary =
    pushTest?.reps || pullTest?.reps
      ? isEn
        ? `assessed capabilities (push-ups ${pushTest?.reps ?? '-'}, pull-ups ${pullTest?.reps ?? '-'})`
        : `kapabilitas terukur (push-up ${pushTest?.reps ?? '-'}, pull-up ${pullTest?.reps ?? '-'})`
      : isEn
      ? 'initial baseline capability profile'
      : 'profil kapabilitas baseline awal';

  const historyBit =
    completedCount > 0 || poCount > 0
      ? isEn
        ? `, ${completedCount} completed sessions and ${poCount} overload logs`
        : `, ${completedCount} sesi selesai dan ${poCount} log overload`
      : '';

  const goalLabel = PHYSICAL_GOAL_DEFINITIONS[activeGoal][isEn ? 'titleEn' : 'titleId'];
  const rationale = isEn
    ? `Recommended ${programObj.title} (${days} days/wk, ${estimatedMinutesPerSession}) for active goal ${goalLabel}, considering ${assessment?.weightKg || 68} kg / ${assessment?.heightCm || 170} cm profile, ${level} experience, ${equipment.replace('_', ' ')} tools, ${capabilitySummary}${historyBit}${hasAnyComplaint ? ', and joint safety protection' : ''}.`
    : `Direkomendasikan ${programObj.title} (${days} hari/mgg, ${estimatedMinutesPerSession}) untuk target aktif ${goalLabel}, berdasarkan profil ${assessment?.weightKg || 68} kg / ${assessment?.heightCm || 170} cm, pengalaman ${level}, alat ${equipment.replace('_', ' ')}, ${capabilitySummary}${historyBit}${hasAnyComplaint ? ', serta perlindungan keluhan sendi' : ''}.`;

  const currentProgramId = user?.activeProgramId || assessment?.selectedSplit;
  const isAdjustmentNeededFromCurrent = Boolean(
    user?.activeProgramId && user.activeProgramId !== programObj.id
  );

  const suggestedChanges: string[] = [];
  if (isAdjustmentNeededFromCurrent) {
    suggestedChanges.push(
      isEn
        ? `Switch split structure to ${programObj.title} to match your ${goalLabel} goal and ${days}-day commitment.`
        : `Pertimbangkan beralih ke ${programObj.title} agar selaras dengan target ${goalLabel} dan jadwal ${days} hari/minggu.`
    );
  }
  suggestedChanges.push(progressiveOverloadApproach);

  return {
    programId: programObj.id,
    programTitle: programObj.title,
    recommendedSplit,
    weeklyFrequency: days,
    muscleGroupDistribution,
    volumeProfile,
    estimatedMinutesPerSession,
    progressiveOverloadApproach,
    rationale,
    isAdjustmentNeededFromCurrent,
    suggestedChanges,
    evaluatedAt: new Date().toISOString(),
  };
}

export function buildPendingGoalProgramAdjustment(params: {
  previousGoal: MuscleGrowthStrategy;
  nextGoal: MuscleGrowthStrategy;
  user: Partial<UserProfile>;
  lang?: string;
}): PendingGoalProgramAdjustment | undefined {
  const { previousGoal, nextGoal, user, lang = 'id' } = params;
  if (previousGoal === nextGoal) return undefined;
  const rec = recommendWorkoutProgramForUser(user, nextGoal, lang);
  const goalDef = PHYSICAL_GOAL_DEFINITIONS[nextGoal];
  const isEn = lang === 'en';
  return {
    id: `goal_prog_adj_${Date.now()}`,
    createdAt: new Date().toISOString(),
    previousGoal,
    nextGoal,
    recommendedProgramId: rec.programId,
    recommendedProgramTitle: rec.programTitle,
    recommendedSplit: rec.recommendedSplit,
    weeklyFrequency: rec.weeklyFrequency,
    rationale: rec.rationale,
    summaryNotes: [
      isEn
        ? `Active goal changed to ${goalDef.titleEn}.`
        : `Target fisik diubah ke ${goalDef.titleId}.`,
      isEn
        ? `Recommended program: ${rec.programTitle} (${rec.weeklyFrequency} days/wk, ${rec.estimatedMinutesPerSession}).`
        : `Program disarankan: ${rec.programTitle} (${rec.weeklyFrequency} hr/mgg, ${rec.estimatedMinutesPerSession}).`,
      rec.progressiveOverloadApproach,
    ],
  };
}

export interface GoalAwareFoodSuggestion {
  food: FoodItemRecommendation;
  matchReason: string;
  fitScore: number;
  recommendedGramsOrMl?: number;
  unit?: 'g' | 'ml';
  portionDescription?: string;
  scaledCalories?: number;
  scaledProteinG?: number;
  scaledCarbsG?: number;
  scaledFatG?: number;
  halalStatus?: HalalStatus;
  halalNote?: string;
  hiddenIngredientRisk?: string;
  nutritionSource?: 'TKPI' | 'USDA' | 'Kemenkes';
  alternatives?: SuggestedMealAlternative[];
}

/**
 * Recommends whole foods dynamically based on remaining Protein/Carbs/Fat/Calories today,
 * active Physical Goal, Country of Origin, Halal Priority, allergies, dislikes, and budget.
 */
export function getRemainingMacroFoodRecommendations(params: {
  goal: MuscleGrowthStrategy;
  targets: MacronutrientTargets;
  mealLog?: Pick<DailyMealLog, 'totalCalories' | 'totalProtein' | 'totalCarbs' | 'totalFat'> | null;
  user?: UserProfile | null;
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  lang?: string;
  limit?: number;
}): {
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  suggestions: GoalAwareFoodSuggestion[];
  isPaused?: boolean;
  safetyNotice?: string;
  needsCountryPrompt?: boolean;
} {
  const {
    goal,
    targets,
    mealLog,
    user,
    countryOfOrigin,
    halalPriority,
    dietaryPreference,
    foodAllergies,
    dislikedFoods,
    foodBudget,
    lang = 'id',
    limit = 4,
  } = params;

  const assessment = user?.assessment;
  const resolvedCountry =
    countryOfOrigin !== undefined
      ? countryOfOrigin
      : user?.countryOfOrigin ?? assessment?.countryOfOrigin;
  const resolvedHalal =
    halalPriority !== undefined
      ? halalPriority
      : user?.halalPriority ?? assessment?.halalPriority ?? true;
  const resolvedDiet =
    dietaryPreference ?? user?.dietaryPreference ?? assessment?.dietaryPreference ?? 'all';
  const resolvedAllergies =
    foodAllergies ?? user?.foodAllergies ?? assessment?.foodAllergies ?? [];
  const resolvedDislikes =
    dislikedFoods ?? user?.dislikedFoods ?? assessment?.dislikedFoods ?? [];
  const resolvedBudget =
    foodBudget ?? user?.foodBudget ?? assessment?.foodBudget ?? 'standard';

  return buildRemainingMacroFoodSuggestions({
    goal,
    targets,
    mealLog,
    countryOfOrigin: resolvedCountry,
    halalPriority: resolvedHalal,
    dietaryPreference: resolvedDiet,
    foodAllergies: resolvedAllergies,
    dislikedFoods: resolvedDislikes,
    foodBudget: resolvedBudget,
    weightKg: assessment?.weightKg,
    heightCm: assessment?.heightCm,
    activityLevel: assessment?.activityLevel,
    lang,
    limit,
  });
}
