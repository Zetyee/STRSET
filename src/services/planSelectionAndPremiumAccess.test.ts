import test from 'node:test';
import assert from 'node:assert/strict';

// In-memory localStorage mock for Node test runner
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

if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = {
    documentElement: {
      classList: {
        add: () => {},
        remove: () => {},
      },
      setAttribute: () => {},
      lang: 'id',
    },
  };
}

import { StorageService } from './storageService';
import { UserProfile, UserAssessment, LoggedFoodItem, BodyCompositionEntry } from '../types';

test('STARTSET Freemium — Jalur 1: Memilih Reguler sejak awal pendaftaran (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);

  // 1. Pengguna memilih paket Reguler pada PlanSelectionScreen
  const user = StorageService.selectPlan('free');
  assert.ok(user, 'User berhasil diinisialisasi saat memilih Reguler');
  assert.equal(user.membershipTier, 'free', 'Tier harus "free" (STARTSET Reguler)');
  assert.equal(user.subscriptionStatus, 'free_selected');
  assert.equal(StorageService.getMembershipTier(), 'free');
  assert.equal(StorageService.isPremiumActive(user), false, 'Seluruh fitur Premium WAJIB terkunci untuk Reguler');
  assert.equal(StorageService.isPremiumUnlocked(), false);

  // 2. Pengguna menyelesaikan pendaftaran & assessment dasar
  const basicAssessment: UserAssessment = {
    goal: 'muscle_building',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    selectedPlan: 'free',
  };

  const updatedUser = StorageService.updateAssessmentAndProgram(basicAssessment, 'beginner_foundation');
  assert.ok(updatedUser, 'Assessment dasar berhasil disimpan');
  assert.equal(updatedUser.membershipTier, 'free', 'Tier tetap free setelah onboarding');
  assert.equal(StorageService.isPremiumActive(updatedUser), false, 'Fitur Premium tetap terkunci setelah onboarding');

  // 3. Verifikasi fitur Reguler berfungsi normal
  // Core biometrics & hydration
  StorageService.addWaterIntake(500);
  const refreshedUser = StorageService.getCurrentUser();
  assert.equal(refreshedUser?.waterIntakeTodayMl, 500, 'Fitur hidrasi dasar berfungsi di paket Reguler');

  // Pencatatan sesi workout dasar
  StorageService.completeWorkoutDay(
    'beginner_foundation',
    1,
    ['push_up', 'squat', 'plank'],
    35,
    'Sesi dasar reguler'
  );
  const userWithLog = StorageService.getCurrentUser();
  assert.ok(
    Object.values(userWithLog?.completedWorkouts || {}).some((w) => w.dayNumber === 1),
    'Log workout dasar tersimpan di paket Reguler'
  );
});

