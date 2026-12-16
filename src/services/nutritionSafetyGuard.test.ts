import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BODY_COMP_EXPIRATION_DAYS,
  evaluateBodyCompositionValidity,
  evaluateNutritionSafetyGuard,
  validateMacroCalorieConsistency,
} from './nutritionSafetyGuard';
import {
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  getRemainingMacroFoodRecommendations,
} from './physicalGoalService';
import { calculateDailyNutritionProgress, calculateMacronutrientTargets } from './nutritionEngine';
import { buildNutritionTargets } from './winRateEngine';
import { determineMuscleGrowthStrategy, matchWorkoutProgram } from './programEngine';
import { generateSampleMealStructure } from '../data/nutritionFoodRegistry';
import { ALL_CAPABILITY_EXERCISES } from '../data/capabilitiesRegistry';
import { BodyCompositionEntry } from '../types/bodyComposition';
import { MuscleGrowthStrategy, UserAssessment, UserProfile } from '../types';

const REF_NOW_MS = Date.parse('2026-12-10T09:00:00Z');

function makeUser(overrides: Partial<UserProfile> = {}, assessmentOverrides: Partial<UserAssessment> = {}): UserProfile {
  const assessment: UserAssessment = {
    goal: 'muscle_building',
    level: 'intermediate',
    trainingExperience: '1_to_2y',
    recentConsistency: 'consistent_4_plus',
    equipment: 'home_dumbbells',
    hasDumbbells: true,
    dumbbellType: 'adjustable',
    dumbbellMaxWeightKg: 24,
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    activityLevel: 'moderately_active',
    gender: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 70,
    targetWeightKg: 75,
    ...assessmentOverrides,
  };

  return {
    id: 'test-safety-user',
    name: 'Safety Guard Test User',
    email: 'safety@startset.app',
    preferredLanguage: 'id',
    subscriptionStatus: 'premium_active',
    createdAt: '2026-01-01T00:00:00Z',
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-12-10',
    streakDays: 5,
    lastActiveDate: '2026-12-10',
    assessment,
    activePhysicalGoal: 'lean_gain',
    ...overrides,
  };
}

function makeBodyComp(daysAgo: number, bf: number, weightKg: number, heightCm = 175, gender: 'male' | 'female' = 'male'): BodyCompositionEntry {
  const ts = REF_NOW_MS - daysAgo * 24 * 60 * 60 * 1000;
  const iso = new Date(ts).toISOString();
  const fatMassKg = Number(((weightKg * bf) / 100).toFixed(1));
  const ffmKg = Number((weightKg - fatMassKg).toFixed(1));
  return {
    id: `bc-${daysAgo}-${bf}`,
    date: iso.slice(0, 10),
    timestamp: ts,
    gender,
    age: 26,
    heightCm,
    weightKg,
    method: 'practical_circumference',
    metrics: {
      bmi: Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1)),
      bmiCategory: 'Ideal',
      bodyFatPercent: bf,
      bodyFatCategory: 'Athletic',
      fatMassKg,
      fatFreeMassKg: ffmKg,
      waistToHeightRatio: 0.46,
      methodUsed: 'practical_circumference',
      methodLabel: 'US Navy',
      scientificReference: 'Hodgdon & Beckett (1984)',
      formulaDetails: 'US Navy Circumference',
      isAdolescent: false,
      limitations: [],
      fitnessInsights: [],
    },
  };
}

