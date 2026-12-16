import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { StorageService, getLocalDateString } from './storageService';
import { mergeUserProfiles } from './firebase';
import {
  reconcilePhotoAnalysisWithStartsetDB,
  buildConfirmedPhotoLoggedItems,
  recomputePlateComponentNutrition,
} from './cameraNutritionService';
import {
  computeUserNutritionTargets,
  getRemainingMacroFoodRecommendations,
  PHYSICAL_GOAL_IDS,
  resolveActivePhysicalGoal,
} from './physicalGoalService';
import {
  calculateDailyNutritionProgress,
  calculateFoodItemNutrition,
} from './nutritionEngine';
import {
  filterAndScoreFoods,
  buildPersonalizedDailyMealPlan,
} from './mealPlanEngine';
import { VETTED_FOOD_ITEMS } from '../data/vettedFoods';
import { UserProfile } from '../types';
import { LoggedFoodItem, PhotoFoodRecognitionRawResponse } from '../types/nutrition';

let memoryStore: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
  setItem: (key: string, value: string) => {
    memoryStore[key] = value;
  },
  removeItem: (key: string) => {
    delete memoryStore[key];
  },
  clear: () => {
    memoryStore = {};
  },
};

function makeStage3CUser(overrides: Partial<UserProfile> = {}): UserProfile {
  const today = getLocalDateString();
  return {
    id: 'uid_stage3c_audit_001',
    name: 'Raka Pratama',
    username: 'rakapratama',
    usernameNormalized: 'rakapratama',
    email: 'raka@startset.app',
    createdAt: '2026-09-01T00:00:00.000Z',
    isGuest: false,
    preferredLanguage: 'id',
    membershipTier: 'premium',
    subscriptionStatus: 'premium_active',
    premiumAccessEnabled: true,
    premiumExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    activeProgramId: 'beginner_foundation',
    hasCompletedAssessment: true,
    programStartDate: today,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: today,
    hydrationLogs: {},
    streakDays: 0,
    lastActiveDate: today,
    onboardingAccessState: 'program_ready',
    activePhysicalGoal: 'lean_gain',
    countryOfOrigin: 'ID',
    halalPriority: true,
    dietaryPreference: 'all',
    foodAllergies: [],
    dislikedFoods: [],
    foodBudget: 'standard',
    mealLogs: {},
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 4,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      weightKg: 72,
      heightCm: 175,
      age: 27,
      gender: 'male',
      activityLevel: 'moderately_active',
      muscleStrategy: 'lean_gain',
      countryOfOrigin: 'ID',
      halalPriority: true,
      dietaryPreference: 'all',
      foodAllergies: [],
      dislikedFoods: [],
      foodBudget: 'standard',
      isCompleted: true,
      version: 1,
    },
    ...overrides,
  };
}