test('STARTSET Freemium — Jalur 1: Memilih Premium sejak awal dengan Kode Promo "lebihmurahdarikopilo"', () => {
  StorageService.resetAllData();

  // 1. Validasi logika diskon kode promo
  const NORMAL_PRICE = 49999;
  const PROMO_PRICE = 23999;
  const promoCodeValid = 'lebihmurahdarikopilo';

  // Kode valid (case-insensitive & trimmed)
  const isMatch1 = promoCodeValid.trim().toLowerCase() === 'lebihmurahdarikopilo';
  const effectivePriceWithPromo = isMatch1 ? PROMO_PRICE : NORMAL_PRICE;
  assert.equal(effectivePriceWithPromo, 23999, 'Harga setelah promo valid harus Rp23.999');

  // Kode tidak valid
  const promoCodeInvalid = 'diskon100';
  const isMatch2 = promoCodeInvalid.trim().toLowerCase() === 'lebihmurahdarikopilo';
  const effectivePriceInvalid = isMatch2 ? PROMO_PRICE : NORMAL_PRICE;
  assert.equal(effectivePriceInvalid, 49999, 'Harga dengan kode tidak valid harus tetap Rp49.999');

  // 2. Pengguna mengonfirmasi Premium sejak pendaftaran
  const user = StorageService.selectPlan('premium');
  assert.ok(user);
  user.subscriptionPriceIdr = effectivePriceWithPromo;
  StorageService.saveCurrentUser(user);

  assert.equal(user.membershipTier, 'premium');
  assert.equal(user.subscriptionPriceIdr, 23999);
  assert.equal(StorageService.getMembershipTier(), 'premium');

  // Langsung aktif tanpa verifikasi transaksi atau kartu kredit
  assert.equal(StorageService.isPremiumActive(user), true, 'Seluruh fitur Premium langsung terbuka');
  assert.equal(StorageService.isPremiumUnlocked(), true);

  // 3. Verifikasi 7 Fitur Premium Terbuka Penuh:
  // (1) Analisis Tubuh Mendalam (US Navy / Caliper)
  const testBodyComp: BodyCompositionEntry = {
    id: 'bc_prem_path1',
    date: StorageService.getLocalDateString(),
    timestamp: Date.now(),
    weightKg: 72,
    heightCm: 175,
    age: 26,
    gender: 'male',
    method: 'practical_circumference',
    circumferences: { waistCm: 79, neckCm: 38 },
    metrics: {
      bmi: 23.5,
      bmiCategory: 'Normal',
      bodyFatPercent: 14.8,
      bodyFatCategory: 'Optimal',
      fatMassKg: 10.6,
      fatFreeMassKg: 61.4,
      waistToHeightRatio: 0.45,
      waistToHeightCategory: 'Optimal',
      methodUsed: 'practical_circumference',
      methodLabel: 'Metode Praktis U.S. Navy',
      scientificReference: 'U.S. Navy',
      formulaDetails: 'Navy Formula',
      isAdolescent: false,
      limitations: [],
      fitnessInsights: ['Zona optimal hipertrofi'],
    },
  };
  const userWithBody = StorageService.saveBodyCompositionEntry(testBodyComp);
  assert.ok(userWithBody?.latestBodyComposition, 'Fitur 1 (Analisis Tubuh) dapat digunakan');

  // (2) Pantauan Gizi & Makan (Makanan & Minuman)
  const foodItem: LoggedFoodItem = {
    id: 'food_p1',
    name: 'Dada Ayam Panggang',
    foodKey: 'dada_ayam',
    category: 'lean_protein',
    itemKind: 'food',
    cookingMethod: 'panggang',
    weightState: 'cooked',
    weightGrams: 150,
    extras: [],
    mealType: 'lunch',
    caloriesKcal: 247,
    proteinG: 46.5,
    carbsG: 0,
    fatG: 5.4,
    fiberG: 0,
    loggedAt: new Date().toISOString(),
  };
  StorageService.saveFoodItem(foodItem);
  const mealLog = StorageService.getDailyMealLog();
  assert.equal(mealLog.items.length, 1, 'Fitur 2 (Pantauan Gizi Makanan & Minuman) dapat digunakan');

  // (3) Progressive Overload Tracking
  StorageService.recordExercisePerformance({
    id: 'overload_p1',
    exerciseId: 'dumbbell_bench_press',
    date: StorageService.getLocalDateString(),
    weightKg: 20,
    repsCompleted: 10,
    setsCompleted: 3,
    formQuality: 'good',
    rpeRating: 8,
  });
  const userWithOverload = StorageService.getCurrentUser();
  assert.ok(userWithOverload?.exercisePerformanceLogs?.['dumbbell_bench_press'], 'Fitur 5 (Progressive Overload) dapat digunakan');

  // (4) Evaluasi Mingguan & Auto-Kalibrasi (draft flame rating & evaluation)
  const userWithRating = StorageService.saveDraftWeeklyRating(4, user);
  assert.equal(userWithRating?.draftWeeklyRating, 4, 'Fitur 6 (Evaluasi Mingguan draft flame) dapat digunakan');
});

