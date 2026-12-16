import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLocalYMD,
  formatLocalYMD,
  getDaysInMonth,
  getMondayFirstDayOfWeek,
  MONTH_NAMES,
  WEEKDAY_LABELS,
} from '../components/NutritionCalendarPicker';
import { StorageService, getLocalDateString } from './storageService';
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

test('STARTSET Nutrition Calendar & Date Navigation Suite', async (t) => {
  await t.test('1. Leap Year & Days in Month Astronomical Precision', () => {
    // Leap year February (29 days)
    assert.equal(getDaysInMonth(2024, 1), 29, 'Februari 2024 (kabisat) harus memiliki tepat 29 hari');
    assert.equal(getDaysInMonth(2028, 1), 29, 'Februari 2028 (kabisat) harus memiliki tepat 29 hari');
    assert.equal(getDaysInMonth(2000, 1), 29, 'Februari 2000 (kabisat abad) harus memiliki tepat 29 hari');

    // Non-leap year February (28 days)
    assert.equal(getDaysInMonth(2023, 1), 28, 'Februari 2023 harus memiliki 28 hari');
    assert.equal(getDaysInMonth(2025, 1), 28, 'Februari 2025 harus memiliki 28 hari');
    assert.equal(getDaysInMonth(2026, 1), 28, 'Februari 2026 harus memiliki 28 hari');
    assert.equal(getDaysInMonth(2100, 1), 28, 'Februari 2100 (non-kabisat) harus memiliki 28 hari');

    // Standard 31-day months (Jan, Mar, May, Jul, Aug, Oct, Dec)
    assert.equal(getDaysInMonth(2026, 0), 31, 'Januari harus 31 hari');
    assert.equal(getDaysInMonth(2026, 2), 31, 'Maret harus 31 hari');
    assert.equal(getDaysInMonth(2026, 4), 31, 'Mei harus 31 hari');
    assert.equal(getDaysInMonth(2026, 6), 31, 'Juli harus 31 hari');
    assert.equal(getDaysInMonth(2026, 7), 31, 'Agustus harus 31 hari');
    assert.equal(getDaysInMonth(2026, 9), 31, 'Oktober harus 31 hari');
    assert.equal(getDaysInMonth(2026, 11), 31, 'Desember harus 31 hari');

    // Standard 30-day months (Apr, Jun, Sep, Nov)
    assert.equal(getDaysInMonth(2026, 3), 30, 'April harus 30 hari');
    assert.equal(getDaysInMonth(2026, 5), 30, 'Juni harus 30 hari');
    assert.equal(getDaysInMonth(2026, 8), 30, 'September harus 30 hari');
    assert.equal(getDaysInMonth(2026, 10), 30, 'November harus 30 hari');
  });

  await t.test('2. Monday-First Day Alignment (Senin - Minggu / ISO Standard)', () => {
    // 2026-06-01 is a Monday -> offset should be 0
    const june2026Offset = getMondayFirstDayOfWeek(2026, 5);
    assert.equal(june2026Offset, 0, '1 Juni 2026 adalah hari Senin, offset harus 0');

    // 2026-11-01 is a Sunday -> offset should be 6
    const nov2026Offset = getMondayFirstDayOfWeek(2026, 10);
    assert.equal(nov2026Offset, 6, '1 November 2026 adalah hari Minggu, offset harus 6');
  });

  await t.test('3. Local Date Parsing & Formatting Integrity (No Timezone Drift)', () => {
    const parsed = parseLocalYMD('2028-02-29');
    assert.equal(parsed.year, 2028);
    assert.equal(parsed.month, 1); // 0-indexed February
    assert.equal(parsed.day, 29);

    const formatted = formatLocalYMD(2028, 1, 29);
    assert.equal(formatted, '2028-02-29');

    // Check single-digit formatting
    const singleDigitFormatted = formatLocalYMD(2026, 4, 5); // May 5th
    assert.equal(singleDigitFormatted, '2026-05-05');
  });

  await t.test('4. Bilingual Month and Day Labels Completeness', () => {
    // Indonesian Month Names
    assert.equal(MONTH_NAMES.id.length, 12);
    assert.equal(MONTH_NAMES.id[0], 'Januari');
    assert.equal(MONTH_NAMES.id[1], 'Februari');
    assert.equal(MONTH_NAMES.id[11], 'Desember');

    // English Month Names
    assert.equal(MONTH_NAMES.en.length, 12);
    assert.equal(MONTH_NAMES.en[0], 'January');
    assert.equal(MONTH_NAMES.en[1], 'February');
    assert.equal(MONTH_NAMES.en[11], 'December');

    // Indonesian Weekdays
    assert.equal(WEEKDAY_LABELS.id.length, 7);
    assert.equal(WEEKDAY_LABELS.id[0].short, 'Sen');
    assert.equal(WEEKDAY_LABELS.id[6].short, 'Min');

    // English Weekdays
    assert.equal(WEEKDAY_LABELS.en.length, 7);
    assert.equal(WEEKDAY_LABELS.en[0].short, 'Mon');
    assert.equal(WEEKDAY_LABELS.en[6].short, 'Sun');
  });

  await t.test('5. Multi-Date Nutrition Isolation (No Cross-Day Contamination)', () => {
    // Initialize clean test user profile
    const testUser: UserProfile = {
      id: 'usr_test_calendar',
      name: 'Test Member',
      email: 'test@startset.app',
      createdAt: new Date().toISOString(),
      mealLogs: {},
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-10',
      streakDays: 0,
      lastActiveDate: '2026-03-10',
    };
    StorageService.saveCurrentUser(testUser);
    StorageService.selectPlan('premium');

    const dateA = '2026-03-10';
    const dateB = '2026-03-15';
    const dateEmpty = '2026-03-20';

    // Log food on date A (500 kcal, 40g protein)
    const foodItemA: LoggedFoodItem = {
      id: 'food_a_1',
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
      loggedAt: `${dateA}T12:00:00.000Z`,
    };
    StorageService.saveFoodItem(foodItemA, dateA);

    // Log food on date B (130 kcal, 2.7g protein, 28g carbs)
    const foodItemB: LoggedFoodItem = {
      id: 'food_b_1',
      name: 'Nasi Putih Matang',
      weightGrams: 100,
      cookingMethod: 'kukus',
      weightState: 'cooked',
      extras: [],
      mealType: 'dinner',
      caloriesKcal: 130,
      proteinG: 2.7,
      carbsG: 28.2,
      fatG: 0.3,
      fiberG: 0.4,
      loggedAt: `${dateB}T19:00:00.000Z`,
    };
    StorageService.saveFoodItem(foodItemB, dateB);

    // Verify Date A retrieval strictly contains only Date A's data
    const logA = StorageService.getDailyMealLog(dateA);
    assert.equal(logA.date, dateA);
    assert.equal(logA.items.length, 1);
    assert.equal(logA.items[0].id, 'food_a_1');
    assert.equal(logA.totalCalories, 248);
    assert.equal(logA.totalProtein, 46.5);
    assert.equal(logA.totalCarbs, 0);

    // Verify Date B retrieval strictly contains only Date B's data
    const logB = StorageService.getDailyMealLog(dateB);
    assert.equal(logB.date, dateB);
    assert.equal(logB.items.length, 1);
    assert.equal(logB.items[0].id, 'food_b_1');
    assert.equal(logB.totalCalories, 130);
    assert.equal(logB.totalProtein, 2.7);
    assert.equal(logB.totalCarbs, 28.2);

    // Verify Date Empty retrieval contains 0 items and 0 calories
    const logEmpty = StorageService.getDailyMealLog(dateEmpty);
    assert.equal(logEmpty.date, dateEmpty);
    assert.equal(logEmpty.items.length, 0);
    assert.equal(logEmpty.totalCalories, 0);
    assert.equal(logEmpty.totalProtein, 0);
    assert.equal(logEmpty.totalCarbs, 0);

    // Test updating an item on Date A leaves Date B unaffected
    StorageService.updateFoodItem('food_a_1', { weightGrams: 200, caloriesKcal: 330 }, dateA);
    const updatedLogA = StorageService.getDailyMealLog(dateA);
    assert.equal(updatedLogA.totalCalories, 330);

    const untouchedLogB = StorageService.getDailyMealLog(dateB);
    assert.equal(untouchedLogB.totalCalories, 130);

    // Test deleting item on Date B leaves Date A unaffected
    StorageService.deleteFoodItem('food_b_1', dateB);
    const deletedLogB = StorageService.getDailyMealLog(dateB);
    assert.equal(deletedLogB.items.length, 0);
    assert.equal(deletedLogB.totalCalories, 0);

    const stillIntactLogA = StorageService.getDailyMealLog(dateA);
    assert.equal(stillIntactLogA.items.length, 1);
    assert.equal(stillIntactLogA.totalCalories, 330);
  });

  await t.test('6. Return to Today Local Consistency', () => {
    const today = getLocalDateString();
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/, 'getLocalDateString harus menghasilkan format YYYY-MM-DD');

    const parsed = parseLocalYMD(today);
    assert.ok(parsed.year >= 2024);
    assert.ok(parsed.month >= 0 && parsed.month <= 11);
    assert.ok(parsed.day >= 1 && parsed.day <= 31);
  });
});
