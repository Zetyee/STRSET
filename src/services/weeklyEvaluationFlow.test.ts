import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  StorageService,
  isWeekFullyCompleted,
  hasValidatedDay1Assessment,
  isDayCompletedInCycleRange,
  getScheduledProgramDayForDate,
  resolveEffectiveEvaluationWeek,
  resolveWeeklyEvaluationLifecycle,
  getLocalDateString,
} from './storageService';
import { adaptProgramToUser } from './programEngine';
import { mergeUserProfiles } from './firebase';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile, WorkoutProgram } from '../types';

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

describe('STARTSET — Pengujian Wajib Fitur Evaluasi Mingguan Latihan', () => {
  const sampleProgram: WorkoutProgram = WORKOUT_PROGRAMS[0]; // beginner_foundation (3 workout days: Day 1, 3, 5; Rest: 2, 4, 6, 7)

  beforeEach(() => {
    localStorage.clear();
  });

  const createBaseUser = (overrides?: Partial<UserProfile>): UserProfile => {
    const today = getLocalDateString();
    const nowMs = Date.now();
    return {
      id: 'test_user_eval_1',
      name: 'Athletic Member',
      email: 'member@startset.app',
      createdAt: new Date().toISOString(),
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      premiumStartedAt: new Date(nowMs - 1000).toISOString(),
      premiumExpiresAt: new Date(nowMs + 30 * 24 * 60 * 60 * 1000).toISOString(),
      activeProgramId: sampleProgram.id,
      hasCompletedAssessment: true,
      currentProgramWeek: 1,
      completedWorkouts: {},
      waterIntakeTodayMl: 1500,
      lastWaterDate: today,
      streakDays: 0,
      lastActiveDate: today,
      assessment: {
        goal: 'general_wellness',
        level: 'beginner',
        equipment: 'bodyweight_only',
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        physicalLimitation: 'none',
      },
      ...overrides,
    };
  };

  it('1. Pengguna baru membuka Day 7: status evaluasi terdeteksi belum lengkap dan kotak dapat ditampilkan', () => {
    const newUser = createBaseUser();
    StorageService.saveCurrentUser(newUser);

    const weekNum = StorageService.getCurrentProgramWeek(newUser);
    assert.strictEqual(weekNum, 1, 'Minggu awal pengguna baru harus Minggu 1');

    const status = isWeekFullyCompleted(sampleProgram, newUser.completedWorkouts, 1, false);
    assert.strictEqual(status.isComplete, false, 'Minggu belum boleh dianggap selesai untuk pengguna baru');
    assert.strictEqual(status.completedCount, 0, 'Belum ada sesi wajib yang selesai');
    assert.deepStrictEqual(status.requiredDays, [1, 3, 5], 'Sesi wajib program 3 hari adalah Hari 1, 3, dan 5');
    assert.deepStrictEqual(status.missingDays, [1, 3, 5], 'Hari 1, 3, dan 5 harus tercatat sebagai sesi yang kurang');

    const existingEval = StorageService.getWeeklyEvaluation(sampleProgram.id, 1, newUser);
    assert.strictEqual(existingEval, undefined, 'Belum ada evaluasi tersimpan untuk pengguna baru');
  });

  it('2. Pengguna memilih 4 api sebelum menyelesaikan semua sesi: rating dapat dipilih & disimpan sementara, namun pengiriman ditolak dengan pesan yang diminta', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Pengguna memilih 4 api
    const updatedWithDraft = StorageService.saveDraftWeeklyRating(4, user);
    assert.strictEqual(updatedWithDraft?.draftWeeklyRating, 4, 'Rating draft 4 api harus tersimpan');

    // Pengguna mencoba menekan tombol Kirim Evaluasi sebelum seluruh sesi selesai
    const result = StorageService.submitWeeklyEvaluation(4);
    assert.strictEqual(result.success, false, 'Pengiriman evaluasi harus ditolak');
    assert.strictEqual(
      result.message,
      'Selesaikan program latihan minggu ini terlebih dahulu.',
      'Pesan penolakan harus tepat sesuai instruksi'
    );

    // Pastikan evaluasi final tidak ditandai sebagai terkirim
    const reloadedUser = StorageService.getCurrentUser();
    assert.strictEqual(reloadedUser?.weeklyEvaluations?.length || 0, 0, 'Tidak boleh ada evaluasi final yang tersimpan');
    assert.strictEqual(reloadedUser?.currentProgramWeek, 1, 'Minggu tidak boleh maju jika evaluasi belum valid');
  });

  it('3. Pengguna menyelesaikan sebagian sesi (Day 1 selesai, Day 3 & 5 belum): evaluasi tetap terkunci', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Day 1 selesai
    StorageService.completeWorkoutDay(
      sampleProgram.id,
      1,
      ['ex-1-1', 'ex-1-2'],
      30,
      'Sesi Day 1 selesai'
    );

    const midUser = StorageService.getCurrentUser();
    const status = isWeekFullyCompleted(sampleProgram, midUser?.completedWorkouts, 1);
    assert.strictEqual(status.isComplete, false, 'Evaluasi harus tetap terkunci saat baru sebagian sesi selesai');
    assert.strictEqual(status.completedCount, 1, 'Baru 1 sesi yang selesai');
    assert.deepStrictEqual(status.missingDays, [3, 5], 'Hari 3 dan 5 masih harus diselesaikan');

    // Coba kirim
    const submitResult = StorageService.submitWeeklyEvaluation(3);
    assert.strictEqual(submitResult.success, false, 'Pengiriman harus tetap ditolak');
    assert.strictEqual(submitResult.message, 'Selesaikan program latihan minggu ini terlebih dahulu.');
  });

  it('4. Pengguna menyelesaikan seluruh sesi wajib minggu itu: evaluasi dapat dikirim', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Selesaikan Day 1, Day 3, dan Day 5 (seluruh sesi non-rest program 3 hari)
    StorageService.completeWorkoutDay(sampleProgram.id, 1, ['ex-1-1'], 30);
    StorageService.completeWorkoutDay(sampleProgram.id, 3, ['ex-3-1'], 35);
    StorageService.completeWorkoutDay(sampleProgram.id, 5, ['ex-5-1'], 35);

    const completedUser = StorageService.getCurrentUser();
    const status = isWeekFullyCompleted(sampleProgram, completedUser?.completedWorkouts, 1);
    assert.strictEqual(status.isComplete, true, 'Seluruh sesi wajib minggu 1 harus terdeteksi selesai');
    assert.strictEqual(status.missingDays.length, 0, 'Tidak boleh ada sesi yang kurang');

    // Kirim evaluasi 3 api (Pas)
    const result = StorageService.submitWeeklyEvaluation(3, 'Intensitas terasa sangat pas');
    assert.strictEqual(result.success, true, 'Pengiriman evaluasi harus berhasil');
    assert.strictEqual(result.message, 'Evaluasi mingguan berhasil dikirim.');
    assert.ok(result.evaluation, 'Objek evaluasi harus dihasilkan');
    assert.strictEqual(result.evaluation?.difficultyRating, 3);
    assert.strictEqual(result.evaluation?.weekNumber, 1);
  });

  it('5. Setelah pengiriman berhasil: status evaluasi berubah, rating tersimpan, dan pencegahan pengiriman ganda aktif', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Lengkapi sesi minggu 1
    StorageService.completeWorkoutDay(sampleProgram.id, 1, ['ex-1-1'], 30);
    StorageService.completeWorkoutDay(sampleProgram.id, 3, ['ex-3-1'], 35);
    StorageService.completeWorkoutDay(sampleProgram.id, 5, ['ex-5-1'], 35);

    // Kirim evaluasi rating 4
    const submitRes = StorageService.submitWeeklyEvaluation(4);
    assert.strictEqual(submitRes.success, true);

    const savedUser = StorageService.getCurrentUser();
    assert.ok(savedUser?.latestWeeklyEvaluation, 'latestWeeklyEvaluation harus ada');
    assert.strictEqual(savedUser.latestWeeklyEvaluation.difficultyRating, 4);
    assert.strictEqual(savedUser.latestWeeklyEvaluation.status, 'submitted');
    assert.strictEqual(savedUser.weeklyEvaluations?.length, 1);
    assert.strictEqual(savedUser.draftWeeklyRating, undefined, 'Draft rating harus dibersihkan setelah kirim');

    // Cegah pengiriman ganda untuk minggu yang sama:
    const secondSubmit = StorageService.submitWeeklyEvaluation(4);
    assert.strictEqual(
      secondSubmit.success,
      false,
      'Pengiriman kedua untuk minggu yang belum diselesaikan (Minggu 2) atau duplikat harus ditolak'
    );

    // Pastikan riwayat completedWorkouts tidak terhapus
    assert.strictEqual(
      Object.keys(savedUser.completedWorkouts).length >= 3,
      true,
      'Riwayat latihan yang sudah selesai tidak boleh terhapus'
    );
  });

  it('6. Setelah halaman di-refresh / data dimuat ulang: status dan rating tetap konsisten', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Lengkapi sesi dan kirim evaluasi
    StorageService.completeWorkoutDay(sampleProgram.id, 1, ['ex-1-1'], 30);
    StorageService.completeWorkoutDay(sampleProgram.id, 3, ['ex-3-1'], 35);
    StorageService.completeWorkoutDay(sampleProgram.id, 5, ['ex-5-1'], 35);
    StorageService.submitWeeklyEvaluation(2);

    // Simulasi reload halaman dengan mengambil langsung dari storage
    const reloaded = StorageService.getCurrentUser();
    assert.ok(reloaded, 'User harus terbaca dari storage');
    assert.strictEqual(reloaded.currentProgramWeek, 2, 'Program week tetap konsisten pada Minggu 2');

    const evalWeek1 = StorageService.getWeeklyEvaluation(sampleProgram.id, 1, reloaded);
    assert.ok(evalWeek1, 'Evaluasi Minggu 1 harus tetap ada');
    assert.strictEqual(evalWeek1.difficultyRating, 2, 'Rating Minggu 1 tetap 2 api');
    assert.strictEqual(evalWeek1.status, 'submitted');
  });

  it('7. Program minggu berikutnya menggunakan rating minggu sebelumnya sebagai salah satu input adaptasi', () => {
    // Skenario 7A: Rating 1 (Sangat Mudah) -> beban/repetisi ditingkatkan
    const userEasy = createBaseUser({
      currentProgramWeek: 2,
      weeklyEvaluations: [
        {
          id: 'eval_w1_easy',
          programId: sampleProgram.id,
          weekNumber: 1,
          difficultyRating: 1,
          submittedAt: new Date().toISOString(),
          completedWorkoutsCount: 3,
          totalRequiredSessions: 3,
          status: 'submitted',
        },
      ],
      latestWeeklyEvaluation: {
        id: 'eval_w1_easy',
        programId: sampleProgram.id,
        weekNumber: 1,
        difficultyRating: 1,
        submittedAt: new Date().toISOString(),
        completedWorkoutsCount: 3,
        totalRequiredSessions: 3,
        status: 'submitted',
      },
    });

    const adaptedEasy = adaptProgramToUser(sampleProgram, userEasy);
    assert.ok(adaptedEasy.insights.weeklyEvaluationAdaptation, 'Insight evaluasi mingguan harus ada');
    assert.strictEqual(adaptedEasy.insights.weeklyEvaluationAdaptation.rating, 1);
    assert.ok(
      adaptedEasy.insights.progressiveOverloadNotes?.some((n) => n.includes('Rating 1/5') || n.includes('Sangat Mudah')),
      'Catatan progressive overload harus mencantumkan adaptasi rating 1'
    );

    // Skenario 7B: Rating 5 (Sangat Berat) -> deload pemulihan aktif terukur (-set / beban terkalibrasi / +waktu istirahat)
    const userHard = createBaseUser({
      currentProgramWeek: 2,
      weeklyEvaluations: [
        {
          id: 'eval_w1_hard',
          programId: sampleProgram.id,
          weekNumber: 1,
          difficultyRating: 5,
          submittedAt: new Date().toISOString(),
          completedWorkoutsCount: 3,
          totalRequiredSessions: 3,
          status: 'submitted',
        },
      ],
      latestWeeklyEvaluation: {
        id: 'eval_w1_hard',
        programId: sampleProgram.id,
        weekNumber: 1,
        difficultyRating: 5,
        submittedAt: new Date().toISOString(),
        completedWorkoutsCount: 3,
        totalRequiredSessions: 3,
        status: 'submitted',
      },
    });

    const adaptedHard = adaptProgramToUser(sampleProgram, userHard);
    assert.ok(adaptedHard.insights.weeklyEvaluationAdaptation, 'Insight evaluasi mingguan harus ada');
    assert.strictEqual(adaptedHard.insights.weeklyEvaluationAdaptation.rating, 5);
    assert.ok(
      adaptedHard.insights.progressiveOverloadNotes?.some((n) => n.includes('Rating 5/5') || n.includes('Deload')),
      'Catatan progressive overload harus mencantumkan Deload Aktif Terukur'
    );

    // Periksa bahwa restSeconds ditingkatkan untuk pemulihan pada rating 5
    const baseEx = sampleProgram.schedule[0].exercises[0];
    const adaptedEx = adaptedHard.adaptedProgram.schedule[0].exercises[0];
    assert.ok(
      adaptedEx.restSeconds >= (baseEx.restSeconds || 60),
      'Waktu istirahat harus diperpanjang pada program hasil evaluasi rating 5'
    );

    // Skenario 7C: Rating 4 (Berat) -> stabilisasi beban dan penambahan istirahat
    const userRating4 = createBaseUser({
      currentProgramWeek: 2,
      weeklyEvaluations: [
        {
          id: 'eval_w1_r4',
          programId: sampleProgram.id,
          weekNumber: 1,
          difficultyRating: 4,
          submittedAt: new Date().toISOString(),
          completedWorkoutsCount: 3,
          totalRequiredSessions: 3,
          status: 'submitted',
        },
      ],
    });
    const adaptedR4 = adaptProgramToUser(sampleProgram, userRating4);
    assert.strictEqual(adaptedR4.insights.weeklyEvaluationAdaptation?.rating, 4);

    // Skenario 7D: Rating 3 (Pas) -> progressive overload stabil
    const userRating3 = createBaseUser({
      currentProgramWeek: 2,
      weeklyEvaluations: [
        {
          id: 'eval_w1_r3',
          programId: sampleProgram.id,
          weekNumber: 1,
          difficultyRating: 3,
          submittedAt: new Date().toISOString(),
          completedWorkoutsCount: 3,
          totalRequiredSessions: 3,
          status: 'submitted',
        },
      ],
    });
    const adaptedR3 = adaptProgramToUser(sampleProgram, userRating3);
    assert.strictEqual(adaptedR3.insights.weeklyEvaluationAdaptation?.rating, 3);
  });

  it('8. Evaluasi minggu berikutnya dapat diisi dan dikirim secara independen tanpa menghilangkan riwayat lama', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Selesaikan Minggu 1
    StorageService.completeWorkoutDay(sampleProgram.id, 1, ['ex-1-1'], 30);
    StorageService.completeWorkoutDay(sampleProgram.id, 3, ['ex-3-1'], 35);
    StorageService.completeWorkoutDay(sampleProgram.id, 5, ['ex-5-1'], 35);
    StorageService.submitWeeklyEvaluation(4);

    const userWeek2 = StorageService.getCurrentUser();
    assert.strictEqual(userWeek2?.currentProgramWeek, 2, 'Pengguna telah berada di Minggu 2');

    // Minggu 2 belum diselesaikan, pengiriman evaluasi Minggu 2 harus ditolak
    const failSubmitW2 = StorageService.submitWeeklyEvaluation(2);
    assert.strictEqual(failSubmitW2.success, false, 'Evaluasi Minggu 2 belum boleh dikirim');

    // Selesaikan sesi-sesi Minggu 2
    StorageService.completeWorkoutDay(sampleProgram.id, 1, ['ex-1-1'], 30);
    StorageService.completeWorkoutDay(sampleProgram.id, 3, ['ex-3-1'], 35);
    StorageService.completeWorkoutDay(sampleProgram.id, 5, ['ex-5-1'], 35);

    // Sekarang kirim evaluasi Minggu 2 dengan rating 3 api
    const submitW2 = StorageService.submitWeeklyEvaluation(3);
    assert.strictEqual(submitW2.success, true, 'Evaluasi Minggu 2 berhasil dikirim');

    const finalUser = StorageService.getCurrentUser();
    assert.strictEqual(finalUser?.currentProgramWeek, 3, 'Pengguna telah maju ke Minggu 3');
    assert.strictEqual(finalUser?.weeklyEvaluations?.length, 2, 'Kedua evaluasi minggu 1 dan 2 harus tersimpan');

    const eval1 = StorageService.getWeeklyEvaluation(sampleProgram.id, 1, finalUser);
    const eval2 = StorageService.getWeeklyEvaluation(sampleProgram.id, 2, finalUser);
    assert.strictEqual(eval1?.difficultyRating, 4, 'Rating minggu 1 tetap 4');
    assert.strictEqual(eval2?.difficultyRating, 3, 'Rating minggu 2 independen bernilai 3');
  });

  it('9. Pengguna dengan jadwal 2, 3, 4, atau 5 hari per minggu tidak diwajibkan menyelesaikan sesi yang memang tidak dijadwalkan', () => {
    // Uji program 4 hari: Metabolic Fat Burn
    const prog4 = WORKOUT_PROGRAMS.find((p) => p.id === 'metabolic_fat_burn') || WORKOUT_PROGRAMS[1];
    const requiredDaysProg4 = prog4.schedule.filter((d) => !d.isRestDay).map((d) => d.dayNumber);

    const status4 = isWeekFullyCompleted(prog4, {}, 1);
    assert.strictEqual(
      status4.totalRequired,
      requiredDaysProg4.length,
      `Program 4 hari hanya mewajibkan ${requiredDaysProg4.length} hari latihan`
    );

    // Hari istirahat tidak boleh masuk daftar requiredDays
    const restDaysProg4 = prog4.schedule.filter((d) => d.isRestDay).map((d) => d.dayNumber);
    for (const rDay of restDaysProg4) {
      assert.strictEqual(status4.requiredDays.includes(rDay), false, `Hari istirahat ${rDay} tidak boleh diwajibkan`);
    }

    // Uji program 3 hari: beginner_foundation
    const prog3 = WORKOUT_PROGRAMS[0];
    const status3 = isWeekFullyCompleted(prog3, {}, 1);
    assert.strictEqual(status3.totalRequired, 3, 'Program 3 hari hanya membutuhkan 3 sesi');
    assert.deepStrictEqual(status3.requiredDays, [1, 3, 5]);
    assert.strictEqual(status3.requiredDays.includes(7), false, 'Day 7 adalah Rest Day dan tidak diwajibkan');
  });

  it('10. Tidak ada sesi yang dihitung selesai hanya karena pengguna membuka halaman, memilih rating, atau menekan tombol tanpa benar-benar menyelesaikan latihan', () => {
    const user = createBaseUser();
    StorageService.saveCurrentUser(user);

    // Pengguna membuka evaluasi Day 7 dan memilih rating 5
    StorageService.saveDraftWeeklyRating(5, user);

    // Pengguna menekan tombol kirim
    StorageService.submitWeeklyEvaluation(5);

    const checkUser = StorageService.getCurrentUser();
    assert.strictEqual(
      Object.keys(checkUser?.completedWorkouts || {}).length,
      0,
      'completedWorkouts harus tetap kosong, tidak ada sesi yang otomatis selesai'
    );
    assert.strictEqual(checkUser?.streakDays, 0, 'Streak tidak boleh bertambah');
    assert.strictEqual(checkUser?.currentProgramWeek, 1, 'Minggu tidak boleh maju');
  });

  it('Skenario A (Bug Fix Minggu 1 & Minggu 2+): Day 1 Assessment yang sudah selesai tidak dihitung sebagai workout dan tidak diminta ulang di Minggu 2+', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const today = getLocalDateString();

    const user = createBaseUser({
      activeProgramId: pplProgram.id,
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 5,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        isCompleted: true,
        completedAt: new Date().toISOString(),
      },
    });
    StorageService.saveCurrentUser(user);

    // Selesaikan Day 1 Fitness Assessment secara sah & tervalidasi
    const assessmentOutcome = StorageService.validateAndCompleteAssessment({
      id: 'assess_ppl_valid_1',
      date: today,
      entryType: 'guided_test',
      tests: [
        { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 22, status: 'completed', measuredDate: today },
        { id: 'plank', name: 'Plank', category: 'core', durationSeconds: 45, status: 'completed', measuredDate: today },
        { id: 'bodyweight_squat', name: 'Squat', category: 'lower_body', reps: 30, status: 'completed', measuredDate: today },
      ],
    });
    assert.strictEqual(assessmentOutcome.success, true);

    const afterAssess = StorageService.getCurrentUser()!;
    afterAssess.activeProgramId = pplProgram.id;
    StorageService.saveCurrentUser(afterAssess);
    assert.strictEqual(hasValidatedDay1Assessment(afterAssess), true, 'Assessment Day 1 tervalidasi');

    // Minggu 1 sebelum workout reguler: assessment tidak boleh mengisi progres workout
    const w1Before = isWeekFullyCompleted(
      pplProgram,
      afterAssess.completedWorkouts,
      1,
      hasValidatedDay1Assessment(afterAssess)
    );
    assert.deepStrictEqual(w1Before.requiredDays, [2, 3, 5, 6], 'Hanya sesi workout reguler yang diwajibkan');
    assert.strictEqual(w1Before.totalRequired, 4);
    assert.strictEqual(w1Before.completedCount, 0, 'Assessment Day 1 tidak boleh dihitung sebagai workout');
    assert.strictEqual(w1Before.percent, 0, 'Progres workout tetap 0% sebelum workout reguler dimulai');
    assert.strictEqual(w1Before.missingDays.includes(1), false, 'Day 1 tidak boleh ada di missingDays');

    // Selesaikan seluruh sesi reguler Minggu 1 (Hari 2, 3, 5, 6) tanpa mengulang Day 1
    StorageService.completeWorkoutDay(pplProgram.id, 2, ['ppl-2-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 3, ['ppl-3-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 5, ['ppl-5-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 6, ['ppl-6-1'], 45);

    const w1Submit = StorageService.submitWeeklyEvaluation(3);
    assert.strictEqual(w1Submit.success, true, 'Evaluasi Minggu 1 terbuka dan berhasil dikirim');
    assert.strictEqual(w1Submit.evaluation?.completedWorkoutsCount, 4);
    assert.strictEqual(w1Submit.evaluation?.totalRequiredSessions, 4);

    // Sekarang berada di Minggu 2: Initial Assessment TIDAK diulang!
    // Day 1 di Minggu 2 adalah Push Day A (sesi wajib pertama pada split PPL -> [1, 2, 3, 5, 6])
    const w2User = StorageService.getCurrentUser()!;
    assert.strictEqual(w2User.currentProgramWeek, 2);

    const w2Before = isWeekFullyCompleted(
      pplProgram,
      w2User.completedWorkouts,
      2,
      hasValidatedDay1Assessment(w2User)
    );
    assert.strictEqual(w2Before.completedCount, 0, 'Assessment Minggu 1 tidak boleh mengisi progres Day 1 Minggu 2');
    assert.strictEqual(w2Before.totalRequired, 5, 'Minggu 2 mengikuti split PPL penuh (5 sesi: Hari 1, 2, 3, 5, 6)');
    assert.deepStrictEqual(w2Before.missingDays, [1, 2, 3, 5, 6]);

    // Selesaikan seluruh sesi split PPL Minggu 2 (Hari 1 Push A, Hari 2 Pull A, Hari 3 Legs, Hari 5 Push B, Hari 6 Pull B)
    StorageService.completeWorkoutDay(pplProgram.id, 1, ['ppl-1-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 2, ['ppl-2-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 3, ['ppl-3-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 5, ['ppl-5-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 6, ['ppl-6-1'], 45);

    const w2After = StorageService.getCurrentUser()!;
    const w2Status = isWeekFullyCompleted(
      pplProgram,
      w2After.completedWorkouts,
      2,
      hasValidatedDay1Assessment(w2After)
    );
    assert.strictEqual(w2Status.isComplete, true, 'Minggu 2 wajib terbaca selesai');
    assert.strictEqual(w2Status.completedCount, 5);
    assert.strictEqual(w2Status.percent, 100);
    assert.deepStrictEqual(w2Status.missingDays, []);

    const w2Submit = StorageService.submitWeeklyEvaluation(4);
    assert.strictEqual(w2Submit.success, true, 'Evaluasi Minggu 2 berhasil dikirim setelah sesi split lengkap');
    assert.strictEqual(w2Submit.updatedUser?.currentProgramWeek, 3);
  });

  it('Skenario B: Jika Day 1 Assessment belum selesai/valid (hanya draft atau shell kosong), Day 1 tetap dibutuhkan dan evaluasi tetap terkunci', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const user = createBaseUser({
      activeProgramId: pplProgram.id,
      currentProgramWeek: 2,
      onboardingAccessState: 'assessment_in_progress',
      draftAssessmentState: {
        entryType: 'guided_test',
        currentTestIndex: 0,
      },
      latestFitnessAssessment: {
        id: 'assess_empty_shell',
        date: getLocalDateString(),
        entryType: 'guided_test',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', status: 'skipped', measuredDate: getLocalDateString() },
        ],
      },
    });
    StorageService.saveCurrentUser(user);

    assert.strictEqual(
      hasValidatedDay1Assessment(user),
      false,
      'Draft / assessment tanpa tes terukur selesai tidak boleh dianggap selesai'
    );

    // Pengguna menyelesaikan hari latihan 2, 3, 5, 6 di Minggu 2 tanpa menyelesaikan Assessment Day 1
    StorageService.completeWorkoutDay(pplProgram.id, 2, ['ppl-2-1'], 40);
    StorageService.completeWorkoutDay(pplProgram.id, 3, ['ppl-3-1'], 40);
    StorageService.completeWorkoutDay(pplProgram.id, 5, ['ppl-5-1'], 40);
    StorageService.completeWorkoutDay(pplProgram.id, 6, ['ppl-6-1'], 40);

    const updated = StorageService.getCurrentUser()!;
    const status = isWeekFullyCompleted(
      pplProgram,
      updated.completedWorkouts,
      2,
      hasValidatedDay1Assessment(updated)
    );
    assert.strictEqual(status.isComplete, false, 'Evaluasi wajib tetap terkunci saat Day 1 Assessment belum selesai');
    assert.deepStrictEqual(status.missingDays, [1], 'Day 1 tetap tercatat belum terpenuhi');

    const evalRes = StorageService.submitWeeklyEvaluation(3);
    assert.strictEqual(evalRes.success, false);
    assert.strictEqual(evalRes.message, 'Selesaikan program latihan minggu ini terlebih dahulu.');
    assert.deepStrictEqual(evalRes.missingDays, [1]);
  });

  it('Skenario C: Di Minggu 1 Day 1 Assessment tidak masuk missingDays; di Minggu 2 Day 1 menjadi sesi split PPL sehingga missingDays mencerminkan sisa hari split', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const today = getLocalDateString();

    const user = createBaseUser({
      activeProgramId: pplProgram.id,
      currentProgramWeek: 1,
      initialBaselineAssessment: {
        id: 'assess_valid_c',
        date: today,
        entryType: 'manual_entry',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 15, status: 'completed', measuredDate: today },
        ],
      },
      latestFitnessAssessment: {
        id: 'assess_valid_c',
        date: today,
        entryType: 'manual_entry',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 15, status: 'completed', measuredDate: today },
        ],
      },
    });
    StorageService.saveCurrentUser(user);

    // Baru menyelesaikan Hari 2 dan Hari 3 di Minggu 1 (Day 1 adalah Assessment -> tidak ada di missingDays)
    StorageService.completeWorkoutDay(pplProgram.id, 2, ['ppl-2-1'], 40);
    StorageService.completeWorkoutDay(pplProgram.id, 3, ['ppl-3-1'], 40);

    const updatedW1 = StorageService.getCurrentUser()!;
    const statusW1 = isWeekFullyCompleted(
      pplProgram,
      updatedW1.completedWorkouts,
      1,
      hasValidatedDay1Assessment(updatedW1)
    );
    assert.strictEqual(statusW1.isComplete, false);
    assert.strictEqual(statusW1.completedCount, 2);
    assert.strictEqual(statusW1.totalRequired, 4);
    assert.deepStrictEqual(statusW1.missingDays, [5, 6], 'Di Minggu 1, hanya hari workout reguler yang kurang (Day 1 Assessment tidak muncul)');
    assert.strictEqual(statusW1.missingDays.includes(1), false);

    const evalRes = StorageService.submitWeeklyEvaluation(4);
    assert.strictEqual(evalRes.success, false);
    assert.strictEqual(evalRes.message, 'Selesaikan program latihan minggu ini terlebih dahulu.');
    assert.deepStrictEqual(evalRes.missingDays, [5, 6]);
  });

  it('Skenario D: Data pengguna lama (legacy assessment, riwayat workout tanpa weekNumber, evaluasi lama, dan log beban) tetap terjaga utuh', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const legacyAssess = {
      id: 'legacy_assess_1',
      date: '2026-10-01',
      entryType: 'guided_test' as const,
      tests: [
        { id: 'push_up', name: 'Push-up', category: 'upper_body' as const, reps: 20, status: 'completed' as const, measuredDate: '2026-10-01' },
      ],
    };
    const legacyWeek1Eval = {
      id: 'weval_legacy_w1',
      programId: pplProgram.id,
      weekNumber: 1,
      difficultyRating: 3 as const,
      submittedAt: '2026-10-07T10:00:00.000Z',
      completedWorkoutsCount: 5,
      totalRequiredSessions: 5,
      status: 'submitted' as const,
    };

    const legacyUser = createBaseUser({
      activeProgramId: pplProgram.id,
      currentProgramWeek: 2,
      streakDays: 4,
      latestFitnessAssessment: legacyAssess, // legacy user tanpa initialBaselineAssessment
      completedWorkouts: {
        // Legacy records tanpa field weekNumber (milik Minggu 1)
        '2026-10-01_day_1': {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['push_up'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment selesai.',
          completedDate: '2026-10-01',
        },
        '2026-10-02_day_2': {
          programId: pplProgram.id,
          dayNumber: 2,
          completedExercises: ['ppl-2-1'],
          durationMinutes: 45,
          completedDate: '2026-10-02',
        },
      },
      weeklyEvaluations: [legacyWeek1Eval],
      latestWeeklyEvaluation: legacyWeek1Eval,
      exercisePerformanceLogs: {
        dumbbell_bench_press: [
          {
            id: 'po_legacy_1',
            exerciseId: 'dumbbell_bench_press',
            exerciseName: 'Dumbbell Bench Press',
            date: '2026-10-02',
            weightKg: 18,
            repsCompleted: 10,
            setsCompleted: 3,
            formQuality: 'good',
          },
        ],
      },
    });
    StorageService.saveCurrentUser(legacyUser);

    const loaded = StorageService.getCurrentUser()!;
    assert.strictEqual(hasValidatedDay1Assessment(loaded), true, 'Assessment legacy harus tetap diakui valid');

    // Minggu 2 status harus mewajibkan 5 hari split PPL [1, 2, 3, 5, 6] dan tidak bocor dari Minggu 1
    const w2Status = isWeekFullyCompleted(
      pplProgram,
      loaded.completedWorkouts,
      2,
      hasValidatedDay1Assessment(loaded)
    );
    assert.deepStrictEqual(w2Status.missingDays, [1, 2, 3, 5, 6]);
    assert.strictEqual(w2Status.completedCount, 0, 'Workout Minggu 1 tanpa weekNumber tidak boleh bocor ke Minggu 2');

    // Selesaikan seluruh workout split Minggu 2 lalu submit
    StorageService.completeWorkoutDay(pplProgram.id, 1, ['ppl-1-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 2, ['ppl-2-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 3, ['ppl-3-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 5, ['ppl-5-1'], 45);
    StorageService.completeWorkoutDay(pplProgram.id, 6, ['ppl-6-1'], 45);

    const w2Submit = StorageService.submitWeeklyEvaluation(3);
    assert.strictEqual(w2Submit.success, true);

    const finalUser = StorageService.getCurrentUser()!;
    assert.strictEqual(finalUser.weeklyEvaluations?.length, 2, 'Evaluasi Minggu 1 lama tetap utuh bersama Minggu 2');
    assert.strictEqual(finalUser.weeklyEvaluations?.[0].totalRequiredSessions, 5, 'Data evaluasi Minggu 1 lama tidak berubah');
    assert.ok(finalUser.completedWorkouts['2026-10-01_day_1'], 'Riwayat workout lama tetap utuh');
    assert.ok(finalUser.completedWorkouts['2026-10-02_day_2'], 'Riwayat workout lama tetap utuh');
    assert.strictEqual(finalUser.exercisePerformanceLogs?.['dumbbell_bench_press']?.[0].weightKg, 18, 'Progressive overload lama tetap utuh');
    assert.ok(finalUser.streakDays >= 1, 'Streak tetap terjaga');
  });

  it('Bukti UI Minggu 2 (5 dari 5 Selesai): Saat Kartu Jadwal menandai Hari 1 (Push Day A), 2, 3, 5, 6 Selesai (termasuk tanpa tag weekNumber: 2 atau tanpa isi Nutrition Tracker), evaluator membaca 5/5 dan dapat mengirim evaluasi', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const programStartDate = '2026-11-10';
    const week2Today = '2026-11-23'; // Hari ke-14 (Minggu 2, Hari 7: 2026-11-17 .. 2026-11-23)

    const user = createBaseUser({
      activeProgramId: pplProgram.id,
      programStartDate,
      currentProgramWeek: 2,
      waterIntakeTodayMl: 0, // Tidak perlu mengisi hidrasi atau Nutrition Tracker
      mealLogs: undefined,
      hydrationLogs: undefined,
      initialBaselineAssessment: {
        id: 'assess_w2_sync',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 20, status: 'completed', measuredDate: programStartDate },
        ],
      },
      latestFitnessAssessment: {
        id: 'assess_w2_sync',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 20, status: 'completed', measuredDate: programStartDate },
        ],
      },
      completedWorkouts: {
        [`${programStartDate}_day_1`]: {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['push_up'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment selesai.',
          completedDate: programStartDate,
          sessionInstanceId: 'assess_w2_sync',
          weekNumber: 1,
          isAssessmentOnly: true,
        },
        // Minggu 2 Day 1 adalah Push Day A (bukan Assessment)
        '2026-11-17_day_1': {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['ppl-1-1'],
          durationMinutes: 45,
          completedDate: '2026-11-17',
        },
        // Simulasi sesi Minggu 2 (2026-11-18..2026-11-22) yang terbaca Kartu Jadwal,
        // namun record memiliki weekNumber: 1 atau tanpa weekNumber (sinkron berbasis siklus kalender)
        '2026-11-18_day_2': {
          programId: pplProgram.id,
          dayNumber: 2,
          completedExercises: ['ppl-2-1'],
          durationMinutes: 45,
          completedDate: '2026-11-18',
          weekNumber: 1,
        },
        '2026-11-19_day_3': {
          programId: pplProgram.id,
          dayNumber: 3,
          completedExercises: ['ppl-3-1'],
          durationMinutes: 45,
          completedDate: '2026-11-19',
        },
        '2026-11-21_day_5': {
          programId: pplProgram.id,
          dayNumber: 5,
          completedExercises: ['ppl-5-1'],
          durationMinutes: 45,
          completedDate: '2026-11-21',
          weekNumber: 1,
        },
        '2026-11-22_day_6': {
          programId: pplProgram.id,
          dayNumber: 6,
          completedExercises: ['ppl-6-1'],
          durationMinutes: 45,
          completedDate: '2026-11-22',
        },
      },
    });
    StorageService.saveCurrentUser(user);

    const scheduleToday = getScheduledProgramDayForDate(pplProgram, user, week2Today);
    assert.strictEqual(scheduleToday.cycleWeek, 2);

    // Pastikan Kartu Jadwal menandai Hari 1, 2, 3, 5, 6 sebagai Selesai
    for (const d of [1, 2, 3, 5, 6]) {
      assert.strictEqual(
        isDayCompletedInCycleRange(
          pplProgram.id,
          d,
          user.completedWorkouts,
          scheduleToday.cycleStartDateKey,
          scheduleToday.cycleEndDateKey,
          { excludeAssessmentOnly: true }
        ),
        true,
        `Kartu jadwal Hari ${d} harus terbaca Selesai`
      );
    }

    // Evaluator memakai sumber kebenaran siklus kalender yang sama
    const effective = resolveEffectiveEvaluationWeek(pplProgram, user, week2Today);
    assert.strictEqual(effective.weekNumber, 2);
    const evalStatus = isWeekFullyCompleted(
      pplProgram,
      user.completedWorkouts,
      effective.weekNumber,
      hasValidatedDay1Assessment(user),
      {
        cycleStartDate: effective.cycleStartDate,
        cycleEndDate: effective.cycleEndDate,
      }
    );
    assert.strictEqual(evalStatus.completedCount, 5, 'Status evaluator harus 5 dari 5 sesi latihan');
    assert.strictEqual(evalStatus.totalRequired, 5);
    assert.deepStrictEqual(evalStatus.missingDays, [], 'Daftar sesi belum selesai harus kosong');
    assert.strictEqual(evalStatus.isComplete, true);

    // Tombol Kirim Evaluasi benar-benar dapat mengirimkan evaluasi tanpa Nutrition Tracker
    const submitRes = StorageService.submitWeeklyEvaluation(4, undefined, week2Today);
    assert.strictEqual(submitRes.success, true, 'Evaluasi Minggu 2 harus berhasil dikirim');
    assert.strictEqual(submitRes.evaluation?.weekNumber, 2);
    assert.strictEqual(submitRes.evaluation?.completedWorkoutsCount, 5);
    assert.strictEqual(submitRes.updatedUser?.currentProgramWeek, 3);
    // Pastikan riwayat workout lama & baru tetap utuh
    assert.strictEqual(Object.keys(submitRes.updatedUser?.completedWorkouts || {}).length, 6);
  });

  it('Kondisi 4 dari 5 Selesai di Minggu 2: Jika satu workout reguler (Hari 6) benar-benar belum selesai, evaluator tetap terkunci dan hanya menampilkan Hari 6', () => {
    const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
    const programStartDate = '2026-11-10';
    const week2Today = '2026-11-23';

    const user = createBaseUser({
      activeProgramId: pplProgram.id,
      programStartDate,
      currentProgramWeek: 2,
      initialBaselineAssessment: {
        id: 'assess_w2_partial',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 20, status: 'completed', measuredDate: programStartDate },
        ],
      },
      latestFitnessAssessment: {
        id: 'assess_w2_partial',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          { id: 'push_up', name: 'Push-up', category: 'upper_body', reps: 20, status: 'completed', measuredDate: programStartDate },
        ],
      },
      completedWorkouts: {
        '2026-11-17_day_1': {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['ppl-1-1'],
          durationMinutes: 45,
          completedDate: '2026-11-17',
          weekNumber: 2,
        },
        '2026-11-18_day_2': {
          programId: pplProgram.id,
          dayNumber: 2,
          completedExercises: ['ppl-2-1'],
          durationMinutes: 45,
          completedDate: '2026-11-18',
          weekNumber: 2,
        },
        '2026-11-19_day_3': {
          programId: pplProgram.id,
          dayNumber: 3,
          completedExercises: ['ppl-3-1'],
          durationMinutes: 45,
          completedDate: '2026-11-19',
          weekNumber: 2,
        },
        '2026-11-21_day_5': {
          programId: pplProgram.id,
          dayNumber: 5,
          completedExercises: ['ppl-5-1'],
          durationMinutes: 45,
          completedDate: '2026-11-21',
          weekNumber: 2,
        },
      },
    });
    StorageService.saveCurrentUser(user);

    const effective = resolveEffectiveEvaluationWeek(pplProgram, user, week2Today);
    const status = isWeekFullyCompleted(
      pplProgram,
      user.completedWorkouts,
      effective.weekNumber,
      hasValidatedDay1Assessment(user),
      {
        cycleStartDate: effective.cycleStartDate,
        cycleEndDate: effective.cycleEndDate,
      }
    );

    assert.strictEqual(status.completedCount, 4);
    assert.strictEqual(status.totalRequired, 5);
    assert.deepStrictEqual(status.missingDays, [6], 'Hanya Hari 6 yang belum selesai ditampilkan');
    assert.strictEqual(status.isComplete, false);

    const blockedSubmit = StorageService.submitWeeklyEvaluation(3, undefined, week2Today);
    assert.strictEqual(blockedSubmit.success, false);
    assert.strictEqual(blockedSubmit.message, 'Selesaikan program latihan minggu ini terlebih dahulu.');
    assert.deepStrictEqual(blockedSubmit.missingDays, [6]);
  });
});

