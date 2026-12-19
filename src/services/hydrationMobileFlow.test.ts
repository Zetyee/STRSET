import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  StorageService,
  getLocalDateString,
  registerSyncListener,
} from './storageService';
import { createHydrationActionController } from './hydrationAction';
import { calculateWinRateSummary } from './winRateEngine';
import { getProgramById } from './programEngine';
import { mergeUserProfiles } from './firebase';
import { UserProfile } from '../types';

// Stateful localStorage mock for Node test execution
let memoryStore: Record<string, string> = {};
let forceUsersDbQuotaError = false;
let forceAllStorageQuotaError = false;

(globalThis as any).localStorage = {
  getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
  setItem: (key: string, value: string) => {
    if (forceAllStorageQuotaError) {
      const err = new Error('QuotaExceededError: Storage full');
      err.name = 'QuotaExceededError';
      throw err;
    }
    if (forceUsersDbQuotaError && key === 'eazyfit_registered_users_v1') {
      const err = new Error('QuotaExceededError: eazyfit_registered_users_v1 full');
      err.name = 'QuotaExceededError';
      throw err;
    }
    memoryStore[key] = value;
  },
  removeItem: (key: string) => {
    delete memoryStore[key];
  },
  clear: () => {
    memoryStore = {};
  },
};

const makeUser = (overrides: Partial<UserProfile> = {}): UserProfile => {
  const today = getLocalDateString();
  return {
    id: 'uid_hydration_mobile_001',
    name: 'Andi Pratama',
    username: 'andipratama',
    usernameNormalized: 'andipratama',
    email: 'andi@startset.app',
    createdAt: '2026-10-01T00:00:00.000Z',
    isGuest: false,
    membershipTier: 'free',
    subscriptionStatus: 'free_selected',
    activeProgramId: 'beginner_foundation',
    hasCompletedAssessment: true,
    programStartDate: today,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: today,
    hydrationLogs: {},
    streakDays: 0,
    lastActiveDate: today,
    onboardingAccessState: 'program_ready',
    assessment: {
      goal: 'muscle_building',
      level: 'beginner',
      equipment: 'bodyweight_only',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      weightKg: 70, // target = 70 * 35 = 2450 ml
      heightCm: 175,
      age: 26,
      gender: 'male',
    },
    ...overrides,
  };
};

