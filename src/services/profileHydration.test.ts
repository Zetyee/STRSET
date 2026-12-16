import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createProfileHydrationCoordinator,
  FirestoreProfileFetchResult,
  ProfileHydrationDeps,
} from './profileHydration';
import { resolveAppAccessState } from './authGate';
import { UserProfile } from '../types';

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

function makeExistingUserProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'uid_existing_123',
    name: 'Andi Wijaya',
    username: 'andiwijaya',
    usernameNormalized: 'andiwijaya',
    email: 'andi@startset.app',
    createdAt: '2026-09-10T08:00:00.000Z',
    updatedAt: '2026-10-15T08:00:00.000Z',
    isGuest: false,
    membershipTier: 'premium',
    subscriptionStatus: 'premium_active',
    activeProgramId: 'beginner_foundation',
    hasCompletedAssessment: true,
    activePhysicalGoal: 'lean_gain',
    physicalGoalUpdatedAt: '2026-10-14T10:00:00.000Z',
    physicalGoalHistory: [
      {
        id: 'pg_1',
        newGoal: 'lean_gain',
        changedAt: '2026-10-14T10:00:00.000Z',
        source: 'ai_accepted',
      },
    ],
    programStartDate: '2026-09-11',
    completedWorkouts: {
      '2026-10-14_day_1': {
        programId: 'beginner_foundation',
        dayNumber: 1,
        completedExercises: ['barbell_bench_press', 'barbell_row'],
        durationMinutes: 48,
        completedDate: '2026-10-14',
        completedAt: '2026-10-14T11:30:00.000Z',
      },
    },
    exercisePerformanceLogs: {
      barbell_bench_press: [
        {
          id: 'po_1',
          exerciseId: 'barbell_bench_press',
          date: '2026-10-14',
          loggedAt: '2026-10-14T11:20:00.000Z',
          sets: 3,
          repsPerSet: [8, 8, 7],
          weightKg: 65,
          rpe: 8,
        } as any,
      ],
    },
    latestFitnessAssessment: {
      id: 'fa_1',
      date: '2026-10-01',
      tests: [{ id: 'push_up', name: 'Push-up', category: 'upper_body', status: 'completed', reps: 28 }],
      dumbbellRecords: [],
    } as any,
    mealLogs: {
      '2026-10-14': {
        date: '2026-10-14',
        items: [{ id: 'm1', name: 'Chicken Rice Bowl', caloriesKcal: 620 } as any],
        totalCalories: 620,
        totalProtein: 48,
        totalCarbs: 72,
        totalFat: 14,
        totalFiber: 6,
      },
    },
    waterIntakeTodayMl: 1500,
    lastWaterDate: '2026-10-15',
    streakDays: 5,
    lastActiveDate: '2026-10-15',
    assessment: {
      goal: 'muscle_building',
      muscleStrategy: 'lean_gain',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
      gender: 'male',
      age: 27,
      heightCm: 176,
      weightKg: 72,
      activityLevel: 'moderately_active',
      selectedPlan: 'premium',
      isCompleted: true,
      completedAt: '2026-09-11T08:00:00.000Z',
    },
    ...overrides,
  };
}

function createHarness(options: {
  fetchImpl: (uid: string) => Promise<FirestoreProfileFetchResult>;
  cachedCurrentUser?: UserProfile | null;
  cachedByEmail?: Record<string, UserProfile>;
} = { fetchImpl: async () => ({ status: 'not_found', profile: null }) }) {
  let savedCurrentUser: UserProfile | null = options.cachedCurrentUser ?? null;
  const cachedByEmail = { ...(options.cachedByEmail || {}) };
  const firestoreWrites: UserProfile[] = [];
  const fetchCalls: string[] = [];
  const reconcileCalls: UserProfile[] = [];

  const deps: ProfileHydrationDeps = {
    getUserProfileFetchResult: async (uid: string) => {
      fetchCalls.push(uid);
      return options.fetchImpl(uid);
    },
    getCurrentCachedUser: () => savedCurrentUser,
    getCachedUserByEmail: (email: string) => cachedByEmail[email.toLowerCase()] || null,
    saveCurrentUser: (user: UserProfile) => {
      savedCurrentUser = user;
      return true;
    },
    saveUserProfileToFirestore: async (user: UserProfile) => {
      firestoreWrites.push(JSON.parse(JSON.stringify(user)));
    },
    mergeUserProfiles: (localUser, remoteUser) => ({
      ...(localUser || {}),
      ...(remoteUser || {}),
      completedWorkouts: {
        ...(localUser?.completedWorkouts || {}),
        ...(remoteUser?.completedWorkouts || {}),
      },
      isGuest: false,
    } as UserProfile),
    syncCapabilitiesFromPerformanceLogs: (user) => ({ ...user }),
    reconcileLegacyUsername: async (user) => {
      reconcileCalls.push(user);
      return user;
    },
    isGuestUser: (user) => Boolean(user?.isGuest),
    migrateGuestDataToUser: (guestUser, targetUser) => ({
      ...targetUser,
      completedWorkouts: {
        ...(guestUser.completedWorkouts || {}),
        ...(targetUser.completedWorkouts || {}),
      },
    }),
    now: () => new Date('2026-10-15T10:00:00.000Z'),
  };

  const coordinator = createProfileHydrationCoordinator(deps);

  return {
    coordinator,
    fetchCalls,
    firestoreWrites,
    reconcileCalls,
    getSavedCurrentUser: () => savedCurrentUser,
    setSavedCurrentUser: (user: UserProfile | null) => {
      savedCurrentUser = user;
    },
  };
}

