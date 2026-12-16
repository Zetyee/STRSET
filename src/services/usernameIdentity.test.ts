import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UsernameConflictError,
  UsernameReservationDoc,
  UsernameStoreAdapter,
  UsernameValidationError,
  checkUsernameAvailability,
  claimOrUpdateIdentityAtomic,
  formatUsernameHandle,
  needsUsernameProfileCompletion,
  normalizeUsername,
  reconcileLegacyUsername,
  validateDisplayName,
  validateUsernameFormat,
} from './usernameService';
import { StorageService } from './storageService';
import { UserProfile } from '../types';

// Mock localStorage for node:test environment
const mockStorage: Record<string, string> = {};
global.localStorage = {
  getItem: (key: string) => mockStorage[key] || null,
  setItem: (key: string, val: string) => {
    mockStorage[key] = String(val);
  },
  removeItem: (key: string) => {
    delete mockStorage[key];
  },
  clear: () => {
    for (const k of Object.keys(mockStorage)) {
      delete mockStorage[k];
    }
  },
  length: 0,
  key: () => null,
};

/**
 * In-memory Firestore-compatible transactional store simulator.
 * Serializes atomic transactions (with async awaits inside tx) just like Firestore optimistic concurrency,
 * enforcing read-before-write semantics and atomic multi-document commit.
 */
function createInMemoryTransactionalFirestore() {
  const users = new Map<string, Record<string, any>>();
  const usernames = new Map<string, UsernameReservationDoc>();
  let txQueue: Promise<any> = Promise.resolve();

  const store: UsernameStoreAdapter = {
    async getUsernameReservation(usernameNormalized: string): Promise<UsernameReservationDoc | null> {
      await Promise.resolve();
      const doc = usernames.get(usernameNormalized);
      return doc ? { ...doc } : null;
    },

    async runIdentityTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const execute = async () => {
        const stagedUsers = new Map<string, Record<string, any>>();
        const stagedUsernamesSet = new Map<string, UsernameReservationDoc>();
        const stagedUsernamesDelete = new Set<string>();
        let hasWritten = false;

        const txCtx = {
          async getUser(uid: string) {
            if (hasWritten) {
              throw new Error('Firestore transactions require all reads to be executed before all writes.');
            }
            await Promise.resolve();
            const doc = users.get(uid);
            return doc ? JSON.parse(JSON.stringify(doc)) : null;
          },
          async getUsername(usernameNormalized: string) {
            if (hasWritten) {
              throw new Error('Firestore transactions require all reads to be executed before all writes.');
            }
            await Promise.resolve();
            const doc = usernames.get(usernameNormalized);
            return doc ? { ...doc } : null;
          },
          setUsername(usernameNormalized: string, data: UsernameReservationDoc) {
            hasWritten = true;
            stagedUsernamesDelete.delete(usernameNormalized);
            stagedUsernamesSet.set(usernameNormalized, { ...data });
          },
          deleteUsername(usernameNormalized: string) {
            hasWritten = true;
            stagedUsernamesSet.delete(usernameNormalized);
            stagedUsernamesDelete.add(usernameNormalized);
          },
          mergeUser(uid: string, data: Record<string, any>) {
            hasWritten = true;
            const current = users.get(uid) || {};
            stagedUsers.set(uid, {
              ...JSON.parse(JSON.stringify(current)),
              ...JSON.parse(JSON.stringify(data)),
            });
          },
        };

        const result = await fn(txCtx);

        // Atomic commit
        for (const delKey of stagedUsernamesDelete) {
          usernames.delete(delKey);
        }
        for (const [k, v] of stagedUsernamesSet.entries()) {
          usernames.set(k, v);
        }
        for (const [uid, mergedDoc] of stagedUsers.entries()) {
          users.set(uid, mergedDoc);
        }
        return result;
      };

      const run = txQueue.then(execute, execute);
      txQueue = run.catch(() => {});
      return run;
    },
  };

  return { store, users, usernames };
}

