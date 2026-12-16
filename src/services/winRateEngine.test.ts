import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateCappedTargetScore,
  calculateTargetProximityScore,
  calculateWinRateSummary,
  formatWinRatePercent,
  resolveEffectivePlanForDate,
  roundWinRateScore,
} from './winRateEngine';
import {
  calculateBMR,
  calculateMacronutrientTargets,
  calculateTDEE,
} from './nutritionEngine';
import { StorageService } from './storageService';
import { mergeUserProfiles } from './firebase';
import { UserProfile, WorkoutProgram } from '../types';

// Mock localStorage for headless Node.js test execution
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

describe('STARTSET — Win Rate Calculation Engine & Hydration Persistence', () => {
  const sampleProgram: WorkoutProgram = {
    id: 'test_win_rate_prog',
    title: 'Win Rate Test Program',
    subtitle: 'Uji Coba',
    level: 'intermediate',
    primaryGoal: 'muscle_building',
    recommendedDaysPerWeek: 3,
    recommendedDuration: '30-45 Menit',
    suitableEquipment: ['bodyweight_only'],
    badge: 'Test',
    philosophy: 'Consistency',
    description: 'Program uji Win Rate',
    schedule: [
      {
        dayNumber: 1,
        title: 'Day 1: Assessment',
        focus: 'Baseline',
        isRestDay: false,
        isAssessmentDay: true,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [{ id: 'push_up', name: 'Push-up', sets: 1, reps: 'Max' } as any],
      },
      {
        dayNumber: 2,
        title: 'Day 2: Upper Body',
        focus: 'Upper',
        isRestDay: false,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [
          { id: 'ex-1', name: 'Push-up', sets: 3, reps: '10' } as any,
          { id: 'ex-2', name: 'Pike Push-up', sets: 3, reps: '8' } as any,
          { id: 'ex-3', name: 'Inverted Row', sets: 3, reps: '10' } as any,
          { id: 'ex-4', name: 'Diamond Push-up', sets: 3, reps: '8' } as any,
          { id: 'ex-5', name: 'Plank', sets: 3, reps: '45s' } as any,
        ],
      },
      {
        dayNumber: 3,
        title: 'Day 3: Istirahat Aktif',
        focus: 'Rest',
        isRestDay: true,
        warmupMinutes: 0,
        cooldownMinutes: 0,
        exercises: [],
      },
      {
        dayNumber: 4,
        title: 'Day 4: Lower Body',
        focus: 'Lower',
        isRestDay: false,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [
          { id: 'ex-l1', name: 'Squat', sets: 3, reps: '12' } as any,
          { id: 'ex-l2', name: 'Lunge', sets: 3, reps: '10' } as any,
          { id: 'ex-l3', name: 'Glute Bridge', sets: 3, reps: '15' } as any,
          { id: 'ex-l4', name: 'Calf Raise', sets: 3, reps: '15' } as any,
          { id: 'ex-l5', name: 'Wall Sit', sets: 3, reps: '45s' } as any,
          { id: 'ex-l6', name: 'Dead Bug', sets: 3, reps: '10' } as any,
          { id: 'ex-l7', name: 'Bird Dog', sets: 3, reps: '10' } as any,
          { id: 'ex-l8', name: 'Hollow Hold', sets: 3, reps: '30s' } as any,
          { id: 'ex-l9', name: 'Side Plank', sets: 3, reps: '30s' } as any,
          { id: 'ex-l10', name: 'Leg Raise', sets: 3, reps: '12' } as any,
        ],
      },
    ],
  };

  const createBaseUser = (membershipTier: 'free' | 'premium' = 'free'): UserProfile => ({
    id: 'user_wr_1',
    name: 'Andi Pratama',
    email: 'andi@startset.app',
    createdAt: '2026-10-01T08:00:00.000Z',
    membershipTier,
    subscriptionStatus: membershipTier === 'premium' ? 'premium_active' : 'free_selected',
    activeProgramId: sampleProgram.id,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-20',
    streakDays: 0,
    lastActiveDate: '2026-10-20',
    onboardingAccessState: 'program_ready',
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
      weightKg: 70, // Hydration target = 70 * 35 = 2450 ml
      activityLevel: 'moderately_active',
      muscleStrategy: 'body_recomposition',
      selectedPlan: membershipTier,
      isCompleted: true,
    },
  });

  it('Pengguna baru tanpa catatan aktivitas harus menampilkan status belum cukup data (tidak memalsukan skor 0%)', () => {
    const user = createBaseUser();
    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');

    assert.strictEqual(summary.hasEnoughData, false);
    assert.strictEqual(summary.overallScore, null);
    assert.strictEqual(summary.workout.score, null);
    assert.strictEqual(summary.nutrition.score, null);
    assert.strictEqual(summary.hydration.score, null);
    assert.strictEqual(summary.hydration.targetMl, 2450);
  });

  it('Workout Performance menghitung rata-rata pencapaian harian termasuk parsial, dan tidak menghukum hari istirahat', () => {
    const user = createBaseUser();
    // Day 1 (Assessment): 100%, Day 2 (4/5 = 80%), Day 4 (9/10 = 90%), Day 3 (Rest day) -> Avg = (100 + 80 + 90) / 3 = 90%
    user.completedWorkouts = {
      '2026-10-18_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-18',
      },
      '2026-10-19_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4'], // 4/5 = 80%
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
      '2026-10-19_day_3_rest': {
        programId: sampleProgram.id,
        dayNumber: 3, // Rest day -> must be ignored, not counted as 0%
        completedExercises: [],
        durationMinutes: 0,
        completedDate: '2026-10-19',
      },
      '2026-10-20_day_4': {
        programId: sampleProgram.id,
        dayNumber: 4,
        completedExercises: ['ex-l1', 'ex-l2', 'ex-l3', 'ex-l4', 'ex-l5', 'ex-l6', 'ex-l7', 'ex-l8', 'ex-l9'], // 9/10 = 90%
        durationMinutes: 35,
        completedDate: '2026-10-20',
      },
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.workout.hasData, true);
    assert.strictEqual(summary.workout.daysLogged, 3);
    assert.strictEqual(summary.workout.score, 90);
  });

  it('Nutrition Performance menghitung rata-rata 5 indikator (100, 100, 70, 60, 20 = 70%) pada Premium dan tidak memberi >100% saat berlebih', () => {
    const user = createBaseUser('premium');

    // Hitung target personal aktual yang sama dengan sistem nutrisi STARTSET
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    user.mealLogs = {
      '2026-10-20': {
        date: '2026-10-20',
        items: [{ id: 'f1', name: 'Nasi Dada Ayam', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories, // 100%
        totalProtein: targets.proteinGrams, // 100%
        totalCarbs: parseFloat((targets.carbGrams * 0.7).toFixed(1)), // 70%
        totalFat: parseFloat((targets.fatGrams * 0.6).toFixed(1)), // 60%
        totalFiber: parseFloat((targetFiber * 0.2).toFixed(1)), // 20%
      },
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.nutrition.hasData, true);
    assert.strictEqual(summary.nutrition.score, 70);

    const byKey = Object.fromEntries(summary.nutrition.indicators.map((i) => [i.key, i.scorePercent]));
    assert.strictEqual(byKey.calories, 100);
    assert.strictEqual(byKey.protein, 100);
    assert.strictEqual(byKey.carbs, 70);
    assert.strictEqual(byKey.fat, 60);
    assert.strictEqual(byKey.fiber, 20);

    // Uji batas maksimal & penalti surplus berlebih
    assert.strictEqual(calculateCappedTargetScore(targets.proteinGrams * 1.5, targets.proteinGrams), 100);
    assert.ok(calculateTargetProximityScore(targets.dailyCalories * 1.6, targets.dailyCalories) < 55);
    assert.ok(calculateTargetProximityScore(targets.dailyCalories * 1.6, targets.dailyCalories) <= 100);
  });

  it('Catatan air putih saja di mealLogs tidak boleh dianggap catatan makan 0% nutrisi', () => {
    const user = createBaseUser('premium');
    user.mealLogs = {
      '2026-10-20': {
        date: '2026-10-20',
        items: [{ id: 'w1', name: 'Air Mineral', foodKey: 'air_putih', isWaterHydration: true, volumeMl: 500, caloriesKcal: 0 } as any],
        totalCalories: 0,
        totalProtein: 0,
        totalCarbs: 0,
        totalFat: 0,
        totalFiber: 0,
        totalWaterFromDrinksMl: 500,
      },
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.nutrition.hasData, false);
    assert.strictEqual(summary.nutrition.score, null);
    assert.strictEqual(summary.hydration.hasData, true);
    assert.strictEqual(summary.hydration.score, roundWinRateScore((500 / 2450) * 100)); // 20.41
    // Hari ini masih berjalan (workout & nutrition belum tercatat), sehingga Overall belum dipaksakan
    assert.strictEqual(summary.hasEnoughData, false);
    assert.strictEqual(summary.overallScore, null);
  });

  it('Overall Win Rate Premium menghitung rata-rata harian (Workout + Nutrition + Hydration) / 3 dan mengevaluasi hari lampau secara adil', () => {
    const user = createBaseUser('premium');
    // Hari 1 (2026-10-18): Workout 100%, Nutrition 0%, Hydration 0% -> 33.3333...%
    // Hari 2 (2026-10-19): Workout 80%, Nutrition 0%, Hydration 0% -> 26.6666...%
    // Hari 3 (2026-10-20, hari ini lengkap): Workout 90%, Nutrition 70%, Hydration 80% -> 80%
    // Overall 3 hari = (33.3333 + 26.6666 + 80) / 3 = 46.67%
    user.completedWorkouts = {
      '2026-10-18_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-18',
      },
      '2026-10-19_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4'],
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
      '2026-10-20_day_4': {
        programId: sampleProgram.id,
        dayNumber: 4,
        completedExercises: ['ex-l1', 'ex-l2', 'ex-l3', 'ex-l4', 'ex-l5', 'ex-l6', 'ex-l7', 'ex-l8', 'ex-l9'],
        durationMinutes: 35,
        completedDate: '2026-10-20',
      },
    };

    // Nutrition = 70% pada hari ini
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));
    user.mealLogs = {
      '2026-10-20': {
        date: '2026-10-20',
        items: [{ id: 'f1', name: 'Balanced Meal', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: parseFloat((targets.carbGrams * 0.7).toFixed(1)),
        totalFat: parseFloat((targets.fatGrams * 0.6).toFixed(1)),
        totalFiber: parseFloat((targetFiber * 0.2).toFixed(1)),
      },
    };

    // Hydration: Target = 2450 ml -> 1960 ml = 80% pada hari ini
    user.hydrationLogs = {
      '2026-10-20': 1960,
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.evaluatedDaysCount, 3);
    assert.strictEqual(summary.workout.score, 90);
    assert.strictEqual(summary.nutrition.score, 23.33); // (0 + 0 + 70) / 3
    assert.strictEqual(summary.hydration.score, 26.67); // (0 + 0 + 80) / 3
    assert.strictEqual(summary.isCompleteAllThree, true);
    assert.strictEqual(summary.overallScore, 46.67); // (33.3333 + 26.6666 + 80) / 3
  });

  it('Filter periode (7 Hari vs 30 Hari vs Seluruh Riwayat) menyaring catatan sesuai rentang tanggal dan tidak sekadar menyalin hari terakhir', () => {
    const user = createBaseUser('premium');
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    const makeFullMeal = (date: string) => ({
      date,
      items: [{ id: `f_${date}`, name: 'Full Target Meal', caloriesKcal: targets.dailyCalories } as any],
      totalCalories: targets.dailyCalories,
      totalProtein: targets.proteinGrams,
      totalCarbs: targets.carbGrams,
      totalFat: targets.fatGrams,
      totalFiber: targetFiber,
    });

    user.completedWorkouts = {
      '2026-09-01_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2'], // 40% (>30 hari lalu)
        durationMinutes: 20,
        completedDate: '2026-09-01',
      },
      '2026-10-05_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3'], // 60% (dalam 30 hari, di luar 7 hari)
        durationMinutes: 25,
        completedDate: '2026-10-05',
      },
      '2026-10-20_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'], // 100% (dalam 7 hari)
        durationMinutes: 30,
        completedDate: '2026-10-20',
      },
    };
    user.mealLogs = {
      '2026-09-01': makeFullMeal('2026-09-01'),
      '2026-10-05': makeFullMeal('2026-10-05'),
      '2026-10-20': makeFullMeal('2026-10-20'),
    };
    user.hydrationLogs = {
      '2026-09-01': 2450,
      '2026-10-05': 2450,
      '2026-10-20': 2450,
    };

    const s7 = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    const s30 = calculateWinRateSummary(user, sampleProgram, '30d', 'id', '2026-10-20');
    const sAll = calculateWinRateSummary(user, sampleProgram, 'all', 'id', '2026-10-20');

    assert.strictEqual(s7.workout.score, 100);
    assert.strictEqual(s30.workout.score, 80); // (60 + 100) / 2
    assert.strictEqual(sAll.workout.score, 66.67); // (40 + 60 + 100) / 3

    // Overall per day: 2026-09-01 = (40+100+100)/3 = 80%, 2026-10-05 = (60+100+100)/3 = 86.67%, 2026-10-20 = 100%
    assert.strictEqual(s7.overallScore, 100);
    assert.strictEqual(s30.overallScore, 93.33); // (86.6667 + 100) / 2
    assert.strictEqual(sAll.overallScore, 88.89); // (80 + 86.6667 + 100) / 3
    assert.notStrictEqual(s7.overallScore, s30.overallScore);
    assert.notStrictEqual(s30.overallScore, sAll.overallScore);
  });

  it('Skenario A — Free: Workout 100%, Hydration 0% -> Overall 50% (Nutrition tidak dihitung)', () => {
    const user = createBaseUser('free');
    user.completedWorkouts = {
      '2026-10-19_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-19',
      },
    };
    user.hydrationLogs = {};
    user.waterIntakeTodayMl = 0;

    // Bahkan jika ada log makan sisa uji coba promo, pengguna Free tidak pernah memasukkan Nutrition ke Win Rate
    user.mealLogs = {
      '2026-10-19': {
        date: '2026-10-19',
        items: [{ id: 'promo_meal', name: 'Nasi Goreng', caloriesKcal: 600 } as any],
        totalCalories: 600,
        totalProtein: 20,
        totalCarbs: 70,
        totalFat: 20,
        totalFiber: 2,
      },
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.currentPlanTier, 'free');
    assert.strictEqual(summary.evaluatedDaysCount, 1);
    assert.strictEqual(summary.workout.score, 100);
    assert.strictEqual(summary.hydration.score, 0);
    assert.strictEqual(summary.nutrition.isAvailableInCurrentPlan, false);
    assert.strictEqual(summary.nutrition.score, null);
    assert.strictEqual(summary.nutrition.hasData, false);
    assert.strictEqual(summary.overallScore, 50); // (100 + 0) / 2
    assert.strictEqual(summary.dailyBreakdowns[0].nutritionStatus, 'not_applicable');
  });

  it('Skenario B — Premium: Workout 100%, Nutrition 0%, Hydration 0% -> Overall 33,33%', () => {
    const user = createBaseUser('premium');
    user.completedWorkouts = {
      '2026-10-19_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-19',
      },
    };
    user.mealLogs = {};
    user.hydrationLogs = {};
    user.waterIntakeTodayMl = 0;

    // Evaluasi pada keesokan harinya (2026-10-20) sehingga 2026-10-19 sudah berakhir/selesai
    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.currentPlanTier, 'premium');
    assert.strictEqual(summary.hasEnoughData, true);
    assert.strictEqual(summary.evaluatedDaysCount, 1);
    assert.strictEqual(summary.workout.score, 100);
    assert.strictEqual(summary.nutrition.isAvailableInCurrentPlan, true);
    assert.strictEqual(summary.nutrition.score, 0);
    assert.strictEqual(summary.hydration.score, 0);
    assert.strictEqual(summary.overallScore, 33.33);
    assert.strictEqual(formatWinRatePercent(summary.overallScore, 'id'), '33,33%');
  });

  it('Skenario C — Riwayat Free: Day 1 (50%), Day 2 (100%), Day 3 (75%) -> Overall 3 hari = 75% dengan bobot 1 hari = 1 sampel', () => {
    const user = createBaseUser('free');
    user.completedWorkouts = {
      '2026-10-18_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'], // 100%
        durationMinutes: 15,
        completedDate: '2026-10-18',
      },
      '2026-10-19_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'], // 100%
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
      '2026-10-20_day_4': {
        programId: sampleProgram.id,
        dayNumber: 4,
        completedExercises: Array.from({ length: 10 }, (_, idx) => `ex-l${idx + 1}`), // 100%
        durationMinutes: 40,
        completedDate: '2026-10-20',
      },
    };
    user.hydrationLogs = {
      // 2026-10-18: 0 ml -> (100 + 0) / 2 = 50%
      '2026-10-19': 2450, // 100% -> (100 + 100) / 2 = 100%
      '2026-10-20': 1225, // 50% -> (100 + 50) / 2 = 75%
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.evaluatedDaysCount, 3);
    assert.strictEqual(summary.overallScore, 75); // (50 + 100 + 75) / 3 = 75
    assert.strictEqual(summary.nutrition.score, null);
  });

  it('Skenario D — Upgrade Free ke Premium: Day 1 Free (50%), Day 2 Free (100%), Day 3 Premium (33,33%) -> Overall 61,11%', () => {
    const user = createBaseUser('premium');
    user.membershipHistory = [
      {
        id: 'mh_day1',
        tier: 'free',
        effectiveDate: '2026-10-18',
        effectiveAt: '2026-10-18T08:00:00.000Z',
        source: 'initial_plan',
      },
      {
        id: 'mh_day3_upgrade',
        tier: 'premium',
        effectiveDate: '2026-10-20',
        effectiveAt: '2026-10-20T09:00:00.000Z',
        source: 'upgrade',
      },
    ];
    user.completedWorkouts = {
      '2026-10-18_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'], // 100%
        durationMinutes: 15,
        completedDate: '2026-10-18',
      },
      '2026-10-19_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'], // 100%
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
      '2026-10-20_day_4': {
        programId: sampleProgram.id,
        dayNumber: 4,
        completedExercises: Array.from({ length: 10 }, (_, idx) => `ex-l${idx + 1}`), // 100%
        durationMinutes: 40,
        completedDate: '2026-10-20',
      },
    };
    user.hydrationLogs = {
      // 2026-10-18 (Free): Workout 100%, Hydration 0% -> 50%
      '2026-10-19': 2450, // Free: Workout 100%, Hydration 100% -> 100%
      // 2026-10-20 (Premium): Workout 100%, Nutrition 0%, Hydration 0% -> 33.33%
    };
    user.mealLogs = {};

    // Evaluasi pada 2026-10-21 (ketiga hari sudah selesai dievaluasi)
    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-21');
    assert.strictEqual(summary.evaluatedDaysCount, 3);
    assert.strictEqual(summary.evaluatedFreeDaysCount, 2);
    assert.strictEqual(summary.evaluatedPremiumDaysCount, 1);
    assert.strictEqual(summary.hasMixedPlanHistory, true);
    // Rata-rata = (50 + 100 + 33.3333...) / 3 = 61.11%
    assert.strictEqual(summary.overallScore, 61.11);
    assert.strictEqual(formatWinRatePercent(summary.overallScore, 'id'), '61,11%');
    // Nutrition hanya mengevaluasi hari saat pengguna sudah Premium (1 hari), bukan Day 1 & Day 2 saat masih Free
    assert.strictEqual(summary.nutrition.evaluatedDaysCount, 1);
    assert.strictEqual(summary.nutrition.score, 0);

    // Uji kompatibilitas akun lama tanpa membershipHistory (hanya mengandalkan subscriptionVerifiedAt)
    const legacyUpgradedUser = createBaseUser('premium');
    legacyUpgradedUser.createdAt = '2026-10-18T08:00:00.000Z';
    legacyUpgradedUser.subscriptionVerifiedAt = '2026-10-20T09:00:00.000Z';
    legacyUpgradedUser.completedWorkouts = user.completedWorkouts;
    legacyUpgradedUser.hydrationLogs = user.hydrationLogs;
    assert.strictEqual(resolveEffectivePlanForDate(legacyUpgradedUser, '2026-10-18'), 'free');
    assert.strictEqual(resolveEffectivePlanForDate(legacyUpgradedUser, '2026-10-19'), 'free');
    assert.strictEqual(resolveEffectivePlanForDate(legacyUpgradedUser, '2026-10-20'), 'premium');
    const legacySummary = calculateWinRateSummary(legacyUpgradedUser, sampleProgram, '7d', 'id', '2026-10-21');
    assert.strictEqual(legacySummary.overallScore, 61.11);
  });

  it('Skenario E — Downgrade Premium ke Free: riwayat Nutrition masa Premium tetap tersimpan, hari setelah downgrade mengikuti Free', () => {
    StorageService.resetAllData();
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    const user = createBaseUser('premium');
    user.createdAt = '2026-10-10T08:00:00.000Z';
    user.selectedPlanAt = '2026-10-10T08:00:00.000Z';
    user.subscriptionVerifiedAt = '2026-10-10T08:00:00.000Z';
    user.membershipHistory = [
      {
        id: 'mh_prem_start',
        tier: 'premium',
        effectiveDate: '2026-10-10',
        effectiveAt: '2026-10-10T08:00:00.000Z',
        source: 'initial_plan',
      },
    ];
    user.completedWorkouts = {
      '2026-10-10_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-10',
      },
      '2026-10-11_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'],
        durationMinutes: 30,
        completedDate: '2026-10-11',
      },
    };
    user.mealLogs = {
      '2026-10-10': {
        date: '2026-10-10',
        items: [{ id: 'm10', name: 'Full Meal', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: targets.carbGrams,
        totalFat: targets.fatGrams,
        totalFiber: targetFiber, // 100%
      },
      '2026-10-11': {
        date: '2026-10-11',
        items: [{ id: 'm11', name: '80% Meal', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: targets.carbGrams,
        totalFat: targets.fatGrams,
        totalFiber: 0, // 80%
      },
    };
    user.hydrationLogs = {
      '2026-10-10': 2450, // 100%
      '2026-10-11': 2450, // 100%
    };

    StorageService.saveCurrentUser(user);

    // Pengguna melakukan downgrade ke paket Free hari ini
    const downgraded = StorageService.selectPlan('free');
    const todayStr = StorageService.getLocalDateString();
    assert.strictEqual(downgraded.membershipTier, 'free');
    assert.strictEqual(downgraded.subscriptionStatus, 'free_selected');
    assert.ok((downgraded.membershipHistory?.length || 0) >= 2);
    // Riwayat Nutrition masa Premium tetap terjaga utuh tanpa terhapus
    assert.ok(downgraded.mealLogs?.['2026-10-10']);
    assert.ok(downgraded.mealLogs?.['2026-10-11']);

    // Hari setelah downgrade mencatat latihan 100% dan hidrasi 50% (tanpa Nutrition)
    downgraded.completedWorkouts[`${todayStr}_day_4`] = {
      programId: sampleProgram.id,
      dayNumber: 4,
      completedExercises: Array.from({ length: 10 }, (_, idx) => `ex-l${idx + 1}`), // 100%
      durationMinutes: 40,
      completedDate: todayStr,
    };
    downgraded.hydrationLogs = {
      ...downgraded.hydrationLogs,
      [todayStr]: 1225, // 50%
    };

    const summary = calculateWinRateSummary(downgraded, sampleProgram, 'all', 'id', todayStr);
    // 2026-10-10 (Prem): (100+100+100)/3 = 100%
    // 2026-10-11 (Prem): (100+80+100)/3 = 93.3333%
    // todayStr (Free): (100+50)/2 = 75%
    // Rata-rata 3 hari = (100 + 93.3333 + 75) / 3 = 89.44%
    assert.strictEqual(summary.currentPlanTier, 'free');
    assert.strictEqual(summary.evaluatedPremiumDaysCount, 2);
    assert.strictEqual(summary.evaluatedFreeDaysCount, 1);
    assert.strictEqual(summary.overallScore, 89.44);
    assert.strictEqual(summary.nutrition.isAvailableInCurrentPlan, false);
    assert.strictEqual(summary.nutrition.score, 90); // Rata-rata historis 2 hari Premium = (100 + 80) / 2

    // Simulasi sync Firebase dengan snapshot server lama yang masih Premium -> downgrade tidak boleh tertimpa balik
    const staleRemote = { ...user };
    const merged = mergeUserProfiles(downgraded, staleRemote);
    assert.strictEqual(merged.membershipTier, 'free');
    assert.ok(merged.mealLogs?.['2026-10-10']);
    assert.ok(merged.mealLogs?.['2026-10-11']);
  });

  it('Skenario F — Hari Belum Selesai (Free & Premium): kategori belum dievaluasi tidak otomatis menjadi 0% atau 100%', () => {
    // Kasus Free: baru menyelesaikan Workout hari ini, Hydration belum diisi
    const freeUser = createBaseUser('free');
    freeUser.completedWorkouts = {
      '2026-10-20_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-20',
      },
    };
    const freeTodayOnly = calculateWinRateSummary(freeUser, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(freeTodayOnly.hasEnoughData, false);
    assert.strictEqual(freeTodayOnly.overallScore, null);
    assert.strictEqual(freeTodayOnly.unfinishedTodayExcluded, true);
    assert.notStrictEqual(freeTodayOnly.overallScore, 50);
    assert.notStrictEqual(freeTodayOnly.overallScore, 100);

    // Kasus Premium: baru menyelesaikan Workout hari ini, Nutrition & Hydration belum diisi
    const premUser = createBaseUser('premium');
    premUser.completedWorkouts = { ...freeUser.completedWorkouts };
    const summaryTodayOnly = calculateWinRateSummary(premUser, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summaryTodayOnly.hasEnoughData, false);
    assert.strictEqual(summaryTodayOnly.overallScore, null);
    assert.strictEqual(summaryTodayOnly.unfinishedTodayExcluded, true);
    assert.notStrictEqual(summaryTodayOnly.overallScore, 33.33);
    assert.notStrictEqual(summaryTodayOnly.overallScore, 100);

    // Jika ada 2 hari lampau valid (33,33% & 93,33%) + hari ini belum selesai, hari ini tidak ikut menggerus rata-rata
    premUser.completedWorkouts['2026-10-18_day_1'] = {
      programId: sampleProgram.id,
      dayNumber: 1,
      completedExercises: ['push_up'],
      durationMinutes: 15,
      completedDate: '2026-10-18',
    };
    premUser.completedWorkouts['2026-10-19_day_2'] = {
      programId: sampleProgram.id,
      dayNumber: 2,
      completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'],
      durationMinutes: 30,
      completedDate: '2026-10-19',
    };
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    premUser.mealLogs = {
      '2026-10-19': {
        date: '2026-10-19',
        items: [{ id: 'm1', name: 'Meal', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: targets.carbGrams,
        totalFat: targets.fatGrams,
        totalFiber: 0, // 80%
      },
    };
    premUser.hydrationLogs = { '2026-10-19': 2450 }; // 100%

    const summaryWithHistory = calculateWinRateSummary(premUser, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summaryWithHistory.hasEnoughData, true);
    assert.strictEqual(summaryWithHistory.evaluatedDaysCount, 2);
    assert.strictEqual(summaryWithHistory.unfinishedTodayExcluded, true);
    assert.strictEqual(summaryWithHistory.overallScore, 63.33); // (33.3333 + 93.3333) / 2
  });

  it('Rest day terjadwal maupun hari off dengan catatan gizi/hidrasi tidak pernah dihitung gagal 0% pada Workout', () => {
    const user = createBaseUser('premium');
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    user.completedWorkouts = {
      '2026-10-18_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'],
        durationMinutes: 15,
        completedDate: '2026-10-18',
      },
      '2026-10-19_day_3_rest': {
        programId: sampleProgram.id,
        dayNumber: 3, // isRestDay = true
        completedExercises: [],
        durationMinutes: 0,
        completedDate: '2026-10-19',
      },
    };
    user.mealLogs = {
      '2026-10-18': {
        date: '2026-10-18',
        items: [{ id: 'm1', name: 'Full', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: targets.carbGrams,
        totalFat: targets.fatGrams,
        totalFiber: targetFiber, // 100%
      },
      '2026-10-19': {
        date: '2026-10-19',
        items: [{ id: 'm2', name: 'Rest Meal', caloriesKcal: targets.dailyCalories } as any],
        totalCalories: targets.dailyCalories,
        totalProtein: targets.proteinGrams,
        totalCarbs: targets.carbGrams,
        totalFat: targets.fatGrams,
        totalFiber: 0, // 80%
      },
    };
    user.hydrationLogs = {
      '2026-10-18': 2450, // 100%
      '2026-10-19': 2450, // 100%
    };

    const summary = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(summary.workout.score, 100);
    assert.strictEqual(summary.evaluatedDaysCount, 2);
    // Hari 1: (100+100+100)/3 = 100%; Hari 2 (rest day): (80+100)/2 = 90% => Rata-rata = 95%
    assert.strictEqual(summary.overallScore, 95);
    const restEntry = summary.dailyBreakdowns.find((d) => d.date === '2026-10-19');
    assert.strictEqual(restEntry?.isRestDay, true);
    assert.strictEqual(restEntry?.workoutStatus, 'rest_day');
    assert.strictEqual(restEntry?.workoutScore, null);
    assert.strictEqual(restEntry?.dailyOverall, 90);
  });

  it('Skenario G — Periode (7 Hari vs 30 Hari vs Seluruh Riwayat) menggunakan rentang data masing-masing tanpa memutasi riwayat pengguna', () => {
    const user = createBaseUser('premium');
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 175, age: 26 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({ tdee: tdee.estimatedTdee, weightKg: 70, strategy: 'body_recomposition', lang: 'id' });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    const perfectMeal = (date: string) => ({
      date,
      items: [{ id: `f_${date}`, name: 'Meal', caloriesKcal: targets.dailyCalories } as any],
      totalCalories: targets.dailyCalories,
      totalProtein: targets.proteinGrams,
      totalCarbs: targets.carbGrams,
      totalFat: targets.fatGrams,
      totalFiber: targetFiber,
    });

    // 45 hari lalu: Workout 40%, Nutrition 0%, Hydration 0% -> 13.33%
    // 15 hari lalu (dalam 30d): Workout 100%, Nutrition 0%, Hydration 0% -> 33.33%
    // 2 hari lalu (dalam 7d): Workout 100%, Nutrition 100%, Hydration 100% -> 100%
    // Hari ini (dalam 7d): Workout 90%, Nutrition 100%, Hydration 100% -> 96.67%
    user.completedWorkouts = {
      '2026-09-05_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2'], // 40%
        durationMinutes: 20,
        completedDate: '2026-09-05',
      },
      '2026-10-05_day_1': {
        programId: sampleProgram.id,
        dayNumber: 1,
        completedExercises: ['push_up'], // 100%
        durationMinutes: 15,
        completedDate: '2026-10-05',
      },
      '2026-10-18_day_2': {
        programId: sampleProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-1', 'ex-2', 'ex-3', 'ex-4', 'ex-5'], // 100%
        durationMinutes: 30,
        completedDate: '2026-10-18',
      },
      '2026-10-20_day_4': {
        programId: sampleProgram.id,
        dayNumber: 4,
        completedExercises: ['ex-l1', 'ex-l2', 'ex-l3', 'ex-l4', 'ex-l5', 'ex-l6', 'ex-l7', 'ex-l8', 'ex-l9'], // 90%
        durationMinutes: 35,
        completedDate: '2026-10-20',
      },
    };
    user.mealLogs = {
      '2026-10-18': perfectMeal('2026-10-18'),
      '2026-10-20': perfectMeal('2026-10-20'),
    };
    user.hydrationLogs = {
      '2026-10-18': 2450,
      '2026-10-20': 2450,
    };

    const snapshotBefore = JSON.stringify(user);

    const s7 = calculateWinRateSummary(user, sampleProgram, '7d', 'id', '2026-10-20');
    const s30 = calculateWinRateSummary(user, sampleProgram, '30d', 'id', '2026-10-20');
    const sAll = calculateWinRateSummary(user, sampleProgram, 'all', 'id', '2026-10-20');

    assert.strictEqual(s7.evaluatedDaysCount, 2);
    assert.strictEqual(s7.overallScore, 98.33); // (100 + 96.6667) / 2
    assert.strictEqual(s30.evaluatedDaysCount, 3);
    assert.strictEqual(s30.overallScore, 76.67); // (33.3333 + 100 + 96.6667) / 3
    assert.strictEqual(sAll.evaluatedDaysCount, 4);
    assert.strictEqual(sAll.overallScore, 60.83); // (13.3333 + 33.3333 + 100 + 96.6667) / 4

    // Pastikan tidak sekadar mengambil hari terakhir (96.67) dan tidak memutasi data historis
    assert.notStrictEqual(s7.overallScore, 96.67);
    assert.notStrictEqual(s30.overallScore, 96.67);
    assert.notStrictEqual(sAll.overallScore, 96.67);
    assert.strictEqual(JSON.stringify(user), snapshotBefore);
  });

  it('Riwayat hidrasi multi-hari tersimpan di hydrationLogs dan digabungkan tanpa hilang saat sync Firebase', () => {
    const user = createBaseUser();
    user.hydrationLogs = { '2026-10-18': 2000 };
    StorageService.saveCurrentUser(user);

    const afterAdd = StorageService.addWaterIntake(500);
    assert.ok(afterAdd);
    const todayStr = StorageService.getLocalDateString();
    assert.strictEqual(afterAdd.waterIntakeTodayMl, 500);
    assert.strictEqual(afterAdd.hydrationLogs?.[todayStr], 500);
    assert.strictEqual(afterAdd.hydrationLogs?.['2026-10-18'], 2000);

    const remoteUser: UserProfile = {
      ...createBaseUser(),
      hydrationLogs: { '2026-10-19': 2450 },
    };
    const merged = mergeUserProfiles(afterAdd, remoteUser);
    assert.strictEqual(merged.hydrationLogs?.['2026-10-18'], 2000);
    assert.strictEqual(merged.hydrationLogs?.['2026-10-19'], 2450);
    assert.strictEqual(merged.hydrationLogs?.[todayStr], 500);
  });
});