test('STARTSET Freemium — Jalur 2: Pengguna Reguler Upgrade ke Premium via Dashboard (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);

  // 1. Pengguna awalnya mendaftar sebagai Reguler
  const initialUser = StorageService.selectPlan('free');
  assert.equal(initialUser.membershipTier, 'free');
  assert.equal(StorageService.isPremiumActive(initialUser), false);

  // 2. Pengguna telah memiliki riwayat latihan dan data profil
  StorageService.completeWorkoutDay(
    'beginner_foundation',
    1,
    ['bodyweight_squat', 'push_up'],
    40,
    'Sesi riwayat lama'
  );
  StorageService.addWaterIntake(750);

  const userBeforeUpgrade = StorageService.getCurrentUser();
  assert.equal(userBeforeUpgrade?.membershipTier, 'free');
  assert.ok(
    Object.values(userBeforeUpgrade?.completedWorkouts || {}).some((w) => w.dayNumber === 1),
    'Riwayat latihan sebelum upgrade ada'
  );
  assert.equal(userBeforeUpgrade?.waterIntakeTodayMl, 750);

  // 3. Pengguna menekan tombol "Upgrade ke Premium" di Dashboard dan memasukkan kode promo "LEBIHMURAHDARIKOPILO" (huruf kapital)
  const promoInput = '  LEBIHMURAHDARIKOPILO  ';
  const isValidPromo = promoInput.trim().toLowerCase() === 'lebihmurahdarikopilo';
  assert.equal(isValidPromo, true, 'Kode promo harus case-insensitive dan menangani spasi');

  // Pengguna menekan tombol konfirmasi "Upgrade ke Premium"
  const upgradedUser = StorageService.selectPlan('premium');
  upgradedUser.subscriptionPriceIdr = isValidPromo ? 23999 : 49999;
  StorageService.saveCurrentUser(upgradedUser);

  // 4. Verifikasi setelah upgrade dikonfirmasi:
  assert.equal(upgradedUser.membershipTier, 'premium', 'Tier berubah menjadi premium');
  assert.equal(upgradedUser.subscriptionPriceIdr, 23999, 'Harga diskon tercatat');
  assert.equal(StorageService.isPremiumActive(upgradedUser), true, 'Seluruh fitur Premium LANGSUNG TERBUKA tanpa syarat!');
  assert.equal(StorageService.isPremiumUnlocked(), true);

  // 5. Verifikasi data lama pengguna TIDAK hilang atau rusak
  assert.ok(
    Object.values(upgradedUser.completedWorkouts || {}).some((w) => w.dayNumber === 1),
    'Data latihan lama tetap aman dan utuh'
  );
  assert.equal(upgradedUser.waterIntakeTodayMl, 750, 'Data hidrasi lama tetap utuh');

  // 6. Seluruh fitur Premium kini dapat digunakan langsung
  const updatedUserWithDraft = StorageService.saveDraftWeeklyRating(3, upgradedUser);
  assert.equal(updatedUserWithDraft?.draftWeeklyRating, 3, 'Fitur evaluasi mingguan langsung terbuka setelah upgrade');
});

test('STARTSET Freemium — Pembatalan Upgrade (Klik "Tidak") (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);

  // Pengguna Reguler
  StorageService.selectPlan('free');
  assert.equal(StorageService.isPremiumActive(), false);

  // Pengguna membuka modal, mencoba kode promo, namun menekan tombol "Tidak"
  // Logika pembatalan: StorageService.selectPlan('premium') TIDAK dipanggil
  const userAfterCancel = StorageService.getCurrentUser();
  assert.equal(userAfterCancel?.membershipTier, 'free', 'Tier tetap free jika dibatalkan');
  assert.equal(StorageService.isPremiumActive(userAfterCancel), false, 'Fitur Premium tetap terkunci jika dibatalkan');
});