describe('STARTSET Nutrition Safety Guard — 10 Mandatory Scenarios & Cross-Page Sync', () => {
  it('1. Adult normal weight with Bulk keeps moderate safe surplus and exact 4P+4C+9F consistency', () => {
    const user = makeUser(
      {
        activePhysicalGoal: 'bulking',
        latestBodyComposition: makeBodyComp(10, 13.5, 70, 175, 'male'),
      },
      { weightKg: 70, heightCm: 175, targetWeightKg: 75, age: 26, gender: 'male' }
    );

    const bundle = computeUserNutritionTargets(user, 'bulking', 'id', REF_NOW_MS);
    assert.equal(bundle.safetyGuard.isCalculationPaused, false);
    assert.equal(bundle.safetyGuard.isProvisional, false);
    assert.ok(bundle.targets.caloricDelta >= 250 && bundle.targets.caloricDelta <= 400);
    assert.equal(
      bundle.targets.proteinGrams * 4 + bundle.targets.carbGrams * 4 + bundle.targets.fatGrams * 9,
      bundle.targets.dailyCalories
    );
    assert.ok(bundle.targets.dailyCalories >= bundle.safetyGuard.individualizedCalorieFloor);
    assert.ok(bundle.targets.dailyCalories <= bundle.safetyGuard.individualizedCalorieCeiling);
  });

  it('2. Adult with Lean Gain produces mild surplus (~200-250 kcal) and clean macro math', () => {
    const user = makeUser(
      {
        activePhysicalGoal: 'lean_gain',
        latestBodyComposition: makeBodyComp(7, 15.0, 72, 176, 'male'),
      },
      { weightKg: 72, heightCm: 176, targetWeightKg: 75, age: 28, gender: 'male' }
    );

    const bundle = computeUserNutritionTargets(user, 'lean_gain', 'id', REF_NOW_MS);
    const bulkCompare = computeUserNutritionTargets(user, 'bulking', 'id', REF_NOW_MS);
    assert.equal(bundle.safetyGuard.isCalculationPaused, false);
    assert.ok(bundle.targets.caloricDelta >= 120 && bundle.targets.caloricDelta <= bundle.safetyGuard.maxSafeSurplusKcal);
    assert.ok(bundle.targets.caloricDelta < bulkCompare.targets.caloricDelta, 'Lean gain surplus must stay smaller than bulking surplus');
    assert.equal(
      bundle.targets.proteinGrams * 4 + bundle.targets.carbGrams * 4 + bundle.targets.fatGrams * 9,
      bundle.targets.dailyCalories
    );
    assert.equal(bundle.safetyGuard.isMacroCalorieConsistent, true);
  });

  it('3. Adult with Cut enforces individualized calorie floor and safe gradual deficit', () => {
    const user = makeUser(
      {
        activePhysicalGoal: 'cutting',
        latestBodyComposition: makeBodyComp(5, 21.5, 80, 175, 'male'),
      },
      { weightKg: 80, heightCm: 175, targetWeightKg: 74, age: 30, gender: 'male' }
    );

    const bundle = computeUserNutritionTargets(user, 'cutting', 'id', REF_NOW_MS);
    assert.equal(bundle.safetyGuard.isCalculationPaused, false);
    assert.ok(bundle.targets.caloricDelta < 0);
    assert.ok(Math.abs(bundle.targets.caloricDelta) <= bundle.safetyGuard.maxSafeDeficitKcal);
    assert.ok(bundle.targets.dailyCalories >= bundle.safetyGuard.individualizedCalorieFloor);
    assert.ok(bundle.safetyGuard.individualizedCalorieFloor >= 1500, 'Adult male floor should exceed generic 1200');
    assert.equal(
      bundle.targets.proteinGrams * 4 + bundle.targets.carbGrams * 4 + bundle.targets.fatGrams * 9,
      bundle.targets.dailyCalories
    );
  });

  it('4. Underweight user: AI never recommends Cutting, deficit is neutralized, warning & medical guidance emitted', () => {
    const user = makeUser(
      { activePhysicalGoal: 'cutting' },
      { weightKg: 44, heightCm: 165, targetWeightKg: 50, age: 24, gender: 'female' }
    );

    const cutBundle = computeUserNutritionTargets(user, 'cutting', 'id', REF_NOW_MS);
    assert.equal(cutBundle.safetyGuard.isUnderweight, true);
    assert.equal(cutBundle.safetyGuard.neutralizeCaloricDeficit, true);
    assert.ok(cutBundle.targets.caloricDelta >= 0, 'Underweight deficit must be neutralized');
    assert.ok(cutBundle.targets.dailyCalories >= cutBundle.tdee.estimatedTdee);
    assert.ok(cutBundle.safetyGuard.warnings.some((w) => w.code === 'UNDERWEIGHT_GUARD'));
    assert.equal(cutBundle.safetyGuard.requiresProfessionalGuidance, true);

    const aiGoal = evaluateAiRecommendedPhysicalGoal(user, 'id', REF_NOW_MS);
    assert.notEqual(aiGoal.recommendedGoal, 'cutting');
  });

  it('5. High body weight / obesity: prevents extreme deficit, adjusts clinical protein dosing, and emits medical guidance', () => {
    const user = makeUser(
      { activePhysicalGoal: 'cutting' },
      { weightKg: 118, heightCm: 170, targetWeightKg: 95, age: 35, gender: 'male', activityLevel: 'lightly_active' }
    );

    const cutBundle = computeUserNutritionTargets(user, 'cutting', 'id', REF_NOW_MS);
    assert.equal(cutBundle.safetyGuard.isObese, true);
    assert.ok(Math.abs(cutBundle.targets.caloricDelta) <= 550);
    assert.ok(Math.abs(cutBundle.targets.caloricDelta) <= Math.round(cutBundle.tdee.estimatedTdee * 0.21));
    assert.ok(cutBundle.targets.dailyCalories >= cutBundle.safetyGuard.individualizedCalorieFloor);
    assert.ok(cutBundle.targets.proteinGrams <= 215, 'Clinical reference weight caps extreme raw-weight protein');
    assert.ok(cutBundle.safetyGuard.warnings.some((w) => w.code === 'OBESITY_GRADUAL_GUARD'));
    assert.equal(cutBundle.safetyGuard.requiresProfessionalGuidance, true);
    assert.equal(
      cutBundle.targets.proteinGrams * 4 + cutBundle.targets.carbGrams * 4 + cutBundle.targets.fatGrams * 9,
      cutBundle.targets.dailyCalories
    );

    const bulkBundle = computeUserNutritionTargets(user, 'bulking', 'id', REF_NOW_MS);
    assert.ok(bulkBundle.targets.caloricDelta <= 220, 'Surplus on obese BMI must be capped');
  });

  it('6. Age under 18: disables aggressive deficit/surplus, protects growth, never auto-recommends Cutting', () => {
    const youth = makeUser(
      { activePhysicalGoal: 'cutting' },
      { weightKg: 60, heightCm: 170, targetWeightKg: 58, age: 15, gender: 'male' }
    );

    const cutBundle = computeUserNutritionTargets(youth, 'cutting', 'id', REF_NOW_MS);
    assert.equal(cutBundle.safetyGuard.isUnder18, true);
    assert.ok(cutBundle.targets.caloricDelta >= 0, 'Normoweight youth must not receive cutting deficit');
    assert.ok(cutBundle.safetyGuard.warnings.some((w) => w.code === 'UNDER_18_GROWTH_GUARD'));
    assert.equal(cutBundle.safetyGuard.requiresProfessionalGuidance, true);

    const bulkBundle = computeUserNutritionTargets(youth, 'bulking', 'id', REF_NOW_MS);
    assert.ok(bulkBundle.targets.caloricDelta <= 180, 'Youth surplus must be conservative');

    const aiGoal = evaluateAiRecommendedPhysicalGoal(youth, 'id', REF_NOW_MS);
    assert.notEqual(aiGoal.recommendedGoal, 'cutting');
  });

  it('7. Target weight gaining weight blocks AI auto-Cutting and separates AI recommendation from Active Physical Goal', () => {
    // Even if measured body fat is slightly higher (24%), explicit target weight gain (+8 kg) blocks AI from auto-recommending Cutting
    const user = makeUser(
      {
        activePhysicalGoal: 'cutting',
        latestBodyComposition: makeBodyComp(5, 24, 66, 175, 'male'),
      },
      { weightKg: 66, heightCm: 175, targetWeightKg: 74, age: 25, gender: 'male' }
    );

    const aiEval = evaluateAiRecommendedPhysicalGoal(user, 'id', REF_NOW_MS);
    assert.notEqual(aiEval.recommendedGoal, 'cutting');
    assert.equal(user.activePhysicalGoal, 'cutting', 'AI evaluation must NEVER mutate user.activePhysicalGoal');

    const bundle = computeUserNutritionTargets(user, 'cutting', 'id', REF_NOW_MS);
    assert.equal(bundle.safetyGuard.blockAiCuttingRecommendation, true);
    assert.ok(
      bundle.safetyGuard.warnings.some((w) => w.code === 'GOAL_TARGET_CONTRADICTION'),
      'Forcing Cutting when target weight > current weight must trigger contradiction warning'
    );
  });

  it('8. Invalid height or weight pauses automatic nutrition calculation cleanly without fabricating defaults', () => {
    const invalidUser = makeUser(
      {},
      { heightCm: -10, weightKg: 400, age: 25 }
    );

    const bundle = computeUserNutritionTargets(invalidUser, 'lean_gain', 'id', REF_NOW_MS);
    assert.equal(bundle.safetyGuard.isCalculationPaused, true);
    assert.equal(bundle.targets.isPaused, true);
    assert.equal(bundle.targets.dailyCalories, 0);
    assert.equal(bundle.targets.proteinGrams, 0);
    assert.equal(bundle.targets.carbGrams, 0);
    assert.equal(bundle.targets.fatGrams, 0);

    const matchedPaused = matchWorkoutProgram(invalidUser.assessment!, invalidUser, 'id');
    assert.equal(matchedPaused.healthMetrics, undefined);

    const winRateTargets = buildNutritionTargets(invalidUser, matchedPaused.primaryProgram, 'id');
    assert.equal(winRateTargets.isPaused, true);
    assert.equal(winRateTargets.targetCalories, 0);

    const strategyRec = determineMuscleGrowthStrategy(invalidUser.assessment!, 'id', undefined, invalidUser);
    assert.ok(strategyRec.reason.toLowerCase().includes('dijeda') || strategyRec.reason.toLowerCase().includes('konfirmasi') || strategyRec.reason.toLowerCase().includes('dihentikan'));

    const foodRec = getRemainingMacroFoodRecommendations({
      goal: 'lean_gain',
      targets: bundle.targets,
      mealLog: null,
      lang: 'id',
    });
    assert.equal(foodRec.isPaused, true);
    assert.equal(foodRec.suggestions.length, 0);

    const sampleMeals = generateSampleMealStructure({
      targetCalories: bundle.targets.dailyCalories,
      targetProteinG: bundle.targets.proteinGrams,
      targetCarbsG: bundle.targets.carbGrams,
      targetFatG: bundle.targets.fatGrams,
      strategy: 'lean_gain',
    });
    assert.equal(sampleMeals.length, 0);
  });

  it('9. Expired body fat (>90 days) is rejected for Katch-McArdle BMR, flags provisional, and warns user', () => {
    const expiredDays = BODY_COMP_EXPIRATION_DAYS + 35; // 125 days old
    const user = makeUser(
      {
        latestBodyComposition: makeBodyComp(expiredDays, 12.0, 72, 176, 'male'),
      },
      { weightKg: 72, heightCm: 176, targetWeightKg: 76, age: 27, gender: 'male' }
    );

    const bcCheck = evaluateBodyCompositionValidity(user, 72, REF_NOW_MS, 'id');
    assert.equal(bcCheck.status, 'expired');

    const bundle = computeUserNutritionTargets(user, 'lean_gain', 'id', REF_NOW_MS);
    assert.equal(bundle.bmr.formulaUsed, 'mifflin_st_jeor');
    assert.equal(bundle.safetyGuard.bodyCompStatus, 'expired');
    assert.equal(bundle.safetyGuard.isProvisional, true);
    assert.equal(bundle.targets.isProvisional, true);
    assert.ok(bundle.safetyGuard.warnings.some((w) => w.code === 'EXPIRED_BODY_COMP'));

    const aiGoal = evaluateAiRecommendedPhysicalGoal(user, 'id', REF_NOW_MS);
    assert.equal(aiGoal.isProvisional, true);
  });

  it('10. Macro-Calorie consistency validator detects mismatch/extremes AND all services agree on exact identical targets', () => {
    const mismatchReport = validateMacroCalorieConsistency({
      targets: {
        dailyCalories: 2200,
        proteinGrams: 180, // 720 kcal
        carbGrams: 150, // 600 kcal
        fatGrams: 40, // 360 kcal => 1680 !== 2200
        proteinPerKg: 2.5,
      },
      weightKg: 72,
      heightCm: 175,
      age: 26,
      gender: 'male',
      bmr: 1700,
      tdee: 2400,
      strategy: 'cutting',
      lang: 'id',
    });
    assert.equal(mismatchReport.isConsistent, false);
    assert.ok(mismatchReport.issues.some((i) => i.code === 'MACRO_CALORIE_MISMATCH'));

    const extremeFloorAndProteinReport = validateMacroCalorieConsistency({
      targets: {
        dailyCalories: 950,
        proteinGrams: 200, // 800 kcal (> 84% kcal)
        carbGrams: 20, // 80 kcal
        fatGrams: 8, // 72 kcal
        proteinPerKg: 3.1,
      },
      weightKg: 65,
      heightCm: 172,
      age: 25,
      gender: 'male',
      bmr: 1620,
      tdee: 2250,
      strategy: 'cutting',
      lang: 'id',
    });
    assert.equal(extremeFloorAndProteinReport.isConsistent, false);
    assert.ok(extremeFloorAndProteinReport.issues.some((i) => i.code === 'CALORIES_BELOW_INDIVIDUAL_FLOOR'));
    assert.ok(extremeFloorAndProteinReport.issues.some((i) => i.code === 'EXTREME_PROTEIN_RATIO'));
    assert.ok(extremeFloorAndProteinReport.issues.some((i) => i.code === 'EXTREME_FAT_RATIO'));

    // Cross-surface synchronization check across all nutrition consumers
    const syncUser = makeUser(
      {
        activePhysicalGoal: 'lean_gain',
        latestBodyComposition: makeBodyComp(4, 15.5, 74, 177, 'male'),
      },
      { weightKg: 74, heightCm: 177, targetWeightKg: 78, age: 27, gender: 'male' }
    );

    const directEngine = calculateMacronutrientTargets({
      bmr: 1750,
      tdee: 2600,
      weightKg: 74,
      heightCm: 177,
      age: 27,
      gender: 'male',
      strategy: 'lean_gain',
      lang: 'id',
    });
    assert.equal(
      directEngine.proteinGrams * 4 + directEngine.carbGrams * 4 + directEngine.fatGrams * 9,
      directEngine.dailyCalories
    );

    const physicalBundle = computeUserNutritionTargets(syncUser, 'lean_gain', 'id');
    const matchedProgram = matchWorkoutProgram(syncUser.assessment!, syncUser, 'id');
    const winRateTargets = buildNutritionTargets(syncUser, matchedProgram.primaryProgram, 'id');
    const trackerProgress = calculateDailyNutritionProgress(undefined, physicalBundle.targets);

    assert.equal(winRateTargets.targetCalories, physicalBundle.targets.dailyCalories);
    assert.equal(winRateTargets.targetProtein, physicalBundle.targets.proteinGrams);
    assert.equal(winRateTargets.targetCarbs, physicalBundle.targets.carbGrams);
    assert.equal(winRateTargets.targetFat, physicalBundle.targets.fatGrams);
    assert.equal(matchedProgram.healthMetrics?.dailyCalorieTarget, physicalBundle.targets.dailyCalories);
    assert.equal(trackerProgress.targetCalories, physicalBundle.targets.dailyCalories);
    assert.equal(trackerProgress.targetProtein, physicalBundle.targets.proteinGrams);
  });

  it('Preserves official 65-exercise catalog integrity', () => {
    assert.equal(ALL_CAPABILITY_EXERCISES.length, 65);
  });
});
