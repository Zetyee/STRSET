import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFoodItemNutrition,
  identifyFoodWithLocalFallback,
} from './nutritionEngine';
import { STANDARD_EXTRAS_REGISTRY } from '../data/nutritionFoodRegistry';
import { StorageService } from './storageService';
import { LoggedFoodItem, UserProfile } from '../types';

// Mock localStorage for test environment
const memoryStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, value: string) => {
      memoryStore[key] = value;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    clear: () => {
      for (const k of Object.keys(memoryStore)) {
        delete memoryStore[k];
      }
    },
  };
}

test('STARTSET Nutrition Engine Precision & Non-Decreasing Calorie Suite', async (t) => {
  await t.test('Scenario A: Boiled vs Fried Chicken & Positive Calorie Monotonicity', () => {
    // 100g Cooked Boiled Chicken Breast
    const boiledChicken = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
      extras: [],
    });

    // 100g Cooked Fried Chicken Breast
    const friedChicken = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'goreng',
      weightState: 'cooked',
      extras: [],
    });

    // Boiled and Fried chicken must NOT have the same calories
    assert.ok(
      friedChicken.caloriesKcal > boiledChicken.caloriesKcal,
      'Fried chicken must have more calories than boiled chicken due to frying oil absorption'
    );
    assert.ok(
      friedChicken.fatG > boiledChicken.fatG,
      'Fried chicken must have higher fat content than boiled chicken'
    );

    // Adding 1 tsp (5g) oil to boiled chicken
    const boiledWith5gOil = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
      extras: [
        {
          id: 'minyak_goreng',
          extraId: 'minyak_goreng',
          name: 'Minyak Goreng (5g)',
          type: 'oil',
          amountGrams: 5,
          caloriesKcal: 44,
          proteinG: 0,
          carbsG: 0,
          fatG: 5,
          fiberG: 0,
        },
      ],
    });

    assert.ok(
      boiledWith5gOil.caloriesKcal > boiledChicken.caloriesKcal,
      'Adding positive-calorie oil must strictly increase total calories'
    );
    assert.equal(
      parseFloat((boiledWith5gOil.fatG - boiledChicken.fatG).toFixed(1)),
      5.0,
      'Adding 5g oil must add exactly 5.0g fat'
    );

    // Adding 10g oil must be strictly greater than 5g oil
    const boiledWith10gOil = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
      extras: [
        {
          id: 'minyak_goreng',
          extraId: 'minyak_goreng',
          name: 'Minyak Goreng (10g)',
          type: 'oil',
          amountGrams: 10,
          caloriesKcal: 88,
          proteinG: 0,
          carbsG: 0,
          fatG: 10,
          fiberG: 0,
        },
      ],
    });

    assert.ok(
      boiledWith10gOil.caloriesKcal > boiledWith5gOil.caloriesKcal,
      '10g oil must provide strictly more calories than 5g oil'
    );
  });

  await t.test('Scenario B: Independent Ingredient Checkboxes (Oyster Sauce vs Sweet Soy Sauce)', () => {
    // In STANDARD_EXTRAS_REGISTRY, verify distinct IDs and distinct nutrition profiles
    const oyster = STANDARD_EXTRAS_REGISTRY.find((e) => e.id === 'saus_tiram');
    const sweetSoy = STANDARD_EXTRAS_REGISTRY.find((e) => e.id === 'kecap_manis');

    assert.ok(oyster, 'Oyster sauce must exist in registry');
    assert.ok(sweetSoy, 'Sweet soy sauce must exist in registry');
    assert.notEqual(oyster.id, sweetSoy.id, 'IDs must be completely unique');

    // Oyster sauce has low calories (~51 kcal/100g, 11g carbs), sweet soy is calorie-dense (~215 kcal/100g, 50g carbs)
    assert.ok(
      sweetSoy.per100g.caloriesKcal > oyster.per100g.caloriesKcal * 3,
      'Sweet soy sauce must have significantly higher calories and carbs than oyster sauce'
    );

    // Simulating independent selection state
    let selectedExtras: any[] = [];
    const isExtraSelected = (extraId: string) =>
      selectedExtras.some((e) => e.id === extraId || e.extraId === extraId);

    // Select oyster sauce
    selectedExtras.push({ id: oyster.id, extraId: oyster.id, type: oyster.type, name: oyster.nameId });
    assert.equal(isExtraSelected('saus_tiram'), true, 'Oyster sauce must be checked');
    assert.equal(isExtraSelected('kecap_manis'), false, 'Sweet soy sauce must remain UNCHECKED');

    // Select sweet soy sauce as well (both checked independently)
    selectedExtras.push({ id: sweetSoy.id, extraId: sweetSoy.id, type: sweetSoy.type, name: sweetSoy.nameId });
    assert.equal(isExtraSelected('saus_tiram'), true, 'Oyster sauce remains checked');
    assert.equal(isExtraSelected('kecap_manis'), true, 'Sweet soy sauce is now checked');

    // Deselect oyster sauce
    selectedExtras = selectedExtras.filter((e) => e.id !== 'saus_tiram');
    assert.equal(isExtraSelected('saus_tiram'), false, 'Oyster sauce is now deselected');
    assert.equal(isExtraSelected('kecap_manis'), true, 'Sweet soy sauce MUST REMAIN selected');
  });

  await t.test('Scenario C: Multi-item Meal Individual Attribution (Rice + Chicken Breast)', () => {
    const rice100g = calculateFoodItemNutrition({
      foodKey: 'nasi_putih',
      weightGrams: 100,
      cookingMethod: 'kukus',
      weightState: 'cooked',
    });

    const chicken100g = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
    });

    assert.equal(rice100g.carbsG, 28.2, '100g cooked white rice provides 28.2g carbs');
    assert.equal(chicken100g.proteinG, 31.0, '100g boiled chicken breast provides 31.0g protein');

    const totalCarbs = parseFloat((rice100g.carbsG + chicken100g.carbsG).toFixed(1));
    const totalProtein = parseFloat((rice100g.proteinG + chicken100g.proteinG).toFixed(1));
    const totalFat = parseFloat((rice100g.fatG + chicken100g.fatG).toFixed(1));

    assert.equal(totalCarbs, 28.2);
    assert.equal(totalProtein, 33.7); // 31.0 + 2.7
    assert.equal(totalFat, 3.9); // 3.6 + 0.3
  });

  await t.test('Scenario D: "2 telur goreng menggunakan 1 sendok teh minyak" Natural Input Parsing', () => {
    const parsed = identifyFoodWithLocalFallback(
      '2 telur goreng menggunakan 1 sendok teh minyak',
      'id'
    );

    assert.equal(parsed.detectedFoodKey, 'telur_ayam', 'Must identify whole egg');
    assert.equal(parsed.detectedWeightGrams, 100, '2 eggs must equal 100 grams (50g/egg)');
    assert.equal(parsed.cookingMethod, 'goreng', 'Must detect fried cooking method');
    assert.equal(parsed.detectedExtras.length, 1, 'Must detect exactly 1 extra ingredient (oil)');
    assert.equal(parsed.detectedExtras[0].id, 'minyak_goreng');
    assert.equal(parsed.detectedExtras[0].amountGrams, 5, '1 sendok teh must parse to 5 grams oil');
    assert.equal(parsed.detectedExtras[0].fatG, 5, '5g oil must contribute 5g fat');
  });

  await t.test('Scenario E: "150 gram ayam goreng tepung" Natural Input Parsing', () => {
    const parsed = identifyFoodWithLocalFallback('150 gram ayam goreng tepung', 'id');

    assert.equal(parsed.detectedFoodKey, 'dada_ayam', 'Must match chicken breast');
    assert.equal(parsed.detectedWeightGrams, 150, 'Must extract 150 grams');
    assert.equal(parsed.cookingMethod, 'goreng_tepung', 'Must detect breaded crispy fried method');
    assert.equal(parsed.isAmbiguous, false, 'Explicit preparation must not be marked ambiguous');

    const calculated = calculateFoodItemNutrition({
      foodKey: parsed.detectedFoodKey,
      weightGrams: parsed.detectedWeightGrams!,
      cookingMethod: parsed.cookingMethod,
      weightState: 'cooked',
      extras: parsed.detectedExtras,
    });

    // 150g breaded fried chicken includes batter carbs and high fat absorption
    assert.ok(calculated.carbsG > 15, 'Breaded chicken must include batter carbohydrates');
    assert.ok(calculated.fatG > 20, 'Breaded frying must reflect high fat absorption');
    assert.ok(calculated.caloriesKcal > 400, '150g breaded fried chicken must be > 400 kcal');
  });

  await t.test('Scenario F: "100 gram tempe orek dengan kecap manis" Natural Input Parsing', () => {
    const parsed = identifyFoodWithLocalFallback('100 gram tempe orek dengan kecap manis', 'id');

    assert.equal(parsed.detectedFoodKey, 'tempe', 'Must match tempeh');
    assert.equal(parsed.detectedWeightGrams, 100, 'Must extract 100 grams');
    assert.equal(parsed.cookingMethod, 'tumis', 'Orek must map to stir-fried / sauteed method');
    assert.ok(
      parsed.detectedExtras.some((e) => e.id === 'kecap_manis'),
      'Must detect sweet soy sauce extra'
    );
    assert.ok(
      !parsed.detectedExtras.some((e) => e.id === 'saus_tiram'),
      'Must NOT detect oyster sauce when user asked for sweet soy sauce'
    );
  });

  await t.test('Scenario G: "150 gram tumis kangkung pakai sedikit minyak dan saus tiram"', () => {
    const parsed = identifyFoodWithLocalFallback(
      '150 gram tumis kangkung pakai sedikit minyak dan saus tiram',
      'id'
    );

    assert.equal(parsed.detectedFoodKey, 'kangkung', 'Must match water spinach');
    assert.equal(parsed.detectedWeightGrams, 150, 'Must extract 150 grams');
    assert.equal(parsed.cookingMethod, 'tumis', 'Must detect stir-fry method');

    // Both extras must be detected independently
    const hasOil = parsed.detectedExtras.some((e) => e.id === 'minyak_goreng');
    const hasOyster = parsed.detectedExtras.some((e) => e.id === 'saus_tiram');
    const hasSweetSoy = parsed.detectedExtras.some((e) => e.id === 'kecap_manis');

    assert.ok(hasOil, 'Must detect cooking oil extra');
    assert.ok(hasOyster, 'Must detect oyster sauce extra');
    assert.equal(hasSweetSoy, false, 'Must NOT detect sweet soy sauce');

    const oilExtra = parsed.detectedExtras.find((e) => e.id === 'minyak_goreng');
    assert.equal(oilExtra?.amountGrams, 5, 'Sedikit minyak must map to 5g oil');
  });

  await t.test('Scenario H: StorageService Add, Update, and Delete Persistence', () => {
    // Initialize mock user
    const mockUser: UserProfile = {
      id: 'test_nutrition_user',
      name: 'Nutrition Tester',
      email: 'test@example.com',
      createdAt: new Date().toISOString(),
      streakDays: 3,
      waterIntakeTodayMl: 1500,
      lastWaterDate: '2026-10-30',
      lastActiveDate: '2026-10-30',
      completedWorkouts: {},
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'bodyweight_only',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 72,
      },
      mealLogs: {},
    };
    StorageService.saveCurrentUser(mockUser);
    StorageService.selectPlan('premium');

    const testDate = '2026-10-30';

    // 1. Add Food Item
    const item1: LoggedFoodItem = {
      id: 'food_1',
      name: 'Nasi Putih Matang',
      foodKey: 'nasi_putih',
      weightGrams: 150,
      cookingMethod: 'kukus',
      weightState: 'cooked',
      extras: [],
      mealType: 'lunch',
      caloriesKcal: 195,
      proteinG: 4.0,
      carbsG: 42.3,
      fatG: 0.5,
      fiberG: 0.6,
      loggedAt: new Date().toISOString(),
    };
    StorageService.saveFoodItem(item1, testDate);

    let log = StorageService.getDailyMealLog(testDate);
    assert.equal(log.items.length, 1);
    assert.equal(log.totalCalories, 195);
    assert.equal(log.totalCarbs, 42.3);

    // 2. Add Second Food Item
    const item2: LoggedFoodItem = {
      id: 'food_2',
      name: 'Dada Ayam Rebus',
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
      extras: [],
      mealType: 'lunch',
      caloriesKcal: 165,
      proteinG: 31.0,
      carbsG: 0,
      fatG: 3.6,
      fiberG: 0,
      loggedAt: new Date().toISOString(),
    };
    StorageService.saveFoodItem(item2, testDate);

    log = StorageService.getDailyMealLog(testDate);
    assert.equal(log.items.length, 2);
    assert.equal(log.totalCalories, 195 + 165);
    assert.equal(log.totalProtein, 35.0);

    // 3. Update Item (Edit chicken portion from 100g to 150g)
    StorageService.updateFoodItem('food_2', {
      weightGrams: 150,
      caloriesKcal: 248,
      proteinG: 46.5,
      fatG: 5.4,
    }, testDate);

    log = StorageService.getDailyMealLog(testDate);
    assert.equal(log.items.length, 2);
    assert.equal(log.totalCalories, 195 + 248);
    assert.equal(log.totalProtein, 4.0 + 46.5);

    // 4. Delete Item (Remove rice)
    StorageService.deleteFoodItem('food_1', testDate);

    log = StorageService.getDailyMealLog(testDate);
    assert.equal(log.items.length, 1);
    assert.equal(log.items[0].id, 'food_2');
    assert.equal(log.totalCalories, 248);
    assert.equal(log.totalProtein, 46.5);
  });
});
