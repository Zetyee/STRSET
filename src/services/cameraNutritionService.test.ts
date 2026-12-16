import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  addManualPlateComponent,
  assertNoImagePayloadInStorageData,
  buildConfirmedPhotoLoggedItems,
  CAMERA_PHOTO_PRIVACY_POLICY,
  findBestStartsetFoodMatch,
  getContextualAddOnsForComponent,
  recalculatePlateSessionTotals,
  reconcilePhotoAnalysisWithStartsetDB,
  recomputePlateComponentNutrition,
  sanitizeLoggedFoodItemForPersistence,
  shouldHideRawCookedControl,
  updateComponentNameAndRematch,
} from './cameraNutritionService';
import { resolveUserCountryOfOrigin } from '../data/countries';
import { STANDARD_EXTRAS_REGISTRY } from '../data/nutritionFoodRegistry';
import { StorageService } from './storageService';
import { calculateDailyNutritionProgress } from './nutritionEngine';
import { computeUserNutritionTargets, getRemainingMacroFoodRecommendations } from './physicalGoalService';
import { PhotoFoodRecognitionRawResponse, UserProfile } from '../types';

// Ephemeral in-memory localStorage polyfill for Node unit tests
function installMockLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };
  (globalThis as any).localStorage = mockStorage;
  return store;
}

function makePremiumTestUser(overrides: Partial<UserProfile> = {}): UserProfile {
  const now = Date.now();
  return {
    id: 'test-cam-user',
    name: 'Test Camera User',
    username: 'test_cam',
    email: 'camtest@startset.local',
    createdAt: '2026-01-01T00:00:00.000Z',
    membershipTier: 'premium',
    subscriptionStatus: 'premium_active',
    premiumAccessEnabled: true,
    premiumStartedAt: new Date(now - 86400_000).toISOString(),
    premiumExpiresAt: new Date(now + 29 * 86400_000).toISOString(),
    countryOfOrigin: 'ID',
    halalPriority: true,
    dietaryPreference: 'all',
    foodAllergies: [],
    dislikedFoods: [],
    activePhysicalGoal: 'lean_gain',
    completedWorkouts: {
      '2026-02-01': {
        programId: 'prog_test',
        dayNumber: 1,
        completedExercises: ['ex_squat'],
        durationMinutes: 45,
        completedDate: '2026-02-01',
      },
    },
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
      muscleStrategy: 'lean_gain',
      age: 24,
      gender: 'male',
      weightKg: 68,
      heightCm: 174,
      targetWeightKg: 72,
      activityLevel: 'moderately_active',
      countryOfOrigin: 'ID',
      halalPriority: true,
      dietaryPreference: 'all',
    },
    mealLogs: {
      '2026-02-09': {
        date: '2026-02-09',
        items: [
          {
            id: 'hist_item_1',
            name: 'Oatmeal Matang',
            weightGrams: 150,
            cookingMethod: 'rebus',
            weightState: 'cooked',
            extras: [],
            mealType: 'breakfast',
            caloriesKcal: 180,
            proteinG: 6,
            carbsG: 30,
            fatG: 3.5,
            fiberG: 4,
            loggedAt: '2026-02-09T08:00:00.000Z',
          },
        ],
        totalCalories: 180,
        totalProtein: 6,
        totalCarbs: 30,
        totalFat: 3.5,
        totalFiber: 4,
      },
    },
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-02-10',
    streakDays: 1,
    lastActiveDate: '2026-02-10',
    ...overrides,
  };
}

