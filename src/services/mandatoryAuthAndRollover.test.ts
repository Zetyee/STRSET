import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidAuthenticatedUser,
  resolveAppAccessState,
} from './authGate';
import {
  getLocalDateString,
  shiftLocalDate,
  diffCalendarDays,
  formatDisplayDate,
  createAutoDateRolloverController,
} from './dateService';
import {
  StorageService,
  calculateStreak,
  getScheduledProgramDayForDate,
  isDayCompletedInCycleRange,
  applyDateRolloverToUser,
} from './storageService';
import { calculateWinRateSummary } from './winRateEngine';
import { calculateBMR, calculateMacronutrientTargets, calculateTDEE } from './nutritionEngine';
import { UserProfile, WorkoutProgram } from '../types';

// Mock localStorage for headless Node.js test execution
const memoryStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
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

const makeAuthenticatedUser = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: 'firebase_uid_001',
  name: 'Rafi Pratama',
  username: 'rafipratama',
  usernameNormalized: 'rafipratama',
  email: 'rafi@startset.app',
  createdAt: '2026-10-18T02:00:00.000Z',
  isGuest: false,
  membershipTier: 'free',
  subscriptionStatus: 'free_selected',
  activeProgramId: 'beginner_foundation',
  hasCompletedAssessment: true,
  programStartDate: '2026-10-19',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-10-19',
  streakDays: 0,
  lastActiveDate: '2026-10-19',
  onboardingAccessState: 'program_ready',
  lastAssessmentRecordId: 'assess_001',
  assessment: {
    goal: 'muscle_building',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    gender: 'male',
    age: 25,
    heightCm: 174,
    weightKg: 70, // hydration target = 2450 ml
    activityLevel: 'moderately_active',
    selectedPlan: 'free',
    isCompleted: true,
    completedAt: '2026-10-19T02:00:00.000Z',
  },
  ...overrides,
});

const calendarTestProgram: WorkoutProgram = {
  id: 'test_calendar_split',
  title: 'Calendar Alignment Split',
  subtitle: '4-Day Cycle',
  level: 'intermediate',
  primaryGoal: 'muscle_building',
  recommendedDaysPerWeek: 3,
  recommendedDuration: '30-45 Menit',
  suitableEquipment: ['bodyweight_only'],
  badge: 'Test',
  philosophy: 'Calendar Accuracy',
  description: 'Program uji penjadwalan kalender',
  schedule: [
    {
      dayNumber: 1,
      title: 'Day 1: Upper Push',
      focus: 'Chest & Triceps',
      isRestDay: false,
      warmupMinutes: 5,
      cooldownMinutes: 5,
      exercises: [{ id: 'ex-1', name: 'Push-up', sets: 3, reps: '12' } as any],
    },
    {
      dayNumber: 2,
      title: 'Day 2: Lower & Core',
      focus: 'Legs & Abs',
      isRestDay: false,
      warmupMinutes: 5,
      cooldownMinutes: 5,
      exercises: [{ id: 'ex-2', name: 'Squat', sets: 3, reps: '15' } as any],
    },
    {
      dayNumber: 3,
      title: 'Day 3: Pull & Back',
      focus: 'Back & Biceps',
      isRestDay: false,
      warmupMinutes: 5,
      cooldownMinutes: 5,
      exercises: [{ id: 'ex-3', name: 'Inverted Row', sets: 3, reps: '10' } as any],
    },
    {
      dayNumber: 4,
      title: 'Day 4: Active Rest',
      focus: 'Recovery',
      isRestDay: true,
      warmupMinutes: 0,
      cooldownMinutes: 0,
      exercises: [],
    },
  ],
};

