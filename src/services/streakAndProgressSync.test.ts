import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  StorageService,
  calculateStreak,
  getNextProgramDay,
  isDayCompletedInProgram,
  getProgramProgress,
  getLocalDateString,
} from './storageService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile, WorkoutProgram } from '../types';

// Mock localStorage for headless Node.js test environment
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

describe('STARTSET — Sinkronisasi Streak dan Progres Program Latihan', () => {
  const testProgram: WorkoutProgram = {
    id: 'test_hypertrophy',
    title: 'Test Hypertrophy Split',
    subtitle: 'Program uji coba',
    level: 'intermediate',
    primaryGoal: 'muscle_building',
    recommendedDaysPerWeek: 4,
    recommendedDuration: '45-60 Menit',
    suitableEquipment: ['home_dumbbells'],
    badge: 'Uji Coba',
    philosophy: 'Uji coba progres',
    description: 'Deskripsi uji coba',
    schedule: [
      {
        dayNumber: 1,
        title: 'Hari 1: Dada & Trisep',
        focus: 'Dada & Trisep',
        isRestDay: false,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [{ id: 'ex-1', name: 'DB Bench Press', sets: 3, reps: '10' } as any],
      },
      {
        dayNumber: 2,
        title: 'Hari 2: Punggung & Bisep',
        focus: 'Punggung & Bisep',
        isRestDay: false,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [{ id: 'ex-2', name: 'DB Row', sets: 3, reps: '10' } as any],
      },
      {
        dayNumber: 3,
        title: 'Hari 3: Bahu & Kaki',
        focus: 'Bahu & Kaki',
        isRestDay: false,
        warmupMinutes: 5,
        cooldownMinutes: 5,
        exercises: [{ id: 'ex-3', name: 'Goblet Squat', sets: 3, reps: '10' } as any],
      },
      {
        dayNumber: 4,
        title: 'Hari 4: Istirahat Aktif',
        focus: 'Pemulihan',
        isRestDay: true,
        warmupMinutes: 0,
        cooldownMinutes: 0,
        exercises: [],
      },
    ],
  };

  const createCleanTestUser = (): UserProfile => {
    return {
      id: 'test_user_sync',
      name: 'Budi Santoso',
      email: 'budi@eazyfit.app',
      createdAt: '2026-10-18T08:00:00.000Z',
      activeProgramId: testProgram.id,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-10-18',
      streakDays: 0,
      lastActiveDate: '2026-10-18',
      onboardingAccessState: 'program_ready',
    };
  };

  it('Inisialisasi Pengguna: Akun baru memiliki streak 0 dan memulai pada Day 1', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const loadedUser = StorageService.getCurrentUser();
    assert.strictEqual(loadedUser?.streakDays, 0, 'Akun baru harus memiliki streak = 0');

    const nextDay = getNextProgramDay(testProgram, loadedUser?.completedWorkouts);
    assert.strictEqual(nextDay, 1, 'Program baru harus memulai pada Hari 1');

    const progress = getProgramProgress(testProgram, loadedUser?.completedWorkouts);
    assert.strictEqual(progress.completedCount, 0, 'Belum ada hari yang selesai');
    assert.strictEqual(progress.currentDayNumber, 1, 'Hari berikutnya adalah Day 1');
  });

  it('Skenario A: Pengguna menyelesaikan Day 1 pada hari Senin -> streak 1, progres Day 1 selesai, Day 2 berikutnya', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19'; // Senin

    // Selesaikan Day 1 pada hari Senin
    const updated = StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      35,
      'Sesi Day 1 selesai dengan baik',
      undefined,
      true,
      'sess-mon-01',
      mondayDate
    );

    assert.ok(updated, 'Penyimpanan sesi Day 1 harus berhasil');
    assert.strictEqual(updated.streakDays, 1, 'Streak harus bernilai 1 setelah menyelesaikan sesi pertama');

    // Periksa status Day 1
    const isDay1Done = isDayCompletedInProgram(testProgram.id, 1, updated.completedWorkouts);
    assert.strictEqual(isDay1Done, true, 'Day 1 harus ditandai selesai');

    // Periksa hari berikutnya
    const nextDay = getNextProgramDay(testProgram, updated.completedWorkouts);
    assert.strictEqual(nextDay, 2, 'Setelah Day 1 selesai, hari berikutnya harus Day 2');

    const progress = getProgramProgress(testProgram, updated.completedWorkouts);
    assert.strictEqual(progress.completedCount, 1, 'Tepat 1 hari latihan selesai');
    assert.strictEqual(progress.currentDayNumber, 2, 'Program menunjukkan Day 2 sebagai jadwal berikutnya');
  });

  it('Skenario B: Pengguna menyelesaikan Day 2 pada hari Selasa -> streak 2, progres Day 2 selesai, Day 3 berikutnya', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19'; // Senin
    const tuesdayDate = '2026-10-20'; // Selasa

    // Senin: Selesaikan Day 1
    StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      35,
      undefined,
      undefined,
      true,
      'sess-mon-01',
      mondayDate
    );

    // Selasa: Selesaikan Day 2
    const tuesdayUpdated = StorageService.completeWorkoutDay(
      testProgram.id,
      2,
      ['ex-2'],
      40,
      undefined,
      undefined,
      true,
      'sess-tue-02',
      tuesdayDate
    );

    assert.ok(tuesdayUpdated, 'Penyimpanan sesi Day 2 harus berhasil');
    assert.strictEqual(tuesdayUpdated.streakDays, 2, 'Streak harus bernilai 2 setelah dua hari berturut-turut');

    // Periksa status Day 1 dan Day 2
    assert.strictEqual(isDayCompletedInProgram(testProgram.id, 1, tuesdayUpdated.completedWorkouts), true, 'Day 1 selesai');
    assert.strictEqual(isDayCompletedInProgram(testProgram.id, 2, tuesdayUpdated.completedWorkouts), true, 'Day 2 selesai');

    // Hari berikutnya adalah Day 3
    const nextDay = getNextProgramDay(testProgram, tuesdayUpdated.completedWorkouts);
    assert.strictEqual(nextDay, 3, 'Setelah Day 2 selesai, jadwal berikutnya harus Day 3');

    const progress = getProgramProgress(testProgram, tuesdayUpdated.completedWorkouts);
    assert.strictEqual(progress.completedCount, 2, 'Tepat 2 hari latihan selesai');
    assert.strictEqual(progress.currentDayNumber, 3, 'Jadwal berikutnya adalah Day 3');
  });

  it('Skenario C: Pengguna beristirahat pada hari Rabu -> streak terputus/berhenti bertambah, progres tetap di Day 3 (tidak kembali ke Day 1)', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19';
    const tuesdayDate = '2026-10-20';
    const wednesdayDate = '2026-10-21'; // Rabu (Istirahat, tidak latihan)
    const thursdayDate = '2026-10-22'; // Kamis

    // Latihan Senin & Selasa
    StorageService.completeWorkoutDay(testProgram.id, 1, ['ex-1'], 30, undefined, undefined, true, 's1', mondayDate);
    const afterTue = StorageService.completeWorkoutDay(testProgram.id, 2, ['ex-2'], 35, undefined, undefined, true, 's2', tuesdayDate);
    assert.ok(afterTue);

    // Pada hari Rabu (pengguna istirahat, tidak ada sesi latihan yang diselesaikan):
    // Streak dihitung relatif terhadap Rabu: berhenti bertambah (tetap 2 hari yang dicapai kemarin)
    const streakOnWed = calculateStreak(afterTue.completedWorkouts, wednesdayDate);
    assert.strictEqual(streakOnWed, 2, 'Streak pada hari istirahat berhenti bertambah (tetap 2, tidak naik ke 3)');

    // Pada hari Kamis (setelah 1 hari penuh terlewat tanpa latihan):
    const streakOnThu = calculateStreak(afterTue.completedWorkouts, thursdayDate);
    assert.strictEqual(streakOnThu, 0, 'Streak terputus menjadi 0 setelah melewati satu hari penuh tanpa sesi latihan');

    // Kritis: Progres program TIDAK PERNAH reset ke Day 1! Tetap di Day 3!
    const nextDayOnWed = getNextProgramDay(testProgram, afterTue.completedWorkouts);
    assert.strictEqual(nextDayOnWed, 3, 'Progres program tetap berada di Day 3 saat beristirahat');

    const nextDayOnThu = getNextProgramDay(testProgram, afterTue.completedWorkouts);
    assert.strictEqual(nextDayOnThu, 3, 'Progres program tetap di Day 3 meski streak terputus, tidak reset ke Day 1');

    const progress = getProgramProgress(testProgram, afterTue.completedWorkouts);
    assert.strictEqual(progress.completedCount, 2, 'Tetap 2 hari selesai');
    assert.strictEqual(progress.currentDayNumber, 3, 'Sesi berikutnya tetap Day 3');
  });

  it('Skenario D: Pengguna me-refresh halaman berulang kali -> streak dan progres tidak berubah', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19';
    StorageService.completeWorkoutDay(testProgram.id, 1, ['ex-1'], 30, undefined, undefined, true, 's1', mondayDate);

    // Ambil data pertama kali
    const initialUser = StorageService.getCurrentUser();
    const initialStreak = initialUser?.streakDays;
    const initialNextDay = getNextProgramDay(testProgram, initialUser?.completedWorkouts);

    // Simulasikan 5x refresh / reload dari storage
    for (let i = 1; i <= 5; i++) {
      const refreshedUser = StorageService.getCurrentUser();
      assert.strictEqual(
        refreshedUser?.streakDays,
        initialStreak,
        `Refresh ke-${i} tidak boleh mengubah streakDays`
      );
      const nextDay = getNextProgramDay(testProgram, refreshedUser?.completedWorkouts);
      assert.strictEqual(
        nextDay,
        initialNextDay,
        `Refresh ke-${i} tidak boleh mengubah hari program berikutnya`
      );
    }
  });

  it('Skenario E: Pengguna mengulangi Day 1 -> riwayat tercatat, streak tidak bertambah ganda, urutan program tidak lompat', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19';

    // Sesi 1: Day 1 selesai
    const afterFirst = StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      30,
      'Sesi pertama',
      undefined,
      true,
      'sess-primary',
      mondayDate
    );
    assert.ok(afterFirst);
    assert.strictEqual(afterFirst.streakDays, 1);
    assert.strictEqual(getNextProgramDay(testProgram, afterFirst.completedWorkouts), 2);

    // Sesi 2: Pengguna mengulangi Day 1 pada hari yang sama (misal di sore hari)
    const afterRepeat = StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      25,
      'Pengulangan sesi Day 1',
      undefined,
      true,
      'sess-repeat-afternoon',
      mondayDate
    );
    assert.ok(afterRepeat);

    // 1. Riwayat tercatat (ada 2 record tersimpan)
    const records = Object.values(afterRepeat.completedWorkouts);
    assert.strictEqual(records.length, 2, 'Kedua sesi latihan harus tetap tercatat di riwayat');

    // 2. Streak TIDAK bertambah ganda secara keliru pada tanggal yang sama
    assert.strictEqual(afterRepeat.streakDays, 1, 'Mengulang latihan pada hari yang sama tidak boleh menambah streak menjadi 2');

    // 3. Urutan program tidak lompat atau rusak
    const nextDay = getNextProgramDay(testProgram, afterRepeat.completedWorkouts);
    assert.strictEqual(nextDay, 2, 'Setelah mengulang Day 1, hari berikutnya tetap Day 2 (tidak melompat ke Day 3)');

    const progress = getProgramProgress(testProgram, afterRepeat.completedWorkouts);
    assert.strictEqual(progress.completedCount, 1, 'Hanya 1 hari program unik yang selesai, bukan 2');
    assert.strictEqual(progress.currentDayNumber, 2, 'Hari berikutnya tetap Day 2');
  });

  it('Skenario F: Penyimpanan gagal disimulasikan -> streak dan progres tidak bertambah', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    const mondayDate = '2026-10-19';

    // Aktifkan simulasi kegagalan penyimpanan (misal disk penuh / error IO)
    StorageService.simulateSaveFailure(true);

    const result = StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      30,
      'Sesi yang gagal disimpan',
      undefined,
      true,
      'fail-sess',
      mondayDate
    );

    // Harus mengembalikan null untuk menandakan kegagalan
    assert.strictEqual(result, null, 'completeWorkoutDay harus mengembalikan null saat penyimpanan gagal');

    // Matikan simulasi kegagalan untuk membaca status di storage
    StorageService.simulateSaveFailure(false);
    const persistedUser = StorageService.getCurrentUser();

    // Streak dan progres di storage tidak boleh berubah
    assert.strictEqual(persistedUser?.streakDays, 0, 'Streak tidak boleh bertambah saat penyimpanan gagal');
    assert.strictEqual(
      Object.keys(persistedUser?.completedWorkouts || {}).length,
      0,
      'Tidak ada sesi tersimpan saat penyimpanan gagal'
    );
    assert.strictEqual(
      getNextProgramDay(testProgram, persistedUser?.completedWorkouts),
      1,
      'Program progres tetap di Day 1'
    );
  });

  it('Program dengan hari istirahat terjadwal: hari istirahat tidak dianggap sebagai sesi latihan selesai', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    // Day 4 pada testProgram adalah isRestDay: true
    const isRestDone = isDayCompletedInProgram(testProgram.id, 4, user.completedWorkouts);
    assert.strictEqual(isRestDone, false, 'Hari istirahat tidak boleh dianggap sebagai latihan selesai');

    const progress = getProgramProgress(testProgram, user.completedWorkouts);
    assert.strictEqual(progress.totalWorkoutDays, 3, 'Total hari latihan adalah 3 (mengabaikan 1 hari istirahat)');
  });

  it('Bug Fix Verifikasi: Day 1 Assessment menyelesaikan Day 1 dan langsung membuka Day 2 pada program aktif (mencegah streak bertambah tapi program stuck di Day 1)', () => {
    const user = createCleanTestUser();
    user.activeProgramId = 'beginner_foundation';
    user.assessment = {
      goal: 'general_wellness',
      level: 'beginner',
      equipment: 'bodyweight_only',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      isCompleted: true,
    };
    StorageService.saveCurrentUser(user);

    // Selesaikan Day 1 Fitness Assessment
    const assessmentSession = {
      id: 'assess_test_sync',
      date: '2026-10-19',
      entryType: 'guided_test' as const,
      tests: [
        {
          id: 'push_up',
          name: 'Push-up',
          category: 'upper_body' as const,
          reps: 18,
          status: 'completed' as const,
          measuredDate: '2026-10-19',
        },
        {
          id: 'plank',
          name: 'Plank',
          category: 'core' as const,
          durationSeconds: 40,
          status: 'completed' as const,
          measuredDate: '2026-10-19',
        },
      ],
    };

    const outcome = StorageService.validateAndCompleteAssessment(assessmentSession);
    assert.ok(outcome.success, 'Asesmen Day 1 harus sukses tervalidasi');
    assert.ok(outcome.user);

    // Verifikasi Day 1 selesai pada program aktif baru
    const activeProgId = outcome.user.activeProgramId || testProgram.id;
    const isDay1Done = StorageService.isDayCompletedInProgram(activeProgId, 1, outcome.user.completedWorkouts);
    assert.strictEqual(isDay1Done, true, 'Day 1 harus ditandai selesai pada program aktif baru');

    // Verifikasi hari berikutnya BUKAN Day 1 (harus Day 2 atau Day 3 jika Day 2 rest)
    const activeProg = testProgram;
    const nextDay = StorageService.getNextProgramDay(activeProg, outcome.user.completedWorkouts);
    assert.strictEqual(nextDay, 2, 'Program TIDAK boleh stuck di Day 1 setelah asesmen Day 1 selesai');

    // Verifikasi streak bernilai 1
    assert.strictEqual(outcome.user.streakDays, 1, 'Streak Day 1 asesmen adalah 1');
  });

  it('Bug Fix Verifikasi: Program dengan Day 2 hari istirahat langsung mengarahkan getNextProgramDay ke sesi latihan berikutnya (Day 3), bukan terjebak di hari istirahat', () => {
    // Buat program dengan Day 2 sebagai hari istirahat
    const programWithRestDay2 = {
      ...testProgram,
      id: 'split_with_rest_day_2',
      schedule: [
        { dayNumber: 1, title: 'Hari 1', focus: 'Upper', isRestDay: false, warmupMinutes: 5, cooldownMinutes: 5, exercises: [{ id: 'ex-1' } as any] },
        { dayNumber: 2, title: 'Hari 2 Rest', focus: 'Rest', isRestDay: true, warmupMinutes: 0, cooldownMinutes: 0, exercises: [] },
        { dayNumber: 3, title: 'Hari 3', focus: 'Lower', isRestDay: false, warmupMinutes: 5, cooldownMinutes: 5, exercises: [{ id: 'ex-2' } as any] },
      ],
    };

    const user = createCleanTestUser();
    user.activeProgramId = programWithRestDay2.id;
    StorageService.saveCurrentUser(user);

    // Selesaikan Day 1
    const afterDay1 = StorageService.completeWorkoutDay(
      programWithRestDay2.id,
      1,
      ['ex-1'],
      30,
      undefined,
      undefined,
      true,
      's1',
      '2026-10-19'
    );
    assert.ok(afterDay1);

    // getNextProgramDay harus mengembalikan Day 3 (karena Day 2 adalah hari istirahat, bukan sesi latihan)
    const nextDay = StorageService.getNextProgramDay(programWithRestDay2, afterDay1.completedWorkouts);
    assert.strictEqual(
      nextDay,
      3,
      'getNextProgramDay harus langsung melompati hari istirahat ke sesi latihan berikutnya (Day 3)'
    );

    const progress = StorageService.getProgramProgress(programWithRestDay2, afterDay1.completedWorkouts);
    assert.strictEqual(progress.completedCount, 1, 'Hanya Day 1 yang dihitung selesai');
    assert.strictEqual(progress.totalWorkoutDays, 2, 'Total hari latihan adalah 2 (mengabaikan Day 2 rest)');
  });

  it('Bug Fix Verifikasi: Pengguna mengulang Day 1 pada hari Selasa setelah Day 1 Senin -> Streak 2, Day 1 selesai, Day 2 tetap sesi berikutnya (tidak stuck di Day 1)', () => {
    const user = createCleanTestUser();
    StorageService.saveCurrentUser(user);

    // Senin: Selesaikan Day 1
    StorageService.completeWorkoutDay(testProgram.id, 1, ['ex-1'], 30, undefined, undefined, true, 's1', '2026-10-19');

    // Selasa: Pengguna sengaja/tidak sengaja mengulang Day 1
    const afterTueRepeat = StorageService.completeWorkoutDay(
      testProgram.id,
      1,
      ['ex-1'],
      25,
      'Ulang Day 1',
      undefined,
      true,
      's1-repeat',
      '2026-10-20'
    );
    assert.ok(afterTueRepeat);

    // Streak sekarang adalah 2 (Senin + Selasa latihan berturut-turut)
    assert.strictEqual(afterTueRepeat.streakDays, 2, 'Streak bertambah menjadi 2 karena ada aktivitas di 2 tanggal berturut');

    // Progres program: Day 1 tetap selesai, dan sesi berikutnya yang harus diselesaikan adalah Day 2!
    assert.strictEqual(isDayCompletedInProgram(testProgram.id, 1, afterTueRepeat.completedWorkouts), true, 'Day 1 tetap selesai');
    assert.strictEqual(
      getNextProgramDay(testProgram, afterTueRepeat.completedWorkouts),
      2,
      'Sesi berikutnya tetap Day 2, tidak kembali atau terjebak di Day 1'
    );
  });
});