describe('AI Camera Nutrition Tracker — 12 Mandatory Scenarios & Privacy Audit', () => {
  let lsStore: Map<string, string>;

  beforeEach(() => {
    lsStore = installMockLocalStorage();
    const user = makePremiumTestUser();
    StorageService.saveCurrentUser(user, { skipSyncListener: true });
  });

  it('Scenario 1: Single food item matched against STARTSET DB computes valid macros', () => {
    const user = makePremiumTestUser();
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'recognized',
      dishSummary: 'Dada Ayam Panggang 150g',
      isMultiComponent: false,
      imageQualityIssues: [],
      overallConfidence: 'high',
      components: [
        {
          name: 'Dada ayam panggang',
          nameEn: 'Grilled chicken breast',
          role: 'main',
          category: 'protein',
          estimatedAmount: 150,
          unit: 'g',
          cookingMethod: 'panggang',
          portionConfidence: 'high',
          referencePer100g: { caloriesKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
          halalAlert: 'clear',
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.components.length, 1);
    assert.equal(session.components[0].nutritionSource, 'startset_db');
    assert.ok(session.components[0].caloriesKcal > 180 && session.components[0].caloriesKcal < 320);
    assert.ok(session.components[0].proteinG >= 35);
    assert.equal(session.totalCalories, session.components[0].caloriesKcal);
  });

  it('Scenario 2: Multi-component plate separates main, carbs, vegetables, sauce & drink cleanly', () => {
    const user = makePremiumTestUser({ countryOfOrigin: 'ID', halalPriority: true });
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'recognized',
      dishSummary: 'Nasi Putih + Dada Ayam Bakar + Tumis Kangkung + Sambal + Air Putih',
      isMultiComponent: true,
      imageQualityIssues: [],
      overallConfidence: 'high',
      components: [
        {
          name: 'Nasi putih matang',
          role: 'side',
          category: 'carbohydrate',
          estimatedAmount: 150,
          unit: 'g',
          cookingMethod: 'kukus',
          portionConfidence: 'high',
          referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, fiberG: 0.4 },
          halalAlert: 'clear',
        },
        {
          name: 'Dada ayam bakar',
          role: 'main',
          category: 'protein',
          estimatedAmount: 120,
          unit: 'g',
          cookingMethod: 'bakar',
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
          halalAlert: 'clear',
        },
        {
          name: 'Kangkung tumis',
          role: 'side',
          category: 'vegetable_fiber',
          estimatedAmount: 100,
          unit: 'g',
          cookingMethod: 'tumis',
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 65, proteinG: 2.6, carbsG: 5, fatG: 3.5, fiberG: 2.1 },
          halalAlert: 'clear',
        },
        {
          name: 'Air putih',
          role: 'beverage',
          category: 'beverage',
          estimatedAmount: 300,
          unit: 'ml',
          cookingMethod: 'mentah',
          portionConfidence: 'high',
          referencePer100g: { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
          halalAlert: 'clear',
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.isMultiComponent, true);
    assert.equal(session.components.length, 4, 'Each plate component must stay separate');
    assert.equal(session.components[3].itemKind, 'beverage');
    assert.equal(session.components[3].unit, 'ml');
    assert.equal(session.countryMatchedLabel, 'Indonesia');
    const sumCal = session.components.reduce((acc, c) => acc + c.caloriesKcal, 0);
    assert.equal(session.totalCalories, sumCal);
  });

  it('Scenario 3: Mixed dish + Halal/Allergy/Dislike detection generates verified alerts and safe halal alternative', () => {
    const user = makePremiumTestUser({
      countryOfOrigin: 'JP',
      halalPriority: true,
      foodAllergies: ['shellfish'],
      dislikedFoods: ['teriyaki'],
    });

    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'recognized',
      dishSummary: 'Ramen Chashu Pork + Udang + Saus Teriyaki',
      isMultiComponent: true,
      imageQualityIssues: [],
      overallConfidence: 'medium',
      components: [
        {
          name: 'Chashu Pork & Mirin Broth',
          role: 'main',
          category: 'protein',
          estimatedAmount: 140,
          unit: 'g',
          cookingMethod: 'rebus',
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 260, proteinG: 18, carbsG: 4, fatG: 19, fiberG: 0 },
          halalAlert: 'clear', // Service must override via deterministic regex safety check!
        },
        {
          name: 'Udang goreng saus teriyaki',
          role: 'side',
          category: 'protein',
          estimatedAmount: 100,
          unit: 'g',
          cookingMethod: 'goreng',
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 185, proteinG: 20, carbsG: 8, fatG: 8, fiberG: 0 },
          suspectedAllergens: ['shellfish'],
          halalAlert: 'clear',
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.components[0].halalAlert, 'non_halal_warning');
    assert.ok(session.components[0].safeAlternative, 'Should propose strictly halal safe alternative');
    assert.ok(!/pork|babi|mirin|alcohol/i.test(session.components[0].safeAlternative!.foodName));

    assert.ok(session.components[1].allergyConflicts.includes('shellfish'));
    assert.ok(session.components[1].dislikeConflicts.includes('teriyaki'));
    assert.equal(session.components[1].halalAlert, 'verify_source');
    assert.ok(session.components[1].safeAlternative, 'Allergy conflict should propose safe halal alternative');
    assert.ok(!/udang|shrimp/i.test(session.components[1].safeAlternative!.foodName));
  });

  it('Scenario 4: Blurry photo preserves blurry status and flags uncertainty to user', () => {
    const user = makePremiumTestUser();
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'blurry',
      dishSummary: 'Gambar buram — kemungkinan nasi dan lauk ayam',
      isMultiComponent: true,
      imageQualityIssues: ['Foto buram karena motion blur; batas lauk kurang tajam.'],
      overallConfidence: 'low',
      portionUncertaintyReason: 'Perkiraan gram masih kasar karena fokus gambar kurang jelas.',
      components: [
        {
          name: 'Nasi putih',
          role: 'side',
          category: 'carbohydrate',
          estimatedAmount: 150,
          unit: 'g',
          cookingMethod: 'kukus',
          portionConfidence: 'low',
          referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, fiberG: 0.4 },
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.recognitionStatus, 'blurry');
    assert.equal(session.hasUncertainPortion, true);
    assert.equal(session.imageQualityIssues.length, 1);
  });

  it('Scenario 5: Poor lighting photo flags imageQualityIssues & hasUncertainPortion', () => {
    const user = makePremiumTestUser();
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'poor_lighting',
      dishSummary: 'Hidangan malam dalam pencahayaan redup',
      isMultiComponent: false,
      imageQualityIssues: ['Pencahayaan terlalu gelap untuk membedakan metode masak & minyak.'],
      overallConfidence: 'low',
      components: [
        {
          name: 'Ikan bakar',
          role: 'main',
          category: 'protein',
          estimatedAmount: 130,
          unit: 'g',
          cookingMethod: 'bakar',
          portionConfidence: 'low',
          referencePer100g: { caloriesKcal: 145, proteinG: 22, carbsG: 0, fatG: 5.5, fiberG: 0 },
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.recognitionStatus, 'poor_lighting');
    assert.equal(session.hasUncertainPortion, true);
    assert.ok(session.imageQualityIssues[0].toLowerCase().includes('gelap'));
  });

  it('Scenario 6: Unrecognized or non-food photo discards fabricated items cleanly (0 components)', () => {
    const user = makePremiumTestUser();
    const nonFoodRaw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'non_food',
      dishSummary: 'Bukan objek makanan',
      isMultiComponent: false,
      imageQualityIssues: ['Foto menampilkan meja kerja / dokumen, bukan makanan.'],
      overallConfidence: 'low',
      components: [
        // Even if model hallucinated something, reconciliation enforces empty components for non_food!
        {
          name: 'Mock hallucinated item',
          role: 'main',
          category: 'mixed_food',
          estimatedAmount: 100,
          unit: 'g',
          cookingMethod: 'other',
          portionConfidence: 'low',
          referencePer100g: { caloriesKcal: 200, proteinG: 10, carbsG: 20, fatG: 8, fiberG: 1 },
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(nonFoodRaw, { user, lang: 'id' });
    assert.equal(session.recognitionStatus, 'non_food');
    assert.equal(session.components.length, 0);
    assert.equal(session.totalCalories, 0);
  });

  it('Scenario 7: Uncertain portion highlights portionUncertaintyReason + hasUncertainPortion without claiming exactness', () => {
    const user = makePremiumTestUser();
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'uncertain_portion',
      dishSummary: 'Mangkuk sup daging (kedalaman mangkuk tidak terlihat)',
      isMultiComponent: false,
      imageQualityIssues: [],
      overallConfidence: 'low',
      portionUncertaintyReason: 'Kedalaman mangkuk tertutup sehingga gramasi daging & kuah perlu disesuaikan manual.',
      components: [
        {
          name: 'Sup daging sapi',
          role: 'main',
          category: 'mixed_food',
          estimatedAmount: 250,
          unit: 'g',
          cookingMethod: 'rebus',
          portionConfidence: 'low',
          referencePer100g: { caloriesKcal: 110, proteinG: 10, carbsG: 6, fatG: 4.5, fiberG: 1 },
        },
      ],
    };

    const session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });
    assert.equal(session.recognitionStatus, 'uncertain_portion');
    assert.equal(session.hasUncertainPortion, true);
    assert.ok(session.portionUncertaintyReason?.includes('disesuaikan'));
  });

  it('Scenario 8: User edits food name, edits grams, deletes wrong item, and adds missed item with live total recalc', () => {
    const user = makePremiumTestUser();
    const raw: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: 'recognized',
      dishSummary: 'Piring makan siang',
      isMultiComponent: true,
      imageQualityIssues: [],
      overallConfidence: 'medium',
      components: [
        {
          name: 'Nasi putih',
          role: 'side',
          category: 'carbohydrate',
          estimatedAmount: 150,
          unit: 'g',
          cookingMethod: 'kukus',
          portionConfidence: 'medium',
          referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, fiberG: 0.4 },
        },
        {
          name: 'Salah deteksi kerupuk',
          role: 'sauce_topping',
          category: 'mixed_food',
          estimatedAmount: 40,
          unit: 'g',
          cookingMethod: 'goreng',
          portionConfidence: 'low',
          referencePer100g: { caloriesKcal: 480, proteinG: 2, carbsG: 65, fatG: 22, fiberG: 0 },
        },
      ],
    };

    let session = reconcilePhotoAnalysisWithStartsetDB(raw, { user, lang: 'id' });

    // 1. Edit gramasi Nasi putih 150g -> 200g
    const editedGramRice = recomputePlateComponentNutrition({ ...session.components[0], amount: 200 }, 'id');
    assert.ok(editedGramRice.caloriesKcal > session.components[0].caloriesKcal);

    // 2. Delete misidentified component (#2)
    const remaining = [editedGramRice];

    // 3. Add missed component ("Telur rebus" 100g) & rename/rematch another
    const addedEgg = addManualPlateComponent({
      query: 'Telur ayam rebus',
      amount: 100,
      unit: 'g',
      user,
      lang: 'id',
    });
    assert.equal(addedEgg.nutritionSource, 'startset_db');

    const renamed = updateComponentNameAndRematch(remaining[0], 'Nasi merah matang', user, 'id');
    assert.equal(renamed.nutritionSource, 'startset_db');

    session = recalculatePlateSessionTotals({
      ...session,
      components: [renamed, addedEgg],
    });

    assert.equal(session.components.length, 2);
    assert.equal(session.totalCalories, renamed.caloriesKcal + addedEgg.caloriesKcal);
  });

  it('Scenario 9: User cancels analysis -> nothing saved to mealLogs', () => {
    const today = '2026-02-10';
    const userBefore = StorageService.getCurrentUser()!;
    const beforeCount = userBefore.mealLogs?.[today]?.items?.length || 0;

    // Simulate analyzing photo in UI state, then user hits Batalkan without calling saveFoodItemsBatch
    reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Test canceled meal',
        isMultiComponent: false,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Tempe goreng',
            role: 'side',
            category: 'protein',
            estimatedAmount: 80,
            unit: 'g',
            cookingMethod: 'goreng',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 250, proteinG: 16, carbsG: 10, fatG: 16, fiberG: 2 },
          },
        ],
      },
      { user: userBefore, lang: 'id' }
    );

    const userAfter = StorageService.getCurrentUser()!;
    assert.equal(userAfter.mealLogs?.[today]?.items?.length || 0, beforeCount);
    assert.ok(userAfter.mealLogs?.['2026-02-09']?.items?.length === 1, 'Prior history preserved');
  });

  it('Scenario 10: Confirm & Save updates todayMealLog, totals, remaining macro budget, & preserves history', () => {
    const today = '2026-02-10';
    const user = StorageService.getCurrentUser()!;
    const { targets, safetyGuard } = computeUserNutritionTargets(user, undefined, 'id');

    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Dada Ayam + Nasi Putih + Air Putih',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Nasi putih matang',
            role: 'side',
            category: 'carbohydrate',
            estimatedAmount: 150,
            unit: 'g',
            cookingMethod: 'kukus',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, fiberG: 0.4 },
          },
          {
            name: 'Dada ayam panggang',
            role: 'main',
            category: 'protein',
            estimatedAmount: 150,
            unit: 'g',
            cookingMethod: 'panggang',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
          },
          {
            name: 'Air putih',
            role: 'beverage',
            category: 'beverage',
            estimatedAmount: 350,
            unit: 'ml',
            cookingMethod: 'mentah',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
          },
        ],
      },
      { user, lang: 'id', targets, safetyGuard, confirmationId: 'grp_confirm_01' }
    );

    const loggedItems = buildConfirmedPhotoLoggedItems({
      session,
      mealType: 'lunch',
      lang: 'id',
      loggedAtIso: '2026-02-10T12:30:00.000Z',
    });

    const saveRes = StorageService.saveFoodItemsBatch(loggedItems, today, session.confirmationId);
    assert.equal(saveRes.skippedDuplicate, false);
    assert.equal(saveRes.savedCount, 3);
    assert.ok(saveRes.user);

    const updatedLog = saveRes.user!.mealLogs![today];
    assert.equal(updatedLog.items.length, 3);
    assert.equal(updatedLog.totalCalories, session.totalCalories);
    assert.ok(saveRes.user!.mealLogs!['2026-02-09']?.items?.length === 1, 'Previous date log must stay intact');

    // Sync check with Dashboard Progress & Remaining Food Recommendation
    const progress = calculateDailyNutritionProgress(updatedLog, targets);
    assert.equal(progress.consumedCalories, session.totalCalories);
    assert.equal(progress.remainingCalories, Math.max(0, targets.dailyCalories - session.totalCalories));

    const remainingRec = getRemainingMacroFoodRecommendations({
      goal: 'lean_gain',
      targets,
      mealLog: updatedLog,
      user: saveRes.user!,
      lang: 'id',
      limit: 3,
    });
    assert.equal(
      remainingRec.remainingCalories,
      Math.max(0, targets.dailyCalories - session.totalCalories)
    );
  });

  it('Scenario 11: Double-submit / repeated Confirm click is strictly idempotent via confirmationGroupId', () => {
    const today = '2026-02-10';
    const user = StorageService.getCurrentUser()!;
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Tempe + Telur',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Telur rebus',
            role: 'main',
            category: 'protein',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'rebus',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 155, proteinG: 13, carbsG: 1.1, fatG: 11, fiberG: 0 },
          },
        ],
      },
      { user, lang: 'id', confirmationId: 'grp_idempotent_77' }
    );

    const items = buildConfirmedPhotoLoggedItems({ session, mealType: 'snack', lang: 'id' });
    const first = StorageService.saveFoodItemsBatch(items, today, session.confirmationId);
    const second = StorageService.saveFoodItemsBatch(items, today, session.confirmationId);

    assert.equal(first.savedCount, 1);
    assert.equal(first.skippedDuplicate, false);
    assert.equal(second.savedCount, 0);
    assert.equal(second.skippedDuplicate, true);
    assert.equal(second.user!.mealLogs![today].items.length, 1);
    assert.equal(second.user!.mealLogs![today].totalCalories, session.totalCalories);
  });

  it('Scenario 12: Zero-Retention Privacy Verification — zero photos, base64, data:image, or blob URLs stored anywhere', () => {
    // 1. Policy copy honestly states ephemeral server transmission (does not claim 100% local on-device)
    assert.ok(CAMERA_PHOTO_PRIVACY_POLICY.id.includes('Gemini Vision AI'));
    assert.ok(!CAMERA_PHOTO_PRIVACY_POLICY.id.toLowerCase().includes('100% di perangkat'));

    // 2. Poisoned item with image keys/data URLs gets strictly scrubbed
    const dirtyItem: any = {
      id: 'dirty_1',
      name: 'Nasi Putih',
      weightGrams: 150,
      cookingMethod: 'kukus',
      weightState: 'cooked',
      extras: [],
      mealType: 'lunch',
      caloriesKcal: 195,
      proteinG: 4,
      carbsG: 42,
      fatG: 0.5,
      fiberG: 0.6,
      loggedAt: '2026-02-10T12:00:00.000Z',
      imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      photoData: '/9j/4AAQSkZJRg==',
      imageBase64: 'AAAA',
      previewUrl: 'blob:https://app.example/123',
      blobUrl: 'blob:https://app.example/456',
      notes: 'data:image/png;base64,iVBORw0KGgo=',
    };

    const sanitized = sanitizeLoggedFoodItemForPersistence(dirtyItem);
    assert.equal(assertNoImagePayloadInStorageData(sanitized), true);

    // 3. Even saving dirtyItem directly via StorageService scrubs all image keys before persisting
    const savedUser = StorageService.saveFoodItem(dirtyItem, '2026-02-10');
    assert.ok(savedUser);
    assert.equal(assertNoImagePayloadInStorageData(savedUser), true);

    // 4. Inspect full serialized localStorage store for any image leakage
    for (const [, serialized] of lsStore.entries()) {
      assert.ok(!serialized.includes('data:image/'), 'No data:image/ in localStorage');
      assert.ok(!serialized.includes('blob:'), 'No blob: URL in localStorage');
      assert.ok(!serialized.includes('"imageBase64"'), 'No imageBase64 key in localStorage');
      assert.ok(!serialized.includes('"photoData"'), 'No photoData key in localStorage');
    }

    // 5. Nutrition Safety Guard integration check: under-18 profile keeps protective notice
    const teenUser = makePremiumTestUser({
      assessment: {
        ...makePremiumTestUser().assessment!,
        age: 17,
      },
    });
    const { targets: teenTargets, safetyGuard: teenSafetyGuard } = computeUserNutritionTargets(
      teenUser,
      undefined,
      'id'
    );
    assert.equal(teenSafetyGuard.isUnder18, true);
    const teenSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Ayam Panggang',
        isMultiComponent: false,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Dada ayam panggang',
            role: 'main',
            category: 'protein',
            estimatedAmount: 120,
            unit: 'g',
            cookingMethod: 'panggang',
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 },
          },
        ],
      },
      {
        user: teenUser,
        lang: 'id',
        targets: teenTargets,
        safetyGuard: teenSafetyGuard,
      }
    );
    assert.ok(teenSession.safetyGuardNotice?.includes('18 tahun'));
  });

  it('Scenario 13 (P0): False-positive regressions blocked — Es Teh Manis, Tea, Taoge, Kuah Soto, Kerupuk, Rawon, Bumbu Kacang', () => {
    const user = makePremiumTestUser();

    // 1. Es teh manis must match es_teh_manis (ml beverage), NEVER boiled_sweet_potato
    const esTeh = findBestStartsetFoodMatch({
      name: 'Es teh manis',
      nameEn: 'Sweet iced tea',
      category: 'beverage',
      itemKind: 'beverage',
      referencePer100g: { caloriesKcal: 36 },
      lang: 'id',
    });
    assert.equal(esTeh.detectedFoodKey, 'es_teh_manis');
    assert.equal(esTeh.itemKind, 'beverage');

    // 2. Unsweetened / plain tea must NEVER match steamed sweet potato via "tea" in "steamed"
    const tea = findBestStartsetFoodMatch({
      name: 'Tea',
      nameEn: 'Unsweetened iced tea',
      category: 'beverage',
      itemKind: 'beverage',
      referencePer100g: { caloriesKcal: 2 },
      lang: 'en',
    });
    assert.equal(tea.detectedFoodKey, 'teh_tawar');
    assert.equal(tea.itemKind, 'beverage');

    // 3. Taoge mentah must match taoge (~30 kcal/100g), NEVER extra virgin olive oil (884 kcal/100g)
    const taoge = findBestStartsetFoodMatch({
      name: 'Taoge mentah',
      nameEn: 'Raw bean sprouts',
      category: 'vegetable_fiber',
      weightState: 'raw',
      referencePer100g: { caloriesKcal: 30 },
      lang: 'id',
    });
    assert.equal(taoge.detectedFoodKey, 'taoge');
    assert.ok((taoge.referencePer100g?.caloriesKcal || 0) < 50);

    // 4. Kuah soto / Soto ayam must match soto_ayam (~85 kcal/100g), NEVER chicken breast (~165 kcal/100g)
    const soto = findBestStartsetFoodMatch({
      name: 'Kuah soto ayam',
      nameEn: 'Soto ayam chicken soup',
      category: 'mixed_food',
      referencePer100g: { caloriesKcal: 85 },
      lang: 'id',
    });
    assert.equal(soto.detectedFoodKey, 'soto_ayam');
    assert.equal(soto.referencePer100g?.caloriesKcal, 85);

    // 5. Kerupuk putih must match kerupuk_putih (~473 kcal/100g), NEVER egg_whites (~52 kcal/100g)
    const kerupuk = findBestStartsetFoodMatch({
      name: 'Kerupuk putih goreng',
      nameEn: 'White crackers',
      category: 'carbohydrate',
      referencePer100g: { caloriesKcal: 470 },
      lang: 'id',
    });
    assert.equal(kerupuk.detectedFoodKey, 'kerupuk_putih');
    assert.ok((kerupuk.referencePer100g?.caloriesKcal || 0) > 400);

    // 6. Rawon must match rawon_sapi, NEVER plain lean beef; Bumbu kacang must NEVER match whole dry roasted peanuts
    const rawon = findBestStartsetFoodMatch({
      name: 'Rawon daging sapi',
      category: 'mixed_food',
      referencePer100g: { caloriesKcal: 110 },
      lang: 'id',
    });
    assert.equal(rawon.detectedFoodKey, 'rawon_sapi');

    const bumbuKacang = findBestStartsetFoodMatch({
      name: 'Bumbu kacang',
      nameEn: 'Peanut sauce',
      role: 'sauce_topping',
      category: 'healthy_fat',
      referencePer100g: { caloriesKcal: 268 },
      lang: 'id',
    });
    assert.equal(bumbuKacang.detectedFoodKey, 'bumbu_kacang');
    assert.ok((bumbuKacang.referencePer100g?.caloriesKcal || 0) < 350);

    // 7. Tumis Kangkung / Water Spinach must match kangkung (food, g), NEVER air_putih via "water"
    const kangkung = findBestStartsetFoodMatch({
      name: 'Tumis Kangkung',
      nameEn: 'Stir-fried Water Spinach',
      role: 'side',
      category: 'vegetable_fiber',
      cookingMethod: 'tumis',
      referencePer100g: { caloriesKcal: 65 },
      lang: 'id',
    });
    assert.equal(kangkung.detectedFoodKey, 'kangkung');
    assert.equal(kangkung.itemKind, 'food');
    assert.ok((kangkung.referencePer100g?.caloriesKcal || 0) > 0);

    // End-to-end plate reconciliation sanity
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Soto Ayam + Kerupuk + Taoge + Es Teh Manis',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Soto ayam',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 300,
            unit: 'g',
            cookingMethod: 'rebus',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 85, proteinG: 7.2, carbsG: 5.8, fatG: 3.6, fiberG: 0.6 },
          },
          {
            name: 'Kerupuk putih',
            role: 'side',
            category: 'carbohydrate',
            estimatedAmount: 20,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 473, proteinG: 3, carbsG: 68, fatG: 21, fiberG: 0.5 },
          },
          {
            name: 'Taoge mentah',
            role: 'side',
            category: 'vegetable_fiber',
            estimatedAmount: 40,
            unit: 'g',
            cookingMethod: 'mentah',
            weightState: 'raw',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 30, proteinG: 3, carbsG: 5.9, fatG: 0.2, fiberG: 1.8 },
          },
          {
            name: 'Es teh manis',
            role: 'beverage',
            category: 'beverage',
            estimatedAmount: 250,
            unit: 'ml',
            cookingMethod: 'mentah',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 36, proteinG: 0, carbsG: 9, fatG: 0, fiberG: 0 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    assert.equal(session.components[0].detectedFoodKey, 'soto_ayam');
    assert.equal(session.components[1].detectedFoodKey, 'kerupuk_putih');
    assert.equal(session.components[2].detectedFoodKey, 'taoge');
    assert.equal(session.components[3].detectedFoodKey, 'es_teh_manis');
    assert.equal(session.components[3].unit, 'ml');
  });

  it('Scenario 14 (P0): Prepared Indonesian dishes & noodles do not collapse to Nasi Putih, Dada Ayam, or Telur Ayam', () => {
    const nasiUduk = findBestStartsetFoodMatch({ name: 'Nasi uduk santan', category: 'carbohydrate', lang: 'id' });
    const nasiKuning = findBestStartsetFoodMatch({ name: 'Nasi kuning', category: 'carbohydrate', lang: 'id' });
    const nasiGoreng = findBestStartsetFoodMatch({ name: 'Nasi goreng', category: 'mixed_food', lang: 'id' });
    const ayamGoreng = findBestStartsetFoodMatch({ name: 'Ayam goreng kuning', category: 'protein', lang: 'id' });
    const ayamBakar = findBestStartsetFoodMatch({ name: 'Ayam bakar kecap', category: 'protein', lang: 'id' });
    const oporAyam = findBestStartsetFoodMatch({ name: 'Opor ayam', category: 'protein', lang: 'id' });
    const bihun = findBestStartsetFoodMatch({ name: 'Bihun goreng', category: 'carbohydrate', lang: 'id' });
    const mieTelur = findBestStartsetFoodMatch({ name: 'Mie telur rebus', category: 'carbohydrate', lang: 'id' });
    const tahuTelur = findBestStartsetFoodMatch({ name: 'Tahu telur goreng', category: 'protein', lang: 'id' });

    assert.equal(nasiUduk.detectedFoodKey, 'nasi_uduk');
    assert.equal(nasiKuning.detectedFoodKey, 'nasi_kuning');
    assert.equal(nasiGoreng.detectedFoodKey, 'nasi_goreng');
    assert.equal(ayamGoreng.detectedFoodKey, 'ayam_goreng');
    assert.equal(ayamBakar.detectedFoodKey, 'ayam_bakar');
    assert.equal(oporAyam.detectedFoodKey, 'opor_ayam');
    assert.equal(bihun.detectedFoodKey, 'bihun_goreng');
    assert.equal(mieTelur.detectedFoodKey, 'mie_telur');
    assert.equal(tahuTelur.detectedFoodKey, 'tahu_telur');
  });

  it('Scenario 15 (P0): Zero Double-Counting — prepared dishes with oil/santan skip cooking method oil penalty while user extras still add', () => {
    const user = makePremiumTestUser();
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Goreng 200g + Ayam Goreng 100g + Bawang Goreng 10g',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Nasi goreng',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 200,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 190, proteinG: 5.2, carbsG: 26.5, fatG: 7.0, fiberG: 1.0 },
          },
          {
            name: 'Ayam goreng',
            role: 'main',
            category: 'protein',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 245, proteinG: 23.0, carbsG: 2.5, fatG: 15.8, fiberG: 0 },
          },
          {
            name: 'Bawang goreng',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 10,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 530, proteinG: 4.5, carbsG: 45, fatG: 37, fiberG: 3 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    // Nasi goreng 200g = 2 * (5.2*4 + 26.5*4 + 7*9) = 2 * 189.8 = 380 kcal (NOT 540 kcal from extra frying oil!)
    const ng = session.components[0];
    assert.equal(ng.isPreparedNutritionIncluded, true);
    assert.ok(ng.caloriesKcal >= 370 && ng.caloriesKcal <= 395, `Expected ~380 kcal without oil double count, got ${ng.caloriesKcal}`);

    // Ayam goreng 100g = ~244 kcal (NOT 325 kcal!)
    const ag = session.components[1];
    assert.ok(ag.caloriesKcal >= 235 && ag.caloriesKcal <= 255, `Expected ~244 kcal without oil double count, got ${ag.caloriesKcal}`);

    // Bawang goreng 10g = ~53 kcal (NOT 135 kcal!)
    const bg = session.components[2];
    assert.ok(bg.caloriesKcal >= 48 && bg.caloriesKcal <= 58, `Expected ~53 kcal without oil double count, got ${bg.caloriesKcal}`);

    // Toggling an explicit user extra (e.g. + Minyak 10g = +88-90 kcal) must add deterministically
    const oilReg = STANDARD_EXTRAS_REGISTRY.find((r) => r.id === 'minyak_goreng')!;
    const withExtra = recomputePlateComponentNutrition(
      {
        ...ng,
        extras: [
          {
            id: 'extra_test_oil',
            extraId: oilReg.id,
            name: oilReg.nameId,
            nameEn: oilReg.nameEn,
            type: oilReg.type,
            amountGrams: 10,
            caloriesKcal: 88,
            proteinG: 0,
            carbsG: 0,
            fatG: 10,
            fiberG: 0,
          },
        ],
      },
      'id'
    );
    assert.equal(withExtra.caloriesKcal, ng.caloriesKcal + 90);
  });

  it('Scenario 16 (P1): Raw vs Cooked weightState distinguishes Beras Merah Mentah (352 kcal) vs Matang (111 kcal)', () => {
    const user = makePremiumTestUser();
    const rawSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Beras merah mentah 100g',
        isMultiComponent: false,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Nasi merah',
            role: 'main',
            category: 'carbohydrate',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'mentah',
            weightState: 'raw',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 352, proteinG: 7.5, carbsG: 75, fatG: 2.5, fiberG: 3.5 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    assert.equal(rawSession.components[0].detectedFoodKey, 'nasi_merah');
    assert.equal(rawSession.components[0].weightState, 'raw');
    assert.ok(rawSession.components[0].caloriesKcal >= 330 && rawSession.components[0].caloriesKcal <= 370);

    // Toggling to cooked recomputes cleanly to ~111 kcal/100g
    const cookedToggle = recomputePlateComponentNutrition(
      { ...rawSession.components[0], weightState: 'cooked' },
      'id'
    );
    assert.equal(cookedToggle.weightState, 'cooked');
    assert.ok(cookedToggle.caloriesKcal >= 100 && cookedToggle.caloriesKcal <= 125);

    // Confirming preserves weightState in LoggedFoodItem
    const confirmedRaw = buildConfirmedPhotoLoggedItems({ session: rawSession, mealType: 'lunch', lang: 'id' });
    assert.equal(confirmedRaw[0].weightState, 'raw');
  });

  it('Scenario 17 (P1): Communal platter, buffet tray, distant (<10%) frame, and >1500 kcal sanity warnings enforce portion confirmation', () => {
    const user = makePremiumTestUser();
    const communalSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Tumpeng / Prasmanan Keluarga',
        isMultiComponent: true,
        portionScope: 'communal_platter',
        estimatedFrameCoveragePct: 8,
        imageQualityIssues: [],
        overallConfidence: 'medium',
        components: [
          {
            name: 'Nasi kuning',
            role: 'side',
            category: 'carbohydrate',
            estimatedAmount: 900,
            unit: 'g',
            cookingMethod: 'kukus',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 177, proteinG: 3.1, carbsG: 28.5, fatG: 5.6, fiberG: 0.7 },
          },
          {
            name: 'Ayam goreng',
            role: 'main',
            category: 'protein',
            estimatedAmount: 300,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 245, proteinG: 23, carbsG: 2.5, fatG: 15.8, fiberG: 0 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    assert.equal(communalSession.portionScope, 'communal_platter');
    assert.equal(communalSession.hasUncertainPortion, true);
    assert.equal(communalSession.requiresPortionConfirmation, true);
    assert.ok((communalSession.portionWarnings?.length || 0) >= 3);
    assert.ok(communalSession.portionWarnings!.some((w) => w.toLowerCase().includes('piring saji bersama')));
    assert.ok(communalSession.portionWarnings!.some((w) => w.includes('8%')));
    assert.ok(communalSession.portionWarnings!.some((w) => w.includes('1.500 kkal')));
  });

  it('Scenario 18 (P0): Unrecognized exotic regional sauce uses AI Visual Estimate rather than forcing a bad DB match', () => {
    const user = makePremiumTestUser();
    const unknownMatch = findBestStartsetFoodMatch({
      name: 'Saus andaliman hijau khas batak',
      nameEn: 'Green Batak andaliman chili relish',
      role: 'sauce_topping',
      category: 'healthy_fat',
      referencePer100g: { caloriesKcal: 95, proteinG: 1.5, carbsG: 7, fatG: 6.5, fiberG: 2 },
      lang: 'id',
    });
    assert.equal(unknownMatch.detectedFoodKey, undefined);
    assert.equal(unknownMatch.referencePer100g, undefined);

    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Saus andaliman',
        isMultiComponent: false,
        imageQualityIssues: [],
        overallConfidence: 'medium',
        components: [
          {
            name: 'Saus andaliman hijau khas batak',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 30,
            unit: 'g',
            cookingMethod: 'mentah',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 95, proteinG: 1.5, carbsG: 7, fatG: 6.5, fiberG: 2 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    assert.equal(session.components[0].nutritionSource, 'ai_visual_estimate');
    assert.ok(session.components[0].caloriesKcal >= 25 && session.components[0].caloriesKcal <= 35);
  });

  it('Scenario 19 (Stage 3A P0 & P1): 10 Mandatory Semantic Matching Cases & Zero Double-Counting', () => {
    const user = makePremiumTestUser();

    // 1. Sambal Goreng Ati Ampela & Sambal Goreng Kentang MUST NOT match sambal_ulek -> AI Visual Estimate
    const sambalAti = findBestStartsetFoodMatch({
      name: 'Sambal Goreng Ati Ampela',
      category: 'protein',
      role: 'side',
      cookingMethod: 'tumis',
      referencePer100g: { caloriesKcal: 175, proteinG: 14, carbsG: 6, fatG: 10.5, fiberG: 0.8 },
      lang: 'id',
    });
    assert.equal(sambalAti.detectedFoodKey, undefined);
    assert.equal(sambalAti.referencePer100g, undefined);

    const sambalKentang = findBestStartsetFoodMatch({
      name: 'Sambal Goreng Kentang',
      category: 'mixed_food',
      role: 'side',
      cookingMethod: 'goreng',
      referencePer100g: { caloriesKcal: 148, proteinG: 2.5, carbsG: 18, fatG: 7.5, fiberG: 2 },
      lang: 'id',
    });
    assert.equal(sambalKentang.detectedFoodKey, undefined);

    // 2. Valid chili sambals MUST still match sambal_ulek
    assert.equal(findBestStartsetFoodMatch({ name: 'Sambal Ulek', role: 'sauce_topping', lang: 'id' }).detectedFoodKey, 'sambal_ulek');
    assert.equal(findBestStartsetFoodMatch({ name: 'Sambal Terasi', role: 'sauce_topping', lang: 'id' }).detectedFoodKey, 'sambal_ulek');
    assert.equal(findBestStartsetFoodMatch({ name: 'Sambal Bawang', role: 'sauce_topping', lang: 'id' }).detectedFoodKey, 'sambal_ulek');

    // 3. Tahu Goreng vs Tahu Putih separation (with absorbed oil included & zero double-counting)
    const tahuGoreng = findBestStartsetFoodMatch({
      name: 'Tahu Goreng',
      category: 'protein',
      cookingMethod: 'goreng',
      referencePer100g: { caloriesKcal: 165, proteinG: 10, carbsG: 2.5, fatG: 12.8, fiberG: 0.4 },
      lang: 'id',
    });
    assert.equal(tahuGoreng.detectedFoodKey, 'tahu_goreng');
    assert.equal(tahuGoreng.isPreparedNutritionIncluded, true);

    const tahuPutih = findBestStartsetFoodMatch({
      name: 'Tahu Putih',
      category: 'protein',
      cookingMethod: 'kukus',
      referencePer100g: { caloriesKcal: 76, proteinG: 8, carbsG: 1.9, fatG: 4.8, fiberG: 0.3 },
      lang: 'id',
    });
    assert.equal(tahuPutih.detectedFoodKey, 'tahu_putih');

    // 4. Tahu Bakso Goreng MUST NOT match bakso_sapi or tahu_putih -> AI Visual Estimate
    const tahuBakso = findBestStartsetFoodMatch({
      name: 'Tahu Bakso Goreng',
      category: 'protein',
      cookingMethod: 'goreng',
      referencePer100g: { caloriesKcal: 215, proteinG: 11, carbsG: 14, fatG: 12.8, fiberG: 0.8 },
      lang: 'id',
    });
    assert.equal(tahuBakso.detectedFoodKey, undefined);
    assert.equal(tahuBakso.referencePer100g, undefined);

    // 5. Compound Tahu dan Tempe Goreng must NOT collapse solely into tempe
    const compoundTahuTempe = findBestStartsetFoodMatch({
      name: 'Tahu dan Tempe Goreng',
      category: 'protein',
      cookingMethod: 'goreng',
      referencePer100g: { caloriesKcal: 215, proteinG: 14.5, carbsG: 6, fatG: 15, fiberG: 2.6 },
      lang: 'id',
    });
    assert.equal(compoundTahuTempe.detectedFoodKey, undefined);

    // 6. Egg preparations: Telur Rebus vs Telur Mata Sapi vs Telur Dadar
    const telurRebus = findBestStartsetFoodMatch({ name: 'Telur Rebus', category: 'protein', cookingMethod: 'rebus', lang: 'id' });
    const telurMataSapi = findBestStartsetFoodMatch({ name: 'Telur Mata Sapi', category: 'protein', cookingMethod: 'goreng', lang: 'id' });
    const telurDadar = findBestStartsetFoodMatch({ name: 'Telur Dadar', category: 'protein', cookingMethod: 'goreng', lang: 'id' });
    assert.equal(telurRebus.detectedFoodKey, 'telur_ayam');
    assert.equal(telurMataSapi.detectedFoodKey, 'telur_mata_sapi');
    assert.equal(telurDadar.detectedFoodKey, 'telur_dadar');
    assert.equal(telurMataSapi.isPreparedNutritionIncluded, true);
    assert.equal(telurDadar.isPreparedNutritionIncluded, true);

    // 7. Acar vs Mixed Salad (must NEVER collapse to plain wortel!)
    const acar = findBestStartsetFoodMatch({ name: 'Acar Timun dan Wortel', category: 'vegetable_fiber', lang: 'id' });
    assert.equal(acar.detectedFoodKey, 'acar_timun');
    const seladaAcar = findBestStartsetFoodMatch({
      name: 'Selada dan Acar Timun Wortel',
      category: 'vegetable_fiber',
      referencePer100g: { caloriesKcal: 24, proteinG: 1.0, carbsG: 4.5, fatG: 0.2, fiberG: 1.6 },
      lang: 'id',
    });
    assert.notEqual(seladaAcar.detectedFoodKey, 'wortel');
    assert.equal(seladaAcar.detectedFoodKey, undefined);

    // 8. Bumbu Kacang Gado-gado & Nasi Goreng + Oil Zero Double-Counting check even if AI sends isPreparedNutritionIncluded: false
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Test 10 Kasus Stage 3A',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Tahu Goreng',
            role: 'side',
            category: 'protein',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: false, // Even if AI forgets flag, tahu_goreng DB entry must block extra oil
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 165, proteinG: 10, carbsG: 2.5, fatG: 12.8, fiberG: 0.4 },
          },
          {
            name: 'Telur Mata Sapi',
            role: 'main',
            category: 'protein',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 196, proteinG: 12.6, carbsG: 0.8, fatG: 15.8, fiberG: 0 },
          },
          {
            name: 'Bumbu Kacang Gado-gado',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 50,
            unit: 'g',
            cookingMethod: 'other',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 268, proteinG: 9, carbsG: 18.5, fatG: 17.5, fiberG: 3 },
          },
          {
            name: 'Nasi Goreng',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 200,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 190, proteinG: 5.2, carbsG: 26.5, fatG: 7.0, fiberG: 1.0 },
          },
          {
            name: 'Sambal Goreng Ati Ampela',
            role: 'side',
            category: 'protein',
            estimatedAmount: 60,
            unit: 'g',
            cookingMethod: 'tumis',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 175, proteinG: 14, carbsG: 6, fatG: 10.5, fiberG: 0.8 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    const tg = session.components[0];
    assert.equal(tg.detectedFoodKey, 'tahu_goreng');
    assert.equal(tg.isPreparedNutritionIncluded, true);
    assert.ok(tg.caloriesKcal >= 160 && tg.caloriesKcal <= 175, `Tahu goreng 100g must be ~167 kcal without double-counted oil, got ${tg.caloriesKcal}`);

    const tms = session.components[1];
    assert.equal(tms.detectedFoodKey, 'telur_mata_sapi');
    assert.equal(tms.isPreparedNutritionIncluded, true);
    assert.ok(tms.caloriesKcal >= 188 && tms.caloriesKcal <= 205, `Telur mata sapi 100g must be ~196 kcal without double-counted oil, got ${tms.caloriesKcal}`);

    const bk = session.components[2];
    assert.equal(bk.detectedFoodKey, 'bumbu_kacang');
    assert.ok(bk.caloriesKcal >= 125 && bk.caloriesKcal <= 145);

    const ng = session.components[3];
    assert.equal(ng.detectedFoodKey, 'nasi_goreng');
    assert.ok(ng.caloriesKcal >= 370 && ng.caloriesKcal <= 395);

    const sga = session.components[4];
    assert.equal(sga.nutritionSource, 'ai_visual_estimate');
    assert.equal(sga.detectedFoodKey, undefined);
  });

  it('Scenario 20 (Stage 3A): Raw/Cooked toggle hidden for ready-to-eat sauces but preserved for solid staples/dishes', () => {
    const user = makePremiumTestUser();
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Goreng + Bumbu Kacang + Sambal Ulek + Sambal Goreng Ati Ampela',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'high',
        components: [
          {
            name: 'Bumbu Kacang Gado-gado',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 45,
            unit: 'g',
            cookingMethod: 'other',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 268, proteinG: 9, carbsG: 18.5, fatG: 17.5, fiberG: 3 },
          },
          {
            name: 'Sambal Ulek',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 20,
            unit: 'g',
            cookingMethod: 'other',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 114, proteinG: 2, carbsG: 8.5, fatG: 8, fiberG: 2.2 },
          },
          {
            name: 'Nasi Putih',
            role: 'side',
            category: 'carbohydrate',
            estimatedAmount: 150,
            unit: 'g',
            cookingMethod: 'kukus',
            weightState: 'cooked',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
          },
          {
            name: 'Sambal Goreng Ati Ampela',
            role: 'side',
            category: 'protein',
            estimatedAmount: 60,
            unit: 'g',
            cookingMethod: 'tumis',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 175, proteinG: 14, carbsG: 6, fatG: 10.5, fiberG: 0.8 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    assert.equal(shouldHideRawCookedControl(session.components[0]), true); // Bumbu Kacang
    assert.equal(shouldHideRawCookedControl(session.components[1]), true); // Sambal Ulek
    assert.equal(shouldHideRawCookedControl(session.components[2]), false); // Nasi Putih
    assert.equal(shouldHideRawCookedControl(session.components[3]), false); // Sambal Goreng Ati Ampela (dish)

    const manualSauce = addManualPlateComponent({ query: 'Bumbu kacang', amount: 40, user, lang: 'id' });
    assert.equal(manualSauce.role, 'sauce_topping');
    assert.equal(shouldHideRawCookedControl(manualSauce), true);
  });

  it('Scenario 21 (Stage 3A): User Estimate Adjustment tracks aiEstimatedAmount, isUserAdjusted, edits, idempotent save & zero-retention', () => {
    const user = makePremiumTestUser();
    StorageService.saveCurrentUser(user);
    StorageService.selectPlan('premium');
    const dateStr = '2026-12-15';

    let session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Goreng + Tahu Putih',
        isMultiComponent: true,
        imageQualityIssues: [],
        overallConfidence: 'medium',
        components: [
          {
            name: 'Nasi Goreng',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 200,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 190, proteinG: 5.2, carbsG: 26.5, fatG: 7.0, fiberG: 1.0 },
          },
          {
            name: 'Tahu Putih',
            role: 'side',
            category: 'protein',
            estimatedAmount: 80,
            unit: 'g',
            cookingMethod: 'kukus',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 76, proteinG: 8.0, carbsG: 1.9, fatG: 4.8, fiberG: 0.3 },
          },
        ],
      },
      { user, lang: 'id', confirmationId: 'cam_stage3a_test' }
    );

    // Initial state: aiEstimatedAmount captured, isUserAdjusted = false
    assert.equal(session.components[0].aiEstimatedAmount, 200);
    assert.equal(session.components[0].isUserAdjusted, false);
    assert.equal(session.components[1].aiEstimatedAmount, 80);
    assert.equal(session.components[1].isUserAdjusted, false);

    // 1. User adjusts portion weight 200g -> 150g
    const editedRice = recomputePlateComponentNutrition(
      { ...session.components[0], amount: 150, isUserAdjusted: true },
      'id'
    );
    assert.equal(editedRice.aiEstimatedAmount, 200); // Original AI weight preserved!
    assert.equal(editedRice.amount, 150);
    assert.equal(editedRice.isUserAdjusted, true);

    // 2. User corrects misidentified "Tahu Putih" -> "Tahu Goreng"
    const renamedTofu = updateComponentNameAndRematch(session.components[1], 'Tahu Goreng', user, 'id');
    assert.equal(renamedTofu.detectedFoodKey, 'tahu_goreng');
    assert.equal(renamedTofu.isUserAdjusted, true);
    assert.equal(renamedTofu.aiEstimatedAmount, 80);

    // 3. User adds missed component "Telur Dadar" 75g
    const addedEgg = addManualPlateComponent({ query: 'Telur Dadar', amount: 75, user, lang: 'id' });
    assert.equal(addedEgg.detectedFoodKey, 'telur_dadar');
    assert.equal(addedEgg.isUserAdjusted, true);
    assert.equal(addedEgg.aiEstimatedAmount, undefined);

    session = recalculatePlateSessionTotals(
      {
        ...session,
        components: [editedRice, renamedTofu, addedEgg],
      },
      'id'
    );
    assert.equal(session.components.length, 3);

    // 4. Confirm & Save to Meal Tracker (with duplicate-submit idempotency check & zero-retention check)
    const logged = buildConfirmedPhotoLoggedItems({ session, mealType: 'lunch', lang: 'id' });
    StorageService.saveFoodItemsBatch(logged, dateStr, session.confirmationId);
    const dup = StorageService.saveFoodItemsBatch(logged, dateStr, session.confirmationId);
    assert.equal(dup.savedCount, 0);
    assert.equal(dup.skippedDuplicate, true);

    const dayLog = StorageService.getDailyMealLog(dateStr);
    assert.equal(dayLog.items.length, 3);
    assert.equal(assertNoImagePayloadInStorageData(StorageService.getCurrentUser()), true);
  });

  it('Scenario 22 (Stage 3A.1): Contextual add-ons, double-counting guard, and Raw/Cooked visibility across 11 Indonesian foods', () => {
    const user = makePremiumTestUser({ countryOfOrigin: 'ID' });
    const session = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Regresi 11 Makanan Indonesia Stage 3A.1',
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
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
          },
          {
            name: 'Ayam Goreng',
            role: 'main',
            category: 'protein',
            estimatedAmount: 120,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 260, proteinG: 22, carbsG: 3, fatG: 17.5, fiberG: 0 },
          },
          {
            name: 'Telur Dadar',
            role: 'main',
            category: 'protein',
            estimatedAmount: 80,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 205, proteinG: 12.2, carbsG: 1.5, fatG: 16.5, fiberG: 0 },
          },
          {
            name: 'Tempe Goreng',
            role: 'side',
            category: 'protein',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'goreng',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 245, proteinG: 17, carbsG: 10, fatG: 15, fiberG: 2.5 },
          },
          {
            name: 'Tumis Buncis',
            role: 'side',
            category: 'vegetable_fiber',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'tumis',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 78, proteinG: 2, carbsG: 8, fatG: 4.5, fiberG: 3.0 },
          },
          {
            name: 'Lalapan Timun Kemangi',
            role: 'side',
            category: 'vegetable_fiber',
            estimatedAmount: 60,
            unit: 'g',
            cookingMethod: 'mentah',
            weightState: 'raw',
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 16, proteinG: 0.7, carbsG: 3.6, fatG: 0.1, fiberG: 0.7 },
          },
          {
            name: 'Sambal Ulek',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 20,
            unit: 'g',
            cookingMethod: 'other',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 114, proteinG: 2, carbsG: 8.5, fatG: 8, fiberG: 2.2 },
          },
          {
            name: 'Es Teh Manis',
            role: 'beverage',
            category: 'beverage',
            estimatedAmount: 250,
            unit: 'ml',
            cookingMethod: 'mentah',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 36, proteinG: 0, carbsG: 9, fatG: 0, fiberG: 0 },
          },
          {
            name: 'Bumbu Kacang',
            role: 'sauce_topping',
            category: 'healthy_fat',
            estimatedAmount: 45,
            unit: 'g',
            cookingMethod: 'other',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 268, proteinG: 9, carbsG: 18.5, fatG: 17.5, fiberG: 3 },
          },
          {
            name: 'Rendang Sapi',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 100,
            unit: 'g',
            cookingMethod: 'rebus',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 195, proteinG: 19.6, carbsG: 4.5, fatG: 11.2, fiberG: 0.8 },
          },
          {
            name: 'Opor Ayam',
            role: 'main',
            category: 'mixed_food',
            estimatedAmount: 150,
            unit: 'g',
            cookingMethod: 'rebus',
            isPreparedNutritionIncluded: true,
            portionConfidence: 'medium',
            referencePer100g: { caloriesKcal: 165, proteinG: 14, carbsG: 3.5, fatG: 10.5, fiberG: 0.4 },
          },
        ],
      },
      { user, lang: 'id' }
    );

    const [
      nasiPutih,
      ayamGoreng,
      telurDadar,
      tempeGoreng,
      tumisBuncis,
      lalapan,
      sambalUlek,
      esTehManis,
      bumbuKacang,
      rendang,
      oporAyam,
    ] = session.components;

    // 1. Nasi Putih: Raw/Cooked visible, quick add-ons are oil & butter only (no santan/sugar)
    assert.equal(shouldHideRawCookedControl(nasiPutih), false);
    const nasiPlan = getContextualAddOnsForComponent(nasiPutih);
    assert.deepEqual(
      nasiPlan.recommendedQuickAddOns.map((o) => o.extraId),
      ['minyak_goreng', 'mentega_margarin']
    );
    assert.equal(nasiPlan.hasIncludedPreparationExtras, false);

    // 2. Ayam Goreng: prepared nutrition included -> minyak_goreng omitted from quick add-ons, available manually
    assert.equal(shouldHideRawCookedControl(ayamGoreng), false);
    const ayamPlan = getContextualAddOnsForComponent(ayamGoreng);
    assert.ok(!ayamPlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));
    assert.ok(ayamPlan.manualAddOnOptions.some((o) => o.extraId === 'minyak_goreng'));
    assert.equal(ayamPlan.hasIncludedPreparationExtras, true);

    // 3. Telur Dadar: minyak_goreng omitted from quick add-ons
    const telurPlan = getContextualAddOnsForComponent(telurDadar);
    assert.ok(!telurPlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));
    assert.equal(telurPlan.hasIncludedPreparationExtras, true);

    // 4. Tempe Goreng: plain DB `tempe` (192 kcal/100g) must still apply frying oil modifier once, while quick oil add-on is omitted
    assert.ok(
      tempeGoreng.caloriesKcal > 210,
      `Tempe goreng 100g should include frying oil modifier (>210 kcal), got ${tempeGoreng.caloriesKcal}`
    );
    const tempePlan = getContextualAddOnsForComponent(tempeGoreng);
    assert.ok(!tempePlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));
    assert.equal(tempePlan.hasIncludedPreparationExtras, true);

    // 5. Tumis Buncis: Raw/Cooked visible, stir-fry modifier applied, minyak_goreng omitted, offers saus_tiram & kecap_manis
    assert.equal(shouldHideRawCookedControl(tumisBuncis), false);
    assert.ok(
      tumisBuncis.caloriesKcal >= 55,
      `Tumis buncis 100g should include stir-fry oil (~70-85 kcal), got ${tumisBuncis.caloriesKcal}`
    );
    const buncisPlan = getContextualAddOnsForComponent(tumisBuncis);
    assert.ok(!buncisPlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));
    assert.ok(buncisPlan.recommendedQuickAddOns.some((o) => o.extraId === 'saus_tiram'));

    // 6. Lalapan: Raw/Cooked HIDDEN, offers sambal & bumbu kacang
    assert.equal(shouldHideRawCookedControl(lalapan), true);
    const lalapanPlan = getContextualAddOnsForComponent(lalapan);
    assert.ok(lalapanPlan.recommendedQuickAddOns.some((o) => o.extraId === 'sambal_goreng'));
    assert.ok(lalapanPlan.recommendedQuickAddOns.some((o) => o.extraId === 'bumbu_kacang_extra'));

    // 7. Sambal Ulek vs Sambal Segar tanpa estimasi minyak/gula
    assert.equal(shouldHideRawCookedControl(sambalUlek), true);
    const sambalPreparedPlan = getContextualAddOnsForComponent(sambalUlek);
    assert.deepEqual(sambalPreparedPlan.recommendedQuickAddOns, []);
    assert.equal(sambalPreparedPlan.hasIncludedPreparationExtras, true);

    const sambalFreshPlan = getContextualAddOnsForComponent({
      name: 'Sambal Matah Segar',
      itemKind: 'food',
      role: 'sauce_topping',
      category: 'vegetable_fiber',
      cookingMethod: 'mentah',
      isPreparedNutritionIncluded: false,
    });
    assert.deepEqual(
      sambalFreshPlan.recommendedQuickAddOns.map((o) => o.extraId),
      ['minyak_goreng', 'gula_pasir']
    );

    // 8. Es Teh Manis vs Teh Tawar
    assert.equal(shouldHideRawCookedControl(esTehManis), true);
    const esTehPlan = getContextualAddOnsForComponent(esTehManis);
    assert.ok(!esTehPlan.recommendedQuickAddOns.some((o) => o.extraId === 'gula_pasir'));
    assert.ok(esTehPlan.manualAddOnOptions.some((o) => o.extraId === 'gula_pasir'));

    const tehTawarPlan = getContextualAddOnsForComponent({
      name: 'Teh Tawar Hangat',
      itemKind: 'beverage',
      role: 'beverage',
      category: 'beverage',
      cookingMethod: 'mentah',
      isPreparedNutritionIncluded: false,
    });
    assert.deepEqual(
      tehTawarPlan.recommendedQuickAddOns.map((o) => o.extraId),
      ['gula_pasir', 'susu_krimer_extra']
    );

    // 9. Bumbu Kacang: Raw/Cooked HIDDEN, no oil/peanut sauce quick add-ons
    assert.equal(shouldHideRawCookedControl(bumbuKacang), true);
    const bumbuPlan = getContextualAddOnsForComponent(bumbuKacang);
    assert.deepEqual(bumbuPlan.recommendedQuickAddOns, []);

    // 10. Rendang & Opor Ayam: santan & oil already included -> omitted from quick add-ons, manual override works live
    const rendangPlan = getContextualAddOnsForComponent(rendang);
    assert.ok(!rendangPlan.recommendedQuickAddOns.some((o) => o.extraId === 'santan_kelapa_extra'));
    assert.ok(!rendangPlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));
    assert.ok(rendangPlan.manualAddOnOptions.some((o) => o.extraId === 'santan_kelapa_extra'));

    const oporPlan = getContextualAddOnsForComponent(oporAyam);
    assert.ok(!oporPlan.recommendedQuickAddOns.some((o) => o.extraId === 'santan_kelapa_extra'));
    assert.ok(!oporPlan.recommendedQuickAddOns.some((o) => o.extraId === 'minyak_goreng'));

    // Live manual add-on recalculation check on Opor Ayam
    const santanReg = STANDARD_EXTRAS_REGISTRY.find((e) => e.id === 'santan_kelapa_extra')!;
    const oporWithExtraSantan = recomputePlateComponentNutrition(
      {
        ...oporAyam,
        isUserAdjusted: true,
        extras: [
          {
            id: 'manual_santan',
            extraId: santanReg.id,
            name: santanReg.nameId,
            nameEn: santanReg.nameEn,
            type: santanReg.type,
            amountGrams: santanReg.defaultGrams,
            caloriesKcal: Math.round((santanReg.per100g.caloriesKcal * santanReg.defaultGrams) / 100),
            proteinG: Number(((santanReg.per100g.proteinG * santanReg.defaultGrams) / 100).toFixed(1)),
            carbsG: Number(((santanReg.per100g.carbsG * santanReg.defaultGrams) / 100).toFixed(1)),
            fatG: Number(((santanReg.per100g.fatG * santanReg.defaultGrams) / 100).toFixed(1)),
            fiberG: 0,
          },
        ],
      },
      'id'
    );
    assert.ok(
      oporWithExtraSantan.caloriesKcal > oporAyam.caloriesKcal + 50,
      'Manual santan override must update calories in real time'
    );

    // 11. Air Putih: 0 add-ons
    const airPutihPlan = getContextualAddOnsForComponent({
      name: 'Air Putih',
      detectedFoodKey: 'air_putih',
      itemKind: 'beverage',
      role: 'beverage',
      category: 'beverage',
      cookingMethod: 'mentah',
      isPreparedNutritionIncluded: true,
    });
    assert.deepEqual(airPutihPlan.recommendedQuickAddOns, []);
    assert.deepEqual(airPutihPlan.manualAddOnOptions, []);
  });

  it('Scenario 23 (Stage 3A.1): Country of Origin strictly reflects saved profile and never falls back to stale or hardcoded Saudi Arabia', () => {
    // 1. User explicitly cleared countryOfOrigin ('') even with stale assessment.countryOfOrigin = 'SA'
    const clearedUser = makePremiumTestUser({
      countryOfOrigin: '',
      assessment: {
        userId: 'test-cam-user',
        completedAt: '2026-01-01T00:00:00.000Z',
        bodyGoal: 'balanced',
        countryOfOrigin: 'SA',
        complaints: [],
        workoutPreferences: [],
      } as any,
    });
    assert.equal(resolveUserCountryOfOrigin(clearedUser), undefined);

    const clearedSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Putih',
        isMultiComponent: false,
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
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
          },
        ],
      },
      { user: clearedUser, lang: 'en' }
    );
    assert.equal(clearedSession.countryMatchedLabel, undefined);

    // 2. User with no country set anywhere -> undefined (no fallback country)
    const baseUser = makePremiumTestUser();
    const unsetUser = makePremiumTestUser({
      countryOfOrigin: undefined,
      assessment: { ...baseUser.assessment!, countryOfOrigin: undefined },
    });
    assert.equal(resolveUserCountryOfOrigin(unsetUser), undefined);

    // 3. User with Indonesia profile -> Indonesia
    const indoUser = makePremiumTestUser({ countryOfOrigin: 'ID' });
    assert.equal(resolveUserCountryOfOrigin(indoUser), 'ID');
    const indoSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Putih',
        isMultiComponent: false,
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
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
          },
        ],
      },
      { user: indoUser, lang: 'id' }
    );
    assert.equal(indoSession.countryMatchedLabel, 'Indonesia');

    // 4. User who genuinely chose Saudi Arabia -> preserved without modification
    const saudiUser = makePremiumTestUser({ countryOfOrigin: 'SA' });
    assert.equal(resolveUserCountryOfOrigin(saudiUser), 'SA');
    const saudiSession = reconcilePhotoAnalysisWithStartsetDB(
      {
        recognitionStatus: 'recognized',
        dishSummary: 'Nasi Putih',
        isMultiComponent: false,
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
            isPreparedNutritionIncluded: false,
            portionConfidence: 'high',
            referencePer100g: { caloriesKcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
          },
        ],
      },
      { user: saudiUser, lang: 'en' }
    );
    assert.equal(saudiSession.countryMatchedLabel, 'Saudi Arabia');
    assert.equal(saudiUser.countryOfOrigin, 'SA');
  });
});

