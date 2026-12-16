import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  StorageService,
  isAssessmentOnlyWorkoutRecord,
  isDayOneInitialAssessmentSlot,
  isDayCompletedToday,
  isDayCompletedInCycleRange,
  isWeekFullyCompleted,
  getScheduledProgramDayForDate,
  resolveWeeklyEvaluationLifecycle,
  getLocalDateString,
  shiftLocalDate,
} from './storageService';
import { adaptProgramToUser, getProgramById } from './programEngine';
import { calculateWinRateSummary } from './winRateEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { FitnessAssessmentSession, UserProfile, WorkoutProgram } from '../types';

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

describe('STARTSET — Initial Assessment One-Time vs Week 2+ Split Day 1 Transition', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const buildInitialSession = (dateKey: string, id = 'assess_init_1'): FitnessAssessmentSession => ({
    id,
    date: dateKey,
    entryType: 'guided_test',
    tests: [
      {
        id: 'push_up',
        name: 'Push-Up',
        category: 'upper_body',
        reps: 20,
        sets: 3,
        status: 'completed',
        measuredDate: dateKey,
      },
      {
        id: 'pull_up',
        name: 'Pull-Up / Row',
        category: 'pull',
        reps: 8,
        sets: 3,
        status: 'completed',
        measuredDate: dateKey,
      },
      {
        id: 'bodyweight_squat',
        name: 'Bodyweight Squat',
        category: 'lower_body',
        reps: 30,
        sets: 3,
        status: 'completed',
        measuredDate: dateKey,
      },
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        durationSeconds: 45,
        sets: 2,
        status: 'completed',
        measuredDate: dateKey,
      },
    ],
    dumbbellRecords: [
      {
        id: 'barbell_bench_press',
        exerciseName: 'Barbell Bench Press',
        loadType: 'barbell_total',
        weightKg: 60,
        reps: 8,
        sets: 3,
        measuredDate: dateKey,
      },
    ],
  });

  const createUserOnProgram = (
    programId: string,
    startDateKey: string,
    overrides?: Partial<UserProfile>
  ): UserProfile => {
    const initialSession = buildInitialSession(startDateKey);
    return {
      id: 'user_day1_transition_test',
      name: 'Atlet Transisi',
      email: 'transisi@startset.app',
      createdAt: `${startDateKey}T07:00:00.000Z`,
      membershipTier: 'premium',
      subscriptionStatus: 'premium_active',
      premiumStartedAt: new Date(Date.now() - 1000).toISOString(),
      premiumExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      activeProgramId: programId,
      programStartDate: startDateKey,
      hasCompletedAssessment: true,
      onboardingAccessState: 'program_ready',
      currentProgramWeek: 1,
      initialBaselineAssessment: initialSession,
      latestFitnessAssessment: initialSession,
      fitnessAssessmentHistory: [initialSession],
      completedWorkouts: {
        [`${startDateKey}_day_1`]: {
          programId,
          dayNumber: 1,
          completedExercises: ['push_up', 'pull_up', 'bodyweight_squat', 'plank'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment (Tes Terpandu) selesai.',
          completedDate: startDateKey,
          completedAt: `${startDateKey}T08:00:00.000Z`,
          sessionInstanceId: initialSession.id,
          weekNumber: 1,
          isAssessmentOnly: true,
        },
      },
      waterIntakeTodayMl: 2000,
      lastWaterDate: startDateKey,
      streakDays: 1,
      lastActiveDate: startDateKey,
      assessment: {
        goal: 'muscle_building',
        level: 'intermediate',
        equipment: 'full_gym',
        specificEquipment: ['barbell', 'dumbbells', 'cable_machine', 'gym_machine', 'bench', 'bodyweight'],
        daysPerWeek: 5,
        preferredDuration: '45_60_min',
        physicalLimitation: 'none',
        weightKg: 72,
        heightCm: 175,
        completedAt: `${startDateKey}T07:30:00.000Z`,
      },
      ...overrides,
    };
  };

  it('1. Minggu 1 Day 1 adalah slot Initial Assessment sekali saja; baseline tersimpan dan Day 1 dikecualikan dari sisa sesi wajib Minggu 1', () => {
    const startKey = '2026-03-02';
    const ppl = getProgramById('split_ppl')!;
    const user = createUserOnProgram('split_ppl', startKey);

    assert.strictEqual(
      isDayOneInitialAssessmentSlot(1, 1, true),
      true,
      'Minggu 1 Day 1 harus dikenali sebagai slot Initial Assessment'
    );

    const day1Scheduled = getScheduledProgramDayForDate(ppl, user, startKey);
    assert.strictEqual(day1Scheduled.cycleWeek, 1);
    assert.strictEqual(day1Scheduled.scheduledDay.dayNumber, 1);
    assert.strictEqual(day1Scheduled.isCompletedOnDate, true, 'Minggu 1 Day 1 assessment selesai');

    const week1Status = isWeekFullyCompleted(ppl, user.completedWorkouts, 1, true, {
      cycleStartDate: startKey,
      cycleEndDate: shiftLocalDate(startKey, 6),
    });
    assert.deepStrictEqual(
      week1Status.requiredDays,
      [2, 3, 5, 6],
      'Minggu 1 wajib menyelesaikan sesi 2, 3, 5, 6 (Day 1 adalah Initial Assessment)'
    );
    assert.strictEqual(user.initialBaselineAssessment?.id, 'assess_init_1');
  });

  it('2. Memasuki Minggu 2, 3, dan 4: Day 1 bukan Assessment lagi dan mengikuti jadwal split aktif (PPL -> Push Day A)', () => {
    const startKey = '2026-03-02';
    const ppl = getProgramById('split_ppl')!;
    const user = createUserOnProgram('split_ppl', startKey, {
      currentProgramWeek: 2,
      weeklyEvaluations: [
        {
          id: 'eval_w1',
          userId: 'user_day1_transition_test',
          programId: 'split_ppl',
          weekNumber: 1,
          difficultyRating: 3,
          submittedAt: `${shiftLocalDate(startKey, 6)}T20:00:00.000Z`,
          status: 'submitted',
          completedWorkoutsCount: 4,
          totalRequiredSessions: 4,
        },
      ],
    });

    for (const week of [2, 3, 4]) {
      assert.strictEqual(
        isDayOneInitialAssessmentSlot(1, week, true),
        false,
        `Minggu ${week} Day 1 TIDAK boleh lagi menjadi slot Assessment`
      );

      const weekDay1Date = shiftLocalDate(startKey, (week - 1) * 7);
      const scheduled = getScheduledProgramDayForDate(ppl, user, weekDay1Date);
      assert.strictEqual(scheduled.cycleWeek, week);
      assert.strictEqual(scheduled.scheduledDay.dayNumber, 1);
      assert.match(scheduled.scheduledDay.title, /Push Day A/i, 'Day 1 PPL harus Push Day A');
      assert.strictEqual(
        scheduled.isCompletedOnDate,
        false,
        `Minggu ${week} Day 1 tidak boleh otomatis dianggap selesai hanya karena Assessment Minggu 1`
      );
      assert.strictEqual(
        isDayCompletedToday('split_ppl', 1, user.completedWorkouts, weekDay1Date, {
          excludeAssessmentOnly: true,
        }),
        false
      );
      assert.strictEqual(
        isDayCompletedInCycleRange(
          'split_ppl',
          1,
          user.completedWorkouts,
          weekDay1Date,
          shiftLocalDate(weekDay1Date, 6),
          { excludeAssessmentOnly: true }
        ),
        false
      );
    }

    const week2Status = isWeekFullyCompleted(ppl, user.completedWorkouts, 2, true, {
      cycleStartDate: shiftLocalDate(startKey, 7),
      cycleEndDate: shiftLocalDate(startKey, 13),
    });
    assert.deepStrictEqual(
      week2Status.requiredDays,
      [1, 2, 3, 5, 6],
      'Minggu 2 PPL harus menyertakan Day 1 (Push Day A) sebagai sesi latihan wajib'
    );
    assert.deepStrictEqual(week2Status.missingDays, [1, 2, 3, 5, 6]);
  });

  it('3. Day 1 pada Minggu 2+ dinamis mengikuti seluruh workout split aktif (bukan asumsi Push saja)', () => {
    const startKey = '2026-03-02';
    const week2Day1Date = shiftLocalDate(startKey, 7);

    const expectedSplitTitles: Array<{ programId: string; expectedTitleRegex: RegExp; expectedWeek2Required: number[] }> = [
      {
        programId: 'split_ppl',
        expectedTitleRegex: /Push Day A/i,
        expectedWeek2Required: [1, 2, 3, 5, 6],
      },
      {
        programId: 'split_upper_lower',
        expectedTitleRegex: /Upper Body A/i,
        expectedWeek2Required: [1, 2, 4, 5],
      },
      {
        programId: 'split_full_body',
        expectedTitleRegex: /Full Body A/i,
        expectedWeek2Required: [1, 3, 5],
      },
      {
        programId: 'split_body_part',
        expectedTitleRegex: /Dada & Triceps/i,
        expectedWeek2Required: [1, 2, 4, 5],
      },
      {
        programId: 'beginner_foundation',
        expectedTitleRegex: /Full Body A/i,
        expectedWeek2Required: [1, 3, 5],
      },
      {
        programId: 'metabolic_fat_burn',
        expectedTitleRegex: /Lower Body Torch/i,
        expectedWeek2Required: [1, 3, 5],
      },
    ];

    for (const spec of expectedSplitTitles) {
      const program = getProgramById(spec.programId) as WorkoutProgram;
      assert.ok(program, `Program ${spec.programId} harus tersedia`);
      const user = createUserOnProgram(spec.programId, startKey, { currentProgramWeek: 2 });

      const scheduled = getScheduledProgramDayForDate(program, user, week2Day1Date);
      assert.strictEqual(scheduled.cycleWeek, 2);
      assert.strictEqual(scheduled.scheduledDay.dayNumber, 1);
      assert.match(
        scheduled.scheduledDay.title,
        spec.expectedTitleRegex,
        `Program ${spec.programId} Minggu 2 Day 1 harus mengikuti split aktif`
      );
      assert.strictEqual(scheduled.scheduledDay.isAssessmentDay, undefined);

      const { adaptedProgram } = adaptProgramToUser(program, user);
      const adaptedDay1 = adaptedProgram.schedule.find((d) => d.dayNumber === 1)!;
      assert.ok(adaptedDay1.exercises.length > 0, `${spec.programId} Day 1 harus memiliki daftar latihan`);
      assert.strictEqual(adaptedDay1.isAssessmentDay, undefined);

      const week2Status = isWeekFullyCompleted(program, user.completedWorkouts, 2, true, {
        cycleStartDate: week2Day1Date,
        cycleEndDate: shiftLocalDate(week2Day1Date, 6),
      });
      assert.deepStrictEqual(week2Status.requiredDays, spec.expectedWeek2Required);
    }

    // Pastikan tidak ada program di registry yang menandai Day 1 sebagai Assessment permanen
    for (const prog of WORKOUT_PROGRAMS) {
      const d1 = prog.schedule.find((d) => d.dayNumber === 1);
      assert.ok(d1 && !d1.isRestDay && !d1.isAssessmentDay, `${prog.id} Day 1 harus sesi split reguler`);
    }
  });

  it('4. Update capability/assessment di Minggu 2 tidak menimpa atau memalsukan selesainya workout Day 1 Minggu 2', () => {
    const startKey = shiftLocalDate(getLocalDateString(), -7); // Hari ini adalah Minggu 2 Day 1
    const todayKey = getLocalDateString();
    const ppl = getProgramById('split_ppl')!;
    const user = createUserOnProgram('split_ppl', startKey, { currentProgramWeek: 2 });
    StorageService.saveCurrentUser(user);

    const updatedSession = buildInitialSession(todayKey, 'assess_cap_update_w2');
    const saved = StorageService.saveFitnessAssessment(updatedSession);
    assert.ok(saved, 'Simpan pembaruan kemampuan berhasil');

    const reloaded = StorageService.getCurrentUser()!;
    // Baseline awal tetap terjaga (immutable)
    assert.strictEqual(reloaded.initialBaselineAssessment?.id, 'assess_init_1');

    // Rekam assessment disimpan dengan flag isAssessmentOnly di key khusus assessment, bukan menyamar sebagai Push Day A
    const assessEntry = reloaded.completedWorkouts?.[`${todayKey}_assessment_${updatedSession.id}`];
    assert.ok(assessEntry, 'Pembaruan kemampuan tersimpan di key assessment khusus');
    assert.strictEqual(isAssessmentOnlyWorkoutRecord(assessEntry), true);

    const todayScheduled = getScheduledProgramDayForDate(ppl, reloaded, todayKey);
    assert.strictEqual(todayScheduled.cycleWeek, 2);
    assert.strictEqual(
      todayScheduled.isCompletedOnDate,
      false,
      'Hari 1 Minggu 2 (Push Day A) tetap harus belum selesai sampai user menyelesaikan latihannya'
    );

    const w2Status = isWeekFullyCompleted(ppl, reloaded.completedWorkouts, 2, true, {
      cycleStartDate: todayScheduled.cycleStartDateKey,
      cycleEndDate: todayScheduled.cycleEndDateKey,
    });
    assert.strictEqual(w2Status.completedDays.includes(1), false);
    assert.strictEqual(w2Status.missingDays.includes(1), true);
  });

  it('5. Win Rate membedakan Minggu 1 Day 1 Assessment (100%) vs Minggu 2 Day 1 Split Workout parsial', () => {
    const startKey = '2026-03-02';
    const week2Day1 = shiftLocalDate(startKey, 7);
    const ppl = getProgramById('split_ppl')!;
    const { adaptedProgram } = adaptProgramToUser(ppl, createUserOnProgram('split_ppl', startKey));
    const day1PlannedCount = adaptedProgram.schedule.find((d) => d.dayNumber === 1)!.exercises.length;
    assert.ok(day1PlannedCount >= 4, 'Push Day A harus memiliki minimal 4 latihan');

    const user = createUserOnProgram('split_ppl', startKey, {
      currentProgramWeek: 2,
      completedWorkouts: {
        [`${startKey}_day_1`]: {
          programId: 'split_ppl',
          dayNumber: 1,
          completedExercises: ['push_up', 'plank'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment selesai.',
          completedDate: startKey,
          completedAt: `${startKey}T08:00:00.000Z`,
          sessionInstanceId: 'assess_init_1',
          weekNumber: 1,
          isAssessmentOnly: true,
        },
        // Pada Minggu 2 Day 1, pengguna baru menyelesaikan 2 latihan dari Push Day A
        [`${week2Day1}_day_1`]: {
          programId: 'split_ppl',
          dayNumber: 1,
          completedExercises: adaptedProgram.schedule
            .find((d) => d.dayNumber === 1)!
            .exercises.slice(0, 2)
            .map((e) => e.id),
          durationMinutes: 25,
          completedDate: week2Day1,
          completedAt: `${week2Day1}T09:00:00.000Z`,
          weekNumber: 2,
        },
      },
    });

    const summary = calculateWinRateSummary(user, adaptedProgram, 'all', 'id', shiftLocalDate(week2Day1, 1));
    const week1Entry = summary.workout.dailyEntries.find((e) => e.date === startKey);
    const week2Entry = summary.workout.dailyEntries.find((e) => e.date === week2Day1);

    assert.ok(week1Entry && week2Entry, 'Entri Win Rate untuk Minggu 1 dan Minggu 2 harus tercatat');
    assert.strictEqual(week1Entry.percent, 100, 'Minggu 1 Day 1 Assessment bernilai 100%');
    const expectedPartialPercent = Math.round(((2 / day1PlannedCount) * 100) * 100) / 100;
    assert.strictEqual(
      week2Entry.percent,
      expectedPartialPercent,
      'Minggu 2 Day 1 parsial harus dihitung dari proporsi latihan Push Day A, bukan 100% assessment'
    );
  });

  it('6. Pemisahan ketat Initial Assessment vs Weekly Evaluation: submit evaluasi Minggu 1 & 2 tidak pernah memicu ulang Initial Assessment', () => {
    const startKey = '2026-03-02';
    const ppl = getProgramById('split_ppl')!;
    const w1End = shiftLocalDate(startKey, 6);
    const w2Start = shiftLocalDate(startKey, 7);
    const w2End = shiftLocalDate(startKey, 13);

    const user = createUserOnProgram('split_ppl', startKey, {
      completedWorkouts: {
        [`${startKey}_day_1`]: {
          programId: 'split_ppl',
          dayNumber: 1,
          completedExercises: ['push_up', 'pull_up', 'bodyweight_squat', 'plank'],
          durationMinutes: 15,
          notes: 'Sesi Fitness Assessment selesai.',
          completedDate: startKey,
          completedAt: `${startKey}T08:00:00.000Z`,
          sessionInstanceId: 'assess_init_1',
          weekNumber: 1,
          isAssessmentOnly: true,
        },
        [`${shiftLocalDate(startKey, 1)}_day_2`]: {
          programId: 'split_ppl',
          dayNumber: 2,
          completedExercises: ['ex_pull_1'],
          durationMinutes: 45,
          completedDate: shiftLocalDate(startKey, 1),
          weekNumber: 1,
        },
        [`${shiftLocalDate(startKey, 2)}_day_3`]: {
          programId: 'split_ppl',
          dayNumber: 3,
          completedExercises: ['ex_legs_1'],
          durationMinutes: 45,
          completedDate: shiftLocalDate(startKey, 2),
          weekNumber: 1,
        },
        [`${shiftLocalDate(startKey, 4)}_day_5`]: {
          programId: 'split_ppl',
          dayNumber: 5,
          completedExercises: ['ex_push_b_1'],
          durationMinutes: 45,
          completedDate: shiftLocalDate(startKey, 4),
          weekNumber: 1,
        },
        [`${shiftLocalDate(startKey, 5)}_day_6`]: {
          programId: 'split_ppl',
          dayNumber: 6,
          completedExercises: ['ex_pull_b_1'],
          durationMinutes: 45,
          completedDate: shiftLocalDate(startKey, 5),
          weekNumber: 1,
        },
      },
    });
    StorageService.saveCurrentUser(user);

    // Evaluasi Minggu 1 tersedia pada Day 7 Minggu 1
    const lifecycleW1 = resolveWeeklyEvaluationLifecycle(ppl, user, w1End);
    assert.strictEqual(lifecycleW1.phase, 'available');
    assert.strictEqual(lifecycleW1.evaluationWeek, 1);

    const submitW1 = StorageService.submitWeeklyEvaluation(4, undefined, w1End);
    assert.strictEqual(submitW1.success, true, 'Submit evaluasi Minggu 1 berhasil');
    const afterW1 = StorageService.getCurrentUser()!;
    assert.strictEqual(afterW1.currentProgramWeek, 2);
    assert.strictEqual(afterW1.hasCompletedAssessment, true);
    assert.strictEqual(afterW1.initialBaselineAssessment?.id, 'assess_init_1');

    // Pada Minggu 2 Day 1 (w2Start): Day 1 bukan assessment & evaluasi Minggu 2 belum tersedia sebelum 5 sesi Minggu 2 selesai
    assert.strictEqual(isDayOneInitialAssessmentSlot(1, 2, true), false);
    const lifecycleW2Day1 = resolveWeeklyEvaluationLifecycle(ppl, afterW1, w2Start);
    assert.strictEqual(lifecycleW2Day1.phase, 'not_yet_due');
    assert.strictEqual(lifecycleW2Day1.evaluationWeek, 2);
    assert.deepStrictEqual(lifecycleW2Day1.completionStatus.requiredDays, [1, 2, 3, 5, 6]);

    // Selesaikan hanya 4 sesi Minggu 2 (Day 2,3,5,6) tanpa Day 1 -> evaluasi Minggu 2 masih terkunci
    afterW1.completedWorkouts![`${shiftLocalDate(w2Start, 1)}_day_2`] = {
      programId: 'split_ppl',
      dayNumber: 2,
      completedExercises: ['ex_pull_1'],
      durationMinutes: 45,
      completedDate: shiftLocalDate(w2Start, 1),
      weekNumber: 2,
    };
    afterW1.completedWorkouts![`${shiftLocalDate(w2Start, 2)}_day_3`] = {
      programId: 'split_ppl',
      dayNumber: 3,
      completedExercises: ['ex_legs_1'],
      durationMinutes: 45,
      completedDate: shiftLocalDate(w2Start, 2),
      weekNumber: 2,
    };
    afterW1.completedWorkouts![`${shiftLocalDate(w2Start, 4)}_day_5`] = {
      programId: 'split_ppl',
      dayNumber: 5,
      completedExercises: ['ex_push_b_1'],
      durationMinutes: 45,
      completedDate: shiftLocalDate(w2Start, 4),
      weekNumber: 2,
    };
    afterW1.completedWorkouts![`${shiftLocalDate(w2Start, 5)}_day_6`] = {
      programId: 'split_ppl',
      dayNumber: 6,
      completedExercises: ['ex_pull_b_1'],
      durationMinutes: 45,
      completedDate: shiftLocalDate(w2Start, 5),
      weekNumber: 2,
    };
    StorageService.saveCurrentUser(afterW1);

    const lifecycleW2MissingD1 = resolveWeeklyEvaluationLifecycle(ppl, afterW1, w2End);
    assert.strictEqual(lifecycleW2MissingD1.phase, 'not_yet_due');
    assert.deepStrictEqual(lifecycleW2MissingD1.completionStatus.missingDays, [1]);

    // Selesaikan Day 1 Minggu 2 (Push Day A) -> Evaluasi Minggu 2 terbuka dan Initial Assessment tetap tidak berubah
    afterW1.completedWorkouts![`${w2Start}_day_1`] = {
      programId: 'split_ppl',
      dayNumber: 1,
      completedExercises: ['ex_push_a_1'],
      durationMinutes: 50,
      completedDate: w2Start,
      weekNumber: 2,
    };
    StorageService.saveCurrentUser(afterW1);

    const lifecycleW2Ready = resolveWeeklyEvaluationLifecycle(ppl, afterW1, w2End);
    assert.strictEqual(lifecycleW2Ready.phase, 'available');
    assert.strictEqual(lifecycleW2Ready.evaluationWeek, 2);

    const submitW2 = StorageService.submitWeeklyEvaluation(5, undefined, w2End);
    assert.strictEqual(submitW2.success, true, 'Submit evaluasi Minggu 2 berhasil');
    const afterW2 = StorageService.getCurrentUser()!;
    assert.strictEqual(afterW2.currentProgramWeek, 3);
    assert.strictEqual(afterW2.initialBaselineAssessment?.id, 'assess_init_1');
    assert.strictEqual(isDayOneInitialAssessmentSlot(1, 3, true), false);
  });
});