describe('STARTSET — Skenario A–F: Weekly Evaluation Lifecycle & Adaptive Workout Programming', () => {
  const pplProgram: WorkoutProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
  const beginnerProgram: WorkoutProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation')!;

  beforeEach(() => {
    localStorage.clear();
  });

  const buildFullGymWeek2CompletedUser = (overrides?: Partial<UserProfile>): UserProfile => {
    const programStartDate = '2026-11-10';
    return {
      id: 'user_lifecycle_1',
      name: 'Lifecycle Tester',
      email: 'lifecycle@startset.app',
      createdAt: '2026-11-10T08:00:00.000Z',
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      premiumStartedAt: '2026-11-10T08:00:00.000Z',
      premiumExpiresAt: '2027-11-10T08:00:00.000Z',
      activeProgramId: pplProgram.id,
      programStartDate,
      hasCompletedAssessment: true,
      currentProgramWeek: 2,
      completedWorkouts: {
        '2026-11-17_day_1': {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['ppl-1-1', 'ppl-1-2'],
          durationMinutes: 45,
          completedDate: '2026-11-17',
          weekNumber: 2,
        },
        '2026-11-18_day_2': {
          programId: pplProgram.id,
          dayNumber: 2,
          completedExercises: ['ppl-2-1', 'ppl-2-2'],
          durationMinutes: 45,
          completedDate: '2026-11-18',
          weekNumber: 2,
        },
        '2026-11-19_day_3': {
          programId: pplProgram.id,
          dayNumber: 3,
          completedExercises: ['ppl-3-1', 'ppl-3-2'],
          durationMinutes: 45,
          completedDate: '2026-11-19',
          weekNumber: 2,
        },
        '2026-11-21_day_5': {
          programId: pplProgram.id,
          dayNumber: 5,
          completedExercises: ['ppl-5-1', 'ppl-5-2'],
          durationMinutes: 45,
          completedDate: '2026-11-21',
          weekNumber: 2,
        },
        '2026-11-22_day_6': {
          programId: pplProgram.id,
          dayNumber: 6,
          completedExercises: ['ppl-6-1', 'ppl-6-2'],
          durationMinutes: 45,
          completedDate: '2026-11-22',
          weekNumber: 2,
        },
      },
      waterIntakeTodayMl: 2000,
      lastWaterDate: '2026-11-23',
      streakDays: 4,
      lastActiveDate: '2026-11-22',
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        daysPerWeek: 4,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
      },
      initialBaselineAssessment: {
        id: 'assess_lifecycle_1',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          {
            id: 'push_up',
            name: 'Push-up',
            category: 'upper_body',
            reps: 22,
            status: 'completed',
            measuredDate: programStartDate,
          },
        ],
        dumbbellRecords: [
          {
            id: 'db_chest_press_rec',
            capabilityExerciseId: 'dumbbell_chest_press',
            exerciseName: 'Dumbbell Chest Press',
            weightKg: 20,
            reps: 10,
            sets: 3,
            loadType: 'per_dumbbell',
            measuredDate: programStartDate,
          },
          {
            id: 'barbell_bench_rec',
            capabilityExerciseId: 'barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            weightKg: 60,
            reps: 8,
            sets: 3,
            loadType: 'barbell_total',
            measuredDate: programStartDate,
          },
        ],
      },
      latestFitnessAssessment: {
        id: 'assess_lifecycle_1',
        date: programStartDate,
        entryType: 'guided_test',
        tests: [
          {
            id: 'push_up',
            name: 'Push-up',
            category: 'upper_body',
            reps: 22,
            status: 'completed',
            measuredDate: programStartDate,
          },
        ],
        dumbbellRecords: [
          {
            id: 'db_chest_press_rec',
            capabilityExerciseId: 'dumbbell_chest_press',
            exerciseName: 'Dumbbell Chest Press',
            weightKg: 20,
            reps: 10,
            sets: 3,
            loadType: 'per_dumbbell',
            measuredDate: programStartDate,
          },
          {
            id: 'barbell_bench_rec',
            capabilityExerciseId: 'barbell_bench_press',
            exerciseName: 'Barbell Bench Press',
            weightKg: 60,
            reps: 8,
            sets: 3,
            loadType: 'barbell_total',
            measuredDate: programStartDate,
          },
        ],
      },
      ...overrides,
    };
  };

  const buildBodyweightUser = (overrides?: Partial<UserProfile>): UserProfile => ({
    ...buildFullGymWeek2CompletedUser(),
    id: 'test_user_eval_1',
    activeProgramId: beginnerProgram.id,
    currentProgramWeek: 1,
    completedWorkouts: {},
    assessment: {
      goal: 'general_wellness',
      level: 'beginner',
      equipment: 'bodyweight_only',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
    },
    initialBaselineAssessment: undefined,
    latestFitnessAssessment: undefined,
    ...overrides,
  });

  it('Skenario A & B: Setelah submit Evaluasi Minggu 2, lifecycle bertahan SUBMITTED (refresh & re-login), tidak lompat ke form Minggu 3, dan menolak duplikasi', () => {
    const week2Today = '2026-11-23'; // Day 7 of Week 2 (2026-11-17 .. 2026-11-23)
    const user = buildFullGymWeek2CompletedUser();
    StorageService.saveCurrentUser(user);

    // Sebelum submit: phase harus 'available' untuk Minggu 2
    const preLifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, user, week2Today);
    assert.strictEqual(preLifecycle.phase, 'available');
    assert.strictEqual(preLifecycle.evaluationWeek, 2);
    assert.strictEqual(preLifecycle.isCurrentCycleEvalSubmitted, false);

    // Kirim evaluasi Minggu 2 (rating 4 = Berat)
    const submitRes = StorageService.submitWeeklyEvaluation(4, 'Sesi pull terasa berat di akhir set.', week2Today);
    assert.strictEqual(submitRes.success, true);
    assert.ok(submitRes.evaluation);
    assert.strictEqual(submitRes.evaluation?.userId, user.id);
    assert.strictEqual(submitRes.evaluation?.programId, pplProgram.id);
    assert.strictEqual(submitRes.evaluation?.weekNumber, 2);
    assert.strictEqual(submitRes.evaluation?.status, 'submitted');
    assert.strictEqual(submitRes.evaluation?.adaptedTargetWeek, 3);
    assert.ok(submitRes.evaluation?.adaptationSummary && submitRes.evaluation.adaptationSummary.length > 10);

    // Simulasi refresh halaman (baca ulang dari storage)
    const reloadedUser = StorageService.getCurrentUser()!;
    const postLifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, reloadedUser, week2Today);
    assert.strictEqual(postLifecycle.phase, 'submitted', 'Evaluasi Minggu 2 tidak boleh muncul sebagai form kosong lagi');
    assert.strictEqual(postLifecycle.evaluationWeek, 2, 'Harus tetap menampilkan konfirmasi Minggu 2');
    assert.strictEqual(postLifecycle.isCurrentCycleEvalSubmitted, true, 'Kartu jadwal Day 7 harus tetap berstatus Selesai');
    assert.strictEqual(postLifecycle.submittedEvaluation?.difficultyRating, 4);
    assert.strictEqual(postLifecycle.nextEvaluationWeek, 3);

    // Proteksi duplikasi pengiriman (double-click / submit ulang Minggu 2)
    const duplicateRes = StorageService.submitWeeklyEvaluation(2, undefined, week2Today);
    assert.strictEqual(duplicateRes.success, false, 'Tidak boleh bisa mengirim evaluasi Minggu 2 dua kali');
    const afterDupUser = StorageService.getCurrentUser()!;
    assert.strictEqual(
      (afterDupUser.weeklyEvaluations || []).filter((e) => e.programId === pplProgram.id && e.weekNumber === 2).length,
      1,
      'Hanya boleh ada 1 record evaluasi final per programId + weekNumber'
    );

    // Simulasi logout/login atau sync perangkat lain lewat mergeUserProfiles Firestore
    const remoteUserSnapshot: UserProfile = {
      ...reloadedUser,
      weeklyEvaluations: [...(reloadedUser.weeklyEvaluations || [])],
    };
    const staleSecondDeviceUser: UserProfile = buildFullGymWeek2CompletedUser({
      id: user.id,
      activeProgramId: pplProgram.id,
      programStartDate: user.programStartDate,
      currentProgramWeek: 2,
      weeklyEvaluations: [],
    });
    const mergedAfterRelogin = mergeUserProfiles(remoteUserSnapshot, staleSecondDeviceUser);
    const reloginLifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, mergedAfterRelogin, week2Today);
    assert.strictEqual(reloginLifecycle.phase, 'submitted');
    assert.strictEqual(reloginLifecycle.evaluationWeek, 2);
    assert.strictEqual(reloginLifecycle.submittedEvaluation?.id, submitRes.evaluation?.id);
  });

  it('Skenario C & D: Saat Minggu 3 baru berjalan (belum 5/5 sesi), fase adalah NOT_YET_DUE (form diblokir); setelah 5/5 sesi Minggu 3 selesai, fase menjadi AVAILABLE', () => {
    const week2Today = '2026-11-23';
    const user = buildFullGymWeek2CompletedUser();
    StorageService.saveCurrentUser(user);
    const sub2 = StorageService.submitWeeklyEvaluation(3, undefined, week2Today);
    assert.strictEqual(sub2.success, true);

    // Skenario C: Masuk Minggu 3 (2026-11-25), baru 1 dari 5 sesi selesai
    const week3EarlyDate = '2026-11-25';
    const week3PartialUser: UserProfile = {
      ...StorageService.getCurrentUser()!,
      completedWorkouts: {
        ...(StorageService.getCurrentUser()!.completedWorkouts || {}),
        '2026-11-25_day_2': {
          programId: pplProgram.id,
          dayNumber: 2,
          completedExercises: ['ppl-2-1'],
          durationMinutes: 45,
          completedDate: '2026-11-25',
          weekNumber: 3,
        },
      },
    };
    StorageService.saveCurrentUser(week3PartialUser);

    const earlyLifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, week3PartialUser, week3EarlyDate);
    assert.strictEqual(earlyLifecycle.phase, 'not_yet_due', 'Evaluasi Minggu 3 tidak boleh tersedia sebelum sesi wajib selesai');
    assert.strictEqual(earlyLifecycle.evaluationWeek, 3);
    assert.strictEqual(earlyLifecycle.previousSubmittedEvaluation?.weekNumber, 2, 'Konfirmasi Minggu 2 tetap tersedia sebagai referensi');
    assert.strictEqual(earlyLifecycle.completionStatus.completedCount, 1);
    assert.strictEqual(earlyLifecycle.completionStatus.totalRequired, 5);
    assert.deepStrictEqual(earlyLifecycle.completionStatus.missingDays, [1, 3, 5, 6]);

    const prematureSubmit = StorageService.submitWeeklyEvaluation(3, undefined, week3EarlyDate);
    assert.strictEqual(prematureSubmit.success, false, 'Submit Minggu 3 sebelum jadwal & sesi selesai harus ditolak');

    // Skenario D: Seluruh 5 sesi wajib Minggu 3 diselesaikan -> Day 7 Minggu 3 (2026-11-30)
    const week3EndDate = '2026-11-30';
    const week3CompleteUser: UserProfile = {
      ...week3PartialUser,
      completedWorkouts: {
        ...(week3PartialUser.completedWorkouts || {}),
        '2026-11-24_day_1': {
          programId: pplProgram.id,
          dayNumber: 1,
          completedExercises: ['ppl-1-1'],
          durationMinutes: 45,
          completedDate: '2026-11-24',
          weekNumber: 3,
        },
        '2026-11-26_day_3': {
          programId: pplProgram.id,
          dayNumber: 3,
          completedExercises: ['ppl-3-1'],
          durationMinutes: 45,
          completedDate: '2026-11-26',
          weekNumber: 3,
        },
        '2026-11-28_day_5': {
          programId: pplProgram.id,
          dayNumber: 5,
          completedExercises: ['ppl-5-1'],
          durationMinutes: 45,
          completedDate: '2026-11-28',
          weekNumber: 3,
        },
        '2026-11-29_day_6': {
          programId: pplProgram.id,
          dayNumber: 6,
          completedExercises: ['ppl-6-1'],
          durationMinutes: 45,
          completedDate: '2026-11-29',
          weekNumber: 3,
        },
      },
    };
    StorageService.saveCurrentUser(week3CompleteUser);

    const readyLifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, week3CompleteUser, week3EndDate);
    assert.strictEqual(readyLifecycle.phase, 'available');
    assert.strictEqual(readyLifecycle.evaluationWeek, 3);
    assert.strictEqual(readyLifecycle.completionStatus.isComplete, true);

    const submitWeek3 = StorageService.submitWeeklyEvaluation(2, undefined, week3EndDate);
    assert.strictEqual(submitWeek3.success, true);
    assert.strictEqual(submitWeek3.evaluation?.weekNumber, 3);
    assert.strictEqual(submitWeek3.updatedUser?.weeklyEvaluations?.length, 2, 'Evaluasi Minggu 2 & Minggu 3 tersimpan terpisah');
  });

  it('Skenario E: Adaptive Programming nyata untuk rating 1–5 (berbeban & bodyweight), memakai histori latihan, menjaga split, dan tidak mengubah histori lama', () => {
    const runWeightedWithRating = (
      rating: 1 | 2 | 3 | 4 | 5,
      perfLogs: NonNullable<UserProfile['exercisePerformanceLogs']> = {}
    ) => {
      const baseUser = buildFullGymWeek2CompletedUser({
        currentProgramWeek: 3,
        exercisePerformanceLogs: perfLogs,
        weeklyEvaluations: [
          {
            id: `eval_w2_r${rating}`,
            userId: 'user_lifecycle_1',
            programId: pplProgram.id,
            weekNumber: 2,
            difficultyRating: rating,
            submittedAt: '2026-11-23T10:00:00.000Z',
            status: 'submitted',
            completedWorkoutsCount: 4,
            totalRequiredSessions: 4,
          },
        ],
      });
      return adaptProgramToUser(pplProgram, baseUser);
    };

    const baselineDay2Titles = pplProgram.schedule.map((d) => ({
      dayNumber: d.dayNumber,
      isRestDay: Boolean(d.isRestDay),
    }));

    const res3 = runWeightedWithRating(3);
    const res1 = runWeightedWithRating(1);
    const res2 = runWeightedWithRating(2);
    const res4 = runWeightedWithRating(4);
    const res5 = runWeightedWithRating(5);

    // Split program tetap sama di semua rating
    for (const r of [res1, res2, res3, res4, res5]) {
      assert.deepStrictEqual(
        r.adaptedProgram.schedule.map((d) => ({ dayNumber: d.dayNumber, isRestDay: Boolean(d.isRestDay) })),
        baselineDay2Titles,
        'Struktur split latihan tidak boleh berubah akibat evaluasi mingguan'
      );
      assert.ok(r.insights.weeklyEvaluationAdaptation, 'Insight adaptasi evaluasi mingguan harus tersedia');
    }

    const getDay5Weighted = (res: ReturnType<typeof adaptProgramToUser>) =>
      res.adaptedProgram.schedule.find((d) => d.dayNumber === 5)!.exercises.filter((e) => typeof e.workingWeightKg === 'number');

    const w3 = getDay5Weighted(res3);
    const w1 = getDay5Weighted(res1);
    const w2 = getDay5Weighted(res2);
    const w4 = getDay5Weighted(res4);
    const w5 = getDay5Weighted(res5);

    assert.ok(w3.length > 0, 'Harus ada exercise berbeban pada Push Day B');
    const totalWeight = (list: typeof w3) => list.reduce((sum, e) => sum + (e.workingWeightKg || 0), 0);
    const totalSets = (list: typeof w3) => list.reduce((sum, e) => sum + e.sets, 0);
    const avgRest = (list: typeof w3) => list.reduce((sum, e) => sum + e.restSeconds, 0) / list.length;

    // Rating 1 (Sangat mudah) > Rating 2 (Agak mudah) > Rating 3 (Pas) dalam beban/volume
    assert.ok(totalWeight(w1) > totalWeight(w3), 'Rating 1 harus meningkatkan total beban kerja dibanding Rating 3');
    assert.ok(totalWeight(w2) > totalWeight(w3), 'Rating 2 harus meningkatkan total beban kerja dibanding Rating 3');
    assert.ok(totalSets(w1) >= totalSets(w3), 'Rating 1 boleh menambah set compound utama');

    // Rating 4 (Berat): menstabilkan beban dan memperpanjang waktu istirahat
    assert.ok(avgRest(w4) > avgRest(w3), 'Rating 4 harus memperpanjang restSeconds dibanding Rating 3');
    assert.ok(totalWeight(w4) <= totalWeight(w3), 'Rating 4 tidak boleh menaikkan beban di atas Rating 3');

    // Rating 5 (Sangat berat): deload menurunkan beban & volume set, serta menambah restSeconds
    assert.ok(totalWeight(w5) < totalWeight(w3), 'Rating 5 harus menurunkan beban kerja (deload) dibanding Rating 3');
    assert.ok(totalSets(w5) < totalSets(w3), 'Rating 5 harus menurunkan jumlah set (deload) dibanding Rating 3');
    assert.ok(avgRest(w5) > avgRest(w3), 'Rating 5 harus memperpanjang restSeconds untuk pemulihan');
    assert.strictEqual(w5[0].progressionStage, 'recovery_adjusted');

    // Histori teknik buruk (struggling) pada exercise spesifik menahan kenaikan beban meski rating global = 1
    const benchEx = w3.find((e) => e.id.includes('bench') || e.name.toLowerCase().includes('bench') || e.name.toLowerCase().includes('chest press')) || w3[0];
    const res1WithStruggle = runWeightedWithRating(1, {
      [benchEx.id]: [
        {
          id: 'log_struggle_1',
          exerciseId: benchEx.id,
          exerciseName: benchEx.name,
          date: '2026-11-22',
          weightKg: benchEx.workingWeightKg,
          repsCompleted: 6,
          setsCompleted: 3,
          loadType: 'barbell_total',
          formQuality: 'struggling',
          rirObserved: 0,
        },
      ],
    });
    const w1StruggleEx = res1WithStruggle.adaptedProgram.schedule
      .find((d) => d.dayNumber === 5)!
      .exercises.find((e) => e.id === benchEx.id);
    assert.ok(
      (w1StruggleEx?.workingWeightKg || 0) <= (benchEx.workingWeightKg || 0),
      'Exercise yang catatan terakhirnya struggling tidak boleh dinaikkan bebannya walau evaluasi mingguan bernilai 1'
    );

    // Program bodyweight murni: Rating 1 menaikkan reps/durasi, Rating 5 menurunkan reps/durasi & set
    const runBodyweightWithRating = (rating: 1 | 3 | 5) => {
      const bwUser = buildBodyweightUser({
        activeProgramId: beginnerProgram.id,
        currentProgramWeek: 2,
        weeklyEvaluations: [
          {
            id: `bw_eval_${rating}`,
            userId: 'test_user_eval_1',
            programId: beginnerProgram.id,
            weekNumber: 1,
            difficultyRating: rating,
            submittedAt: '2026-11-23T10:00:00.000Z',
            status: 'submitted',
            completedWorkoutsCount: 2,
            totalRequiredSessions: 2,
          },
        ],
      });
      return adaptProgramToUser(beginnerProgram, bwUser);
    };

    const bw3 = runBodyweightWithRating(3).adaptedProgram.schedule.find((d) => d.dayNumber === 3)!.exercises;
    const bw1 = runBodyweightWithRating(1).adaptedProgram.schedule.find((d) => d.dayNumber === 3)!.exercises;
    const bw5 = runBodyweightWithRating(5).adaptedProgram.schedule.find((d) => d.dayNumber === 3)!.exercises;

    assert.notStrictEqual(bw1[0].reps, bw3[0].reps, 'Pada program bodyweight, Rating 1 harus meningkatkan target reps/durasi');
    assert.notStrictEqual(bw5[0].reps, bw3[0].reps, 'Pada program bodyweight, Rating 5 harus menurunkan target reps/durasi');
    assert.ok(bw5.reduce((s, e) => s + e.sets, 0) <= bw3.reduce((s, e) => s + e.sets, 0), 'Rating 5 bodyweight mengurangi volume set');

    // Verifikasi riwayat workout lama & performa tidak termutasi
    const preHistorySnapshot = JSON.stringify(buildFullGymWeek2CompletedUser().completedWorkouts);
    const activeUser = buildFullGymWeek2CompletedUser();
    StorageService.saveCurrentUser(activeUser);
    const afterSub = StorageService.submitWeeklyEvaluation(5, undefined, '2026-11-23');
    assert.strictEqual(
      JSON.stringify(afterSub.updatedUser?.completedWorkouts),
      preHistorySnapshot,
      'Submit evaluasi & adaptasi minggu depan tidak boleh memutasi riwayat workout yang sudah selesai'
    );
  });

  it('Skenario F: Data evaluasi legacy tanpa userId/adaptationSummary tetap terbaca aman dan masuk siklus lifecycle dengan benar', () => {
    const legacyUser = buildFullGymWeek2CompletedUser({
      currentProgramWeek: 3,
      weeklyEvaluations: [
        {
          id: 'legacy_eval_w2',
          programId: pplProgram.id,
          weekNumber: 2,
          difficultyRating: 3,
          submittedAt: '2026-11-23T09:00:00.000Z',
          status: 'submitted',
          completedWorkoutsCount: 4,
          totalRequiredSessions: 4,
        },
      ],
    });
    const lifecycle = resolveWeeklyEvaluationLifecycle(pplProgram, legacyUser, '2026-11-23');
    assert.strictEqual(lifecycle.phase, 'submitted');
    assert.strictEqual(lifecycle.evaluationWeek, 2);
    assert.strictEqual(lifecycle.submittedEvaluation?.id, 'legacy_eval_w2');
  });
});