test('STARTSET Name & Unique Username Identity System (11 Mandatory Scenarios)', async (t) => {
  localStorage.clear();
  const db = createInMemoryTransactionalFirestore();

  await t.test('1. User baru memilih username yang belum digunakan -> berhasil disimpan', async () => {
    const avail = await checkUsernameAvailability(db.store, 'rizkyfit', 'uid_1', 'id');
    assert.equal(avail.status, 'available');
    assert.equal(avail.available, true);
    assert.equal(avail.message, 'Username tersedia');

    const res = await claimOrUpdateIdentityAtomic(db.store, {
      uid: 'uid_1',
      name: 'Rizky Pratama',
      username: 'rizkyfit',
      email: 'rizky@example.com',
      lang: 'id',
    });

    assert.equal(res.name, 'Rizky Pratama');
    assert.equal(res.username, 'rizkyfit');
    assert.equal(res.usernameNormalized, 'rizkyfit');
    assert.equal(formatUsernameHandle(res.username), '@rizkyfit');
    assert.equal(db.usernames.get('rizkyfit')?.uid, 'uid_1');
    assert.equal(db.users.get('uid_1')?.usernameNormalized, 'rizkyfit');
    assert.equal(db.users.get('uid_1')?.name, 'Rizky Pratama');
  });

  await t.test('2. User kedua mencoba memakai username yang sama -> ditolak dengan pesan yang jelas', async () => {
    const avail = await checkUsernameAvailability(db.store, 'rizkyfit', 'uid_2', 'id');
    assert.equal(avail.status, 'taken');
    assert.equal(avail.available, false);
    assert.equal(avail.message, 'Username sudah digunakan, coba username lain.');

    await assert.rejects(
      () =>
        claimOrUpdateIdentityAtomic(db.store, {
          uid: 'uid_2',
          name: 'User Kedua',
          username: 'rizkyfit',
          email: 'user2@example.com',
          lang: 'id',
        }),
      (err: any) => {
        assert.ok(err instanceof UsernameConflictError);
        assert.equal(err.message, 'Username sudah digunakan, coba username lain.');
        return true;
      }
    );

    assert.equal(db.usernames.get('rizkyfit')?.uid, 'uid_1');
    assert.equal(db.users.get('uid_2'), undefined);
  });

  await t.test('3. Variasi kapital (RizkyFit, RIZKYFIT) ditolak terhadap rizkyfit; rizky_fit dianggap berbeda', async () => {
    const mixedAvail = await checkUsernameAvailability(db.store, 'RizkyFit', 'uid_2', 'id');
    assert.equal(mixedAvail.status, 'taken');

    await assert.rejects(
      () =>
        claimOrUpdateIdentityAtomic(db.store, {
          uid: 'uid_2',
          name: 'User Kedua',
          username: 'RIZKYFIT',
          email: 'user2@example.com',
          lang: 'id',
        }),
      UsernameConflictError
    );

    // rizky_fit is distinct from rizkyfit and MUST succeed
    const underscoreAvail = await checkUsernameAvailability(db.store, 'rizky_fit', 'uid_2', 'id');
    assert.equal(underscoreAvail.status, 'available');

    const res2 = await claimOrUpdateIdentityAtomic(db.store, {
      uid: 'uid_2',
      name: 'Rizky Pratama', // Display name intentionally allowed to be duplicate!
      username: 'rizky_fit',
      email: 'user2@example.com',
      lang: 'id',
    });

    assert.equal(res2.name, 'Rizky Pratama');
    assert.equal(res2.usernameNormalized, 'rizky_fit');
    assert.equal(db.usernames.get('rizkyfit')?.uid, 'uid_1');
    assert.equal(db.usernames.get('rizky_fit')?.uid, 'uid_2');
  });

  await t.test('4. Format username tidak valid (spasi, @, -, <3, >20, hanya _) -> ditolak', async () => {
    const invalidCases = [
      { value: '', code: 'empty' },
      { value: '   ', code: 'empty' },
      { value: 'ab', code: 'too_short' },
      { value: 'a'.repeat(21), code: 'too_long' },
      { value: 'rizky fit', code: 'has_spaces' },
      { value: ' rizkyfit', code: 'has_spaces' },
      { value: '@rizkyfit', code: 'invalid_chars' },
      { value: 'rizky-fit', code: 'invalid_chars' },
      { value: 'rizky.fit', code: 'invalid_chars' },
      { value: '___', code: 'underscores_only' },
      { value: '_____', code: 'underscores_only' },
    ];

    for (const tc of invalidCases) {
      const val = validateUsernameFormat(tc.value, 'id');
      assert.equal(val.valid, false, `Expected "${tc.value}" to be invalid`);
      assert.equal(val.errorCode, tc.code, `Expected errorCode ${tc.code} for "${tc.value}"`);
      assert.ok(val.errorMessage && val.errorMessage.length > 0);

      await assert.rejects(
        () =>
          claimOrUpdateIdentityAtomic(db.store, {
            uid: 'uid_invalid_test',
            name: 'Valid Name',
            username: tc.value,
            lang: 'id',
          }),
        UsernameValidationError
      );
    }

    assert.equal(validateDisplayName('   ', 'id').valid, false);
    assert.equal(validateDisplayName('a'.repeat(101), 'id').valid, false);
  });

  await t.test('5. Simulasi 2 user mengirim request bersamaan -> hanya 1 berhasil, 1 gagal secara atomik', async () => {
    const [rA, rB] = await Promise.allSettled([
      claimOrUpdateIdentityAtomic(db.store, {
        uid: 'uid_race_a',
        name: 'Atlet A',
        username: 'race_champion',
        email: 'a@example.com',
        lang: 'id',
      }),
      claimOrUpdateIdentityAtomic(db.store, {
        uid: 'uid_race_b',
        name: 'Atlet B',
        username: 'Race_Champion',
        email: 'b@example.com',
        lang: 'id',
      }),
    ]);

    const fulfilled = [rA, rB].filter((r) => r.status === 'fulfilled');
    const rejected = [rA, rB].filter((r) => r.status === 'rejected');

    assert.equal(fulfilled.length, 1, 'Strictly 1 concurrent claim may succeed');
    assert.equal(rejected.length, 1, 'Strictly 1 concurrent claim must fail');
    assert.ok((rejected[0] as PromiseRejectedResult).reason instanceof UsernameConflictError);

    const winnerUid = rA.status === 'fulfilled' ? 'uid_race_a' : 'uid_race_b';
    const loserUid = rA.status === 'fulfilled' ? 'uid_race_b' : 'uid_race_a';
    assert.equal(db.usernames.get('race_champion')?.uid, winnerUid);
    assert.equal(db.users.get(loserUid), undefined);
  });

  await t.test('6. Edit Profil ubah username ke yang tersedia -> baru aktif, lama terhapus dan bisa dipakai user lain', async () => {
    const updated = await claimOrUpdateIdentityAtomic(db.store, {
      uid: 'uid_1',
      name: 'Rizky Pro',
      username: 'Rizky_Pro',
      lang: 'id',
    });

    assert.equal(updated.name, 'Rizky Pro');
    assert.equal(updated.usernameNormalized, 'rizky_pro');
    assert.equal(db.usernames.get('rizky_pro')?.uid, 'uid_1');
    assert.equal(db.usernames.get('rizkyfit'), undefined, 'Old username must be deleted on swap');
    assert.equal(db.users.get('uid_1')?.usernameNormalized, 'rizky_pro');

    // Another user can now claim the released 'rizkyfit'
    const reclaimed = await claimOrUpdateIdentityAtomic(db.store, {
      uid: 'uid_3',
      name: 'Pengguna Baru',
      username: 'rizkyfit',
      email: 'user3@example.com',
      lang: 'id',
    });
    assert.equal(reclaimed.usernameNormalized, 'rizkyfit');
    assert.equal(db.usernames.get('rizkyfit')?.uid, 'uid_3');
  });

  await t.test('7. Edit Profil ubah username ke milik user lain -> gagal, username lama aktif, UID tetap', async () => {
    await assert.rejects(
      () =>
        claimOrUpdateIdentityAtomic(db.store, {
          uid: 'uid_1',
          name: 'Rizky Pro',
          username: 'rizky_fit', // owned by uid_2
          lang: 'id',
        }),
      UsernameConflictError
    );

    assert.equal(db.users.get('uid_1')?.id, 'uid_1');
    assert.equal(db.users.get('uid_1')?.usernameNormalized, 'rizky_pro');
    assert.equal(db.usernames.get('rizky_pro')?.uid, 'uid_1');
    assert.equal(db.usernames.get('rizky_fit')?.uid, 'uid_2');
  });

  await t.test('8. User lama tanpa username -> melengkapi username tanpa merusak Assessment Day 1, Capabilities, Workout, PO, Hydration, Nutrition, Biometrics', async () => {
    const legacyProfile: UserProfile = {
      id: 'legacy_uid_99',
      name: 'Budi Legacy',
      email: 'budi.legacy@example.com',
      createdAt: '2026-09-01T08:00:00.000Z',
      isGuest: false,
      hasCompletedAssessment: true,
      activeProgramId: 'upper_lower_4day',
      onboardingAccessState: 'program_ready',
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 4,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        heightCm: 175,
        weightKg: 74,
        isCompleted: true,
        completedAt: '2026-09-01T08:15:00.000Z',
        version: 1,
      },
      completedWorkouts: {
        '2026-10-15_upper_lower_4day_day_1': {
          programId: 'upper_lower_4day',
          dayNumber: 1,
          completedExercises: ['barbell_bench_press', 'lat_pulldown'],
          durationMinutes: 48,
          completedDate: '2026-10-15',
          completedAt: '2026-10-15T18:00:00.000Z',
        },
      },
      exercisePerformanceLogs: {
        barbell_bench_press: [
          {
            id: 'po_legacy_1',
            date: '2026-10-15',
            exerciseId: 'barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            weightKg: 60,
            repsCompleted: 10,
            setsCompleted: 3,
            formQuality: 'good',
          },
        ],
      },
      latestFitnessAssessment: {
        id: 'fa_legacy_1',
        date: '2026-09-01',
        entryType: 'manual_entry',
        tests: [
          {
            id: 'cap_push_up',
            name: 'Push-Up',
            category: 'upper_body',
            reps: 25,
            status: 'completed',
            measuredDate: '2026-09-01',
          },
        ],
      },
      latestBodyComposition: {
        id: 'bc_legacy_1',
        date: '2026-10-01',
        timestamp: 1790812800000,
        weightKg: 74,
        heightCm: 175,
        age: 26,
        gender: 'male',
        method: 'practical_circumference',
        metrics: {
          bmi: 24.16,
          bmiCategory: 'Normal',
          bodyFatPercent: 16.5,
          fatMassKg: 12.21,
          fatFreeMassKg: 61.79,
          methodUsed: 'practical_circumference',
          methodLabel: 'U.S. Navy',
          scientificReference: 'Hodgdon & Beckett',
          formulaDetails: 'Navy formula',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
      bodyCompositionHistory: [],
      waterIntakeTodayMl: 1500,
      lastWaterDate: '2026-10-15',
      hydrationLogs: { '2026-10-15': 2200 },
      mealLogs: {
        '2026-10-15': {
          date: '2026-10-15',
          items: [],
          totalCalories: 2350,
          totalProtein: 155,
          totalCarbs: 260,
          totalFat: 70,
          totalFiber: 28,
        },
      },
      streakDays: 5,
      lastActiveDate: '2026-10-15',
    };

    db.users.set('legacy_uid_99', JSON.parse(JSON.stringify(legacyProfile)));
    assert.equal(needsUsernameProfileCompletion(legacyProfile), true);

    const claimRes = await claimOrUpdateIdentityAtomic(db.store, {
      uid: 'legacy_uid_99',
      name: 'Budi Legacy',
      username: 'budi_legacy',
      lang: 'id',
    });

    const persisted = db.users.get('legacy_uid_99') as UserProfile;
    assert.equal(persisted.id, 'legacy_uid_99');
    assert.equal(persisted.usernameNormalized, 'budi_legacy');
    assert.equal(claimRes.usernameNormalized, 'budi_legacy');
    assert.equal(needsUsernameProfileCompletion(persisted), false);

    // Verify 100% preservation of all legacy fitness data
    assert.equal(persisted.hasCompletedAssessment, true);
    assert.equal(persisted.activeProgramId, 'upper_lower_4day');
    assert.equal(persisted.assessment?.equipment, 'full_gym');
    assert.ok(persisted.completedWorkouts['2026-10-15_upper_lower_4day_day_1']);
    assert.equal(persisted.exercisePerformanceLogs?.barbell_bench_press?.[0]?.weightKg, 60);
    assert.equal(persisted.latestFitnessAssessment?.tests?.[0]?.reps, 25);
    assert.equal(persisted.latestBodyComposition?.metrics.bodyFatPercent, 16.5);
    assert.equal(persisted.hydrationLogs?.['2026-10-15'], 2200);
    assert.equal(persisted.mealLogs?.['2026-10-15']?.totalCalories, 2350);
    assert.equal(persisted.streakDays, 5);

    // Also test legacy conflict reconciliation preserves fitness data
    const conflictingLegacy: UserProfile = {
      ...legacyProfile,
      id: 'legacy_uid_conflict',
      username: 'rizkyfit', // already owned by uid_3
    };
    const reconciled = await reconcileLegacyUsername(db.store, conflictingLegacy);
    assert.equal(reconciled.usernameConflictDetected, true);
    assert.equal(reconciled.usernameNormalized, undefined);
    assert.equal(reconciled.streakDays, 5);
    assert.equal(reconciled.hasCompletedAssessment, true);
    assert.equal(needsUsernameProfileCompletion(reconciled), true);
  });

  await t.test('9. Logout dan login kembali -> Nama dan Username tampil konsisten', () => {
    const savedProfile = db.users.get('uid_1') as UserProfile;
    StorageService.saveCurrentUser(savedProfile);
    assert.equal(StorageService.getCurrentUser()?.usernameNormalized, 'rizky_pro');

    StorageService.logout();
    assert.equal(StorageService.getCurrentUser(), null);

    // Re-login hydrates from Firestore users/{uid}
    const rehydrated = db.users.get('uid_1') as UserProfile;
    StorageService.saveCurrentUser(rehydrated);
    const current = StorageService.getCurrentUser();
    assert.equal(current?.name, 'Rizky Pro');
    assert.equal(current?.username, 'rizky_pro');
    assert.equal(current?.usernameNormalized, 'rizky_pro');
    assert.equal(needsUsernameProfileCompletion(current), false);
  });

  await t.test('10. Login dengan Google -> Nama terisi awal jika tersedia dan dapat diedit, email tidak otomatis dijadikan username, user diminta memilih username', async () => {
    // Simulated Google Sign-In result where displayName is set, username is NOT auto-derived from email
    const googleUser: UserProfile = {
      id: 'google_uid_55',
      name: 'Siti Aminah',
      email: 'siti.aminah99@gmail.com',
      createdAt: '2026-11-16T08:00:00.000Z',
      isGuest: false,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-11-16',
      streakDays: 0,
      lastActiveDate: '2026-11-16',
    };

    assert.equal(googleUser.username, undefined);
    assert.equal(googleUser.usernameNormalized, undefined);
    assert.equal(needsUsernameProfileCompletion(googleUser), true);

    const completed = await claimOrUpdateIdentityAtomic(db.store, {
      uid: googleUser.id,
      name: 'Siti A.', // User edited pre-filled Google Name
      username: 'sitifit_id',
      email: googleUser.email,
      fallbackProfile: googleUser,
      lang: 'id',
    });

    assert.equal(completed.name, 'Siti A.');
    assert.equal(completed.usernameNormalized, 'sitifit_id');
    const storedGoogle = db.users.get('google_uid_55') as UserProfile;
    assert.equal(needsUsernameProfileCompletion(storedGoogle), false);
  });

  await t.test('11. Refresh aplikasi -> user dengan Nama & Username lengkap tidak diminta mengisi ulang profil', () => {
    const completeUser = db.users.get('google_uid_55') as UserProfile;
    StorageService.saveCurrentUser(completeUser);

    const onRefreshUser = StorageService.getCurrentUser();
    assert.ok(onRefreshUser);
    assert.equal(onRefreshUser?.name, 'Siti A.');
    assert.equal(onRefreshUser?.usernameNormalized, 'sitifit_id');
    assert.equal(needsUsernameProfileCompletion(onRefreshUser), false);

    // Ensure normalized casing edge-case check
    assert.equal(normalizeUsername('  SitiFit_ID '), 'sitifit_id');

    // Guest & Demo users must never be forced into Firebase username completion screen
    const demoUser = StorageService.loginDemoUser();
    assert.equal(needsUsernameProfileCompletion(demoUser), false);
  });
});
