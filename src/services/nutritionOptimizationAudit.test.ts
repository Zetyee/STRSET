import test from 'node:test';
import assert from 'node:assert/strict';
import {
  identifyFoodWithLocalFallback,
  calculateFoodItemNutrition,
  calculateDailyNutritionProgress,
  calculateMacronutrientTargets,
  searchFoodDatabaseSuggestions,
  buildFoodAnalysisCacheKey,
  getCachedFoodAnalysis,
  setCachedFoodAnalysis,
  clearNutritionAnalysisCache,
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

test('STARTSET Nutrition Optimization: Database-First, Variant Accuracy & Performance Audit', async (t) => {
  clearNutritionAnalysisCache();

  await t.test('Scenario A: Ultra Milk Full Cream vs Ultra Milk Mocha vs Ultra Milk Chocolate (Strict Variant Separation)', () => {
    const fullCream = identifyFoodWithLocalFallback('Ultra Milk Full Cream 200ml', 'id', { itemKindHint: 'beverage' });
    const mocha = identifyFoodWithLocalFallback('Ultra Milk rasa Mocha 200ml', 'id', { itemKindHint: 'beverage' });
    const choco = identifyFoodWithLocalFallback('Ultra Milk Chocolate 200ml', 'id', { itemKindHint: 'beverage' });

    assert.equal(fullCream.detectedFoodKey, 'ultra_milk_full_cream');
    assert.equal(mocha.detectedFoodKey, 'ultra_milk_mocha');
    assert.equal(choco.detectedFoodKey, 'ultra_milk_chocolate');

    // Never share keys or return Full Cream for Mocha/Chocolate
    assert.notEqual(mocha.detectedFoodKey, fullCream.detectedFoodKey);
    assert.notEqual(choco.detectedFoodKey, fullCream.detectedFoodKey);

    // Must hit Tier 1 verified label database with zero AI fallback needed
    assert.equal(fullCream.requiresAiFallback, false);
    assert.equal(mocha.requiresAiFallback, false);
    assert.equal(choco.requiresAiFallback, false);
    assert.equal(mocha.dataSource, 'brand_label');
    assert.ok((mocha.matchingConfidenceScore || 0) >= 85, 'Exact brand+variant must score high confidence');

    const fullCream200 = calculateFoodItemNutrition({
      foodKey: fullCream.detectedFoodKey,
      weightGrams: 200,
      cookingMethod: 'mentah',
      weightState: 'raw',
      itemKind: 'beverage',
    });
    const mocha200 = calculateFoodItemNutrition({
      foodKey: mocha.detectedFoodKey,
      weightGrams: 200,
      cookingMethod: 'mentah',
      weightState: 'raw',
      itemKind: 'beverage',
    });
    const choco200 = calculateFoodItemNutrition({
      foodKey: choco.detectedFoodKey,
      weightGrams: 200,
      cookingMethod: 'mentah',
      weightState: 'raw',
      itemKind: 'beverage',
    });

    // Official BPOM nutrition differences:
    // Full Cream 200ml: ~124 kcal, 10g carbs, 6g fat
    // Mocha 200ml: ~150 kcal (152 thermodynamic), 22g carbs, 3.6g fat
    // Chocolate 200ml: ~156 kcal, 24g carbs, 4g fat
    assert.ok(mocha200.caloriesKcal > fullCream200.caloriesKcal, 'Ultra Milk Mocha must have higher calories than Full Cream');
    assert.ok(mocha200.carbsG >= 20 && fullCream200.carbsG <= 11, 'Mocha carbs must significantly exceed Full Cream carbs');
    assert.ok(choco200.carbsG > mocha200.carbsG, 'Chocolate carbs (24g) must exceed Mocha carbs (22g)');

    // Typing "Ultra Milk" without variant triggers clean variant selection instead of guessing
    const genericUltra = identifyFoodWithLocalFallback('Ultra Milk', 'id', { itemKindHint: 'beverage' });
    assert.equal(genericUltra.isAmbiguous, true);
    assert.equal(genericUltra.requiresAiFallback, false);
    assert.ok((genericUltra.candidateOptions?.length || 0) >= 4, 'Must list verified Ultra Milk variants');
  });

  await t.test('Scenario B: Nasi Putih Matang Proportional Weight Scaling (100g, 150g, 200g)', () => {
    const idRice = identifyFoodWithLocalFallback('Nasi putih matang 150 gram', 'id');
    assert.equal(idRice.detectedFoodKey, 'nasi_putih');
    assert.equal(idRice.requiresAiFallback, false);
    assert.equal(idRice.weightState, 'cooked');
    assert.equal(idRice.detectedWeightGrams, 150);

    const r100 = calculateFoodItemNutrition({ foodKey: 'nasi_putih', weightGrams: 100, cookingMethod: 'kukus', weightState: 'cooked' });
    const r150 = calculateFoodItemNutrition({ foodKey: 'nasi_putih', weightGrams: 150, cookingMethod: 'kukus', weightState: 'cooked' });
    const r200 = calculateFoodItemNutrition({ foodKey: 'nasi_putih', weightGrams: 200, cookingMethod: 'kukus', weightState: 'cooked' });

    assert.equal(r100.carbsG, 28.2);
    assert.equal(r150.carbsG, 42.3);
    assert.equal(r200.carbsG, 56.4);
    assert.ok(r100.caloriesKcal < r150.caloriesKcal && r150.caloriesKcal < r200.caloriesKcal);
  });

  await t.test('Scenario C: Telur Rebus vs Telur Goreng vs Telur Dadar (Preparation & Oil Difference)', () => {
    const boiled = identifyFoodWithLocalFallback('2 telur rebus', 'id');
    const fried = identifyFoodWithLocalFallback('2 telur ceplok goreng', 'id');
    const omelet = identifyFoodWithLocalFallback('2 telur dadar', 'id');

    assert.equal(boiled.detectedFoodKey, 'telur_ayam');
    assert.equal(fried.detectedFoodKey, 'telur_ayam');
    assert.equal(omelet.detectedFoodKey, 'telur_ayam');
    assert.equal(boiled.requiresAiFallback, false);
    assert.equal(fried.requiresAiFallback, false);
    assert.equal(omelet.requiresAiFallback, false);

    assert.equal(boiled.cookingMethod, 'rebus');
    assert.equal(fried.cookingMethod, 'goreng');
    assert.equal(omelet.cookingMethod, 'goreng');

    const nBoiled = calculateFoodItemNutrition({
      foodKey: boiled.detectedFoodKey,
      weightGrams: boiled.detectedWeightGrams!,
      cookingMethod: boiled.cookingMethod,
      weightState: boiled.weightState,
      extras: boiled.detectedExtras,
    });
    const nFried = calculateFoodItemNutrition({
      foodKey: fried.detectedFoodKey,
      weightGrams: fried.detectedWeightGrams!,
      cookingMethod: fried.cookingMethod,
      weightState: fried.weightState,
      extras: fried.detectedExtras,
    });
    const nOmelet = calculateFoodItemNutrition({
      foodKey: omelet.detectedFoodKey,
      weightGrams: omelet.detectedWeightGrams!,
      cookingMethod: omelet.cookingMethod,
      weightState: omelet.weightState,
      extras: omelet.detectedExtras,
    });

    assert.ok(nFried.caloriesKcal > nBoiled.caloriesKcal, 'Telur goreng must exceed telur rebus calories');
    assert.ok(nOmelet.caloriesKcal > nFried.caloriesKcal, 'Telur dadar absorbs more pan oil than standard ceplok');
    assert.ok(nOmelet.fatG > nBoiled.fatG);
  });

  await t.test('Scenario D: Unlisted Variant Never Silently Substitutes Another Variant', () => {
    const unlistedVariant = identifyFoodWithLocalFallback('Ultra Milk rasa Taro 200ml', 'id', {
      itemKindHint: 'beverage',
    });

    assert.equal(unlistedVariant.specificProductNotFound, true, 'Must flag specific product as not found in primary DB');
    assert.equal(unlistedVariant.exactMatchNotFound, true, 'Must explicitly mark exactMatchNotFound = true');
    assert.equal(unlistedVariant.detectedFoodKey, undefined, 'Must NEVER substitute ultra_milk_full_cream');
    assert.equal(unlistedVariant.requiresAiFallback, true, 'Must advance to Stage 3/4 smart fallback instead of substituting');
    assert.equal(unlistedVariant.normalizedName, 'Ultra Milk rasa Taro 200ml', 'Must preserve original user query identity');
    assert.ok(
      (unlistedVariant.differenceNotice || unlistedVariant.notFoundReason || '').length > 10,
      'Must provide clear explanation that exact match was not found and not substituted'
    );
    assert.ok((unlistedVariant.candidateOptions?.length || 0) > 0, 'Should still expose verified brand variants for optional selection');

    // Complex non-packaged composite meal triggers AI fallback cleanly
    const complexMeal = identifyFoodWithLocalFallback('Nasi Goreng Seafood Spesial Telur Ceplok', 'id');
    assert.equal(complexMeal.requiresAiFallback, true);
    assert.equal(complexMeal.specificProductNotFound, undefined);
  });

  await t.test('Scenario E: Performance, Autocomplete Speed & Variant Cache Isolation', () => {
    clearNutritionAnalysisCache();

    // Variant cache keys MUST be distinct
    const kFull = buildFoodAnalysisCacheKey({ query: 'Ultra Milk Full Cream 200ml', itemKind: 'beverage', language: 'id' });
    const kMocha = buildFoodAnalysisCacheKey({ query: 'Ultra Milk Mocha 200ml', itemKind: 'beverage', language: 'id' });
    assert.notEqual(kFull, kMocha, 'Different product variants must never share the same cache key');

    // Weight variants share base product cache identity for instant local scaling
    const kMocha200 = buildFoodAnalysisCacheKey({ query: 'Ultra Milk Mocha 200ml', itemKind: 'beverage', language: 'id' });
    const kMocha250 = buildFoodAnalysisCacheKey({ query: 'Ultra Milk Mocha 250ml', itemKind: 'beverage', language: 'id' });
    assert.equal(kMocha200, kMocha250, 'Same product in different volumes should hit cache and rescale locally');

    // Timed check for 50 local DB identifications (must finish well under 50ms total)
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
      identifyFoodWithLocalFallback('Ultra Milk Mocha 200ml', 'id', { itemKindHint: 'beverage' });
      identifyFoodWithLocalFallback('Nasi putih matang 150g', 'id', { itemKindHint: 'food' });
      identifyFoodWithLocalFallback('Dada ayam fillet panggang 120g', 'id', { itemKindHint: 'food' });
    }
    const elapsedMs = performance.now() - t0;
    assert.ok(elapsedMs < 150, `Database-first lookup + cache hit expected <150ms for 150 calls, took ${elapsedMs.toFixed(2)}ms`);

    // Cache weight re-scaling check
    const secondHit = identifyFoodWithLocalFallback('Ultra Milk Mocha 250ml', 'id', { itemKindHint: 'beverage' });
    assert.equal(secondHit.detectedFoodKey, 'ultra_milk_mocha');
    assert.equal(secondHit.detectedVolumeMl, 250);
    assert.equal(secondHit.cacheHit, true);

    // Live autocomplete suggests distinct variants accurately
    const suggestions = searchFoodDatabaseSuggestions('ultra milk', 'beverage', 'id', 6);
    assert.ok(suggestions.some((s) => s.foodKey === 'ultra_milk_mocha'));
    assert.ok(suggestions.some((s) => s.foodKey === 'ultra_milk_full_cream'));
    assert.ok(suggestions.some((s) => s.foodKey === 'ultra_milk_chocolate'));

    // Cache isolation for AI-estimated entries
    setCachedFoodAnalysis(
      { query: 'Smoothie Mangga Whey', itemKind: 'beverage', language: 'id' },
      {
        normalizedName: 'Smoothie Mangga Whey',
        itemKind: 'beverage',
        category: 'beverage',
        cookingMethod: 'mentah',
        weightState: 'raw',
        detectedExtras: [],
        isAmbiguous: false,
        confidence: 'medium',
        dataSource: 'ai_estimation',
        sourceLabel: 'Estimasi AI',
        referencePer100g: { caloriesKcal: 85, proteinG: 8, carbsG: 11, fatG: 1, fiberG: 1 },
      }
    );
    const cachedSmoothie = getCachedFoodAnalysis({ query: 'Smoothie Mangga Whey', itemKind: 'beverage', language: 'id' });
    assert.equal(cachedSmoothie?.dataSource, 'ai_estimation');
    assert.equal(cachedSmoothie?.cacheHit, true);
  });

  await t.test('Scenario F: Saving Verified Variant Updates Daily Progress & History Accurately', () => {
    const testUser: UserProfile = {
      id: 'usr_audit_save',
      name: 'Audit Saver',
      email: 'audit@startset.app',
      createdAt: new Date().toISOString(),
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-11-16',
      streakDays: 1,
      lastActiveDate: '2026-11-16',
      completedWorkouts: {},
      mealLogs: {},
    };
    StorageService.saveCurrentUser(testUser);
    StorageService.selectPlan('premium');

    const targets = calculateMacronutrientTargets({ weightKg: 70, tdee: 2300, strategy: 'lean_gain' });
    const mochaInfo = identifyFoodWithLocalFallback('Ultra Milk Mocha 200ml', 'id', { itemKindHint: 'beverage' });
    const mochaNutrients = calculateFoodItemNutrition({
      foodKey: mochaInfo.detectedFoodKey,
      weightGrams: 200,
      cookingMethod: 'mentah',
      weightState: 'raw',
      itemKind: 'beverage',
      dataSource: mochaInfo.dataSource,
    });

    const loggedMocha: LoggedFoodItem = {
      id: 'item_mocha_1',
      name: mochaInfo.normalizedName,
      originalQuery: mochaInfo.originalQuery,
      foodKey: mochaInfo.detectedFoodKey,
      category: 'beverage',
      itemKind: 'beverage',
      weightGrams: 200,
      volumeMl: 200,
      servingUnit: 'ml',
      brandOrLabel: mochaInfo.detectedBrand,
      productVariant: mochaInfo.detectedVariant,
      foodAttributes: mochaInfo.foodAttributes,
      dataSource: mochaInfo.dataSource,
      sourceLabel: mochaInfo.sourceLabel,
      cookingMethod: 'mentah',
      weightState: 'raw',
      extras: [],
      mealType: 'snack',
      caloriesKcal: mochaNutrients.caloriesKcal,
      proteinG: mochaNutrients.proteinG,
      carbsG: mochaNutrients.carbsG,
      fatG: mochaNutrients.fatG,
      fiberG: mochaNutrients.fiberG,
      isEstimated: mochaNutrients.isEstimated,
      confidence: mochaNutrients.confidence,
      estimationNote: mochaNutrients.estimationNote,
      loggedAt: new Date().toISOString(),
    };

    const dateStr = '2026-11-16';
    const updatedUser = StorageService.saveFoodItem(loggedMocha, dateStr);
    assert.ok(updatedUser !== null);

    const savedLog = StorageService.getDailyMealLog(dateStr);
    assert.equal(savedLog.items.length, 1);
    assert.equal(savedLog.items[0].productVariant, 'Mocha');
    assert.equal(savedLog.items[0].dataSource, 'brand_label');
    assert.equal(savedLog.totalCarbs, 22.0);
    assert.equal(savedLog.totalProtein, 7.0);

    const dailyProgress = calculateDailyNutritionProgress(savedLog, targets);
    assert.equal(dailyProgress.consumedCalories, mochaNutrients.caloriesKcal);
    assert.equal(dailyProgress.consumedProtein, 7.0);
    assert.equal(dailyProgress.consumedCarbs, 22.0);
    assert.ok(dailyProgress.caloriesPercent > 0);
  });

  await t.test('Scenario G: Free-Text Food Recognition, Attribute Preservation & Mandatory Bagian 8 Matrix', () => {
    clearNutritionAnalysisCache();

    // 1. Dada ayam dengan kulit -> MUST NOT map to skinless dada_ayam!
    const breastWithSkin = identifyFoodWithLocalFallback('Dada ayam dengan kulit', 'id');
    assert.notEqual(breastWithSkin.detectedFoodKey, 'dada_ayam', 'Dada ayam dengan kulit must NEVER use skinless chicken breast DB data');
    assert.equal(breastWithSkin.detectedFoodKey, undefined);
    assert.equal(breastWithSkin.exactMatchNotFound, true);
    assert.equal(breastWithSkin.requiresAiFallback, true);
    assert.equal(breastWithSkin.foodAttributes?.skinState, 'with_skin');
    assert.equal(breastWithSkin.foodAttributes?.cut, 'chicken_breast');
    assert.equal(breastWithSkin.normalizedName, 'Dada ayam dengan kulit');
    assert.ok(breastWithSkin.differenceNotice && breastWithSkin.differenceNotice.length > 10);

    // 2. Dada ayam tanpa kulit -> hits verified skinless DB entry cleanly
    const breastSkinless = identifyFoodWithLocalFallback('Dada ayam tanpa kulit 150g', 'id');
    assert.equal(breastSkinless.detectedFoodKey, 'dada_ayam');
    assert.equal(breastSkinless.exactMatchNotFound, false);
    assert.equal(breastSkinless.requiresAiFallback, false);
    assert.equal(breastSkinless.foodAttributes?.skinState, 'skinless');

    // Cache isolation: with skin vs skinless MUST NEVER share a cache key
    const kWithSkin = buildFoodAnalysisCacheKey({ query: 'Dada ayam dengan kulit', itemKind: 'food', language: 'id' });
    const kSkinless = buildFoodAnalysisCacheKey({ query: 'Dada ayam tanpa kulit', itemKind: 'food', language: 'id' });
    assert.notEqual(kWithSkin, kSkinless, 'Cache keys for dengan kulit and tanpa kulit must be isolated');

    // 3. Paha ayam dengan kulit -> NEVER treated as chicken breast or skinless thigh
    const thighWithSkin = identifyFoodWithLocalFallback('Paha ayam dengan kulit', 'id');
    assert.notEqual(thighWithSkin.detectedFoodKey, 'dada_ayam', 'Chicken thigh must NEVER match chicken breast');
    assert.notEqual(thighWithSkin.detectedFoodKey, 'paha_ayam', 'Thigh with skin must NEVER use skinless thigh DB');
    assert.equal(thighWithSkin.foodAttributes?.cut, 'chicken_thigh');
    assert.equal(thighWithSkin.foodAttributes?.skinState, 'with_skin');
    assert.equal(thighWithSkin.exactMatchNotFound, true);
    assert.equal(thighWithSkin.requiresAiFallback, true);

    // 4. Telur putih saja -> hits putih_telur (NOT telur_ayam whole egg!)
    const eggWhiteOnly = identifyFoodWithLocalFallback('Telur putih saja 100g', 'id');
    assert.equal(eggWhiteOnly.detectedFoodKey, 'putih_telur', 'Telur putih saja must map to putih_telur, never whole egg');
    assert.equal(eggWhiteOnly.foodAttributes?.eggPart, 'white_only');
    assert.equal(eggWhiteOnly.requiresAiFallback, false);
    const whiteCalc = calculateFoodItemNutrition({
      foodKey: eggWhiteOnly.detectedFoodKey,
      weightGrams: 100,
      cookingMethod: 'rebus',
      weightState: 'cooked',
    });
    assert.ok(whiteCalc.caloriesKcal <= 60 && whiteCalc.fatG < 1, 'Egg whites must be ~52 kcal and near 0g fat (no yolk)');

    // 5. Nasi goreng telur & Nasi goreng telur tanpa kecap -> composite & negative modifier preserved
    const nasiGorengTelur = identifyFoodWithLocalFallback('Nasi goreng telur', 'id');
    assert.equal(nasiGorengTelur.requiresAiFallback, true);
    assert.equal(nasiGorengTelur.originalQuery, 'Nasi goreng telur');

    const nasiGorengTanpaKecap = identifyFoodWithLocalFallback('Nasi goreng telur tanpa kecap', 'id');
    assert.equal(nasiGorengTanpaKecap.requiresAiFallback, true);
    assert.ok(
      nasiGorengTanpaKecap.foodAttributes?.negativeModifiers?.includes('kecap'),
      'Must preserve "tanpa kecap" negative modifier'
    );
    assert.equal(
      nasiGorengTanpaKecap.detectedExtras.some((e) => e.id === 'kecap_manis' || e.extraId === 'kecap_manis'),
      false,
      'Must NEVER add kecap_manis when user specifies tanpa kecap'
    );

    // 6. Tempe goreng tepung -> matches tempe with goreng_tepung batter & frying oil
    const tempeTepung = identifyFoodWithLocalFallback('Tempe goreng tepung 100g', 'id');
    assert.equal(tempeTepung.detectedFoodKey, 'tempe');
    assert.equal(tempeTepung.cookingMethod, 'goreng_tepung');
    const tempeBoiledCalc = calculateFoodItemNutrition({
      foodKey: 'tempe',
      weightGrams: 100,
      cookingMethod: 'kukus',
      weightState: 'cooked',
    });
    const tempeTepungCalc = calculateFoodItemNutrition({
      foodKey: 'tempe',
      weightGrams: 100,
      cookingMethod: 'goreng_tepung',
      weightState: 'cooked',
    });
    assert.ok(tempeTepungCalc.carbsG > tempeBoiledCalc.carbsG + 10, 'Tempe goreng tepung must include batter flour carbs');
    assert.ok(tempeTepungCalc.caloriesKcal > tempeBoiledCalc.caloriesKcal + 100, 'Tempe goreng tepung must include batter & oil calories');

    // 7. Ultra Milk Mocha -> exact flavor match, distinct from Full Cream
    const ultraMocha = identifyFoodWithLocalFallback('Ultra Milk Mocha', 'id', { itemKindHint: 'beverage' });
    assert.equal(ultraMocha.detectedFoodKey, 'ultra_milk_mocha');
    assert.notEqual(ultraMocha.detectedFoodKey, 'ultra_milk_full_cream');

    // 8. Unlisted composite accompaniment free-text food -> preserves full dish identity & sends to smart fallback
    const toastPeanut = identifyFoodWithLocalFallback('Roti gandum dengan selai kacang', 'id');
    assert.equal(toastPeanut.detectedFoodKey, undefined, 'Must NOT silently strip selai kacang and return plain roti_gandum');
    assert.equal(toastPeanut.requiresAiFallback, true);
    assert.equal(toastPeanut.originalQuery, 'Roti gandum dengan selai kacang');
  });
});
