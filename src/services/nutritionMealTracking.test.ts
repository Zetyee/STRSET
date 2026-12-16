import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFoodItemNutrition,
  identifyFoodWithLocalFallback,
  calculateDailyNutritionProgress,
  calculateMacronutrientTargets,
} from './nutritionEngine';
import { StorageService } from './storageService';
import { LoggedFoodItem, UserProfile } from '../types';

// In-memory localStorage mock for node:test environment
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

test('STARTSET Premium Nutrition & Meal Tracking Engine Suite', async (t) => {
  await t.test('1. Raw vs Cooked State Calculation (Rice & Chicken Breast)', () => {
    // 100g Cooked White Rice: ~130 kcal, 2.7g P, 28.2g C, 0.3g F
    const cookedRice = calculateFoodItemNutrition({
      foodKey: 'nasi_putih',
      weightGrams: 100,
      cookingMethod: 'kukus',
      weightState: 'cooked',
    });
    assert.equal(cookedRice.carbsG, 28.2);
    assert.equal(cookedRice.proteinG, 2.7);
    assert.equal(cookedRice.fatG, 0.3);
    assert.equal(cookedRice.caloriesKcal, Math.round(2.7 * 4 + 28.2 * 4 + 0.3 * 9)); // ~126-130 kcal

    // 100g Raw White Rice (Beras mentah): ~360 kcal, 6.8g P, 79g C, 0.6g F
    const rawRice = calculateFoodItemNutrition({
      foodKey: 'nasi_putih',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'raw',
    });
    assert.equal(rawRice.carbsG, 79.0);
    assert.equal(rawRice.proteinG, 6.8);
    assert.ok(rawRice.caloriesKcal > 340 && rawRice.caloriesKcal < 370);

    // 100g Cooked Chicken Breast: ~31g protein, ~165 kcal
    const cookedChicken = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'panggang',
      weightState: 'cooked',
    });
    assert.equal(cookedChicken.proteinG, 31.0);
    assert.equal(cookedChicken.carbsG, 0);

    // 100g Raw Chicken Breast: ~22.5g protein (raw density before water evaporation)
    const rawChicken = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'raw',
    });
    assert.equal(rawChicken.proteinG, 22.5);
    assert.equal(rawChicken.carbsG, 0);
  });

  await t.test('2. Cooking Methods Impact: Boiled vs Fried vs Breaded vs Stir-Fry', () => {
    // Boiled Tempeh: 100g cooked/steamed -> no added oil
    const steamedTempeh = calculateFoodItemNutrition({
      foodKey: 'tempe',
      weightGrams: 100,
      cookingMethod: 'kukus',
      weightState: 'cooked',
    });

    // Fried Tempeh: 100g fried -> absorbs ~8g oil
    const friedTempeh = calculateFoodItemNutrition({
      foodKey: 'tempe',
      weightGrams: 100,
      cookingMethod: 'goreng',
      weightState: 'cooked',
    });
    assert.equal(
      parseFloat((friedTempeh.fatG - steamedTempeh.fatG).toFixed(1)),
      8.0,
      'Standard frying should deterministically add 8.0g fat absorption per 100g'
    );
    assert.ok(friedTempeh.caloriesKcal > steamedTempeh.caloriesKcal);

    // Breaded Fried Chicken Breast: adds batter carbs (+13g) and oil (+11g)
    const breadedChicken = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'goreng_tepung',
      weightState: 'cooked',
    });
    assert.ok(breadedChicken.carbsG >= 13.0, 'Breaded frying must add batter carbohydrate');
    assert.ok(breadedChicken.fatG >= 14.0, 'Breaded frying must account for high batter oil absorption');
  });

  await t.test('3. Anti Double-Counting: User Explicitly Logging Extras Prevents Method Duplication', () => {
    // Case A: User logs Fried Chicken with NO extras -> Method modifier adds 8g oil
    const withoutExplicitExtras = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'goreng',
      weightState: 'cooked',
      extras: [],
    });

    // Case B: User logs Fried Chicken WITH explicitly measured 10g Cooking Oil
    const withExplicitOil = calculateFoodItemNutrition({
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'goreng',
      weightState: 'cooked',
      extras: [
        {
          id: 'oil_1',
          name: 'Minyak Goreng',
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

    // If double counting was occurring, withExplicitOil would have base fat (3.6) + method fat (8) + explicit fat (10) = 21.6g.
    // With anti double-counting, it has base fat (3.6) + explicit fat (10) = 13.6g fat!
    assert.equal(
      withExplicitOil.fatG,
      13.6,
      'Anti double-counting must use user explicit oil without duplicating method oil'
    );

    // Conservation of energy check
    const expectedCalories = Math.round(
      withExplicitOil.proteinG * 4 + withExplicitOil.carbsG * 4 + withExplicitOil.fatG * 9
    );
    assert.equal(withExplicitOil.caloriesKcal, expectedCalories);
  });

  await t.test('4. Bilingual Food Identification & Parsing (Indonesian & English)', () => {
    // Indonesian: "nasi putih matang"
    const idRice = identifyFoodWithLocalFallback('nasi putih matang', 'id');
    assert.equal(idRice.detectedFoodKey, 'nasi_putih');
    assert.equal(idRice.weightState, 'cooked');
    assert.equal(idRice.isAmbiguous, false);

    // English: "cooked white rice"
    const enRice = identifyFoodWithLocalFallback('cooked white rice', 'en');
    assert.equal(enRice.detectedFoodKey, 'nasi_putih');
    assert.equal(enRice.weightState, 'cooked');
    assert.equal(enRice.isAmbiguous, false);

    // Indonesian: "dada ayam goreng tepung"
    const idChicken = identifyFoodWithLocalFallback('dada ayam goreng tepung', 'id');
    assert.equal(idChicken.detectedFoodKey, 'dada_ayam');
    assert.equal(idChicken.cookingMethod, 'goreng_tepung');

    // English: "breaded fried chicken breast"
    const enChicken = identifyFoodWithLocalFallback('breaded fried chicken breast', 'en');
    assert.equal(enChicken.detectedFoodKey, 'dada_ayam');
    assert.equal(enChicken.cookingMethod, 'goreng_tepung');

    // Indonesian: "kangkung tumis"
    const idKangkung = identifyFoodWithLocalFallback('kangkung tumis', 'id');
    assert.equal(idKangkung.detectedFoodKey, 'kangkung');
    assert.equal(idKangkung.cookingMethod, 'tumis');

    // English: "stir-fried water spinach"
    const enKangkung = identifyFoodWithLocalFallback('stir-fried water spinach', 'en');
    assert.equal(enKangkung.detectedFoodKey, 'kangkung');
    assert.equal(enKangkung.cookingMethod, 'tumis');

    // Indonesian: "tempe goreng"
    const idTempeh = identifyFoodWithLocalFallback('tempe goreng', 'id');
    assert.equal(idTempeh.detectedFoodKey, 'tempe');
    assert.equal(idTempeh.cookingMethod, 'goreng');

    // English: "fried tempeh"
    const enTempeh = identifyFoodWithLocalFallback('fried tempeh', 'en');
    assert.equal(enTempeh.detectedFoodKey, 'tempe');
    assert.equal(enTempeh.cookingMethod, 'goreng');
  });

  await t.test('5. Ambiguity Detection & Clarification Prompts', () => {
    // Generic "ayam" should trigger ambiguity with helpful clarification options
    const ambigAyam = identifyFoodWithLocalFallback('ayam', 'id');
    assert.equal(ambigAyam.isAmbiguous, true);
    assert.ok(ambigAyam.ambiguityQuestion !== undefined);
    assert.ok(ambigAyam.clarificationOptions && ambigAyam.clarificationOptions.length >= 3);

    // Generic "chicken" in English
    const ambigChicken = identifyFoodWithLocalFallback('chicken', 'en');
    assert.equal(ambigChicken.isAmbiguous, true);
    assert.ok(ambigChicken.clarificationOptions && ambigChicken.clarificationOptions.length >= 3);

    // Generic "nasi" / "rice"
    const ambigRice = identifyFoodWithLocalFallback('nasi', 'id');
    assert.equal(ambigRice.isAmbiguous, true);

    // Generic "tahu" / "tofu"
    const ambigTofu = identifyFoodWithLocalFallback('tahu', 'id');
    assert.equal(ambigTofu.isAmbiguous, true);
  });

  await t.test('6. Daily Progress Calculation, Remaining Goals & Over-Target Flagging', () => {
    const targets = calculateMacronutrientTargets({
      weightKg: 70,
      tdee: 2200,
      strategy: 'lean_gain',
    });

    const mockMealLog = {
      date: '2026-10-27',
      items: [
        {
          id: 'item_1',
          name: 'Nasi Putih Matang',
          weightGrams: 200,
          cookingMethod: 'kukus' as const,
          weightState: 'cooked' as const,
          extras: [],
          mealType: 'lunch' as const,
          caloriesKcal: 260,
          proteinG: 5.4,
          carbsG: 56.4,
          fatG: 0.6,
          fiberG: 0.8,
          loggedAt: new Date().toISOString(),
        },
        {
          id: 'item_2',
          name: 'Dada Ayam Panggang',
          weightGrams: 150,
          cookingMethod: 'panggang' as const,
          weightState: 'cooked' as const,
          extras: [],
          mealType: 'lunch' as const,
          caloriesKcal: 248,
          proteinG: 46.5,
          carbsG: 0,
          fatG: 5.4,
          fiberG: 0,
          loggedAt: new Date().toISOString(),
        },
      ],
      totalCalories: 508,
      totalProtein: 51.9,
      totalCarbs: 56.4,
      totalFat: 6.0,
      totalFiber: 0.8,
    };

    const progress = calculateDailyNutritionProgress(mockMealLog, targets);

    assert.equal(progress.consumedCalories, 508);
    assert.equal(progress.consumedProtein, 51.9);
    assert.equal(progress.remainingCalories, targets.dailyCalories - 508);
    assert.equal(progress.isOverCalories, false);
    assert.equal(progress.overCaloriesAmount, 0);

    // Test over-target scenario
    const overMealLog = {
      date: '2026-10-27',
      items: [],
      totalCalories: targets.dailyCalories + 350,
      totalProtein: targets.proteinGrams + 20,
      totalCarbs: targets.carbGrams + 40,
      totalFat: targets.fatGrams + 10,
      totalFiber: 30,
    };
    const overProgress = calculateDailyNutritionProgress(overMealLog, targets);
    assert.equal(overProgress.isOverCalories, true);
    assert.equal(overProgress.overCaloriesAmount, 350);
    assert.equal(overProgress.remainingCalories, 0);
    assert.equal(overProgress.isOverProtein, true);
    assert.equal(overProgress.overProteinAmount, 20);
    assert.ok(overProgress.caloriesPercent > 100);
  });

  await t.test('7. StorageService Meal Logging Operations (Add, Update, Delete & Recalculate)', () => {
    // Mock user profile
    const testUser: UserProfile = {
      id: 'usr_test_nutrition',
      name: 'Nutrition Tester',
      email: 'test@startset.app',
      createdAt: new Date().toISOString(),
      waterIntakeTodayMl: 1000,
      lastWaterDate: '2026-10-27',
      streakDays: 3,
      lastActiveDate: '2026-10-27',
      completedWorkouts: {},
      mealLogs: {},
    };

    StorageService.saveCurrentUser(testUser);
    StorageService.selectPlan('premium');

    const testDate = '2026-10-27';

    // 1. Add food item
    const item1: LoggedFoodItem = {
      id: 'food_test_1',
      name: 'Nasi Putih Matang',
      foodKey: 'nasi_putih',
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
      loggedAt: new Date().toISOString(),
    };

    const userAfterAdd = StorageService.saveFoodItem(item1, testDate);
    assert.ok(userAfterAdd !== null);
    const log1 = StorageService.getDailyMealLog(testDate);
    assert.equal(log1.items.length, 1);
    assert.equal(log1.totalCalories, 195);
    assert.equal(log1.totalProtein, 4.1);

    // 2. Add second item
    const item2: LoggedFoodItem = {
      id: 'food_test_2',
      name: 'Dada Ayam Fillet',
      foodKey: 'dada_ayam',
      weightGrams: 100,
      cookingMethod: 'panggang',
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
    const log2 = StorageService.getDailyMealLog(testDate);
    assert.equal(log2.items.length, 2);
    assert.equal(log2.totalCalories, 195 + 165);
    assert.equal(log2.totalProtein, 35.1);

    // 3. Update food item
    StorageService.updateFoodItem('food_test_2', { weightGrams: 150, proteinG: 46.5, caloriesKcal: 248 }, testDate);
    const log3 = StorageService.getDailyMealLog(testDate);
    assert.equal(log3.items.length, 2);
    const updatedChicken = log3.items.find((i: any) => i.id === 'food_test_2');
    assert.equal(updatedChicken?.proteinG, 46.5);
    assert.equal(log3.totalProtein, parseFloat((4.1 + 46.5).toFixed(1)));

    // 4. Delete item
    StorageService.deleteFoodItem('food_test_1', testDate);
    const log4 = StorageService.getDailyMealLog(testDate);
    assert.equal(log4.items.length, 1);
    assert.equal(log4.items[0].id, 'food_test_2');
    assert.equal(log4.totalCalories, 248);
  });
});