describe('STARTSET — Mandatory Auth Gate & Automatic Daily Date Rollover', () => {
  it('Skenario 1: Mandatory Auth Gate memblokir semua akses tanpa autentikasi, guest, anonymous, & bypass URL/hash', () => {
    // 1a. Auth belum siap -> harus menunggu di loading screen, dilarang merender internal view
    const loadingDecision = resolveAppAccessState({
      isAuthReady: false,
      firebaseUid: null,
      currentUser: null,
      requestedView: 'dashboard',
    });
    assert.strictEqual(loadingDecision.stage, 'loading');
    assert.strictEqual(loadingDecision.allowInternalApp, false);
    assert.strictEqual(loadingDecision.blockedBypassReason, 'auth_not_ready');

    // 1b. Unauthenticated (belum login) mencoba bypass ke dashboard / onboarding / plan_selection / hash
    for (const view of ['dashboard', 'onboarding', 'plan_selection', 'home']) {
      const dec = resolveAppAccessState({
        isAuthReady: true,
        firebaseUid: null,
        currentUser: makeAuthenticatedUser(), // bahkan jika masih ada sisa profil lokal
        requestedView: view,
        requestedHashOrPath: '#/dashboard',
      });
      assert.strictEqual(dec.stage, 'auth_gate');
      assert.strictEqual(dec.allowInternalApp, false);
      assert.strictEqual(dec.blockedBypassReason, 'unauthenticated');
    }

    // 1c. Firebase Anonymous Auth harus ditolak tegas
    const anonDecision = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'anon_uid_999',
      isAnonymous: true,
      currentUser: makeAuthenticatedUser({ id: 'anon_uid_999' }),
      requestedView: 'dashboard',
    });
    assert.strictEqual(anonDecision.stage, 'auth_gate');
    assert.strictEqual(anonDecision.allowInternalApp, false);
    assert.strictEqual(anonDecision.blockedBypassReason, 'anonymous_auth_blocked');

    // 1d. Akun Guest / Demo / Lokal (`isGuest`, `demo-user-1`, `tamu@startset.app`, `demo@startset.app`, `usr_*`) ditolak
    const blockedProfiles: UserProfile[] = [
      makeAuthenticatedUser({ id: 'uid_g', isGuest: true }),
      makeAuthenticatedUser({ id: 'demo-user-1' }),
      makeAuthenticatedUser({ id: 'uid_tamu', email: 'tamu@startset.app' }),
      makeAuthenticatedUser({ id: 'uid_tamu2', email: 'tamu@eazyfit.app' }),
      makeAuthenticatedUser({ id: 'uid_demo_email', email: 'demo@startset.app' }),
      makeAuthenticatedUser({ id: 'usr_temp_local' }),
    ];
    for (const badProfile of blockedProfiles) {
      assert.strictEqual(isValidAuthenticatedUser(badProfile.id, false, badProfile), false);
      const dec = resolveAppAccessState({
        isAuthReady: true,
        firebaseUid: badProfile.id,
        isAnonymous: false,
        currentUser: badProfile,
        requestedView: 'dashboard',
      });
      assert.strictEqual(dec.stage, 'auth_gate');
      assert.strictEqual(dec.allowInternalApp, false);
      assert.strictEqual(dec.blockedBypassReason, 'guest_or_demo_blocked');
    }

    // 1e. UID mismatch antara Firebase Auth dan profil lokal ditolak
    const mismatchDecision = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_A',
      isAnonymous: false,
      currentUser: makeAuthenticatedUser({ id: 'uid_B' }),
      requestedView: 'dashboard',
    });
    assert.strictEqual(mismatchDecision.stage, 'auth_gate');
    assert.strictEqual(mismatchDecision.allowInternalApp, false);
    assert.strictEqual(mismatchDecision.blockedBypassReason, 'uid_mismatch');

    // 1f. Pengguna valid melangkah teratur: profile_completion -> plan_selection / onboarding -> dashboard
    const needsUsernameUser = makeAuthenticatedUser({
      username: undefined,
      usernameNormalized: undefined,
    });
    const stepProfile = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: needsUsernameUser.id,
      isAnonymous: false,
      currentUser: needsUsernameUser,
      requestedView: 'dashboard',
    });
    assert.strictEqual(stepProfile.stage, 'profile_completion');
    assert.strictEqual(stepProfile.allowInternalApp, true);

    const incompleteAssessmentUser = makeAuthenticatedUser({
      hasCompletedAssessment: false,
      assessment: undefined,
    });
    const stepPlanBlockedDash = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: incompleteAssessmentUser.id,
      isAnonymous: false,
      currentUser: incompleteAssessmentUser,
      requestedView: 'dashboard',
    });
    assert.strictEqual(stepPlanBlockedDash.stage, 'plan_selection');
    assert.strictEqual(stepPlanBlockedDash.blockedBypassReason, 'assessment_incomplete');

    const stepOnboarding = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: incompleteAssessmentUser.id,
      isAnonymous: false,
      currentUser: incompleteAssessmentUser,
      requestedView: 'onboarding',
    });
    assert.strictEqual(stepOnboarding.stage, 'onboarding');

    const validReadyUser = makeAuthenticatedUser();
    const stepDash = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: validReadyUser.id,
      isAnonymous: false,
      currentUser: validReadyUser,
      requestedView: 'dashboard',
    });
    assert.strictEqual(stepDash.stage, 'dashboard');
    assert.strictEqual(stepDash.allowInternalApp, true);

    // 1g. Simulasi Logout -> mencabut akses internal seketika ke auth_gate
    const afterLogout = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: null,
      isAnonymous: false,
      currentUser: null,
      requestedView: 'dashboard',
    });
    assert.strictEqual(afterLogout.stage, 'auth_gate');
    assert.strictEqual(afterLogout.allowInternalApp, false);
  });

  it('Skenario 2: Midnight Rollover 23:59 WIB -> 00:01 WIB mengarsipkan hidrasi & nutrisi tanpa bocor antar hari', () => {
    // 23:59 WIB (UTC+7) = 16:59 UTC
    const beforeMidnight = new Date('2026-10-20T16:59:00.000Z');
    // 00:01 WIB (UTC+7) = 17:01 UTC
    const afterMidnight = new Date('2026-10-20T17:01:00.000Z');

    assert.strictEqual(getLocalDateString(beforeMidnight, 'Asia/Jakarta'), '2026-10-20');
    assert.strictEqual(getLocalDateString(afterMidnight, 'Asia/Jakarta'), '2026-10-21');
    assert.strictEqual(shiftLocalDate('2026-10-20', 1), '2026-10-21');
    assert.strictEqual(diffCalendarDays('2026-10-20', '2026-10-21'), 1);
    assert.ok(formatDisplayDate('2026-10-21', 'id').includes('21 Okt 2026'));

    const user = makeAuthenticatedUser({
      lastWaterDate: '2026-10-20',
      waterIntakeTodayMl: 1850,
      lastActiveDate: '2026-10-20',
      hydrationLogs: { '2026-10-19': 2100 },
      mealLogs: {
        '2026-10-20': {
          date: '2026-10-20',
          items: [{ id: 'm1', name: 'Ayam Panggang', caloriesKcal: 550 } as any],
          totalCalories: 550,
          totalProtein: 45,
          totalCarbs: 30,
          totalFat: 20,
          totalFiber: 5,
        },
      },
    });
    StorageService.saveCurrentUser(user);

    const synced = StorageService.syncUserForDateRollover(user, '2026-10-21');
    assert.strictEqual(synced.changed, true);
    assert.strictEqual(synced.user.waterIntakeTodayMl, 0, 'Hidrasi hari baru harus reset menjadi 0 ml');
    assert.strictEqual(
      synced.user.hydrationLogs?.['2026-10-20'],
      1850,
      'Hidrasi kemarin harus diarsipkan utuh ke hydrationLogs[2026-10-20]'
    );
    assert.strictEqual(synced.user.hydrationLogs?.['2026-10-19'], 2100);
    assert.strictEqual(synced.user.lastWaterDate, '2026-10-21');
    assert.strictEqual(synced.user.lastActiveDate, '2026-10-21');

    // Catatan nutrisi kemarin tetap utuh & tidak bocor ke hari baru
    assert.ok(synced.user.mealLogs?.['2026-10-20']);
    assert.strictEqual(synced.user.mealLogs?.['2026-10-21'], undefined);
  });

  it('Skenario 3: Hari Latihan Terlewat menjaga keselarasan jadwal kalender (tidak menggeser hari & tidak menandai selesai)', () => {
    // Senin 2026-10-19 (Day 1 selesai), Selasa 2026-10-20 (Day 2 terlewat), buka di Rabu 2026-10-21 -> harus Day 3!
    const user = makeAuthenticatedUser({
      activeProgramId: calendarTestProgram.id,
      programStartDate: '2026-10-19',
      completedWorkouts: {
        '2026-10-19_day_1': {
          programId: calendarTestProgram.id,
          dayNumber: 1,
          completedExercises: ['ex-1'],
          durationMinutes: 30,
          completedDate: '2026-10-19',
          completedAt: '2026-10-19T10:00:00.000Z',
        },
      },
    });

    const wedSchedule = getScheduledProgramDayForDate(calendarTestProgram, user, '2026-10-21');
    assert.strictEqual(wedSchedule.daysElapsed, 2);
    assert.strictEqual(wedSchedule.dayIndex, 2);
    assert.strictEqual(wedSchedule.scheduledDay.dayNumber, 3, 'Jadwal Rabu harus tetap Day 3 sesuai kalender');
    assert.strictEqual(wedSchedule.isRestDay, false);
    assert.strictEqual(wedSchedule.isCompletedOnDate, false);

    // Day 1 selesai, Day 2 yang terlewat tetap BELUM selesai
    assert.strictEqual(
      isDayCompletedInCycleRange(
        calendarTestProgram.id,
        1,
        user.completedWorkouts,
        wedSchedule.cycleStartDateKey,
        wedSchedule.cycleEndDateKey
      ),
      true
    );
    assert.strictEqual(
      isDayCompletedInCycleRange(
        calendarTestProgram.id,
        2,
        user.completedWorkouts,
        wedSchedule.cycleStartDateKey,
        wedSchedule.cycleEndDateKey
      ),
      false,
      'Hari yang terlewat tidak boleh pernah ditandai selesai'
    );

    // Selesaikan Day 3 pada 2026-10-21 -> isCompletedOnDate menjadi true (Selesai Hari Ini)
    user.completedWorkouts!['2026-10-21_day_3'] = {
      programId: calendarTestProgram.id,
      dayNumber: 3,
      completedExercises: ['ex-3'],
      durationMinutes: 35,
      completedDate: '2026-10-21',
      completedAt: '2026-10-21T08:00:00.000Z',
    };
    const wedAfterDone = getScheduledProgramDayForDate(calendarTestProgram, user, '2026-10-21');
    assert.strictEqual(wedAfterDone.scheduledDay.dayNumber, 3);
    assert.strictEqual(wedAfterDone.isCompletedOnDate, true);

    // Keesokan harinya (2026-10-22) bergeser ke Day 4 (Rest Day)
    const thuSchedule = getScheduledProgramDayForDate(calendarTestProgram, user, '2026-10-22');
    assert.strictEqual(thuSchedule.scheduledDay.dayNumber, 4);
    assert.strictEqual(thuSchedule.isRestDay, true);
  });

  it('Skenario 4: Hari Istirahat Terjadwal (Rest Day) mempertahankan streak tanpa menambah +1 atau memutus menjadi 0', () => {
    const restDayProgram: WorkoutProgram = {
      ...calendarTestProgram,
      id: 'test_rest_bridge_prog',
      schedule: [
        {
          dayNumber: 1,
          title: 'Day 1: Push',
          focus: 'Push',
          isRestDay: false,
          warmupMinutes: 5,
          cooldownMinutes: 5,
          exercises: [{ id: 'ex-1', name: 'Push-up', sets: 3, reps: '12' } as any],
        },
        {
          dayNumber: 2,
          title: 'Day 2: Scheduled Rest',
          focus: 'Recovery',
          isRestDay: true,
          warmupMinutes: 0,
          cooldownMinutes: 0,
          exercises: [],
        },
        {
          dayNumber: 3,
          title: 'Day 3: Pull & Legs',
          focus: 'Pull & Legs',
          isRestDay: false,
          warmupMinutes: 5,
          cooldownMinutes: 5,
          exercises: [{ id: 'ex-2', name: 'Squat', sets: 3, reps: '15' } as any],
        },
      ],
    };

    const completedWorkouts: Record<string, any> = {
      '2026-10-19_day_1': {
        programId: restDayProgram.id,
        dayNumber: 1,
        completedExercises: ['ex-1'],
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
    };
    const opts = { program: restDayProgram, programStartDate: '2026-10-19' };

    // Selasa 2026-10-20 adalah Rest Day: streak bertahan 1 (tidak bertambah menjadi 2)
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-20', opts), 1);

    // Rabu 2026-10-21 (pagi sebelum latihan Day 3): Rest Day Selasa tetap menjembatani streak = 1
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-21', opts), 1);

    // Rabu 2026-10-21 setelah menyelesaikan Day 3: streak naik ke 2
    completedWorkouts['2026-10-21_day_3'] = {
      programId: restDayProgram.id,
      dayNumber: 3,
      completedExercises: ['ex-2'],
      durationMinutes: 35,
      completedDate: '2026-10-21',
    };
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-21', opts), 2);
  });

  it('Skenario 5: Aturan Streak Lengkap (beruntun +1, sesi ulang hari sama tetap 1x, hari latihan terlewat memutus streak, rollover memperbarui streakDays)', () => {
    const opts = { program: calendarTestProgram, programStartDate: '2026-10-19' };
    // Day 1 (Senin 19) & Day 2 (Selasa 20) & repeat Day 2 di hari Selasa yang sama
    const completedWorkouts: Record<string, any> = {
      '2026-10-19_day_1': {
        programId: calendarTestProgram.id,
        dayNumber: 1,
        completedExercises: ['ex-1'],
        durationMinutes: 30,
        completedDate: '2026-10-19',
      },
      '2026-10-20_day_2': {
        programId: calendarTestProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-2'],
        durationMinutes: 30,
        completedDate: '2026-10-20',
      },
      '2026-10-20_day_2_repeat_1': {
        programId: calendarTestProgram.id,
        dayNumber: 2,
        completedExercises: ['ex-2'],
        durationMinutes: 20,
        completedDate: '2026-10-20',
      },
    };

    // Mengulang latihan di hari yang sama tidak boleh menambah streak menjadi 3
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-20', opts), 2);

    // Rabu 2026-10-21 (hari masih terbuka): tetap 2
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-21', opts), 2);

    // Kamis 2026-10-22 (setelah Rabu 2026-10-21 non-rest terlewat penuh): streak putus menjadi 0
    assert.strictEqual(calculateStreak(completedWorkouts, '2026-10-22', opts), 0);

    // applyDateRolloverToUser memperbarui streakDays tersimpan menjadi 0 saat berganti ke Kamis 2026-10-22
    const userBeforeRollover = makeAuthenticatedUser({
      activeProgramId: calendarTestProgram.id,
      programStartDate: '2026-10-19',
      streakDays: 2,
      lastActiveDate: '2026-10-21',
      lastWaterDate: '2026-10-21',
      completedWorkouts,
    });
    const rolled = applyDateRolloverToUser(userBeforeRollover, '2026-10-22');
    assert.strictEqual(rolled.changed, true);
    assert.strictEqual(rolled.user.streakDays, 0);
    assert.strictEqual(rolled.user.lastActiveDate, '2026-10-22');
  });

  it('Skenario 6: Win Rate mengevaluasi ulang saat pergantian hari untuk 7d/30d/all dengan aturan Free vs Premium & pengecualian hari ini yang belum selesai', () => {
    const bmr = calculateBMR({ gender: 'male', weightKg: 70, heightCm: 174, age: 25 });
    const tdee = calculateTDEE({ bmr: bmr.chosenBmr, activityLevel: 'moderately_active', trainingDaysPerWeek: 3 });
    const targets = calculateMacronutrientTargets({
      tdee: tdee.estimatedTdee,
      weightKg: 70,
      strategy: 'body_recomposition',
      lang: 'id',
    });
    const targetFiber = Math.max(25, Math.round((targets.dailyCalories / 1000) * 14));

    const user = makeAuthenticatedUser({
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      createdAt: '2026-09-01T08:00:00.000Z',
      subscriptionVerifiedAt: '2026-10-19T08:00:00.000Z',
      membershipHistory: [
        {
          id: 'mh_1',
          tier: 'free',
          effectiveDate: '2026-09-01',
          effectiveAt: '2026-09-01T08:00:00.000Z',
          source: 'initial_plan',
        },
        {
          id: 'mh_2',
          tier: 'premium',
          effectiveDate: '2026-10-19',
          effectiveAt: '2026-10-19T08:00:00.000Z',
          source: 'upgrade',
        },
      ],
      activeProgramId: calendarTestProgram.id,
      completedWorkouts: {
        // >30 hari lalu (Free): Workout 100%, Hydration 0% -> (100+0)/2 = 50%
        '2026-09-10_day_1': {
          programId: calendarTestProgram.id,
          dayNumber: 1,
          completedExercises: ['ex-1'],
          durationMinutes: 25,
          completedDate: '2026-09-10',
        },
        // 15 hari lalu (dalam 30d, luar 7d, Free): Workout 100%, Hydration 100% -> 100%
        '2026-10-05_day_2': {
          programId: calendarTestProgram.id,
          dayNumber: 2,
          completedExercises: ['ex-2'],
          durationMinutes: 30,
          completedDate: '2026-10-05',
        },
        // Kemarin 2026-10-20 (dalam 7d, Premium): Workout 100%, Nutrition belum diisi (0% saat rollover), Hydration 1225/2450 (50%)
        '2026-10-20_day_2': {
          programId: calendarTestProgram.id,
          dayNumber: 2,
          completedExercises: ['ex-2'],
          durationMinutes: 30,
          completedDate: '2026-10-20',
        },
      },
      hydrationLogs: {
        '2026-10-05': 2450,
        '2026-10-20': 1225,
      },
      mealLogs: {
        '2026-10-05': {
          date: '2026-10-05',
          items: [{ id: 'm05', name: 'Meal', caloriesKcal: targets.dailyCalories } as any],
          totalCalories: targets.dailyCalories,
          totalProtein: targets.proteinGrams,
          totalCarbs: targets.carbGrams,
          totalFat: targets.fatGrams,
          totalFiber: targetFiber,
        },
      },
    });

    // Sebelum tengah malam (2026-10-20): 2026-10-20 belum selesai (Nutrition belum diisi) sehingga dikecualikan
    const beforeRollover7d = calculateWinRateSummary(user, calendarTestProgram, '7d', 'id', '2026-10-20');
    assert.strictEqual(beforeRollover7d.unfinishedTodayExcluded, true);
    assert.strictEqual(beforeRollover7d.evaluatedDaysCount, 0);
    assert.strictEqual(beforeRollover7d.overallScore, null);

    // Setelah rollover ke 2026-10-21: 2026-10-20 sudah ditutup & difinalisasi sebagai Premium: (100 + 0 + 50) / 3 = 50%
    // Hari baru 2026-10-21 belum punya log -> tidak membawa skor kemarin (no carryover)
    const afterRollover7d = calculateWinRateSummary(user, calendarTestProgram, '7d', 'id', '2026-10-21');
    const afterRollover30d = calculateWinRateSummary(user, calendarTestProgram, '30d', 'id', '2026-10-21');
    const afterRolloverAll = calculateWinRateSummary(user, calendarTestProgram, 'all', 'id', '2026-10-21');

    assert.strictEqual(afterRollover7d.evaluatedDaysCount, 1);
    assert.strictEqual(afterRollover7d.overallScore, 50);

    // 30d: 2026-10-05 (Free 100%) + 2026-10-20 (Premium 50%) -> avg 75%
    assert.strictEqual(afterRollover30d.evaluatedDaysCount, 2);
    assert.strictEqual(afterRollover30d.overallScore, 75);

    // All: 2026-09-10 (Free 50%) + 2026-10-05 (Free 100%) + 2026-10-20 (Premium 50%) -> avg 66.67%
    assert.strictEqual(afterRolloverAll.evaluatedDaysCount, 3);
    assert.strictEqual(afterRolloverAll.overallScore, 66.67);
  });

  it('Skenario 7: AutoDateRolloverController reaktif memicu sinkronisasi profil, jadwal, hidrasi, streak, dan Win Rate saat tanggal berubah', () => {
    let simulatedNow = new Date('2026-10-20T16:59:00.000Z'); // 23:59 WIB (2026-10-20)
    const initialUser = makeAuthenticatedUser({
      activeProgramId: calendarTestProgram.id,
      programStartDate: '2026-10-19',
      lastWaterDate: '2026-10-20',
      waterIntakeTodayMl: 2450,
      lastActiveDate: '2026-10-20',
      streakDays: 2,
      completedWorkouts: {
        '2026-10-19_day_1': {
          programId: calendarTestProgram.id,
          dayNumber: 1,
          completedExercises: ['ex-1'],
          durationMinutes: 25,
          completedDate: '2026-10-19',
        },
        '2026-10-20_day_2': {
          programId: calendarTestProgram.id,
          dayNumber: 2,
          completedExercises: ['ex-2'],
          durationMinutes: 30,
          completedDate: '2026-10-20',
        },
      },
    });
    StorageService.saveCurrentUser(initialUser);

    let rolledEvents: Array<{ next: string; prev: string }> = [];
    let latestUserState = initialUser;

    const controller = createAutoDateRolloverController({
      timeZone: 'Asia/Jakarta',
      nowProvider: () => simulatedNow,
      onDateChange: (nextDateKey, prevDateKey) => {
        rolledEvents.push({ next: nextDateKey, prev: prevDateKey });
        const synced = StorageService.syncUserForDateRollover(latestUserState, nextDateKey);
        latestUserState = synced.user;
      },
    });

    assert.strictEqual(controller.getCurrentDateKey(), '2026-10-20');
    assert.strictEqual(controller.checkNow(), false);
    assert.strictEqual(rolledEvents.length, 0);

    // Jam beranjak melewati tengah malam WIB -> 00:01 WIB (2026-10-21)
    simulatedNow = new Date('2026-10-20T17:01:00.000Z');
    const changed = controller.checkNow();
    assert.strictEqual(changed, true);
    assert.strictEqual(controller.getCurrentDateKey(), '2026-10-21');
    assert.deepStrictEqual(rolledEvents, [{ next: '2026-10-21', prev: '2026-10-20' }]);

    // Panggilan ulang checkNow() pada hari yang sama tidak boleh memicu event ganda
    assert.strictEqual(controller.checkNow(), false);
    assert.strictEqual(rolledEvents.length, 1);

    // Verifikasi seluruh state harian ikut bereaksi otomatis
    assert.strictEqual(latestUserState.waterIntakeTodayMl, 0);
    assert.strictEqual(latestUserState.hydrationLogs?.['2026-10-20'], 2450);
    assert.strictEqual(latestUserState.lastActiveDate, '2026-10-21');
    assert.strictEqual(latestUserState.streakDays, 2);

    const scheduleAfterMidnight = getScheduledProgramDayForDate(
      calendarTestProgram,
      latestUserState,
      controller.getCurrentDateKey()
    );
    assert.strictEqual(scheduleAfterMidnight.scheduledDay.dayNumber, 3);
    assert.strictEqual(scheduleAfterMidnight.isCompletedOnDate, false);

    const winRateAfterMidnight = calculateWinRateSummary(
      latestUserState,
      calendarTestProgram,
      '7d',
      'id',
      controller.getCurrentDateKey()
    );
    assert.strictEqual(winRateAfterMidnight.evaluatedDaysCount, 2);
    assert.strictEqual(winRateAfterMidnight.overallScore, 75); // Day1 (100+0)/2=50%, Day2 (100+100)/2=100% -> 75%
  });
});
