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
    getElementById: () => null,
  };
}

import { StorageService } from './storageService';
import {
  PREMIUM_DURATION_MS,
  activateOrExtendPremiumProfile,
  expirePremiumProfileIfNeeded,
  formatMembershipExpiryDate,
  getCountdownBreakdown,
  getServerTimeOffsetMs,
  getSynchronizedNowMs,
  resetServerTimeOffsetForTests,
  resolveMembershipStatus,
  setServerTimeOffsetMs,
  syncServerTimeOffset,
} from './membershipService';
import { mergeUserProfiles } from './firebase';
import { calculateWinRateSummary } from './winRateEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { getLocalDateString } from './dateService';
import { BodyCompositionEntry, LoggedFoodItem, UserProfile } from '../types';

function buildSampleBodyComp(id: string): BodyCompositionEntry {
  return {
    id,
    date: '2026-11-10',
    timestamp: Date.parse('2026-11-10T08:00:00.000Z'),
    weightKg: 70,
    heightCm: 175,
    age: 26,
    gender: 'male',
    method: 'practical_circumference',
    circumferences: { waistCm: 80, neckCm: 38 },
    metrics: {
      bmi: 22.9,
      bmiCategory: 'Normal',
      bodyFatPercent: 14.8,
      bodyFatCategory: 'Optimal',
      fatMassKg: 10.36,
      fatFreeMassKg: 59.64,
      waistToHeightRatio: 0.46,
      waistToHeightCategory: 'Optimal',
      methodUsed: 'practical_circumference',
      methodLabel: 'Metode Praktis U.S. Navy',
      scientificReference: 'Hodgdon & Beckett (1984)',
      formulaDetails: 'Logarithmic circumference formula',
      isAdolescent: false,
      limitations: [],
      fitnessInsights: ['Zona optimal hipertrofi'],
    },
  };
}

function buildSampleFoodItem(id: string): LoggedFoodItem {
  return {
    id,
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
    loggedAt: '2026-11-10T12:00:00.000Z',
  };
}