test('STARTSET Strict Freemium — Promo Uji Coba Gratis Dinonaktifkan Permanen & Fitur Premium Terkunci untuk Reguler', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(true);

  // 1. Promo uji coba bypass tidak lagi aktif
  assert.equal(StorageService.isFreeTrialPromoActive(), false, 'Promo bypass harus nonaktif permanen');

  // 2. Pengguna mendaftar sebagai Reguler (free)
  const regUser = StorageService.selectPlan('free');
  assert.equal(regUser.membershipTier, 'free', 'Tier tetap free/reguler');
  assert.equal(StorageService.isStandardPremiumActive(regUser), false);
  assert.equal(StorageService.isPremiumActive(regUser), false, 'Fitur Premium wajib terkunci untuk Reguler');
  assert.equal(StorageService.isPremiumUnlocked(), false);

  // 3. Upaya mutasi fitur Premium pada akun Reguler harus ditolak oleh StorageService:
  // Fitur 1: Analisis Tubuh Mendalam ditolak
  const entry: BodyCompositionEntry = {
    id: 'blocked_comp_1',
    date: StorageService.getLocalDateString(),
    timestamp: Date.now(),
    weightKg: 70,
    heightCm: 175,
    age: 25,
    gender: 'male',
    method: 'practical_circumference',
    circumferences: { waistCm: 80, neckCm: 38 },
    metrics: {
      bmi: 22.9,
      bmiCategory: 'Normal',
      bodyFatPercent: 14.5,
      bodyFatCategory: 'Optimal',
      fatMassKg: 10.15,
      fatFreeMassKg: 59.85,
      waistToHeightRatio: 0.46,
      waistToHeightCategory: 'Optimal',
      methodUsed: 'practical_circumference',
      methodLabel: 'Metode Praktis U.S. Navy',
      scientificReference: 'U.S. Navy',
      formulaDetails: 'Navy Formula',
      isAdolescent: false,
      limitations: [],
      fitnessInsights: ['Zona optimal hipertrofi'],
    },
  };
  const bodyCompBlocked = StorageService.saveBodyCompositionEntry(entry);
  assert.equal(bodyCompBlocked, null, 'Fitur 1 (Analisis Tubuh) harus ditolak untuk Reguler');
  assert.equal(StorageService.getCurrentUser()?.latestBodyComposition, undefined);

  // Fitur 2: Pantauan Gizi & Makan ditolak
  const foodItem: LoggedFoodItem = {
    id: 'blocked_food_1',
    name: 'Dada Ayam Rebus',
    foodKey: 'dada_ayam',
    category: 'lean_protein',
    itemKind: 'food',
    cookingMethod: 'rebus',
    weightState: 'cooked',
    weightGrams: 150,
    extras: [],
    mealType: 'lunch',
    caloriesKcal: 247,
    proteinG: 46.5,
    carbsG: 0,
    fatG: 5.4,
    fiberG: 0,
    loggedAt: new Date().toISOString(),
  };
  const mealBlocked = StorageService.saveFoodItem(foodItem, '2026-10-30');
  assert.equal(mealBlocked, null, 'Fitur 2 (Pantauan Gizi) harus ditolak untuk Reguler');
  assert.equal(StorageService.getDailyMealLog('2026-10-30').items.length, 0);

  // Fitur 5: Progressive Overload Tracking ditolak
  const overloadBlocked = StorageService.recordExercisePerformance({
    id: 'blocked_overload_1',
    exerciseId: 'dumbbell_bench_press',
    date: '2026-10-30',
    weightKg: 20,
    repsCompleted: 10,
    setsCompleted: 3,
    rpeRating: 8,
    formQuality: 'good',
  });
  assert.equal(overloadBlocked, null, 'Fitur 5 (Progressive Overload) harus ditolak untuk Reguler');
  assert.equal(StorageService.getCurrentUser()?.exercisePerformanceLogs?.['dumbbell_bench_press'], undefined);

  // Fitur 6: Evaluasi Mingguan & Auto-Kalibrasi ditolak
  const draftBlocked = StorageService.saveDraftWeeklyRating(4, regUser);
  assert.equal(draftBlocked, null, 'Fitur 6 (Draft Evaluasi Mingguan) harus ditolak untuk Reguler');
  const submitBlocked = StorageService.submitWeeklyEvaluation(4);
  assert.equal(submitBlocked.success, false, 'Fitur 6 (Submit Evaluasi Mingguan) harus ditolak untuk Reguler');
});

test('STARTSET Strict Freemium — Manipulasi Flag Promo & LocalStorage Tidak Dapat Membuka Akses Premium', () => {
  StorageService.resetAllData();
  const regUser = StorageService.selectPlan('free');

  // 1. Mencoba menyalakan flag promo dan localStorage secara manual
  StorageService.setFreeTrialPromoActive(true);
  localStorage.setItem('eazyfit_premium_unlocked_v1', 'true');
  localStorage.setItem('startset_free_trial_promo_active_v1', 'true');
  localStorage.setItem('startset_membership_tier_v1', 'premium');
  localStorage.setItem('startset_subscription_status_v1', 'premium_active');

  assert.equal(StorageService.isFreeTrialPromoActive(), false);
  assert.equal(StorageService.isPremiumActive(regUser), false, 'Flag localStorage tidak boleh membuka akses Premium');
  assert.equal(StorageService.isStandardPremiumActive(regUser), false);

  // 2. Pengguna yang benar-benar upgrade ke Premium mendapat akses 30 hari penuh
  const premiumUser = StorageService.selectPlan('premium');
  assert.equal(premiumUser.membershipTier, 'premium');
  assert.ok(premiumUser.premiumStartedAt, 'premiumStartedAt tercatat');
  assert.ok(premiumUser.premiumExpiresAt, 'premiumExpiresAt tercatat');
  assert.equal(StorageService.isPremiumActive(premiumUser), true);
  assert.equal(StorageService.isStandardPremiumActive(premiumUser), true);
});

