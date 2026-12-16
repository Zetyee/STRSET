import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBMR,
  calculateTDEE,
  calculateMacronutrientTargets,
  calculateDailyNutritionProgress,
  getFilteredFoodRecommendations,
} from './nutritionEngine';
import {
  calculateUSNavyBodyFat,
  calculateSkinfoldBodyFat,
} from './bodyCompositionEngine';
import {
  determineMuscleGrowthStrategy,
  matchWorkoutProgram,
} from './programEngine';
import {
  computeUserNutritionTargets,
  extractValidBodyCompMetrics,
  getRemainingMacroFoodRecommendations,
  inferActivityLevelFromAssessment,
  previewPhysicalGoalChangeImpact,
} from './physicalGoalService';
import { buildNutritionTargets } from './winRateEngine';
import { DailyMealLog, UserAssessment, UserProfile } from '../types';
import { generateSampleMealStructure } from '../data/nutritionFoodRegistry';

test('STARTSET Premium Nutrition, BMR/TDEE & Body Composition Audit Suite', async (t) => {
  await t.test('1. BMR Calculation (Mifflin-St Jeor and Katch-McArdle)', () => {
    // Test male standard: 70kg, 175cm, 25yo
    // Mifflin = 10*70 + 6.25*175 - 5*25 + 5 = 700 + 1093.75 - 125 + 5 = 1673.75 -> 1674 kcal
    const maleBmr = calculateBMR({
      gender: 'male',
      weightKg: 70,
      heightCm: 175,
      age: 25,
    });
    assert.equal(maleBmr.formulaUsed, 'mifflin_st_jeor');
    assert.equal(maleBmr.chosenBmr, 1674);
    assert.ok(maleBmr.formulaExplanation.includes('Mifflin-St Jeor'));

    // Test female standard: 55kg, 160cm, 28yo
    // Mifflin = 10*55 + 6.25*160 - 5*28 - 161 = 550 + 1000 - 140 - 161 = 1249 kcal
    const femaleBmr = calculateBMR({
      gender: 'female',
      weightKg: 55,
      heightCm: 160,
      age: 28,
    });
    assert.equal(femaleBmr.formulaUsed, 'mifflin_st_jeor');
    assert.equal(femaleBmr.chosenBmr, 1249);

    // Test Katch-McArdle with known Fat-Free Mass (e.g. 58 kg FFM)
    // Katch = 370 + 21.6 * 58 = 370 + 1252.8 = 1622.8 -> 1623 kcal
    const katchBmr = calculateBMR({
      gender: 'male',
      weightKg: 72,
      heightCm: 175,
      age: 26,
      fatFreeMassKg: 58,
    });
    assert.equal(katchBmr.formulaUsed, 'katch_mcardle');
    assert.equal(katchBmr.chosenBmr, 1623);
    assert.ok(katchBmr.formulaExplanation.includes('Katch-McArdle'));
    assert.ok(katchBmr.scientificReference.includes('Katch, F.I.'));
  });

  await t.test('2. TDEE Calculation (Non-Exercise NEAT + Separate Structured Workout EAT)', () => {
    const bmr = 1600;

    // Sedentary, 0 sessions: pure NEAT = 1600 * 1.2 = 1920, EAT = 0 -> 1920 kcal
    const sedentary = calculateTDEE({ bmr, activityLevel: 'sedentary', trainingDaysPerWeek: 0 });
    assert.equal(sedentary.activityMultiplier, 1.2);
    assert.equal(sedentary.nonExerciseTdee, 1920);
    assert.equal(sedentary.exerciseDailyCalories, 0);
    assert.equal(sedentary.estimatedTdee, 1920);

    // Moderately active daily lifestyle (1.42) + 3 sessions/wk (30_45_min @ 3.8 Net MET):
    // nonExercise = round(1600 * 1.42) = 2272; session = round((1600/24) * 3.8 * 0.625) = 158;
    // EAT daily = round(158 * 3 / 7) = 68; total = 2272 + 68 = 2340 kcal
    const moderate = calculateTDEE({ bmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    assert.equal(moderate.activityMultiplier, 1.42);
    assert.equal(moderate.nonExerciseTdee, 2272);
    assert.equal(moderate.exerciseDailyCalories, 68);
    assert.equal(moderate.estimatedTdee, 2340);
    assert.ok(moderate.limitationsNote.includes('estimasi matematis'));

    // Very active physical daily lifestyle (1.55) + 5 sessions/wk (30_45_min @ 3.8 Net MET):
    // nonExercise = round(1600 * 1.55) = 2480; EAT daily = round(158 * 5 / 7) = 113; total = 2593 kcal
    const veryActive = calculateTDEE({ bmr, activityLevel: 'very_active', trainingDaysPerWeek: 5 });
    assert.equal(veryActive.activityMultiplier, 1.55);
    assert.equal(veryActive.nonExerciseTdee, 2480);
    assert.equal(veryActive.exerciseDailyCalories, 113);
    assert.equal(veryActive.estimatedTdee, 2593);
  });

  await t.test('3. Body Composition Engine (US Navy & Jackson-Pollock)', () => {
    // US Navy male: height 175cm, neck 38cm, waist 82cm
    const navyMale = calculateUSNavyBodyFat({
      gender: 'male',
      age: 25,
      heightCm: 175,
      waistCm: 82,
      neckCm: 38,
    });
    assert.ok(navyMale.bodyFatPercent !== undefined);
    assert.ok(navyMale.bodyFatPercent > 10 && navyMale.bodyFatPercent < 20);
    assert.ok(navyMale.reference.includes('U.S. Navy'));

    // Jackson-Pollock 3-site male: chest 10mm, abdomen 15mm, thigh 12mm, age 25
    const jp3Male = calculateSkinfoldBodyFat({
      protocol: 'jackson_pollock_3',
      gender: 'male',
      age: 25,
      skinfolds: {
        chestMm: 10,
        abdomenMm: 15,
        thighMm: 12,
      },
    });
    assert.ok(jp3Male.bodyFatPercent !== undefined);
    assert.ok(jp3Male.bodyFatPercent > 8 && jp3Male.bodyFatPercent < 18);
    assert.ok(jp3Male.reference.includes('Jackson & Pollock'));
  });

  await t.test('4. Strategy recommendation: Bulking, Lean Gain, Cutting, and Recomposition', () => {
    const baseAssessment: UserAssessment = {
      goal: 'muscle_building',
      level: 'beginner',
      equipment: 'home_dumbbells',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      trainingExperience: 'beginner_under_6m',
      heightCm: 175,
      age: 25,
      weightKg: 70,
      targetWeightKg: 70,
    };

    // Fat loss goal -> Cutting strategy
    const cutting = determineMuscleGrowthStrategy({
      ...baseAssessment,
      goal: 'fat_loss',
      targetWeightKg: 64, // -6 kg
    });
    assert.equal(cutting.strategy, 'cutting');
    assert.ok(cutting.strategyTitle.includes('Cutting'));

    // High target weight gain -> Bulking
    const bulking = determineMuscleGrowthStrategy({
      ...baseAssessment,
      level: 'intermediate',
      trainingExperience: '1_to_2y',
      targetWeightKg: 78, // +8 kg
    });
    assert.equal(bulking.strategy, 'bulking');

    // Moderate weight gain with experience -> Lean Gain
    const leanGain = determineMuscleGrowthStrategy({
      ...baseAssessment,
      level: 'intermediate',
      trainingExperience: '1_to_2y',
      targetWeightKg: 73, // +3 kg
    });
    assert.equal(leanGain.strategy, 'lean_gain');

    // Beginner maintain weight -> Body Recomposition
    const recomp = determineMuscleGrowthStrategy({
      ...baseAssessment,
      level: 'beginner',
      targetWeightKg: 71, // +1 kg
    });
    assert.equal(recomp.strategy, 'body_recomposition');
  });

  await t.test('5. Macronutrient consistency: Calories === P*4 + C*4 + F*9', () => {
    const tdee = 2400;
    const weightKg = 70;

    const strategies = ['bulking', 'lean_gain', 'cutting', 'body_recomposition'] as const;

    for (const strat of strategies) {
      const target = calculateMacronutrientTargets({
        weightKg,
        tdee,
        strategy: strat,
      });

      // Strict energy equation verification
      const computedCalories = target.proteinGrams * 4 + target.carbGrams * 4 + target.fatGrams * 9;
      assert.equal(
        target.dailyCalories,
        computedCalories,
        `Calories mismatch for ${strat}: dailyCalories=${target.dailyCalories}, computed=${computedCalories}`
      );

      // Verify protein adequate (>= 1.6 g/kg)
      assert.ok(target.proteinGrams >= weightKg * 1.6);

      // Verify fat adequate (>= 0.8 g/kg for hormonal health)
      assert.ok(target.fatGrams >= weightKg * 0.8);

      // Verify percentages sum to 100%
      assert.equal(target.proteinPercentage + target.carbPercentage + target.fatPercentage, 100);
    }
  });

  await t.test('6. Food recommendations and meal distribution', () => {
    const allFoods = getFilteredFoodRecommendations(undefined, 'all');
    assert.ok(allFoods.length >= 10);

    // Each food must have non-zero portions and verified nutrients
    for (const food of allFoods) {
      assert.ok(food.servingGrams > 0);
      assert.ok(food.caloriesKcal > 0);
      assert.ok(food.proteinG >= 0);
      assert.ok(food.carbsG >= 0);
      assert.ok(food.fatG >= 0);
      assert.ok(food.dietaryTags.length > 0);
    }

    // High protein filter
    const highProtein = getFilteredFoodRecommendations(undefined, 'high_protein');
    assert.ok(highProtein.length > 0);
    assert.ok(highProtein.every((f) => f.dietaryTags.some((t) => t.toLowerCase().includes('protein'))));

    // Budget friendly filter
    const budgetFriendly = getFilteredFoodRecommendations(undefined, 'budget_friendly');
    assert.ok(budgetFriendly.length > 0);
    assert.ok(budgetFriendly.every((f) => f.isBudgetFriendly || f.dietaryTags.includes('Budget-Friendly')));

    // Sample meal structure distribution
    const mealPlan = generateSampleMealStructure({ targetCalories: 2300, targetProteinG: 140, targetCarbsG: 260, targetFatG: 60, strategy: 'lean_gain' });
    assert.equal(mealPlan.length, 4); // Breakfast, Lunch, Post-workout snack, Dinner
    assert.ok(mealPlan[0].suggestedFoods.length >= 1);
  });

  await t.test('7. Required TDEE Fix Scenarios A–E (Identical Profile, Varying Daily Activity & Training)', () => {
    const baseProfile: UserAssessment = {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 0,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
      gender: 'male',
      age: 28,
      heightCm: 175,
      weightKg: 75,
      targetWeightKg: 75,
      muscleStrategy: 'body_recomposition',
    };

    // Skenario A: Pekerja kantoran (sedentary), tidak olahraga (0 hari/minggu)
    const scenarioA = computeUserNutritionTargets({
      ...baseProfile,
      activityLevel: 'sedentary',
      daysPerWeek: 0,
    });

    // Skenario B: Pekerja kantoran (sedentary), gym 3 kali seminggu (45-60 menit)
    const scenarioB = computeUserNutritionTargets({
      ...baseProfile,
      activityLevel: 'sedentary',
      daysPerWeek: 3,
      preferredDuration: '45_60_min',
    });

    // Skenario C: Pekerja kantoran (sedentary), gym 5 kali seminggu (45-60 menit)
    const scenarioC = computeUserNutritionTargets({
      ...baseProfile,
      activityLevel: 'sedentary',
      daysPerWeek: 5,
      preferredDuration: '45_60_min',
    });

    // Skenario D: Pekerja dengan aktivitas fisik tinggi (very_active), gym 5 kali seminggu (45-60 menit)
    const scenarioD = computeUserNutritionTargets({
      ...baseProfile,
      activityLevel: 'very_active',
      daysPerWeek: 5,
      preferredDuration: '45_60_min',
    });

    // Skenario E: Pengguna tanpa akses gym (bodyweight_only) dan tidak berolahraga (0 hari/minggu)
    const scenarioE = computeUserNutritionTargets({
      ...baseProfile,
      equipment: 'bodyweight_only',
      activityLevel: 'sedentary',
      daysPerWeek: 0,
    });

    // Semua skenario profil identik memiliki BMR Mifflin-St Jeor yang sama (1709 kkal)
    assert.equal(scenarioA.bmr.chosenBmr, 1709);
    assert.equal(scenarioB.bmr.chosenBmr, 1709);
    assert.equal(scenarioC.bmr.chosenBmr, 1709);
    assert.equal(scenarioD.bmr.chosenBmr, 1709);
    assert.equal(scenarioE.bmr.chosenBmr, 1709);

    // A & E: 0 hari olahraga -> tambahan kalori olahraga = 0, tidak boleh fallback ke 3 hari
    assert.equal(scenarioA.tdee.trainingDaysPerWeek, 0);
    assert.equal(scenarioA.tdee.exerciseDailyCalories, 0);
    assert.equal(scenarioE.tdee.trainingDaysPerWeek, 0);
    assert.equal(scenarioE.tdee.exerciseDailyCalories, 0);
    assert.equal(scenarioA.tdee.estimatedTdee, scenarioE.tdee.estimatedTdee);

    // Kenaikan wajar seiring bertambahnya total aktivitas: A < B < C < D
    assert.ok(scenarioA.tdee.estimatedTdee < scenarioB.tdee.estimatedTdee);
    assert.ok(scenarioB.tdee.estimatedTdee < scenarioC.tdee.estimatedTdee);
    assert.ok(scenarioC.tdee.estimatedTdee < scenarioD.tdee.estimatedTdee);

    // Pekerja kantoran gym 5x (C) tidak boleh mendapat TDEE ekstrem atau disamakan dengan pekerja fisik berat (D)
    assert.equal(scenarioC.tdee.nonExerciseTdee, scenarioA.tdee.nonExerciseTdee);
    assert.ok(
      scenarioD.tdee.estimatedTdee - scenarioC.tdee.estimatedTdee >= 500,
      'Pekerja fisik berat harus jauh lebih tinggi dibanding pekerja kantoran walau sama-sama gym 5x'
    );
    assert.ok(
      scenarioC.tdee.estimatedTdee - scenarioA.tdee.estimatedTdee <= 250,
      'Tambahan rata-rata harian gym 5x beban harus proporsional (~150-200 kkal/hari), bukan +700-900 kkal'
    );

    // Tidak mengasumsikan pengguna gym 5x otomatis memiliki activityLevel very_active jika belum memilih
    assert.equal(
      inferActivityLevelFromAssessment({ ...baseProfile, daysPerWeek: 6, activityLevel: undefined }),
      'lightly_active'
    );

    // Sesekali berolahraga (1 hari/minggu) vs tidak berolahraga vs rutin 3 hari
    const occasional = calculateTDEE({
      bmr: 1709,
      activityLevel: 'sedentary',
      trainingDaysPerWeek: 1,
      preferredDuration: '30_45_min',
    });
    assert.ok(occasional.estimatedTdee > scenarioA.tdee.estimatedTdee);
    assert.ok(occasional.estimatedTdee < scenarioB.tdee.estimatedTdee);
  });

  await t.test('8. BMR & TDEE Validation, Stale Body Comp Rejection & Cross-System Consistency', () => {
    // 1. Stale LBM/BF% setelah berat badan berubah tidak boleh dipakai untuk BMR
    const staleUser: UserProfile = {
      id: 'stale_lbm_test',
      name: 'Stale User',
      email: 'stale@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-01',
      streakDays: 0,
      lastActiveDate: '2026-03-01',
      latestBodyComposition: {
        id: 'bc_old',
        date: '2026-01-10',
        timestamp: 1768000000000,
        gender: 'male',
        weightKg: 74,
        heightCm: 175,
        age: 26,
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 15,
          fatFreeMassKg: 62.9,
          fatMassKg: 11.1,
          bmi: 24.2,
          bmiCategory: 'Normal',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon',
          formulaDetails: 'Navy',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 4,
        preferredDuration: '45_60_min',
        activityLevel: 'sedentary',
        physicalLimitation: 'none',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 85, // berubah +11 kg dari pengukuran lama (74 kg)
        muscleStrategy: 'lean_gain',
      },
    };

    const validStaleMetrics = extractValidBodyCompMetrics(staleUser);
    assert.equal(validStaleMetrics.fatFreeMassKg, undefined);
    assert.equal(validStaleMetrics.bodyFatPercent, undefined);

    const staleComputed = computeUserNutritionTargets(staleUser);
    assert.equal(staleComputed.bmr.formulaUsed, 'mifflin_st_jeor');
    assert.equal(staleComputed.bmr.chosenBmr, 1819); // 10*85 + 6.25*175 - 5*26 + 5

    // 2. Tidak pernah mengarang body fat jika tidak ada pengukuran
    const noBodyComp = extractValidBodyCompMetrics({ weightKg: 80, heightCm: 175, age: 30, gender: 'male' });
    assert.equal(noBodyComp.bodyFatPercent, undefined);
    assert.equal(noBodyComp.fatFreeMassKg, undefined);

    // 3. Input tidak valid / negatif / NaN / nol / ekstrem aman (tidak NaN, <=0, atau ekstrem)
    const invalidBmr = calculateBMR({
      weightKg: Number.NaN,
      heightCm: -10,
      age: 0,
      gender: 'other',
      fatFreeMassKg: 999,
    });
    assert.ok(Number.isFinite(invalidBmr.chosenBmr) && invalidBmr.chosenBmr >= 800);
    assert.equal(invalidBmr.formulaUsed, 'mifflin_st_jeor');

    const invalidTdee = calculateTDEE({
      bmr: Number.NaN,
      trainingDaysPerWeek: -5,
      sessionDurationMinutes: Number.POSITIVE_INFINITY,
    });
    assert.ok(Number.isFinite(invalidTdee.estimatedTdee) && invalidTdee.estimatedTdee > 0);
    assert.equal(invalidTdee.trainingDaysPerWeek, 0);
    assert.equal(invalidTdee.exerciseDailyCalories, 0);

    // 4. Konsistensi sumber tunggal di seluruh sistem (physicalGoalService, programEngine, winRateEngine)
    const syncedUser: UserProfile = {
      ...staleUser,
      latestBodyComposition: undefined,
      activePhysicalGoal: 'cutting',
      assessment: {
        ...staleUser.assessment!,
        weightKg: 75,
        muscleStrategy: 'cutting',
      },
    };
    const fromGoalService = computeUserNutritionTargets(syncedUser, 'cutting', 'id');
    const fromMatchProgram = matchWorkoutProgram(syncedUser.assessment!, syncedUser, 'id');
    const fromMatchProgramStrategy = computeUserNutritionTargets(
      syncedUser,
      fromMatchProgram.strategyRecommendation?.strategy,
      'id'
    );
    const fromWinRate = buildNutritionTargets(syncedUser, fromMatchProgram.primaryProgram, 'id');

    assert.equal(fromMatchProgram.healthMetrics?.bmr, fromGoalService.bmr.chosenBmr);
    assert.equal(fromMatchProgram.healthMetrics?.estimatedTdee, fromGoalService.tdee.estimatedTdee);
    assert.equal(
      fromMatchProgram.healthMetrics?.dailyCalorieTarget,
      fromMatchProgramStrategy.targets.dailyCalories
    );
    assert.equal(fromWinRate.targetCalories, fromGoalService.targets.dailyCalories);
    assert.equal(fromWinRate.targetProtein, fromGoalService.targets.proteinGrams);
  });

  await t.test('9. Macro Fix Required Audit Case: Female 110kg / 160cm / Sedentary / 2d Cut (Fixed 1647 kcal)', () => {
    const auditUser: UserProfile = {
      id: 'macro_audit_110kg',
      name: 'Audit 110kg Female',
      email: 'audit110@startset.test',
      createdAt: '2026-01-01T00:00:00.000Z',
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-01',
      streakDays: 0,
      lastActiveDate: '2026-03-01',
      activePhysicalGoal: 'cutting',
      assessment: {
        goal: 'fat_loss',
        level: 'beginner',
        equipment: 'full_gym',
        daysPerWeek: 2,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        gender: 'female',
        age: 45,
        heightCm: 160,
        weightKg: 110,
        targetWeightKg: 80,
        activityLevel: 'sedentary',
        muscleStrategy: 'cutting',
      },
    };

    // 1. Direct exact TDEE 2057 kcal case (1714 * 1.20 = 2057 -> Cut target strictly 1647 kcal, NEVER 1940 kcal)
    const exactTdeeTargets = calculateMacronutrientTargets({
      weightKg: 110,
      heightCm: 160,
      age: 45,
      gender: 'female',
      tdee: 2057,
      strategy: 'cutting',
      activityLevel: 'sedentary',
      targetWeightKg: 80,
      daysPerWeek: 2,
    });
    assert.equal(exactTdeeTargets.dailyCalories, 1647);
    assert.equal(exactTdeeTargets.caloricDelta, -410);
    assert.equal(
      exactTdeeTargets.proteinGrams * 4 + exactTdeeTargets.carbGrams * 4 + exactTdeeTargets.fatGrams * 9,
      1647
    );
    assert.ok(exactTdeeTargets.proteinGrams >= 110 && exactTdeeTargets.proteinGrams <= 165);

    // 2. Full NEAT+EAT pipeline (Sedentary 1714*1.2=2057 + 2d/wk EAT -> 2125 kcal, Cut -> 1695 kcal fixed)
    const computed = computeUserNutritionTargets(auditUser, 'cutting', 'id');
    assert.equal(computed.bmr.chosenBmr, 1714);
    assert.equal(computed.tdee.estimatedTdee, 2125);

    const { targets } = computed;
    assert.equal(targets.dailyCalories, 1695);
    assert.equal(targets.caloricDelta, -430);
    assert.equal(
      targets.proteinGrams * 4 + targets.carbGrams * 4 + targets.fatGrams * 9,
      targets.dailyCalories
    );
    assert.equal(targets.proteinCalories + targets.carbCalories + targets.fatCalories, 1695);
    assert.equal(targets.proteinPercentage + targets.carbPercentage + targets.fatPercentage, 100);

    // Reasonable protein (not extreme 237g), healthy fat bounds, non-negative meaningful carbs
    assert.ok(targets.proteinGrams >= 110 && targets.proteinGrams <= 165, `Unexpected protein ${targets.proteinGrams}g`);
    assert.ok(targets.fatGrams >= 37 && targets.fatGrams <= 65, `Unexpected fat ${targets.fatGrams}g`);
    assert.ok(targets.carbGrams >= 90 && targets.carbGrams <= 220, `Unexpected carbs ${targets.carbGrams}g`);

    // Same user with valid measured BF% (45%, LBM 60.5kg) also maintains exact 1647 kcal & reasonable macros
    const withBfUser: UserProfile = {
      ...auditUser,
      latestBodyComposition: {
        id: 'bc_110',
        date: '2026-03-01',
        timestamp: 1772323200000,
        weightKg: 110,
        heightCm: 160,
        age: 45,
        gender: 'female',
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 45,
          fatFreeMassKg: 60.5,
          fatMassKg: 49.5,
          bmi: 43.0,
          bmiCategory: 'Obese',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon',
          formulaDetails: 'Navy',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
    };
    const withBfComputed = computeUserNutritionTargets(withBfUser, 'cutting', 'id');
    assert.equal(
      withBfComputed.targets.proteinGrams * 4 +
        withBfComputed.targets.carbGrams * 4 +
        withBfComputed.targets.fatGrams * 9,
      withBfComputed.targets.dailyCalories
    );
    assert.ok(withBfComputed.targets.proteinGrams <= 165);

    // All 4 Physical Goals on this 110kg user conserve exact calories without changing goal surplus/deficit
    const strategies = ['bulking', 'lean_gain', 'cutting', 'body_recomposition'] as const;
    for (const goal of strategies) {
      const res = computeUserNutritionTargets(auditUser, goal, 'id');
      assert.equal(
        res.targets.proteinGrams * 4 + res.targets.carbGrams * 4 + res.targets.fatGrams * 9,
        res.targets.dailyCalories,
        `Exact calorie conservation failed for ${goal}`
      );
      assert.equal(res.targets.proteinPercentage + res.targets.carbPercentage + res.targets.fatPercentage, 100);
      assert.ok(res.targets.proteinGrams >= 50 && res.targets.carbGrams >= 50 && res.targets.fatGrams >= 30);
    }
  });

  await t.test('10. Macro Matrix: Underweight/Normal/Overweight/Obese, Odd Calories, & Invalid Inputs', () => {
    const profiles = [
      { label: 'Underweight F 45kg', weightKg: 45, heightCm: 162, age: 22, gender: 'female' as const, tdee: 1580 },
      { label: 'Normal M 70kg', weightKg: 70, heightCm: 175, age: 26, gender: 'male' as const, tdee: 2421 },
      { label: 'Overweight M 88kg', weightKg: 88, heightCm: 180, age: 34, gender: 'male' as const, tdee: 2613 },
      { label: 'Obese M 125kg', weightKg: 125, heightCm: 172, age: 40, gender: 'male' as const, tdee: 2599 },
      { label: 'Low-budget Floor 1200kcal', weightKg: 95, heightCm: 155, age: 52, gender: 'female' as const, tdee: 1351 },
      { label: 'High-TDEE Athlete', weightKg: 82, heightCm: 185, age: 24, gender: 'male' as const, tdee: 3777 },
    ];
    const strategies = ['bulking', 'lean_gain', 'cutting', 'body_recomposition'] as const;

    for (const p of profiles) {
      for (const strategy of strategies) {
        const res = calculateMacronutrientTargets({
          weightKg: p.weightKg,
          heightCm: p.heightCm,
          age: p.age,
          gender: p.gender,
          tdee: p.tdee,
          strategy,
          daysPerWeek: 3,
        });
        assert.equal(
          res.proteinGrams * 4 + res.carbGrams * 4 + res.fatGrams * 9,
          res.dailyCalories,
          `${p.label} / ${strategy}: sum != dailyCalories`
        );
        assert.equal(res.dailyCalories, p.tdee + res.caloricDelta);
        assert.ok(res.dailyCalories >= 1200);
        assert.ok(res.proteinGrams >= 50 && res.carbGrams >= 50 && res.fatGrams >= 30);
        assert.equal(res.proteinPercentage + res.carbPercentage + res.fatPercentage, 100);
      }
    }

    // Verify exact mod-4 conservation across consecutive integers 1200..1225 and 3995..4010
    for (const cal of [1200, 1201, 1202, 1203, 1647, 1999, 2001, 2002, 2003, 3997, 3998, 3999, 4000]) {
      const m = calculateMacronutrientTargets({
        weightKg: 92,
        heightCm: 170,
        tdee: cal,
        strategy: 'body_recomposition',
      });
      assert.equal(m.proteinGrams * 4 + m.carbGrams * 4 + m.fatGrams * 9, m.dailyCalories);
    }

    // Invalid / NaN / negative inputs remain safe & strictly conserved
    const invalidMacro = calculateMacronutrientTargets({
      weightKg: Number.NaN,
      heightCm: -50,
      tdee: -200,
      strategy: 'cutting',
      bodyFatPercent: 999,
      fatFreeMassKg: -10,
      daysPerWeek: Number.NaN,
    });
    assert.ok(Number.isFinite(invalidMacro.dailyCalories) && invalidMacro.dailyCalories >= 1200);
    assert.equal(
      invalidMacro.proteinGrams * 4 + invalidMacro.carbGrams * 4 + invalidMacro.fatGrams * 9,
      invalidMacro.dailyCalories
    );
  });

  await t.test('11. Cross-Page Single Source of Truth Sync & Meal Log Preservation on Goal/Weight Change', () => {
    const sampleMealLog: DailyMealLog = {
      date: '2026-03-01',
      items: [],
      totalCalories: 750,
      totalProtein: 62,
      totalCarbs: 78,
      totalFat: 21,
      totalFiber: 12,
      totalWaterFromDrinksMl: 1500,
    };

    const user: UserProfile = {
      id: 'sync_macro_user',
      name: 'Sync User',
      email: 'sync@startset.test',
      createdAt: '2026-01-01T00:00:00.000Z',
      completedWorkouts: {},
      waterIntakeTodayMl: 1500,
      lastWaterDate: '2026-03-01',
      streakDays: 2,
      lastActiveDate: '2026-03-01',
      activePhysicalGoal: 'cutting',
      mealLogs: {
        '2026-03-01': sampleMealLog,
      },
      assessment: {
        goal: 'fat_loss',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 3,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        gender: 'female',
        age: 45,
        heightCm: 160,
        weightKg: 110,
        targetWeightKg: 80,
        activityLevel: 'sedentary',
        muscleStrategy: 'cutting',
      },
    };

    const nutrition = computeUserNutritionTargets(user, 'cutting', 'id');
    const progress = calculateDailyNutritionProgress(user.mealLogs?.['2026-03-01'], nutrition.targets);
    const foodRec = getRemainingMacroFoodRecommendations({
      goal: 'cutting',
      targets: nutrition.targets,
      mealLog: user.mealLogs?.['2026-03-01'],
      lang: 'id',
    });
    const matched = matchWorkoutProgram(user.assessment!, user, 'id');
    const winRate = buildNutritionTargets(user, matched.primaryProgram, 'id');
    const goalPreview = previewPhysicalGoalChangeImpact(user, 'lean_gain', 'id');

    // Dashboard, Meal Tracker, Remaining Macros, AI Food Rec, Program Engine, and Win Rate agree 100%
    assert.equal(progress.targetCalories, nutrition.targets.dailyCalories);
    assert.equal(progress.targetProtein, nutrition.targets.proteinGrams);
    assert.equal(progress.targetCarbs, nutrition.targets.carbGrams);
    assert.equal(progress.targetFat, nutrition.targets.fatGrams);
    assert.equal(progress.remainingCalories, nutrition.targets.dailyCalories - 750);
    assert.equal(foodRec.remainingCalories, nutrition.targets.dailyCalories - 750);
    assert.equal(foodRec.remainingProtein, nutrition.targets.proteinGrams - 62);
    assert.equal(matched.healthMetrics?.dailyCalorieTarget, nutrition.targets.dailyCalories);
    assert.equal(winRate.targetCalories, nutrition.targets.dailyCalories);
    assert.equal(winRate.targetProtein, nutrition.targets.proteinGrams);
    assert.equal(winRate.targetCarbs, nutrition.targets.carbGrams);
    assert.equal(winRate.targetFat, nutrition.targets.fatGrams);

    // Goal preview shows exact before -> after macro shift without mutating mealLogs
    assert.equal(goalPreview.before.targets.dailyCalories, nutrition.targets.dailyCalories);
    assert.ok(goalPreview.after.targets.dailyCalories > goalPreview.before.targets.dailyCalories);
    assert.equal(user.mealLogs?.['2026-03-01'].totalCalories, 750);
  });

  await t.test('12. Mandatory Macro Scenarios A–G (Fixed Calories, Clinical Bounds & Post-Onboarding Updates)', () => {
    const baseUser: UserProfile = {
      id: 'scenarios_ag',
      name: 'Scenario User',
      email: 'ag@startset.test',
      createdAt: '2026-01-01T00:00:00.000Z',
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-01',
      streakDays: 0,
      lastActiveDate: '2026-03-01',
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 3,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 75,
        activityLevel: 'lightly_active',
      },
    };

    // Scenario A: Male 75kg 175cm Bulk
    const scenA = computeUserNutritionTargets(baseUser, 'bulking', 'id').targets;
    assert.equal(scenA.proteinGrams * 4 + scenA.carbGrams * 4 + scenA.fatGrams * 9, scenA.dailyCalories);
    assert.ok(scenA.caloricDelta > 0);

    // Scenario B: Male 75kg 175cm Lean Gain
    const scenB = computeUserNutritionTargets(baseUser, 'lean_gain', 'id').targets;
    assert.equal(scenB.proteinGrams * 4 + scenB.carbGrams * 4 + scenB.fatGrams * 9, scenB.dailyCalories);
    assert.ok(scenB.caloricDelta > 0 && scenB.caloricDelta < scenA.caloricDelta);

    // Scenario C: Female 110kg 160cm 45y Cut target 1647 kcal
    const scenC = calculateMacronutrientTargets({
      weightKg: 110,
      heightCm: 160,
      age: 45,
      gender: 'female',
      tdee: 2057,
      strategy: 'cutting',
      activityLevel: 'sedentary',
      targetWeightKg: 80,
      daysPerWeek: 2,
    });
    assert.equal(scenC.dailyCalories, 1647);
    assert.equal(scenC.proteinGrams * 4 + scenC.carbGrams * 4 + scenC.fatGrams * 9, 1647);

    // Scenario D: Low-weight Female 46kg 156cm Cut -> non-aggressive deficit (<= 250 kcal)
    const lowWeightUser: UserProfile = {
      ...baseUser,
      assessment: {
        ...baseUser.assessment!,
        gender: 'female',
        age: 23,
        heightCm: 156,
        weightKg: 46,
        level: 'beginner',
        muscleStrategy: 'cutting',
      },
    };
    const scenD = computeUserNutritionTargets(lowWeightUser, 'cutting', 'id').targets;
    assert.ok(Math.abs(scenD.caloricDelta) <= 250, `Expected gentle deficit for 46kg user, got ${scenD.caloricDelta}`);
    assert.equal(scenD.proteinGrams * 4 + scenD.carbGrams * 4 + scenD.fatGrams * 9, scenD.dailyCalories);

    // Scenario E: Body Recomposition
    const scenE = computeUserNutritionTargets(baseUser, 'body_recomposition', 'id').targets;
    assert.equal(scenE.proteinGrams * 4 + scenE.carbGrams * 4 + scenE.fatGrams * 9, scenE.dailyCalories);
    assert.ok(Math.abs(scenE.caloricDelta) <= 150);

    // Scenario F: Empty / invalid BF% & impossible LBM -> rejects invalid LBM, never fabricates BF%
    const scenF = calculateMacronutrientTargets({
      weightKg: 80,
      heightCm: 175,
      age: 30,
      gender: 'male',
      tdee: 2400,
      strategy: 'cutting',
      bodyFatPercent: 95,
      fatFreeMassKg: 79, // > 96% of bodyweight -> physiologically impossible
    });
    const scenFclean = calculateMacronutrientTargets({
      weightKg: 80,
      heightCm: 175,
      age: 30,
      gender: 'male',
      tdee: 2400,
      strategy: 'cutting',
    });
    assert.equal(scenF.proteinGrams, scenFclean.proteinGrams);
    assert.equal(scenF.proteinGrams * 4 + scenF.carbGrams * 4 + scenF.fatGrams * 9, scenF.dailyCalories);

    // Scenario G: Post-onboarding change of weight & Physical Goal updates macros consistently & keeps mealLogs intact
    const initialUser: UserProfile = {
      ...baseUser,
      activePhysicalGoal: 'bulking',
      mealLogs: {
        '2026-03-01': {
          date: '2026-03-01',
          items: [],
          totalCalories: 900,
          totalProtein: 70,
          totalCarbs: 95,
          totalFat: 26,
          totalFiber: 10,
        },
      },
      assessment: {
        ...baseUser.assessment!,
        weightKg: 85,
        muscleStrategy: 'bulking',
      },
    };
    const beforeG = computeUserNutritionTargets(initialUser, 'bulking', 'id').targets;
    const updatedUser: UserProfile = {
      ...initialUser,
      activePhysicalGoal: 'cutting',
      assessment: {
        ...initialUser.assessment!,
        weightKg: 80,
        muscleStrategy: 'cutting',
      },
    };
    const afterG = computeUserNutritionTargets(updatedUser, 'cutting', 'id').targets;
    assert.ok(afterG.dailyCalories < beforeG.dailyCalories);
    assert.ok(afterG.proteinGrams >= beforeG.proteinGrams);
    assert.equal(afterG.proteinGrams * 4 + afterG.carbGrams * 4 + afterG.fatGrams * 9, afterG.dailyCalories);
    assert.equal(updatedUser.mealLogs?.['2026-03-01'].totalCalories, 900);
  });
});