describe('STARTSET — Firestore Profile Loading & Safe Hydration Regression Suite', () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
  });

  it('Skenario 1: Profil ditemukan di Firestore -> berhasil dimuat dan langsung masuk ke dashboard tanpa registrasi ulang', async () => {
    const existing = makeExistingUserProfile();
    const harness = createHarness({
      fetchImpl: async () => ({ status: 'found', profile: existing }),
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: existing.id,
      email: existing.email,
      displayName: existing.name,
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'ready');
    assert.strictEqual(outcome.source, 'firestore');
    assert.strictEqual(outcome.hasFirestoreDocument, true);
    assert.strictEqual(outcome.user.id, existing.id);
    assert.strictEqual(outcome.user.usernameNormalized, 'andiwijaya');
    assert.strictEqual(outcome.user.email, 'andi@startset.app');
    assert.strictEqual(harness.firestoreWrites.length, 0);

    const access = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: existing.id,
      isAnonymous: false,
      currentUser: outcome.user,
      hasProfileLoadError: false,
      requestedView: 'dashboard',
    });
    assert.strictEqual(access.stage, 'dashboard');
    assert.strictEqual(access.allowInternalApp, true);
  });

  it('Skenario 2: Dokumen memang not_found di Firestore dan cache kosong -> masuk registrasi username tanpa menulis shell kosong ke Firestore/localStorage', async () => {
    const harness = createHarness({
      fetchImpl: async () => ({ status: 'not_found', profile: null }),
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_brand_new_999',
      email: 'newuser@startset.app',
      displayName: 'New User',
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'ready');
    assert.strictEqual(outcome.source, 'new_user');
    assert.strictEqual(outcome.hasFirestoreDocument, false);
    assert.strictEqual(outcome.user.id, 'uid_brand_new_999');
    assert.strictEqual(outcome.user.usernameNormalized, undefined);
    assert.strictEqual(
      harness.firestoreWrites.length,
      0,
      'User baru tidak boleh menulis dokumen shell kosong ke Firestore sebelum submit registrasi'
    );
    assert.strictEqual(
      harness.getSavedCurrentUser(),
      null,
      'Draft user baru tidak boleh disimpan ke localStorage sebelum user menyelesaikan profil'
    );

    const access = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_brand_new_999',
      isAnonymous: false,
      currentUser: outcome.user,
      hasProfileLoadError: false,
      requestedView: 'dashboard',
    });
    assert.strictEqual(access.stage, 'profile_completion');
    assert.strictEqual(access.allowInternalApp, true);
  });

  it('Skenario 3: Firestore unavailable & localStorage kosong -> menghasilkan profile_load_error (TIDAK pernah ke profile_completion atau auth_gate)', async () => {
    const harness = createHarness({
      fetchImpl: async () => ({
        status: 'unavailable',
        profile: null,
        error: new Error('unavailable'),
      }),
      cachedCurrentUser: null,
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_mobile_001',
      email: 'andi@startset.app',
      displayName: 'Andi Wijaya',
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'profile_load_error');
    assert.strictEqual(outcome.uid, 'uid_mobile_001');
    assert.strictEqual(outcome.email, 'andi@startset.app');
    assert.strictEqual(outcome.displayName, 'Andi Wijaya');
    assert.strictEqual(harness.firestoreWrites.length, 0);
    assert.strictEqual(harness.getSavedCurrentUser(), null);

    const access = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_mobile_001',
      isAnonymous: false,
      currentUser: null,
      hasProfileLoadError: true,
      requestedView: 'dashboard',
    });
    assert.strictEqual(access.stage, 'profile_load_error');
    assert.strictEqual(access.resolvedView, 'profile_load_error');
    assert.strictEqual(access.allowInternalApp, false);
    assert.strictEqual(access.blockedBypassReason, 'profile_load_failed');
  });

  it('Skenario 4: Firestore unavailable & cache localStorage valid tersedia -> memakai cache lokal tanpa menimpa profil kosong atau menulis ke Firestore', async () => {
    const cachedProfile = makeExistingUserProfile({
      id: 'uid_cached_007',
      email: 'cached@startset.app',
      username: 'cached_hero',
      usernameNormalized: 'cached_hero',
    });

    const harness = createHarness({
      fetchImpl: async () => ({
        status: 'unavailable',
        profile: null,
        error: { code: 'unavailable', message: 'client is offline' },
      }),
      cachedCurrentUser: null,
      cachedByEmail: {
        'cached@startset.app': cachedProfile,
      },
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_cached_007',
      email: 'cached@startset.app',
      displayName: 'Cached Hero',
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'ready');
    assert.strictEqual(outcome.source, 'local_cache');
    assert.strictEqual(outcome.user.usernameNormalized, 'cached_hero');
    assert.ok(outcome.user.completedWorkouts['2026-10-14_day_1']);
    assert.strictEqual(harness.firestoreWrites.length, 0);

    const access = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_cached_007',
      isAnonymous: false,
      currentUser: outcome.user,
      hasProfileLoadError: false,
      requestedView: 'dashboard',
    });
    assert.strictEqual(access.stage, 'dashboard');
  });

  it('Skenario 5: Timeout saat membaca Firestore -> diperlakukan sebagai unavailable, tidak membuat dokumen Firestore baru & tidak memaksa username ulang', async () => {
    const timeoutErr = new Error('getUserProfileFromFirestore timed out after 10000ms');
    const harness = createHarness({
      fetchImpl: async () => ({
        status: 'unavailable',
        profile: null,
        error: timeoutErr,
      }),
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_timeout_55',
      email: 'timeout@startset.app',
      displayName: 'Timeout User',
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'profile_load_error');
    assert.strictEqual(outcome.error, timeoutErr);
    assert.strictEqual(harness.firestoreWrites.length, 0);
    assert.strictEqual(harness.getSavedCurrentUser(), null);
  });

  it('Skenario 6: Retry ("Coba Muat Ulang") / login ulang setelah error unavailable berhasil memuat profil penuh dari Firestore', async () => {
    const existing = makeExistingUserProfile({ id: 'uid_retry_88' });
    let attempt = 0;

    const harness = createHarness({
      fetchImpl: async () => {
        attempt += 1;
        if (attempt === 1) {
          return {
            status: 'unavailable',
            profile: null,
            error: new Error('network error'),
          };
        }
        return {
          status: 'found',
          profile: existing,
        };
      },
    });

    // Percobaan pertama gagal -> masuk layar pemulihan error
    const firstOutcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_retry_88',
      email: existing.email,
      displayName: existing.name,
      isAnonymous: false,
    });
    assert.strictEqual(firstOutcome.status, 'profile_load_error');

    const blockedAccess = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_retry_88',
      isAnonymous: false,
      currentUser: null,
      hasProfileLoadError: true,
      requestedView: 'dashboard',
    });
    assert.strictEqual(blockedAccess.stage, 'profile_load_error');

    // Pengguna klik "Coba Muat Ulang" -> Firestore merespons found
    const retryOutcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: 'uid_retry_88',
      email: existing.email,
      displayName: existing.name,
      isAnonymous: false,
    });
    assert.strictEqual(retryOutcome.status, 'ready');
    assert.strictEqual(retryOutcome.source, 'firestore');
    assert.strictEqual(retryOutcome.user.usernameNormalized, 'andiwijaya');
    assert.strictEqual(harness.fetchCalls.length, 2);

    const recoveredAccess = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: 'uid_retry_88',
      isAnonymous: false,
      currentUser: retryOutcome.user,
      hasProfileLoadError: false,
      requestedView: 'dashboard',
    });
    assert.strictEqual(recoveredAccess.stage, 'dashboard');
  });

  it('Skenario 7: Hydration paralel untuk UID yang sama (mis. popup login + onAuthStateChanged) memakai single-flight lock tanpa saling menimpa state', async () => {
    const existing = makeExistingUserProfile({ id: 'uid_concurrent_1' });
    let resolveFetch!: (value: FirestoreProfileFetchResult) => void;
    const delayedPromise = new Promise<FirestoreProfileFetchResult>((resolve) => {
      resolveFetch = resolve;
    });

    const harness = createHarness({
      fetchImpl: async () => delayedPromise,
    });

    const fbUser = {
      uid: 'uid_concurrent_1',
      email: existing.email,
      displayName: existing.name,
      isAnonymous: false,
    };

    const p1 = harness.coordinator.hydrateAuthenticatedUser(fbUser);
    const p2 = harness.coordinator.hydrateAuthenticatedUser(fbUser);

    assert.strictEqual(harness.coordinator.isHydrationInFlight('uid_concurrent_1'), true);
    assert.strictEqual(harness.fetchCalls.length, 1, 'Pemanggilan paralel untuk UID yang sama harus hanya melakukan 1 fetch Firestore');

    resolveFetch({ status: 'found', profile: existing });
    const [res1, res2] = await Promise.all([p1, p2]);

    assert.strictEqual(harness.coordinator.isHydrationInFlight('uid_concurrent_1'), false);
    assert.deepStrictEqual(res1, res2);
    assert.strictEqual(res1.status, 'ready');
    assert.strictEqual(res1.user.usernameNormalized, 'andiwijaya');
  });

  it('Skenario 8: Profil pengguna lama beserta riwayat workout, PO, assessment, nutrisi, & physical goal tetap utuh dan kontrak kode firebase/App/UI terpasang benar', async () => {
    // 8a. Pengguna lama dengan histori lengkap (termasuk jika belum punya username atau sudah punya)
    const legacyExisting = makeExistingUserProfile({
      id: 'uid_legacy_77',
      username: 'legacy_athlete',
      usernameNormalized: 'legacy_athlete',
    });

    const harness = createHarness({
      fetchImpl: async () => ({ status: 'found', profile: legacyExisting }),
    });

    const outcome = await harness.coordinator.hydrateAuthenticatedUser({
      uid: legacyExisting.id,
      email: legacyExisting.email,
      displayName: legacyExisting.name,
      isAnonymous: false,
    });

    assert.strictEqual(outcome.status, 'ready');
    assert.strictEqual(outcome.user.id, 'uid_legacy_77');
    assert.strictEqual(outcome.user.usernameNormalized, 'legacy_athlete');
    assert.strictEqual(outcome.user.activePhysicalGoal, 'lean_gain');
    assert.strictEqual(outcome.user.physicalGoalHistory?.length, 1);
    assert.strictEqual(
      outcome.user.completedWorkouts['2026-10-14_day_1']?.durationMinutes,
      48
    );
    assert.strictEqual(
      outcome.user.exercisePerformanceLogs?.barbell_bench_press?.[0]?.weightKg,
      65
    );
    assert.strictEqual(
      outcome.user.latestFitnessAssessment?.tests?.[0]?.reps,
      28
    );
    assert.strictEqual(
      outcome.user.mealLogs?.['2026-10-14']?.totalCalories,
      620
    );

    // 8b. Verifikasi struktur implementasi di firebase.ts, App.tsx, dan ProfileLoadErrorView.tsx
    const firebaseSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/services/firebase.ts'),
      'utf8'
    );
    assert.ok(
      firebaseSrc.includes('await auth.authStateReady();'),
      'getUserProfileFetchResult harus menunggu auth.authStateReady() sebelum membaca Firestore'
    );
    assert.ok(
      firebaseSrc.includes("return { status: 'unavailable', profile: null, error"),
      'getUserProfileFetchResult harus mengembalikan status unavailable saat terjadi error/timeout'
    );
    assert.ok(
      firebaseSrc.includes('hydrateAuthenticatedUser'),
      'firebase.ts harus mengekspor hydrateAuthenticatedUser single-flight'
    );

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(
      appSrc.includes("accessDecision.stage === 'profile_load_error'") &&
        appSrc.includes('<ProfileLoadErrorView'),
      'App.tsx harus merender ProfileLoadErrorView saat accessDecision.stage === profile_load_error'
    );
    assert.ok(
      appSrc.includes('handleRetryProfileLoad'),
      'App.tsx harus menyediakan handler retry Coba Muat Ulang'
    );

    const errorViewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProfileLoadErrorView.tsx'),
      'utf8'
    );
    assert.ok(
      errorViewSrc.includes('Coba Muat Ulang'),
      'ProfileLoadErrorView harus menyediakan tombol "Coba Muat Ulang"'
    );
  });
});