test('STARTSET 30-Day Premium Lifecycle & Automatic Expiration Suite', async (t) => {
  await t.test('1. Aktivasi Premium tepat 30 hari dari waktu server tersinkronisasi & perpanjangan kumulatif (+30 hari)', async () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();

    // Simulasikan jam perangkat mundur 1 jam dari jam server
    const simulatedServerMs = Date.parse('2026-11-01T10:00:00.000Z');
    const mockFetch = (async () => ({
      ok: true,
      json: async () => ({
        serverNowMs: simulatedServerMs,
        serverNowIso: new Date(simulatedServerMs).toISOString(),
      }),
    })) as unknown as typeof fetch;

    await syncServerTimeOffset(mockFetch);
    assert.ok(
      Math.abs(getSynchronizedNowMs() - simulatedServerMs) < 1000,
      'getSynchronizedNowMs harus sinkron dengan waktu server'
    );

    // Atur offset deterministik untuk sisa pengujian skenario 1
    const baseActivationMs = Date.parse('2026-11-01T10:00:00.000Z');
    setServerTimeOffsetMs(baseActivationMs - Date.now());

    const regUser = StorageService.selectPlan('free', undefined, 0, baseActivationMs);
    assert.equal(regUser.membershipTier, 'free');

    // Aktivasi Premium
    const activated = StorageService.selectPlan('premium', 'monthly', 49999, baseActivationMs);
    assert.equal(activated.membershipTier, 'premium');
    assert.equal(activated.subscriptionStatus, 'premium_active');
    assert.equal(activated.premiumStartedAt, new Date(baseActivationMs).toISOString());

    const expectedExpiresMs = baseActivationMs + PREMIUM_DURATION_MS;
    assert.equal(expectedExpiresMs - baseActivationMs, 30 * 24 * 60 * 60 * 1000);
    assert.equal(activated.premiumExpiresAt, new Date(expectedExpiresMs).toISOString());
    assert.equal(StorageService.isPremiumActive(activated, baseActivationMs), true);

    // Perpanjangan saat masih aktif (hari ke-10, tersisa 20 hari): tidak memotong sisa hari
    const day10Ms = baseActivationMs + 10 * 24 * 60 * 60 * 1000;
    const renewed = StorageService.verifyAndActivatePremium('monthly', 49999, day10Ms)!;
    const expectedExtendedMs = expectedExpiresMs + PREMIUM_DURATION_MS; // total 60 hari dari awal
    assert.equal(
      renewed.premiumExpiresAt,
      new Date(expectedExtendedMs).toISOString(),
      'Perpanjangan saat aktif harus menambah 30 hari di atas premiumExpiresAt yang ada (bukan memotong sisa hari)'
    );
    assert.equal(renewed.premiumStartedAt, new Date(baseActivationMs).toISOString());

    // Pastikan server offset utility bekerja deterministik
    assert.equal(typeof getServerTimeOffsetMs(), 'number');
    resetServerTimeOffsetForTests();
  });

  await t.test('2. Akurasi breakdown countdown, persistensi setelah refresh/re-login, dan anti-reset durasi 30 hari', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();

    const startMs = Date.parse('2026-11-01T00:00:00.000Z');
    const user = StorageService.selectPlan('premium', 'monthly', 49999, startMs);

    // Cek pada 10 hari, 5 jam, 30 menit, 15 detik sebelum kedaluwarsa:
    // expiresAt - checkMs = (10d + 5h + 30m + 15s)
    const expiresMs = Date.parse(user.premiumExpiresAt!);
    const checkMs =
      expiresMs - ((10 * 86400 + 5 * 3600 + 30 * 60 + 15) * 1000);

    const breakdown = getCountdownBreakdown(user.premiumExpiresAt, checkMs);
    assert.equal(breakdown.isExpired, false);
    assert.equal(breakdown.days, 10);
    assert.equal(breakdown.hours, 5);
    assert.equal(breakdown.minutes, 30);
    assert.equal(breakdown.seconds, 15);

    const formattedExpiry = formatMembershipExpiryDate(user.premiumExpiresAt, 'id', 'Asia/Jakarta');
    assert.ok(formattedExpiry.includes('2026'), 'Tanggal berakhir harus terformat lengkap beserta tahun');

    // Simulasikan logout/refresh dengan offset server berada pada hari ke-15
    const day15Ms = startMs + 15 * 24 * 60 * 60 * 1000;
    setServerTimeOffsetMs(day15Ms - Date.now());

    // Reload user dari localStorage
    const reloaded = StorageService.getCurrentUser()!;
    const statusAfterReload = StorageService.resolveMembershipStatus(reloaded, day15Ms);
    assert.equal(statusAfterReload.isPremiumActive, true);
    assert.equal(statusAfterReload.countdown.days, 15, 'Setelah refresh, sisa waktu tetap 15 hari (tidak reset ke 30 hari)');
    assert.equal(reloaded.premiumStartedAt, new Date(startMs).toISOString());
    assert.equal(reloaded.premiumExpiresAt, new Date(startMs + PREMIUM_DURATION_MS).toISOString());

    // Simulasikan merge dengan remote snapshot dari sesi lama -> tidak boleh mereset ke 30 hari
    const remoteDuplicate: UserProfile = JSON.parse(JSON.stringify(reloaded));
    const merged = mergeUserProfiles(reloaded, remoteDuplicate);
    assert.equal(merged.premiumStartedAt, reloaded.premiumStartedAt);
    assert.equal(merged.premiumExpiresAt, reloaded.premiumExpiresAt);

    resetServerTimeOffsetForTests();
  });

  await t.test('3. Automatic Expiration saat now >= premiumExpiresAt mengunci fitur Premium, menyimpan semua riwayat, dan bertahan setelah refresh', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();

    const startMs = Date.parse('2026-10-01T09:00:00.000Z');
    setServerTimeOffsetMs(startMs - Date.now());

    // Aktivasi Premium & isi lengkap seluruh fitur Premium + Reguler
    StorageService.selectPlan('premium', 'monthly', 49999, startMs);
    StorageService.updateBasicProfile({ age: 27, heightCm: 175, weightKg: 70 });
    StorageService.updateAssessmentAndProgram(
      {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'home_dumbbells',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        hasDumbbells: true,
        gender: 'male',
        age: 27,
        heightCm: 175,
        weightKg: 70,
        selectedPlan: 'premium',
      },
      'beginner_foundation'
    );
    StorageService.saveBodyCompositionEntry(buildSampleBodyComp('bc_keep_1'));
    StorageService.saveFoodItem(buildSampleFoodItem('food_keep_1'), '2026-10-05');
    StorageService.recordExercisePerformance({
      id: 'po_keep_1',
      exerciseId: 'dumbbell_bench_press',
      exerciseName: 'Dumbbell Bench Press',
      date: '2026-10-05',
      recordedAt: '2026-10-05T10:00:00.000Z',
      weightKg: 16,
      repsCompleted: 10,
      setsCompleted: 3,
      formQuality: 'good',
      isValidated: true,
    });
    StorageService.addWaterIntake(1000);
    StorageService.completeWorkoutDay('beginner_foundation', 1, ['push_up', 'squat'], 30, 'Hari 1');
    StorageService.completeWorkoutDay('beginner_foundation', 3, ['push_up'], 30, 'Hari 3');
    StorageService.completeWorkoutDay('beginner_foundation', 5, ['plank'], 30, 'Hari 5');
    const evalRes = StorageService.submitWeeklyEvaluation(4, 'Mantap');
    assert.equal(evalRes.success, true);

    // Majukan waktu tepat melewati batas 30 hari (expiresAt + 1000 ms)
    const expiredNowMs = startMs + PREMIUM_DURATION_MS + 1000;
    setServerTimeOffsetMs(expiredNowMs - Date.now());

    // Evaluasi status sebelum auto-transition pun langsung mengembalikan non-aktif dan countdown 0
    const preExpireUser = StorageService.getCurrentUser()!;
    const resolvedAtExpiry = resolveMembershipStatus(preExpireUser, expiredNowMs);
    assert.equal(resolvedAtExpiry.isPremiumActive, false);
    assert.equal(resolvedAtExpiry.isExpired, true);
    assert.equal(resolvedAtExpiry.countdown.totalMs, 0);
    assert.equal(resolvedAtExpiry.countdown.days, 0);
    assert.equal(resolvedAtExpiry.countdown.hours, 0);
    assert.equal(resolvedAtExpiry.countdown.minutes, 0);
    assert.equal(resolvedAtExpiry.countdown.seconds, 0);

    // Jalankan checkAndApplyPremiumExpiration
    const expireCheck = StorageService.checkAndApplyPremiumExpiration({ nowMs: expiredNowMs });
    assert.equal(expireCheck.expired, true);
    const expiredUser = expireCheck.user!;
    assert.equal(expiredUser.membershipTier, 'free');
    assert.equal(expiredUser.subscriptionStatus, 'free_selected');
    assert.ok(expiredUser.premiumExpiredAt, 'premiumExpiredAt harus tercatat');
    assert.equal(
      expiredUser.membershipHistory?.[expiredUser.membershipHistory.length - 1]?.source,
      'expired',
      'membershipHistory harus mencatat transisi expired'
    );

    // Fitur Premium langsung ditolak setelah kedaluwarsa
    assert.equal(StorageService.isPremiumActive(expiredUser, expiredNowMs), false);
    assert.equal(StorageService.saveBodyCompositionEntry(buildSampleBodyComp('bc_blocked_after_exp')), null);
    assert.equal(StorageService.saveFoodItem(buildSampleFoodItem('food_blocked_after_exp'), '2026-11-02'), null);
    assert.equal(
      StorageService.recordExercisePerformance({
        id: 'po_blocked_after_exp',
        exerciseId: 'dumbbell_bench_press',
        date: '2026-11-02',
        weightKg: 20,
        repsCompleted: 8,
        setsCompleted: 3,
        formQuality: 'good',
      }),
      null
    );
    assert.equal(StorageService.saveDraftWeeklyRating(5, expiredUser), null);
    assert.equal(StorageService.submitWeeklyEvaluation(5).success, false);

    // Seluruh fitur Reguler tetap berjalan normal
    StorageService.addWaterIntake(250);
    StorageService.completeWorkoutDay('beginner_foundation', 2, ['stretch'], 20, 'Hari 2 Reguler');
    const afterRegularActions = StorageService.getCurrentUser()!;

    // Seluruh data riwayat lama TIDAK BOLEH hilang setelah expired
    assert.equal(afterRegularActions.bodyCompositionHistory?.length, 1, 'Riwayat komposisi tubuh lama tetap utuh');
    assert.equal(afterRegularActions.mealLogs?.['2026-10-05']?.items.length, 1, 'Riwayat meal log lama tetap utuh');
    assert.equal(
      afterRegularActions.exercisePerformanceLogs?.['dumbbell_bench_press']?.length,
      1,
      'Riwayat progressive overload lama tetap utuh'
    );
    assert.equal(afterRegularActions.weeklyEvaluations?.length, 1, 'Riwayat evaluasi mingguan lama tetap utuh');
    assert.ok(Object.keys(afterRegularActions.completedWorkouts || {}).length >= 4, 'Riwayat workout lama + baru utuh');
    assert.ok(afterRegularActions.streakDays >= 1, 'Streak tetap terjaga');

    // Simulasikan refresh / merge remote yang masih sempat membawa cache lama -> tetap Free (tidak bangkit jadi Premium)
    const staleRemotePremium: UserProfile = {
      ...preExpireUser,
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
    };
    const mergedAfterExpire = mergeUserProfiles(afterRegularActions, staleRemotePremium);
    assert.equal(mergedAfterExpire.membershipTier, 'free', 'Akun yang sudah expired tidak boleh aktif kembali tanpa perpanjangan eksplisit');
    assert.equal(resolveMembershipStatus(mergedAfterExpire, expiredNowMs).isPremiumActive, false);

    // Win Rate periode berjalan mengevaluasi hari setelah expiry sebagai Free tanpa merusak histori Premium lama
    const winRateSummary = calculateWinRateSummary(
      afterRegularActions,
      WORKOUT_PROGRAMS[0],
      'all',
      'id',
      getLocalDateString(new Date(expiredNowMs))
    );
    assert.equal(winRateSummary.currentPlanTier, 'free');

    resetServerTimeOffsetForTests();
  });

  await t.test('4. Pemblokiran ketat pada akun Reguler sambil menjaga fitur Reguler tetap berfungsi', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();

    const regUser = StorageService.selectPlan('free');
    assert.equal(regUser.membershipTier, 'free');
    assert.equal(StorageService.isPremiumActive(regUser), false);

    // Semua 7 operasi mutasi/akses Premium wajib ditolak
    assert.equal(StorageService.saveBodyCompositionEntry(buildSampleBodyComp('reg_bc')), null);
    assert.equal(StorageService.deleteBodyCompositionEntry('reg_bc'), null);
    assert.equal(StorageService.saveFoodItem(buildSampleFoodItem('reg_food'), '2026-11-05'), null);
    assert.equal(StorageService.updateFoodItem('reg_food', { weightGrams: 200 }, '2026-11-05'), null);
    assert.equal(StorageService.deleteFoodItem('reg_food', '2026-11-05'), null);
    assert.equal(
      StorageService.recordExercisePerformance({
        id: 'reg_po',
        exerciseId: 'push_up',
        date: '2026-11-05',
        repsCompleted: 15,
        setsCompleted: 3,
        formQuality: 'good',
      }),
      null
    );
    assert.equal(StorageService.deleteExercisePerformanceLog('push_up', 'reg_po').deleted, false);
    assert.equal(StorageService.saveDraftWeeklyRating(3, regUser), null);
    assert.equal(StorageService.submitWeeklyEvaluation(3).success, false);

    // Fitur Reguler tetap berjalan tanpa hambatan
    const profUpdated = StorageService.updateBasicProfile({ age: 22, heightCm: 170, weightKg: 65 });
    assert.equal(profUpdated?.assessment?.age, 22);
    assert.equal(profUpdated?.assessment?.weightKg, 65);

    StorageService.addWaterIntake(500);
    StorageService.completeWorkoutDay(
      'beginner_foundation',
      1,
      ['push_up'],
      30,
      'Latihan Reguler',
      [{ id: 'reg_po_day1', exerciseId: 'push_up', exerciseName: 'Push-Up', date: getLocalDateString(), setsCompleted: 3, repsCompleted: 12, weightKg: 0, formQuality: 'good' }]
    );
    const finalReg = StorageService.getCurrentUser()!;
    assert.equal(finalReg.waterIntakeTodayMl, 500);
    assert.ok(Object.keys(finalReg.completedWorkouts).length === 1);
    assert.equal(
      finalReg.exercisePerformanceLogs,
      undefined,
      'completeWorkoutDay untuk Reguler tidak boleh menyimpan log Progressive Overload Premium'
    );
  });

  await t.test('5. Anti-spoofing: manipulasi tier, status, flag localStorage, atau timestamp kedaluwarsa/kosong ditolak', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();
    const nowMs = Date.parse('2026-11-10T12:00:00.000Z');
    setServerTimeOffsetMs(nowMs - Date.now());

    // Kasus A: Akun dengan tier 'premium' dipalsukan tanpa premiumExpiresAt / subscriptionVerifiedAt / selectedPlanAt
    const forgedNoAnchor: UserProfile = {
      id: 'forged_1',
      name: 'Forged User',
      email: 'forged@startset.app',
      createdAt: '2026-11-01T00:00:00.000Z',
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      assessment: {
        goal: 'general_wellness',
        level: 'beginner',
        equipment: 'bodyweight_only',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        selectedPlan: 'premium',
      },
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-11-10',
      streakDays: 0,
      lastActiveDate: '2026-11-10',
    };
    StorageService.saveCurrentUser(forgedNoAnchor);
    localStorage.setItem('eazyfit_premium_unlocked_v1', 'true');
    localStorage.setItem('startset_free_trial_promo_active_v1', 'true');
    localStorage.setItem('startset_membership_tier_v1', 'premium');
    localStorage.setItem('startset_subscription_status_v1', 'premium_active');

    assert.equal(StorageService.isFreeTrialPromoActive(), false);
    assert.equal(StorageService.isPremiumActive(forgedNoAnchor, nowMs), false, 'Tier premium tanpa jangkar masa aktif wajib ditolak');
    assert.equal(StorageService.isPremiumUnlocked(), false, 'localStorage flag palsu wajib diabaikan');
    assert.equal(StorageService.saveBodyCompositionEntry(buildSampleBodyComp('forged_bc')), null);

    // Kasus B: Manipulasi premiumExpiresAt ke masa lampau
    const forgedPastExpiry: UserProfile = {
      ...forgedNoAnchor,
      id: 'forged_2',
      premiumStartedAt: '2026-10-01T00:00:00.000Z',
      premiumExpiresAt: '2026-11-01T00:00:00.000Z', // sudah lewat dari 2026-11-10
    };
    assert.equal(StorageService.isPremiumActive(forgedPastExpiry, nowMs), false, 'premiumExpiresAt masa lampau wajib ditolak');

    // Kasus C: Akun sudah memiliki premiumExpiredAt setelah startedAt
    const forgedAfterExpiredMark: UserProfile = {
      ...forgedNoAnchor,
      id: 'forged_3',
      premiumStartedAt: '2026-10-01T00:00:00.000Z',
      premiumExpiresAt: '2026-11-25T00:00:00.000Z',
      premiumExpiredAt: '2026-11-05T00:00:00.000Z',
    };
    assert.equal(StorageService.isPremiumActive(forgedAfterExpiredMark, nowMs), false, 'Record expired lebih baru dari startedAt wajib ditolak');

    resetServerTimeOffsetForTests();
  });

  await t.test('6. Kompatibilitas akun lama (Legacy Regular, Legacy Premium expired >30 hari, & Legacy Premium sisa hari deterministik)', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();
    const nowMs = Date.parse('2026-11-15T12:00:00.000Z');
    setServerTimeOffsetMs(nowMs - Date.now());

    // 6A. Akun Reguler lama tanpa field premiumStartedAt / premiumExpiresAt
    const legacyFree: UserProfile = {
      id: 'legacy_free_1',
      name: 'Legacy Regular',
      email: 'legacy.free@startset.app',
      createdAt: '2026-08-01T00:00:00.000Z',
      membershipTier: 'free',
      subscriptionStatus: 'free_selected',
      completedWorkouts: {},
      waterIntakeTodayMl: 500,
      lastWaterDate: '2026-11-15',
      streakDays: 2,
      lastActiveDate: '2026-11-15',
    };
    const freeStatus = resolveMembershipStatus(legacyFree, nowMs);
    assert.equal(freeStatus.isPremiumActive, false);
    assert.equal(freeStatus.effectiveTier, 'free');
    const freeExpireAttempt = expirePremiumProfileIfNeeded(legacyFree, nowMs);
    assert.equal(freeExpireAttempt.expired, false);
    assert.equal(freeExpireAttempt.changed, false);

    // 6B. Akun Premium lama dengan subscriptionVerifiedAt 40 hari lalu -> otomatis kedaluwarsa (TIDAK diberi 30 hari baru)
    const fortyDaysAgoIso = new Date(nowMs - 40 * 24 * 60 * 60 * 1000).toISOString();
    const legacyExpiredPremium: UserProfile = {
      id: 'legacy_prem_expired',
      name: 'Legacy Expired',
      email: 'legacy.expired@startset.app',
      createdAt: fortyDaysAgoIso,
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      subscriptionVerifiedAt: fortyDaysAgoIso,
      selectedPlanAt: fortyDaysAgoIso,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-11-15',
      streakDays: 5,
      lastActiveDate: '2026-11-15',
    };
    const oldStatus = resolveMembershipStatus(legacyExpiredPremium, nowMs);
    assert.equal(oldStatus.isPremiumActive, false, 'Akun Premium lama > 30 hari harus langsung terdeteksi expired');
    assert.equal(oldStatus.isExpired, true);
    const migratedExpired = expirePremiumProfileIfNeeded(legacyExpiredPremium, nowMs);
    assert.equal(migratedExpired.expired, true);
    assert.equal(migratedExpired.user.membershipTier, 'free');
    assert.equal(migratedExpired.user.streakDays, 5, 'Streak akun lama tidak boleh terhapus saat migrasi expiry');

    // 6C. Akun Premium lama dengan subscriptionVerifiedAt 10 hari lalu -> deterministik tersisa 20 hari (tidak reset ke 30 hari)
    const tenDaysAgoIso = new Date(nowMs - 10 * 24 * 60 * 60 * 1000).toISOString();
    const legacyActivePremium: UserProfile = {
      id: 'legacy_prem_active',
      name: 'Legacy Active',
      email: 'legacy.active@startset.app',
      createdAt: tenDaysAgoIso,
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      subscriptionVerifiedAt: tenDaysAgoIso,
      selectedPlanAt: tenDaysAgoIso,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-11-15',
      streakDays: 8,
      lastActiveDate: '2026-11-15',
    };
    const activeOldStatus = resolveMembershipStatus(legacyActivePremium, nowMs);
    assert.equal(activeOldStatus.isPremiumActive, true);
    assert.equal(activeOldStatus.isLegacyDerived, true);
    assert.equal(activeOldStatus.countdown.days, 20, 'Akun Premium lama berumur 10 hari wajib menyisakan tepat 20 hari, bukan reset 30 hari');

    // Persisting legacy window once keeps deterministic expiry across future checks
    const migratedActive = expirePremiumProfileIfNeeded(legacyActivePremium, nowMs);
    assert.equal(migratedActive.expired, false);
    assert.equal(migratedActive.changed, true);
    assert.equal(migratedActive.user.premiumStartedAt, tenDaysAgoIso);
    assert.equal(
      migratedActive.user.premiumExpiresAt,
      new Date(Date.parse(tenDaysAgoIso) + PREMIUM_DURATION_MS).toISOString()
    );

    // Calling activateOrExtendPremiumProfile only exists via explicit user renewal
    assert.equal(typeof activateOrExtendPremiumProfile, 'function');
    resetServerTimeOffsetForTests();
  });

  await t.test('7. Premium Access ON/OFF Toggle: mengunci fitur saat OFF, countdown tetap berjalan tanpa jeda/reset, persistensi sync, & penolakan Reguler/Expired', () => {
    StorageService.resetAllData();
    resetServerTimeOffsetForTests();

    const startMs = Date.parse('2026-11-01T08:00:00.000Z');
    setServerTimeOffsetMs(startMs - Date.now());

    // A. Aktivasi Premium (default ON)
    const activePrem = StorageService.selectPlan('premium', 'monthly', 49999, startMs);
    const originalExpiresAt = activePrem.premiumExpiresAt!;
    const originalStartedAt = activePrem.premiumStartedAt!;
    assert.equal(activePrem.premiumAccessEnabled, true);
    assert.equal(StorageService.isPremiumActive(activePrem, startMs), true);

    StorageService.updateAssessmentAndProgram(
      {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'home_dumbbells',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
        hasDumbbells: true,
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 70,
        selectedPlan: 'premium',
      },
      'beginner_foundation'
    );

    // Fitur Premium terbuka saat toggle ON
    assert.ok(StorageService.saveBodyCompositionEntry(buildSampleBodyComp('toggle_bc_on')));
    assert.ok(StorageService.saveFoodItem(buildSampleFoodItem('toggle_food_on'), '2026-11-02'));
    assert.ok(
      StorageService.recordExercisePerformance({
        id: 'toggle_po_on',
        exerciseId: 'dumbbell_bench_press',
        date: '2026-11-02',
        weightKg: 20,
        repsCompleted: 10,
        setsCompleted: 3,
        formQuality: 'good',
      })
    );

    // B. Hari ke-10: Pengguna mematikan toggle (OFF)
    const day10Ms = startMs + 10 * 24 * 60 * 60 * 1000;
    setServerTimeOffsetMs(day10Ms - Date.now());
    const offRes = StorageService.setPremiumAccessEnabled(false, {
      nowMs: day10Ms,
      authorizedUid: activePrem.id,
    });
    assert.equal(offRes.success, true);
    assert.equal(offRes.changed, true);

    const pausedUser = StorageService.getCurrentUser()!;
    assert.equal(pausedUser.premiumAccessEnabled, false);
    assert.equal(pausedUser.membershipTier, 'premium');
    assert.equal(pausedUser.premiumStartedAt, originalStartedAt, 'Toggle OFF tidak boleh mengubah premiumStartedAt');
    assert.equal(pausedUser.premiumExpiresAt, originalExpiresAt, 'Toggle OFF tidak boleh mengubah premiumExpiresAt');
    assert.equal(StorageService.getSubscriptionStatus(pausedUser, day10Ms), 'premium_active');

    const pausedStatusDay10 = resolveMembershipStatus(pausedUser, day10Ms);
    assert.equal(pausedStatusDay10.hasActivePremiumMembership, true);
    assert.equal(pausedStatusDay10.isPremiumAccessEnabled, false);
    assert.equal(pausedStatusDay10.isPremiumPaused, true);
    assert.equal(pausedStatusDay10.isPremiumActive, false);
    assert.equal(pausedStatusDay10.effectiveTier, 'premium');
    assert.equal(pausedStatusDay10.countdown.days, 20, 'Sisa hari di hari ke-10 harus tepat 20 hari');

    // Seluruh fitur Premium wajib ditolak saat OFF
    assert.equal(StorageService.isPremiumActive(pausedUser, day10Ms), false);
    assert.equal(StorageService.isPremiumUnlocked(day10Ms), false);
    assert.equal(StorageService.saveBodyCompositionEntry(buildSampleBodyComp('toggle_bc_off')), null);
    assert.equal(StorageService.saveFoodItem(buildSampleFoodItem('toggle_food_off'), '2026-11-11'), null);
    assert.equal(
      StorageService.recordExercisePerformance({
        id: 'toggle_po_off',
        exerciseId: 'dumbbell_bench_press',
        date: '2026-11-11',
        weightKg: 22,
        repsCompleted: 8,
        setsCompleted: 3,
        formQuality: 'good',
      }),
      null
    );
    assert.equal(StorageService.saveDraftWeeklyRating(4, pausedUser), null);
    assert.equal(StorageService.submitWeeklyEvaluation(4).success, false);

    // Fitur Reguler tetap berjalan normal saat toggle OFF & tidak boleh memicu expired dini
    StorageService.addWaterIntake(400);
    StorageService.completeWorkoutDay('beginner_foundation', 1, ['push_up'], 25, 'Workout saat paused');
    const afterRegAction = StorageService.getCurrentUser()!;
    assert.equal(afterRegAction.waterIntakeTodayMl, 400);
    const notExpiredWhilePaused = expirePremiumProfileIfNeeded(afterRegAction, day10Ms);
    assert.equal(notExpiredWhilePaused.expired, false, 'Status OFF tidak boleh membuat akun expired lebih cepat');
    assert.equal(notExpiredWhilePaused.user.membershipTier, 'premium');

    // C. Simulasikan dibiarkan OFF selama 5 hari (sampai hari ke-15) -> countdown terus berkurang menjadi 15 hari
    const day15Ms = startMs + 15 * 24 * 60 * 60 * 1000;
    setServerTimeOffsetMs(day15Ms - Date.now());
    const reloadedAtDay15 = StorageService.getCurrentUser()!;
    const statusDay15Off = resolveMembershipStatus(reloadedAtDay15, day15Ms);
    assert.equal(statusDay15Off.hasActivePremiumMembership, true);
    assert.equal(statusDay15Off.isPremiumPaused, true);
    assert.equal(statusDay15Off.isPremiumActive, false);
    assert.equal(statusDay15Off.countdown.days, 15, 'Countdown wajib tetap berjalan saat OFF hingga sisa 15 hari');

    // Simulasikan sync/merge dengan snapshot lama saat masih ON -> state OFF yang lebih baru tetap bertahan
    const olderRemoteOn: UserProfile = {
      ...JSON.parse(JSON.stringify(activePrem)),
      premiumAccessEnabled: true,
      premiumAccessUpdatedAt: new Date(startMs).toISOString(),
    };
    const mergedPreservingOff = mergeUserProfiles(reloadedAtDay15, olderRemoteOn);
    assert.equal(mergedPreservingOff.premiumAccessEnabled, false, 'Toggle OFF yang lebih baru wajib bertahan setelah merge/re-login');
    assert.equal(mergedPreservingOff.premiumExpiresAt, originalExpiresAt);

    // D. Hari ke-15: Pengguna mengaktifkan toggle kembali (ON) -> sisa waktu tetap 15 hari (tidak bertambah/reset)
    const onAgainRes = StorageService.setPremiumAccessEnabled(true, {
      nowMs: day15Ms,
      authorizedUid: activePrem.id,
    });
    assert.equal(onAgainRes.success, true);
    const resumedUser = StorageService.getCurrentUser()!;
    const resumedStatus = resolveMembershipStatus(resumedUser, day15Ms);
    assert.equal(resumedStatus.isPremiumActive, true);
    assert.equal(resumedStatus.isPremiumPaused, false);
    assert.equal(resumedStatus.countdown.days, 15, 'Menghidupkan kembali toggle tidak boleh menambah durasi atau kembali ke 20/30 hari');
    assert.equal(resumedUser.premiumExpiresAt, originalExpiresAt);
    assert.equal(resumedUser.premiumStartedAt, originalStartedAt);

    // E. Matikan kembali lalu biarkan hingga melewati 30 hari (expired saat OFF)
    const day20Ms = startMs + 20 * 24 * 60 * 60 * 1000;
    StorageService.setPremiumAccessEnabled(false, { nowMs: day20Ms, authorizedUid: activePrem.id });
    const afterExpiryMs = startMs + PREMIUM_DURATION_MS + 5000;
    setServerTimeOffsetMs(afterExpiryMs - Date.now());

    const preExpStatus = resolveMembershipStatus(StorageService.getCurrentUser()!, afterExpiryMs);
    assert.equal(preExpStatus.hasActivePremiumMembership, false);
    assert.equal(preExpStatus.isPremiumActive, false);
    assert.equal(preExpStatus.isExpired, true);
    assert.equal(preExpStatus.effectiveTier, 'free');
    assert.equal(preExpStatus.countdown.totalMs, 0);

    // Mencoba menyalakan toggle setelah expired wajib ditolak & akun beralih ke Free
    const attemptEnableExpired = StorageService.setPremiumAccessEnabled(true, {
      nowMs: afterExpiryMs,
      authorizedUid: activePrem.id,
    });
    assert.equal(attemptEnableExpired.success, false);
    assert.equal(attemptEnableExpired.reason, 'expired');
    const expiredFinalUser = StorageService.getCurrentUser()!;
    assert.equal(expiredFinalUser.membershipTier, 'free');
    assert.equal(expiredFinalUser.premiumAccessEnabled, false);
    assert.equal(StorageService.isPremiumActive(expiredFinalUser, afterExpiryMs), false);

    // F. Akun Regular/Free murni mencoba menyalakan toggle -> wajib ditolak
    StorageService.resetAllData();
    const regOnly = StorageService.selectPlan('free', undefined, 0, startMs);
    const regToggleAttempt = StorageService.setPremiumAccessEnabled(true, {
      user: regOnly,
      nowMs: startMs,
      authorizedUid: regOnly.id,
    });
    assert.equal(regToggleAttempt.success, false);
    assert.equal(regToggleAttempt.reason, 'not_premium');
    assert.equal(StorageService.isPremiumActive(regOnly, startMs), false);

    // G. Akses perubahan toggle oleh UID lain yang bukan pemilik akun wajib ditolak
    const otherPrem = StorageService.selectPlan('premium', 'monthly', 49999, startMs);
    const unauthAttempt = StorageService.setPremiumAccessEnabled(false, {
      user: otherPrem,
      nowMs: startMs,
      authorizedUid: 'attacker-uid',
    });
    assert.equal(unauthAttempt.success, false);
    assert.equal(unauthAttempt.reason, 'unauthorized');
    assert.equal(otherPrem.premiumAccessEnabled, true);

    resetServerTimeOffsetForTests();
  });
});