describe('Hydration Mobile & Desktop Bugfix Regression Suite', () => {
  beforeEach(() => {
    memoryStore = {};
    forceUsersDbQuotaError = false;
    forceAllStorageQuotaError = false;
    StorageService._simulateFailure = false;
  });

  it('adds +250 ml, +500 ml, and resets accurately for both mobile and desktop flows', () => {
    const today = getLocalDateString();
    let liveUser = makeUser();
    StorageService.saveCurrentUser(liveUser, { skipSyncListener: true });

    const persistedSnapshots: UserProfile[] = [];
    const controller = createHydrationActionController();

    const r1 = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 1000,
      eventTimeStamp: 1000,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        persistedSnapshots.push(u);
      },
    });

    assert.equal(r1.status, 'updated');
    assert.equal(r1.firestoreTriggered, true);
    assert.equal(liveUser.waterIntakeTodayMl, 250);
    assert.equal(liveUser.hydrationLogs?.[today], 250);

    const r2 = controller.runWaterAction({
      action: 'add',
      amountMl: 500,
      currentUser: liveUser,
      nowMs: 1200,
      eventTimeStamp: 1200,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        persistedSnapshots.push(u);
      },
    });

    assert.equal(r2.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 750);
    assert.equal(liveUser.hydrationLogs?.[today], 750);

    const recommendedWater = Math.round((liveUser.assessment?.weightKg || 0) * 35);
    assert.equal(recommendedWater, 2450);
    assert.equal(Math.min(100, Math.round((liveUser.waterIntakeTodayMl / recommendedWater) * 100)), 31);

    const rReset = controller.runWaterAction({
      action: 'reset',
      currentUser: liveUser,
      nowMs: 1500,
      eventTimeStamp: 1500,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        persistedSnapshots.push(u);
      },
    });

    assert.equal(rReset.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 0);
    assert.equal(liveUser.hydrationLogs?.[today], 0);
    assert.equal(persistedSnapshots.length, 3);
    assert.equal(persistedSnapshots[2].waterIntakeTodayMl, 0);
  });

  it('works when localStorage is initially empty (mobile session fallback to live user prop)', () => {
    const today = getLocalDateString();
    let liveUser = makeUser({ waterIntakeTodayMl: 0 });
    assert.equal(StorageService.getCurrentUser(), null);

    const firestoreSaved: UserProfile[] = [];
    const controller = createHydrationActionController();
    const res = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 2000,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        firestoreSaved.push(u);
      },
    });

    assert.equal(res.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 250);
    assert.equal(liveUser.hydrationLogs?.[today], 250);
    assert.equal(StorageService.getCurrentUser()?.waterIntakeTodayMl, 250);
    assert.equal(firestoreSaved[0]?.waterIntakeTodayMl, 250);
  });

  it('still updates state, primary storage, and sync listeners when eazyfit_registered_users_v1 hits QuotaExceededError', () => {
    let liveUser = makeUser();
    StorageService.saveCurrentUser(liveUser, { skipSyncListener: true });
    forceUsersDbQuotaError = true;

    const syncedUsers: UserProfile[] = [];
    const unsubscribe = registerSyncListener((u) => {
      syncedUsers.push(u);
    });

    try {
      const controller = createHydrationActionController();
      const res = controller.runWaterAction({
        action: 'add',
        amountMl: 500,
        currentUser: liveUser,
        nowMs: 3000,
        onUpdateUser: (u) => {
          liveUser = u;
        },
        persistToFirestore: async () => {},
      });

      assert.equal(res.status, 'updated');
      assert.equal(liveUser.waterIntakeTodayMl, 500);
      assert.equal(StorageService.getCurrentUser()?.waterIntakeTodayMl, 500);
      assert.equal(syncedUsers.length, 1);
      assert.equal(syncedUsers[0].waterIntakeTodayMl, 500);
    } finally {
      unsubscribe();
    }
  });

  it('still updates React state and triggers Firestore persistence even when all localStorage writes fail', () => {
    let liveUser = makeUser();
    forceAllStorageQuotaError = true;

    const firestoreSaved: UserProfile[] = [];
    const controller = createHydrationActionController();
    const res = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 4000,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        firestoreSaved.push(u);
      },
    });

    assert.equal(res.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 250);
    assert.equal(firestoreSaved[0]?.waterIntakeTodayMl, 250);
  });

  it('prevents duplicate submission from a single tap while allowing intentional consecutive taps', () => {
    let liveUser = makeUser();
    const controller = createHydrationActionController({ duplicateWindowMs: 80 });
    let firestoreWrites = 0;

    // Physical tap #1
    const tap1 = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 5000,
      eventTimeStamp: 5000.12,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async () => {
        firestoreWrites += 1;
      },
    });
    assert.equal(tap1.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 250);

    // Duplicate synthetic click from the exact same tap (same eventTimeStamp / < 80ms)
    const dupTap = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 5025,
      eventTimeStamp: 5000.12,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async () => {
        firestoreWrites += 1;
      },
    });
    assert.equal(dupTap.status, 'deduplicated');
    assert.equal(liveUser.waterIntakeTodayMl, 250);
    assert.equal(firestoreWrites, 1);

    // Intentional second tap (+250 ml) 150ms later
    const tap2 = controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 5150,
      eventTimeStamp: 5150.4,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async () => {
        firestoreWrites += 1;
      },
    });
    assert.equal(tap2.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 500);
    assert.equal(firestoreWrites, 2);

    // Immediate tap on different button (+500 ml) works right away without waiting
    const tapOtherBtn = controller.runWaterAction({
      action: 'add',
      amountMl: 500,
      currentUser: liveUser,
      nowMs: 5170,
      eventTimeStamp: 5170.8,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async () => {
        firestoreWrites += 1;
      },
    });
    assert.equal(tapOtherBtn.status, 'updated');
    assert.equal(liveUser.waterIntakeTodayMl, 1000);
    assert.equal(firestoreWrites, 3);
  });

  it('persists hydration across simulated page refresh and logout -> re-login Firestore merge', () => {
    const today = getLocalDateString();
    let liveUser = makeUser();
    StorageService.saveCurrentUser(liveUser, { skipSyncListener: true });

    let remoteFirestoreDoc: UserProfile | null = null;
    const controller = createHydrationActionController();
    controller.runWaterAction({
      action: 'add',
      amountMl: 500,
      currentUser: liveUser,
      nowMs: 6000,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        remoteFirestoreDoc = JSON.parse(JSON.stringify(u));
      },
    });
    controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 6200,
      onUpdateUser: (u) => {
        liveUser = u;
      },
      persistToFirestore: async (u) => {
        remoteFirestoreDoc = JSON.parse(JSON.stringify(u));
      },
    });

    // Simulate page refresh: reload from localStorage + date rollover
    const reloaded = StorageService.syncUserForDateRollover(
      StorageService.getCurrentUser()!,
      today,
      { save: false }
    ).user;
    assert.equal(reloaded.waterIntakeTodayMl, 750);
    assert.equal(reloaded.hydrationLogs?.[today], 750);

    // Simulate logout (localStorage cleared) -> re-login from Firestore remote snapshot
    StorageService.logout();
    assert.equal(StorageService.getCurrentUser(), null);
    const reLoggedIn = mergeUserProfiles(null, remoteFirestoreDoc);
    assert.equal(reLoggedIn.waterIntakeTodayMl, 750);
    assert.equal(reLoggedIn.hydrationLogs?.[today], 750);
  });

  it('keeps Hydration target formula and Win Rate Engine calculations intact', () => {
    const today = getLocalDateString();
    const program = getProgramById('beginner_foundation')!;
    let liveUser = makeUser();
    const controller = createHydrationActionController();

    // Target for 70 kg = 2450 ml; adding 250 + 500 + 500 = 1250 ml
    controller.runWaterAction({
      action: 'add',
      amountMl: 250,
      currentUser: liveUser,
      nowMs: 7000,
      onUpdateUser: (u) => {
        liveUser = u;
      },
    });
    controller.runWaterAction({
      action: 'add',
      amountMl: 500,
      currentUser: liveUser,
      nowMs: 7200,
      onUpdateUser: (u) => {
        liveUser = u;
      },
    });
    controller.runWaterAction({
      action: 'add',
      amountMl: 500,
      currentUser: liveUser,
      nowMs: 7400,
      onUpdateUser: (u) => {
        liveUser = u;
      },
    });

    assert.equal(liveUser.waterIntakeTodayMl, 1250);
    const summary = calculateWinRateSummary(liveUser, program, '7d', 'id', today);
    assert.equal(summary.hydration.targetMl, 2450);
    assert.equal(summary.hydration.averageConsumedMl, 1250);
    // 1250 / 2450 = 51.02% (rounded to 2 decimal places by roundWinRateScore)
    assert.equal(summary.hydration.score, 51.02);
    assert.equal(summary.overallScore, null);

    // With today's workout completed (100%), Overall Win Rate = (100 + 51.02) / 2 = 75.51
    const day1 = program.schedule[0];
    const withWorkout: UserProfile = {
      ...liveUser,
      completedWorkouts: {
        [`${today}_day_${day1.dayNumber}`]: {
          programId: program.id,
          dayNumber: day1.dayNumber,
          completedDate: today,
          completedAt: `${today}T10:00:00.000Z`,
          durationMinutes: 35,
          completedExercises: day1.exercises.map((e) => e.id),
        },
      },
    };
    const summaryWithWorkout = calculateWinRateSummary(withWorkout, program, '7d', 'id', today);
    assert.equal(summaryWithWorkout.hydration.score, 51.02);
    assert.equal(summaryWithWorkout.overallScore, 75.51);
  });

  it('verifies mobile touch accessibility & non-blocking layout classes in Dashboard.tsx and App.tsx', () => {
    const dashboardSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Dashboard.tsx'),
      'utf8'
    );
    const hydrationCardSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/TodayHydrationNutritionCard.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );

    // Split-card hydration controls maintain touch-manipulation & pointer-events-none children
    assert.match(hydrationCardSrc, /data-testid="hydration-reset-btn"[\s\S]*touch-manipulation/);
    assert.match(hydrationCardSrc, /data-testid="hydration-add-250-btn"[\s\S]*touch-manipulation/);
    assert.match(hydrationCardSrc, /data-testid="hydration-add-500-btn"[\s\S]*touch-manipulation/);
    assert.match(hydrationCardSrc, /<Plus className="w-3 h-3[^"]*pointer-events-none/);
    assert.match(hydrationCardSrc, /<span className="pointer-events-none">250<\/span>/);
    assert.match(hydrationCardSrc, /<span className="pointer-events-none">500<\/span>/);
    assert.match(dashboardSrc, /fixed bottom-24 right-4 sm:right-6 z-50 pointer-events-none/);

    // App.tsx mobile <main> avoids flex-1 collapse before Footer
    assert.match(appSrc, /flex-none shrink-0 lg:flex-1 lg:shrink lg:min-h-0 lg:flex lg:flex-col lg:overflow-hidden/);

    // Firebase production config remains intact
    const fbConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8')
    );
    assert.equal(fbConfig.projectId, 'gen-lang-client-0975486733');
    assert.equal(fbConfig.authDomain, 'gen-lang-client-0975486733.firebaseapp.com');
    assert.equal(
      fbConfig.firestoreDatabaseId,
      'ai-studio-startsetblmupdat-c7165d8d-4289-412e-b8a2-922bc5bc0c4f'
    );
  });
});