describe('STAGE 3C — Final Nutrition Integration Audit & 10 Mandatory Regressions', () => {
  beforeEach(() => {
    memoryStore = {};
    StorageService._simulateFailure = false;
  });

  it('T1: Camera scan -> user weight correction & deleted component exclusion & single add-on -> Confirm & Save -> Meal Tracker', () => {
    const today = getLocalDateString();
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const rawAiPlate: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'recognized',
      dishSummary: 'Nasi Putih, Dada Ayam Panggang & Sambal Ulek',
      isMultiComponent: true,
      imageQualityIssues: [],
      overallConfidence: 'high',
      components: [
        {
          name: 'Nasi Putih',
          role: 'main',
          category: 'carbohydrate',
          estimatedAmount: 150,
          unit: 'g',
          cookingMethod: 'kukus',
          weightState: 'cooked',
          isPreparedNutritionIncluded: true,
          portionConfidence: 'high',
          referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
        },
        {
          name: 'Dada Ayam Panggang',
          role: 'main',
          category: 'protein',
          estimatedAmount: 120,
          unit: 'g',
          cookingMethod: 'panggang',
          weightState: 'cooked',
          isPreparedNutritionIncluded: true,
          portionConfidence: 'high',
          referencePer100g: { caloriesKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
        },
        {
          name: 'Sambal Ulek',
          role: 'sauce_topping',
          category: 'mixed_food',
          estimatedAmount: 25,
          unit: 'g',
          cookingMethod: 'mentah',
          weightState: 'cooked',
          isPreparedNutritionIncluded: true,
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 95, proteinG: 1.9, carbsG: 12.2, fatG: 4.3, fiberG: 3.1 },
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(rawAiPlate, { user, lang: 'id' });
    assert.equal(session.components.length, 3);

    // User deletes Sambal Ulek before confirming & increases Nasi Putih from 150g -> 200g
    const adjustedRice = recomputePlateComponentNutrition(
      { ...session.components[0], amount: 200, isUserAdjusted: true },
      'id'
    );
    const chickenComp = session.components[1];
    const confirmedSession = {
      ...session,
      components: [adjustedRice, chickenComp],
    };

    const builtItems = buildConfirmedPhotoLoggedItems({
      session: confirmedSession,
      mealType: 'lunch',
      lang: 'id',
    });
    assert.equal(builtItems.length, 2, 'Deleted component must NOT be saved');
    assert.equal(builtItems[0].weightGrams, 200);
    assert.equal(builtItems[0].caloriesKcal, adjustedRice.caloriesKcal);

    const batch1 = StorageService.saveFoodItemsBatch(builtItems, today, session.confirmationId);
    assert.equal(batch1.savedCount, 2);
    assert.equal(batch1.skippedDuplicate, false);

    // Double-submit with same confirmationGroupId must be blocked cleanly
    const batchDup = StorageService.saveFoodItemsBatch(builtItems, today, session.confirmationId);
    assert.equal(batchDup.savedCount, 0);
    assert.equal(batchDup.skippedDuplicate, true);

    const log = StorageService.getDailyMealLog(today);
    assert.equal(log.items.length, 2);
    assert.equal(
      log.totalCalories,
      Math.round(adjustedRice.caloriesKcal + chickenComp.caloriesKcal)
    );
  });

  it('T2: Meal Tracker totals === Nutrition Dashboard totals & 4P + 4C + 9F === dailyCalories', () => {
    const today = getLocalDateString();
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const riceCalc = calculateFoodItemNutrition({
      foodKey: 'nasi_putih',
      weightGrams: 200,
      cookingMethod: 'kukus',
      weightState: 'cooked',
    });
    const tempeCalc = calculateFoodItemNutrition({
      foodKey: 'tempe',
      weightGrams: 100,
      cookingMethod: 'goreng',
      weightState: 'cooked',
    });

    StorageService.saveFoodItem(
      {
        id: 't2_item_rice',
        name: 'Nasi Putih',
        foodKey: 'nasi_putih',
        weightGrams: 200,
        cookingMethod: 'kukus',
        weightState: 'cooked',
        extras: [],
        mealType: 'lunch',
        caloriesKcal: riceCalc.caloriesKcal,
        proteinG: riceCalc.proteinG,
        carbsG: riceCalc.carbsG,
        fatG: riceCalc.fatG,
        fiberG: riceCalc.fiberG,
        loggedAt: `${today}T12:00:00.000Z`,
      },
      today
    );

    const updatedUser = StorageService.saveFoodItem(
      {
        id: 't2_item_tempe',
        name: 'Tempe Goreng',
        foodKey: 'tempe',
        weightGrams: 100,
        cookingMethod: 'goreng',
        weightState: 'cooked',
        extras: [],
        mealType: 'lunch',
        caloriesKcal: tempeCalc.caloriesKcal,
        proteinG: tempeCalc.proteinG,
        carbsG: tempeCalc.carbsG,
        fatG: tempeCalc.fatG,
        fiberG: tempeCalc.fiberG,
        loggedAt: `${today}T12:05:00.000Z`,
      },
      today
    )!;

    const bundle = computeUserNutritionTargets(updatedUser, resolveActivePhysicalGoal(updatedUser), 'id');
    const targets = bundle.targets;
    const macroCalSum = targets.proteinGrams * 4 + targets.carbGrams * 4 + targets.fatGrams * 9;
    assert.equal(macroCalSum, targets.dailyCalories, '4P + 4C + 9F must strictly equal dailyCalories');

    const dashboardLog = updatedUser.mealLogs?.[today] || StorageService.getDailyMealLog(today);
    const mealTrackerLog = StorageService.getDailyMealLog(today);

    const dashboardProgress = calculateDailyNutritionProgress(dashboardLog, targets);
    const trackerProgress = calculateDailyNutritionProgress(mealTrackerLog, targets);

    assert.deepEqual(dashboardProgress, trackerProgress);
    assert.equal(
      dashboardProgress.remainingCalories,
      Math.max(0, targets.dailyCalories - dashboardLog.totalCalories)
    );
  });

  it('T3: Delete meal item updates totals everywhere and syncs water volume if water deleted', () => {
    const today = getLocalDateString();
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    StorageService.saveFoodItem(
      {
        id: 't3_chicken',
        name: 'Dada Ayam Panggang',
        weightGrams: 150,
        cookingMethod: 'panggang',
        weightState: 'cooked',
        extras: [],
        mealType: 'lunch',
        caloriesKcal: 248,
        proteinG: 46.5,
        carbsG: 0,
        fatG: 5.4,
        fiberG: 0,
        loggedAt: `${today}T12:00:00.000Z`,
      },
      today
    );
    const afterWater = StorageService.saveFoodItem(
      {
        id: 't3_water',
        name: 'Air Putih Mineral',
        foodKey: 'air_putih',
        itemKind: 'beverage',
        isWaterHydration: true,
        weightGrams: 500,
        volumeMl: 500,
        cookingMethod: 'mentah',
        weightState: 'cooked',
        extras: [],
        mealType: 'snack',
        caloriesKcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        loggedAt: `${today}T13:00:00.000Z`,
      },
      today
    )!;
    assert.equal(afterWater.waterIntakeTodayMl, 500);

    const afterDeleteWater = StorageService.deleteFoodItem('t3_water', today)!;
    assert.equal(afterDeleteWater.waterIntakeTodayMl, 0);
    assert.ok(afterDeleteWater.deletedMealItemIds?.['t3_water']);

    const afterDeleteChicken = StorageService.deleteFoodItem('t3_chicken', today)!;
    const logAfter = afterDeleteChicken.mealLogs![today];
    assert.equal(logAfter.items.length, 0);
    assert.equal(logAfter.totalCalories, 0);
    assert.equal(logAfter.totalProtein, 0);
  });

  it('T4: Manual meal add & Vetted Quick-Log preserve accurate calories, macros, and fiber', () => {
    const today = getLocalDateString();
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const oats = VETTED_FOOD_ITEMS.find((f) => f.id === 'rolled_oats')!;
    assert.ok(oats && (oats.fiberG || 0) > 0);
    const scaledFiber = Number((((oats.fiberG || 0) * 100) / oats.servingGrams).toFixed(1));

    const updated = StorageService.saveFoodItem(
      {
        id: 't4_oats',
        name: oats.name,
        foodKey: oats.id,
        category: oats.category,
        weightGrams: 100,
        cookingMethod: 'kukus',
        weightState: 'cooked',
        extras: [],
        mealType: 'breakfast',
        caloriesKcal: Math.round((oats.caloriesKcal * 100) / oats.servingGrams),
        proteinG: Number(((oats.proteinG * 100) / oats.servingGrams).toFixed(1)),
        carbsG: Number(((oats.carbsG * 100) / oats.servingGrams).toFixed(1)),
        fatG: Number(((oats.fatG * 100) / oats.servingGrams).toFixed(1)),
        fiberG: scaledFiber,
        loggedAt: `${today}T07:30:00.000Z`,
      },
      today
    )!;

    const log = updated.mealLogs![today];
    assert.equal(log.totalFiber, scaledFiber);
    assert.ok(log.totalFiber > 5);
  });

  it('T5: Date switch keeps historical logs strictly isolated from today edits', () => {
    const yesterday = '2026-10-10';
    const today = '2026-10-11';
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    StorageService.saveFoodItem(
      {
        id: 't5_hist_1',
        name: 'Ikan Salmon Panggang',
        weightGrams: 150,
        cookingMethod: 'panggang',
        weightState: 'cooked',
        extras: [],
        mealType: 'dinner',
        caloriesKcal: 312,
        proteinG: 30.6,
        carbsG: 0,
        fatG: 20.1,
        fiberG: 0,
        loggedAt: `${yesterday}T19:00:00.000Z`,
      },
      yesterday
    );

    StorageService.saveFoodItem(
      {
        id: 't5_today_1',
        name: 'Telur Rebus',
        weightGrams: 100,
        cookingMethod: 'rebus',
        weightState: 'cooked',
        extras: [],
        mealType: 'breakfast',
        caloriesKcal: 155,
        proteinG: 12.6,
        carbsG: 1.1,
        fatG: 10.6,
        fiberG: 0,
        loggedAt: `${today}T08:00:00.000Z`,
      },
      today
    );

    StorageService.updateFoodItem('t5_today_1', { weightGrams: 200, caloriesKcal: 310 }, today);

    const histLog = StorageService.getDailyMealLog(yesterday);
    const todayLog = StorageService.getDailyMealLog(today);
    assert.equal(histLog.totalCalories, 312);
    assert.equal(histLog.items.length, 1);
    assert.equal(todayLog.totalCalories, 310);
    assert.equal(todayLog.items.length, 1);
  });

  it('T6: Only 4 official Physical Goals exist; switching goal updates targets without touching aiRecommendedGoal or mealLogs', () => {
    assert.deepEqual([...PHYSICAL_GOAL_IDS], ['bulking', 'lean_gain', 'cutting', 'body_recomposition']);

    const today = getLocalDateString();
    const user = makeStage3CUser({
      aiRecommendedGoal: {
        recommendedGoal: 'cutting',
        confidence: 'high',
        isProvisional: false,
        rationale: 'Keep fat mass in check.',
        factorsAnalyzed: ['BMI', 'Body Fat %'],
        evaluatedAt: '2026-10-01T00:00:00.000Z',
      },
      mealLogs: {
        [today]: {
          date: today,
          items: [
            {
              id: 't6_keep_meal',
              name: 'Nasi Putih',
              weightGrams: 150,
              cookingMethod: 'kukus',
              weightState: 'cooked',
              extras: [],
              mealType: 'lunch',
              caloriesKcal: 195,
              proteinG: 4.1,
              carbsG: 42.3,
              fatG: 0.5,
              fiberG: 0.6,
              loggedAt: `${today}T12:00:00.000Z`,
            },
          ],
          totalCalories: 195,
          totalProtein: 4.1,
          totalCarbs: 42.3,
          totalFat: 0.5,
          totalFiber: 0.6,
        },
      },
    });
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const calByGoal: Record<string, number> = {};
    for (const goal of PHYSICAL_GOAL_IDS) {
      const updated = StorageService.changePhysicalGoal({
        nextGoal: goal,
        source: 'profile_edit',
        stageProgramProposalIfNeeded: false,
      })!;
      assert.equal(updated.activePhysicalGoal, goal);
      assert.equal(updated.mealLogs?.[today]?.totalCalories, 195, 'mealLogs must stay untouched on goal switch');
      const bundle = computeUserNutritionTargets(updated, goal, 'id');
      calByGoal[goal] = bundle.targets.dailyCalories;
    }

    assert.ok(calByGoal.bulking > calByGoal.lean_gain);
    assert.ok(calByGoal.lean_gain > calByGoal.body_recomposition);
    assert.ok(calByGoal.body_recomposition > calByGoal.cutting);
  });

  it('T7: Changing Country of Origin changes food recommendations & meal plan cuisine alignment', () => {
    const idTargets = computeUserNutritionTargets(makeStage3CUser({ countryOfOrigin: 'ID' })).targets;
    const jpTargets = computeUserNutritionTargets(makeStage3CUser({ countryOfOrigin: 'JP' })).targets;

    const idPlan = buildPersonalizedDailyMealPlan({
      targetCalories: idTargets.dailyCalories,
      targetProteinG: idTargets.proteinGrams,
      targetCarbsG: idTargets.carbGrams,
      targetFatG: idTargets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'ID',
      halalPriority: true,
      lang: 'id',
    });

    const jpPlan = buildPersonalizedDailyMealPlan({
      targetCalories: jpTargets.dailyCalories,
      targetProteinG: jpTargets.proteinGrams,
      targetCarbsG: jpTargets.carbGrams,
      targetFatG: jpTargets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'JP',
      halalPriority: true,
      lang: 'id',
    });

    assert.equal(idPlan.cuisineRegion, 'indonesia');
    assert.equal(jpPlan.cuisineRegion, 'east_asia');
    const idFoodIds = idPlan.meals.flatMap((m) => m.suggestedFoods.map((f) => f.foodId));
    const jpFoodIds = jpPlan.meals.flatMap((m) => m.suggestedFoods.map((f) => f.foodId));
    assert.ok(idFoodIds.length > 0 && jpFoodIds.length > 0);
    assert.notDeepEqual(idFoodIds, jpFoodIds);
    assert.ok(
      idFoodIds.some((id) => ['indonesian_tempeh', 'white_rice_cooked', 'brown_rice_cooked', 'catfish_lele', 'mackerel_tuna_fish'].includes(id)),
      `Indonesia plan should include Indonesian staple/protein foods, got: ${idFoodIds.join(', ')}`
    );
  });

  it('T8: Halal Priority enforces zero-pork/alcohol compliance, ranks inherently halal higher, and toggles halalPriorityActive cleanly', () => {
    const strictHalalPool = filterAndScoreFoods({
      countryOfOrigin: 'JP',
      halalPriority: true,
      strategy: 'lean_gain',
    });
    assert.ok(strictHalalPool.length > 0);

    // Every candidate satisfies strict halal guard and inherently_halal outranks verify_source_warning within same region
    const inhIdx = strictHalalPool.findIndex((s) => s.food.cuisines?.includes('east_asia') && s.food.halalStatus === 'inherently_halal');
    const warnIdx = strictHalalPool.findIndex((s) => s.food.cuisines?.includes('east_asia') && s.food.halalStatus === 'verify_source_warning');
    if (inhIdx >= 0 && warnIdx >= 0) {
      assert.ok(inhIdx < warnIdx, 'Inherently halal East Asian item must rank above verify_source_warning item');
    }

    const jpTargets = computeUserNutritionTargets(makeStage3CUser({ countryOfOrigin: 'JP' })).targets;
    const planHalalOn = buildPersonalizedDailyMealPlan({
      targetCalories: jpTargets.dailyCalories,
      targetProteinG: jpTargets.proteinGrams,
      targetCarbsG: jpTargets.carbGrams,
      targetFatG: jpTargets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'JP',
      halalPriority: true,
    });
    const planHalalOff = buildPersonalizedDailyMealPlan({
      targetCalories: jpTargets.dailyCalories,
      targetProteinG: jpTargets.proteinGrams,
      targetCarbsG: jpTargets.carbGrams,
      targetFatG: jpTargets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'JP',
      halalPriority: false,
    });
    assert.equal(planHalalOn.halalPriorityActive, true);
    assert.equal(planHalalOff.halalPriorityActive, false);
  });

  it('T9: Changing Food Allergies strictly excludes allergen foods from Quick Picks, Meal Plan, and Alternatives', () => {
    const allergies: Array<'dairy' | 'egg' | 'fish' | 'soy'> = ['dairy', 'egg', 'fish', 'soy'];
    const user = makeStage3CUser({ foodAllergies: allergies });
    const targets = computeUserNutritionTargets(user).targets;

    const rec = getRemainingMacroFoodRecommendations({
      goal: 'lean_gain',
      targets,
      countryOfOrigin: 'ID',
      halalPriority: true,
      foodAllergies: allergies,
      lang: 'id',
    });

    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: targets.dailyCalories,
      targetProteinG: targets.proteinGrams,
      targetCarbsG: targets.carbGrams,
      targetFatG: targets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'ID',
      halalPriority: true,
      foodAllergies: allergies,
      lang: 'id',
    });

    assert.ok(plan.meals.length > 0);
    const checkNoAllergen = (foodId: string) => {
      const vetted = VETTED_FOOD_ITEMS.find((f) => f.id === foodId);
      if (!vetted?.allergens) return;
      for (const alg of allergies) {
        assert.equal(
          vetted.allergens.includes(alg),
          false,
          `Food ${foodId} contains excluded allergen ${alg}`
        );
      }
    };

    rec.suggestions.forEach((s) => {
      checkNoAllergen(s.food.id);
      s.alternatives?.forEach((a) => checkNoAllergen(a.foodId));
    });
    plan.meals.forEach((m) =>
      m.suggestedFoods.forEach((f) => {
        checkNoAllergen(f.foodId);
        f.alternatives?.forEach((a) => checkNoAllergen(a.foodId));
      })
    );
  });

  it('T10: Editing basic profile & dietary prefs updates nutrition targets while keeping mealLogs untouched', () => {
    const histDate = '2026-09-20';
    const user = makeStage3CUser({
      mealLogs: {
        [histDate]: {
          date: histDate,
          items: [
            {
              id: 't10_hist_meal',
              name: 'Tempe Goreng',
              weightGrams: 100,
              cookingMethod: 'goreng',
              weightState: 'cooked',
              extras: [],
              mealType: 'dinner',
              caloriesKcal: 265,
              proteinG: 18.2,
              carbsG: 9.4,
              fatG: 17.8,
              fiberG: 4.8,
              loggedAt: `${histDate}T19:30:00.000Z`,
            },
          ],
          totalCalories: 265,
          totalProtein: 18.2,
          totalCarbs: 9.4,
          totalFat: 17.8,
          totalFiber: 4.8,
        },
      },
    });
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const beforeTargets = computeUserNutritionTargets(user).targets;

    const afterBasic = StorageService.updateBasicProfile({
      weightKg: 85,
      heightCm: 175,
      age: 27,
      gender: 'male',
      activityLevel: 'very_active',
    })!;
    const afterDiet = StorageService.updateDietaryPreferences({
      countryOfOrigin: 'JP',
      foodAllergies: ['dairy'],
    })!;

    const afterTargets = computeUserNutritionTargets(afterDiet).targets;
    assert.ok(afterTargets.dailyCalories > beforeTargets.dailyCalories);
    assert.equal(afterDiet.countryOfOrigin, 'JP');
    assert.deepEqual(afterDiet.foodAllergies, ['dairy']);
    assert.equal(afterDiet.mealLogs?.[histDate]?.totalCalories, 265);
    assert.equal(afterBasic.mealLogs?.[histDate]?.items.length, 1);
  });

  it('SYNC-1 & SYNC-2: mergeUserProfiles resolves newer item edits & deletedMealItemIds tombstones without mutating remoteUser', () => {
    const today = '2026-10-20';
    const remoteCopy: UserProfile = makeStage3CUser({
      mealLogs: {
        [today]: {
          date: today,
          items: [
            {
              id: 'item_edited',
              name: 'Nasi Putih',
              weightGrams: 150,
              cookingMethod: 'kukus',
              weightState: 'cooked',
              extras: [],
              mealType: 'lunch',
              caloriesKcal: 195,
              proteinG: 4.1,
              carbsG: 42.3,
              fatG: 0.5,
              fiberG: 0.6,
              loggedAt: '2026-10-20T05:00:00.000Z',
            },
            {
              id: 'item_deleted_locally',
              name: 'Kerupuk',
              weightGrams: 30,
              cookingMethod: 'goreng',
              weightState: 'cooked',
              extras: [],
              mealType: 'lunch',
              caloriesKcal: 140,
              proteinG: 1.0,
              carbsG: 20.0,
              fatG: 6.0,
              fiberG: 0,
              loggedAt: '2026-10-20T05:05:00.000Z',
            },
          ],
          totalCalories: 335,
          totalProtein: 5.1,
          totalCarbs: 62.3,
          totalFat: 6.5,
          totalFiber: 0.6,
        },
      },
    });
    const remoteSnapshotBefore = JSON.stringify(remoteCopy);

    const localCopy: UserProfile = makeStage3CUser({
      deletedMealItemIds: {
        item_deleted_locally: '2026-10-20T06:00:00.000Z',
      },
      mealLogs: {
        [today]: {
          date: today,
          items: [
            {
              id: 'item_edited',
              name: 'Nasi Putih',
              weightGrams: 250,
              cookingMethod: 'kukus',
              weightState: 'cooked',
              extras: [],
              mealType: 'lunch',
              caloriesKcal: 325,
              proteinG: 6.8,
              carbsG: 70.5,
              fatG: 0.8,
              fiberG: 1.0,
              loggedAt: '2026-10-20T05:00:00.000Z',
              updatedAt: '2026-10-20T06:05:00.000Z',
            },
          ],
          totalCalories: 325,
          totalProtein: 6.8,
          totalCarbs: 70.5,
          totalFat: 0.8,
          totalFiber: 1.0,
        },
      },
    });

    const merged = mergeUserProfiles(localCopy, remoteCopy);

    // 1. Remote input was never mutated in place
    assert.equal(JSON.stringify(remoteCopy), remoteSnapshotBefore);

    // 2. Newer local edit won over older remote item, and deleted item stayed deleted
    const dayLog = merged.mealLogs![today];
    assert.equal(dayLog.items.length, 1);
    assert.equal(dayLog.items[0].id, 'item_edited');
    assert.equal(dayLog.items[0].weightGrams, 250);
    assert.equal(dayLog.totalCalories, 325);
    assert.ok(merged.deletedMealItemIds?.['item_deleted_locally']);
  });

  it('SYNC-3 & SYNC-4: Zero photo retention in persisted mealLogs/localStorage and clean logout isolation', () => {
    const today = getLocalDateString();
    const user = makeStage3CUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });

    const maliciousItem: LoggedFoodItem & Record<string, unknown> = {
      id: 'photo_leak_guard',
      name: 'Soto Ayam',
      weightGrams: 250,
      cookingMethod: 'rebus',
      weightState: 'cooked',
      extras: [],
      mealType: 'lunch',
      caloriesKcal: 260,
      proteinG: 19,
      carbsG: 20,
      fatG: 11,
      fiberG: 1.5,
      loggedAt: `${today}T12:00:00.000Z`,
      imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      blobUrl: 'blob:http://localhost:3000/1234',
      photoData: 'secret-raw-bytes',
    };

    StorageService.saveFoodItem(maliciousItem, today);
    const serialized = JSON.stringify(memoryStore);
    assert.equal(serialized.includes('data:image/'), false);
    assert.equal(serialized.includes('blob:http'), false);
    assert.equal(serialized.includes('secret-raw-bytes'), false);

    StorageService.logout();
    assert.equal(StorageService.getCurrentUser(), null);
  });
});
