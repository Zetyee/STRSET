import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPersonalizedDailyMealPlan,
  filterAndScoreFoods,
  generateSampleMealStructure,
  isFoodStrictlyHalalCompliant,
} from './mealPlanEngine';
import { getFilteredFoodRecommendations } from './nutritionEngine';
import {
  computeUserNutritionTargets,
  getRemainingMacroFoodRecommendations,
} from './physicalGoalService';
import { INTERNATIONAL_COUNTRIES, resolveCuisineRegionForCountry } from '../data/countries';
import { VETTED_FOOD_ITEMS } from '../data/vettedFoods';
import { mergeUserProfiles } from './firebase';
import { UserProfile } from '../types';
import { DailyMealLog } from '../types/nutrition';

function makeTestUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'test-food-user',
    name: 'Test Athlete',
    username: 'test_athlete',
    email: 'test@startset.local',
    createdAt: '2026-01-01T00:00:00.000Z',
    completedWorkouts: {
      '2026-01-02': {
        programId: 'prog_test',
        dayNumber: 1,
        completedExercises: ['ex_pushup'],
        durationMinutes: 45,
        completedDate: '2026-01-02',
      },
    },
    mealLogs: {
      '2026-01-02': {
        date: '2026-01-02',
        items: [
          {
            id: 'logged_hist_1',
            name: 'Nasi & Dada Ayam',
            weightGrams: 400,
            cookingMethod: 'panggang',
            weightState: 'cooked',
            extras: [],
            mealType: 'lunch',
            caloriesKcal: 1500,
            proteinG: 110,
            carbsG: 170,
            fatG: 45,
            fiberG: 20,
            loggedAt: '2026-01-02T12:00:00.000Z',
          },
        ],
        totalCalories: 1500,
        totalProtein: 110,
        totalCarbs: 170,
        totalFat: 45,
        totalFiber: 20,
      },
    },
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-01-02',
    streakDays: 1,
    lastActiveDate: '2026-01-02',
    activePhysicalGoal: 'lean_gain',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
      gender: 'male',
      age: 26,
      heightCm: 175,
      weightKg: 72,
      targetWeightKg: 76,
      activityLevel: 'moderately_active',
      muscleStrategy: 'lean_gain',
    },
    ...overrides,
  };
}

describe('STARTSET Personalized Halal Food Recommendation & Daily Meal Plan Audit', () => {
  it('0. International country dataset & halal food database baseline validation', () => {
    assert.ok(INTERNATIONAL_COUNTRIES.length >= 130);
    assert.ok(VETTED_FOOD_ITEMS.length >= 28);
    assert.equal(resolveCuisineRegionForCountry('ID'), 'indonesia');
    assert.equal(resolveCuisineRegionForCountry('JP'), 'east_asia');
    assert.equal(resolveCuisineRegionForCountry('SA'), 'middle_east');
    assert.equal(resolveCuisineRegionForCountry('IN'), 'south_asia');
    assert.equal(resolveCuisineRegionForCountry('US'), 'americas');
    assert.equal(resolveCuisineRegionForCountry('GB'), 'europe_med');
    assert.equal(resolveCuisineRegionForCountry(''), 'international');

    // Verify all catalog items pass strict zero-pork / zero-alcohol / zero-fabricated macros check
    for (const item of VETTED_FOOD_ITEMS) {
      assert.ok(isFoodStrictlyHalalCompliant(item), `Item failed halal gate: ${item.id}`);
      const expectedKcal = item.proteinG * 4 + item.carbsG * 4 + item.fatG * 9;
      assert.ok(
        Math.abs(item.caloriesKcal - expectedKcal) <= 15,
        `Macro-calorie mismatch on ${item.id}: kcal=${item.caloriesKcal}, expected=${expectedKcal}`
      );
      assert.ok(item.nutritionSource === 'TKPI' || item.nutritionSource === 'USDA' || item.nutritionSource === 'Kemenkes');
    }
  });

  it('1. Country of Origin = Indonesia (ID) prioritizes Indonesian halal foods', () => {
    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: 2300,
      targetProteinG: 150,
      targetCarbsG: 260,
      targetFatG: 70,
      strategy: 'lean_gain',
      countryOfOrigin: 'ID',
      lang: 'id',
    });

    assert.equal(plan.needsCountryPrompt, false);
    assert.equal(plan.countryCode, 'ID');
    assert.equal(plan.cuisineRegion, 'indonesia');
    assert.equal(plan.halalPriorityActive, true);
    assert.ok(plan.meals.length >= 3 && plan.meals.length <= 5);

    const topIds = plan.recommendedFoods.slice(0, 8).map((f) => f.id);
    assert.ok(
      topIds.some((id) => ['indonesian_tempeh', 'mackerel_tuna_fish', 'white_rice_cooked', 'catfish_lele', 'kangkung_spinach_greens'].includes(id)),
      `Expected Indonesian staple in top picks, got: ${topIds.join(', ')}`
    );
  });

  it('2. Country of Origin = Japan (JP) prioritizes East Asian foods with transparent mirin warning', () => {
    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: 2200,
      targetProteinG: 145,
      targetCarbsG: 250,
      targetFatG: 65,
      strategy: 'lean_gain',
      countryOfOrigin: 'JP',
      lang: 'en',
    });

    assert.equal(plan.cuisineRegion, 'east_asia');
    const jpFoods = plan.recommendedFoods.filter((f) => f.cuisines?.includes('east_asia'));
    assert.ok(jpFoods.length >= 5);

    // Foods like Japanese yakitori / soba must show explicit verify_source_warning about mirin/tsuyu
    const yakitori = jpFoods.find((f) => f.id === 'east_asia_yakitori_halal');
    const soba = jpFoods.find((f) => f.id === 'soba_buckwheat_noodles');
    assert.equal(yakitori?.halalStatus, 'verify_source_warning');
    assert.ok(yakitori?.halalNoteEn?.toLowerCase().includes('mirin'));
    assert.equal(soba?.halalStatus, 'verify_source_warning');
    assert.ok(soba?.halalNoteEn?.toLowerCase().includes('mirin'));
  });

  it('3. Country of Origin = Saudi Arabia (SA) & India (IN) prioritize Middle Eastern & South Asian cuisine', () => {
    const saPlan = buildPersonalizedDailyMealPlan({
      targetCalories: 2500,
      targetProteinG: 160,
      targetCarbsG: 290,
      targetFatG: 75,
      strategy: 'bulking',
      countryOfOrigin: 'SA',
    });
    assert.equal(saPlan.cuisineRegion, 'middle_east');
    const saTopIds = saPlan.recommendedFoods.slice(0, 8).map((f) => f.id);
    assert.ok(
      saTopIds.some((id) => ['middle_east_kofta_lean', 'chickpeas_hummus', 'basmati_rice_cooked', 'medjool_dates'].includes(id)),
      `Expected Middle Eastern items in top picks, got ${saTopIds.join(', ')}`
    );

    const inPlan = buildPersonalizedDailyMealPlan({
      targetCalories: 2100,
      targetProteinG: 140,
      targetCarbsG: 240,
      targetFatG: 60,
      strategy: 'body_recomposition',
      countryOfOrigin: 'IN',
    });
    assert.equal(inPlan.cuisineRegion, 'south_asia');
    const inTopIds = inPlan.recommendedFoods.slice(0, 8).map((f) => f.id);
    assert.ok(
      inTopIds.some((id) => ['tandoori_chicken_breast', 'red_lentil_dal', 'whole_wheat_chapati', 'basmati_rice_cooked'].includes(id)),
      `Expected South Asian items in top picks, got ${inTopIds.join(', ')}`
    );
  });

  it('4. Country of Origin unset falls back to International & prompts user cleanly without auto-detecting location', () => {
    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: 2100,
      targetProteinG: 140,
      targetCarbsG: 230,
      targetFatG: 65,
      strategy: 'lean_gain',
      countryOfOrigin: '',
      lang: 'id',
    });

    assert.equal(plan.needsCountryPrompt, true);
    assert.equal(plan.cuisineRegion, 'international');
    assert.equal(plan.countryDisplayName, undefined);
    assert.ok(plan.meals.length === 4);
  });

  it('5. High-calorie Bulking (2,950 kcal) dynamically scales grams/ml & creates 5 diverse meals (never capped at ~1,365 kcal)', () => {
    const bulkingPlan = buildPersonalizedDailyMealPlan({
      targetCalories: 2950,
      targetProteinG: 165,
      targetCarbsG: 390,
      targetFatG: 80,
      strategy: 'bulking',
      countryOfOrigin: 'ID',
      lang: 'id',
    });

    assert.equal(bulkingPlan.meals.length, 5);
    assert.ok(
      bulkingPlan.totalPlannedCalories >= 2750 && bulkingPlan.totalPlannedCalories <= 3150,
      `Expected scaled calories near 2950, got ${bulkingPlan.totalPlannedCalories}`
    );

    // Ensure Bulking variety (not solely chicken breast + brown rice)
    const distinctIds = new Set(
      bulkingPlan.meals.flatMap((m) => m.suggestedFoods.map((f) => f.foodId))
    );
    assert.ok(distinctIds.size >= 6, `Expected diverse bulking menu, got only ${distinctIds.size} items`);

    // Every single food entry has exact g/ml & matches P*4 + C*4 + F*9
    for (const meal of bulkingPlan.meals) {
      for (const food of meal.suggestedFoods) {
        assert.ok((food.gramsOrMl || 0) > 0);
        assert.ok(food.unit === 'g' || food.unit === 'ml');
        const checkKcal = Math.round(food.proteinG * 4 + food.carbsG * 4 + food.fatG * 9);
        assert.ok(Math.abs(food.caloriesKcal - checkKcal) <= 2);
      }
    }
  });

  it('6. Cutting (1,600 kcal) builds 3 satiating high-protein meals near 1,600 kcal', () => {
    const cuttingPlan = buildPersonalizedDailyMealPlan({
      targetCalories: 1600,
      targetProteinG: 145,
      targetCarbsG: 140,
      targetFatG: 50,
      strategy: 'cutting',
      countryOfOrigin: 'ID',
      lang: 'id',
    });

    assert.equal(cuttingPlan.meals.length, 3);
    assert.ok(
      cuttingPlan.totalPlannedCalories >= 1500 && cuttingPlan.totalPlannedCalories <= 1700,
      `Expected cutting calories near 1600, got ${cuttingPlan.totalPlannedCalories}`
    );
  });

  it('7. Food allergies (dairy, egg, fish, peanut) are strictly excluded from foods, meal slots, AND alternatives', () => {
    const allergies = ['dairy', 'egg', 'fish', 'peanut'] as const;
    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: 2300,
      targetProteinG: 145,
      targetCarbsG: 260,
      targetFatG: 70,
      strategy: 'lean_gain',
      foodAllergies: [...allergies],
      lang: 'en',
    });

    const foodMap = new Map(VETTED_FOOD_ITEMS.map((f) => [f.id, f]));
    for (const f of plan.recommendedFoods) {
      assert.ok(!f.allergens?.some((a) => (allergies as readonly string[]).includes(a)), `Allergen leaked in catalog: ${f.id}`);
    }
    for (const meal of plan.meals) {
      for (const item of meal.suggestedFoods) {
        const meta = foodMap.get(item.foodId);
        assert.ok(!meta?.allergens?.some((a) => (allergies as readonly string[]).includes(a)), `Allergen leaked in meal: ${item.foodId}`);
        for (const alt of item.alternatives || []) {
          const altMeta = foodMap.get(alt.foodId);
          assert.ok(!altMeta?.allergens?.some((a) => (allergies as readonly string[]).includes(a)), `Allergen leaked in alt: ${alt.foodId}`);
        }
      }
    }
  });

  it('8. Disliked foods (e.g. ayam, salmon, brokoli) are excluded from filtered foods & daily meals', () => {
    const dislikes = ['ayam', 'salmon', 'brokoli'];
    const filtered = getFilteredFoodRecommendations(undefined, 'all', {
      dislikedFoods: dislikes,
      countryOfOrigin: 'ID',
    });

    for (const item of filtered) {
      assert.ok(!item.name.toLowerCase().includes('ayam'));
      assert.ok(!item.name.toLowerCase().includes('salmon'));
      assert.ok(!item.name.toLowerCase().includes('brokoli'));
    }

    const plan = buildPersonalizedDailyMealPlan({
      targetCalories: 2200,
      targetProteinG: 140,
      targetCarbsG: 245,
      targetFatG: 65,
      strategy: 'lean_gain',
      dislikedFoods: dislikes,
    });
    for (const meal of plan.meals) {
      for (const item of meal.suggestedFoods) {
        assert.ok(!item.foodId.includes('chicken'));
        assert.ok(item.foodId !== 'atlantic_salmon');
        assert.ok(item.foodId !== 'broccoli_greens');
      }
    }
  });

  it('9. Economy budget prioritizes budget staples in top rankings', () => {
    const scored = filterAndScoreFoods({
      foodBudget: 'economy',
      countryOfOrigin: 'ID',
      strategy: 'lean_gain',
    });

    const top6 = scored.slice(0, 6).map((s) => s.food);
    assert.ok(top6.every((f) => f.budgetTier === 'economy' || f.isBudgetFriendly));
  });

  it('10. Plant-Based preference strictly excludes animal meats, fish, eggs, and dairy', () => {
    const plantPlan = buildPersonalizedDailyMealPlan({
      targetCalories: 2150,
      targetProteinG: 120,
      targetCarbsG: 270,
      targetFatG: 65,
      strategy: 'body_recomposition',
      dietaryPreference: 'plant_based',
      countryOfOrigin: 'ID',
    });

    const foodMap = new Map(VETTED_FOOD_ITEMS.map((f) => [f.id, f]));
    for (const meal of plantPlan.meals) {
      for (const sf of meal.suggestedFoods) {
        const meta = foodMap.get(sf.foodId)!;
        assert.ok(!meta.allergens?.some((a) => ['dairy', 'egg', 'fish', 'shellfish'].includes(a)));
        assert.ok(!sf.foodId.includes('chicken') && !sf.foodId.includes('beef') && !sf.foodId.includes('kofta'));
      }
    }
  });

  it('11. Live Meal Tracker synchronization adjusts remaining meals & portions without overshooting', () => {
    const user = makeTestUser({ countryOfOrigin: 'ID' });
    const nutrition = computeUserNutritionTargets(user, 'lean_gain', 'id');

    const partialLog: DailyMealLog = {
      date: '2026-06-01',
      items: [
        {
          id: 'item1',
          name: 'Nasi & Dada Ayam',
          weightGrams: 300,
          cookingMethod: 'panggang',
          weightState: 'cooked',
          extras: [],
          mealType: 'breakfast',
          caloriesKcal: 900,
          proteinG: 65,
          carbsG: 105,
          fatG: 20,
          fiberG: 4,
          loggedAt: '2026-06-01T08:00:00.000Z',
        },
        {
          id: 'item2',
          name: 'Makan Siang',
          weightGrams: 350,
          cookingMethod: 'kukus',
          weightState: 'cooked',
          extras: [],
          mealType: 'lunch',
          caloriesKcal: Math.max(0, nutrition.targets.dailyCalories - 900 - 420),
          proteinG: 50,
          carbsG: 110,
          fatG: 25,
          fiberG: 6,
          loggedAt: '2026-06-01T13:00:00.000Z',
        },
      ],
      totalCalories: Math.max(0, nutrition.targets.dailyCalories - 420),
      totalProtein: 115,
      totalCarbs: 215,
      totalFat: 45,
      totalFiber: 10,
    };

    const remainingPlan = buildPersonalizedDailyMealPlan({
      targetCalories: nutrition.targets.dailyCalories,
      targetProteinG: nutrition.targets.proteinGrams,
      targetCarbsG: nutrition.targets.carbGrams,
      targetFatG: nutrition.targets.fatGrams,
      strategy: 'lean_gain',
      countryOfOrigin: 'ID',
      mealLog: partialLog,
    });

    assert.equal(remainingPlan.isRemainingBudgetMode, true);
    assert.equal(remainingPlan.isRemainingBudgetMet, false);
    assert.ok(remainingPlan.targetCalories <= 425);
    assert.ok(remainingPlan.totalPlannedCalories <= 490);
    assert.ok(remainingPlan.meals.every((m) => m.slotType !== 'breakfast' && m.slotType !== 'lunch'));

    const remSuggestions = getRemainingMacroFoodRecommendations({
      goal: 'lean_gain',
      targets: nutrition.targets,
      mealLog: partialLog,
      user,
      lang: 'id',
      limit: 3,
    });
    assert.ok(remSuggestions.suggestions.length > 0);
    for (const s of remSuggestions.suggestions) {
      assert.ok((s.scaledCalories || 0) <= remSuggestions.remainingCalories + 30);
    }

    // Budget completely met case
    const metLog: DailyMealLog = {
      ...partialLog,
      totalCalories: nutrition.targets.dailyCalories + 50,
      totalProtein: nutrition.targets.proteinGrams,
      totalCarbs: nutrition.targets.carbGrams,
      totalFat: nutrition.targets.fatGrams,
    };
    const metPlan = buildPersonalizedDailyMealPlan({
      targetCalories: nutrition.targets.dailyCalories,
      targetProteinG: nutrition.targets.proteinGrams,
      targetCarbsG: nutrition.targets.carbGrams,
      targetFatG: nutrition.targets.fatGrams,
      strategy: 'lean_gain',
      mealLog: metLog,
    });
    assert.equal(metPlan.isRemainingBudgetMet, true);
    assert.equal(metPlan.meals.length, 0);
  });

  it('12. Nutrition Safety Guard pauses meal plan on invalid data & Firebase profile merge preserves history', () => {
    const invalidUser = makeTestUser({
      assessment: {
        goal: 'muscle_building',
        level: 'beginner',
        equipment: 'bodyweight_only',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        gender: 'female',
        age: 24,
        heightCm: 0,
        weightKg: 0,
      },
    });
    const invalidNutrition = computeUserNutritionTargets(invalidUser, 'lean_gain', 'id');
    assert.equal(invalidNutrition.targets.isPaused, true);

    const pausedPlan = buildPersonalizedDailyMealPlan({
      targetCalories: invalidNutrition.targets.dailyCalories,
      targetProteinG: invalidNutrition.targets.proteinGrams,
      targetCarbsG: invalidNutrition.targets.carbGrams,
      targetFatG: invalidNutrition.targets.fatGrams,
      strategy: 'lean_gain',
      isPaused: invalidNutrition.targets.isPaused,
      safetyNotice: invalidNutrition.safetyGuard.pauseReason,
    });
    assert.equal(pausedPlan.isPaused, true);
    assert.equal(pausedPlan.meals.length, 0);

    // Backward-compatible wrapper check
    const compatSample = generateSampleMealStructure({
      targetCalories: 2300,
      targetProteinG: 140,
      targetCarbsG: 260,
      targetFatG: 60,
      strategy: 'lean_gain',
    });
    assert.equal(compatSample.length, 4);

    // Merge profile updates Country of Origin WITHOUT erasing workout/meal history or active goal
    const localOlder = makeTestUser({
      countryOfOrigin: 'ID',
      dietaryPreferencesUpdatedAt: '2026-06-01T08:00:00.000Z',
    });
    const newerUpdate = makeTestUser({
      countryOfOrigin: 'MY',
      foodAllergies: ['shellfish'],
      dislikedFoods: ['susu'],
      dietaryPreferencesUpdatedAt: '2026-06-02T09:00:00.000Z',
    });
    const merged = mergeUserProfiles(localOlder, newerUpdate);
    assert.equal(merged.countryOfOrigin, 'MY');
    assert.deepEqual(merged.foodAllergies, ['shellfish']);
    assert.deepEqual(merged.dislikedFoods, ['susu']);
    assert.equal(merged.activePhysicalGoal, 'lean_gain');
    assert.ok(merged.completedWorkouts?.['2026-01-02']);
    assert.equal(merged.mealLogs?.['2026-01-02']?.totalCalories, 1500);
  });
});
