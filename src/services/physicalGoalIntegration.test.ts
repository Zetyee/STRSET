import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PHYSICAL_GOAL_IDS,
  PHYSICAL_GOAL_DEFINITIONS,
  normalizePhysicalGoal,
  resolveActivePhysicalGoal,
  extractValidBodyCompMetrics,
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  previewPhysicalGoalChangeImpact,
  recommendWorkoutProgramForUser,
  getRemainingMacroFoodRecommendations,
} from './physicalGoalService';
import { adaptProgramToUser, getProgramById, matchWorkoutProgram } from './programEngine';
import { buildNutritionTargets } from './winRateEngine';
import { StorageService } from './storageService';
import { mergeUserProfiles } from './firebase';
import { ALL_CAPABILITY_EXERCISES } from '../data/capabilitiesRegistry';
import { MuscleGrowthStrategy, UserAssessment, UserProfile } from '../types';

// Mock localStorage for headless Node.js test runtime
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

function clearMockStorage() {
  for (const k of Object.keys(memoryStore)) {
    delete memoryStore[k];
  }
}

function createSampleAssessment(overrides: Partial<UserAssessment> = {}): UserAssessment {
  return {
    goal: 'muscle_building',
    level: 'intermediate',
    trainingExperience: '1_to_2y',
    recentConsistency: 'consistent_4_plus',
    equipment: 'full_gym',
    hasDumbbells: true,
    hasBench: true,
    hasPullUpBarAccess: true,
    hasResistanceBands: true,
    hasBarbell: true,
    specificEquipment: [
      'bodyweight',
      'mat',
      'dumbbells',
      'bench',
      'pull_up_bar',
      'resistance_bands',
      'barbell',
      'cable_machine',
      'gym_machine',
    ],
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    activityLevel: 'moderately_active',
    physicalLimitation: 'none',
    hasNoComplaints: true,
    complaints: [],
    gender: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 74,
    targetWeightKg: 78,
    muscleStrategy: 'lean_gain',
    selectedSplit: 'ai_recommended',
    ...overrides,
  };
}

function seedLoggedInUser(assessment: UserAssessment, programId = 'split_upper_lower'): UserProfile {
  clearMockStorage();
  const baseUser: UserProfile = {
    id: 'test_user_physical_goal',
    name: 'Test Athlete',
    email: 'athlete@startset.test',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastActiveDate: '2026-03-02',
    isGuest: false,
    membershipTier: 'premium',
    premiumAccessEnabled: true,
    assessment,
    activePhysicalGoal: assessment.muscleStrategy || 'lean_gain',
    completedWorkouts: {
      '2026-03-01_split_upper_lower_day1': {
        programId: 'split_upper_lower',
        dayNumber: 1,
        completedAt: '2026-03-01T10:00:00.000Z',
        completedExercises: ['barbell_bench_press', 'barbell_row'],
        durationMinutes: 45,
      },
    },
    exercisePerformanceLogs: {
      barbell_bench_press: [
        {
          id: 'po_1',
          exerciseId: 'barbell_bench_press',
          exerciseName: 'Barbell Bench Press',
          capabilityExerciseId: 'barbell_bench_press',
          date: '2026-03-01',
          setsCompleted: 3,
          repsCompleted: 8,
          weightKg: 60,
          formQuality: 'good',
          recordedAt: '2026-03-01T10:00:00.000Z',
        },
      ],
    },
    mealLogs: {
      '2026-03-02': {
        date: '2026-03-02',
        items: [],
        totalCalories: 620,
        totalProtein: 48,
        totalCarbs: 65,
        totalFat: 18,
        totalFiber: 6,
      },
    },
    hydrationLogs: { '2026-03-02': 1500 },
    waterIntakeTodayMl: 1500,
    lastWaterDate: '2026-03-02',
    streakDays: 5,
    bodyCompositionHistory: [
      {
        id: 'bc_hist_1',
        date: '2026-02-20',
        timestamp: Date.parse('2026-02-20T08:00:00.000Z'),
        gender: 'male',
        weightKg: 74,
        heightCm: 175,
        age: 26,
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 15.5,
          fatFreeMassKg: 62.5,
          fatMassKg: 11.5,
          bmi: 24.2,
          bmiCategory: 'Normal',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon & Beckett',
          formulaDetails: 'US Navy Circumference',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
    ],
    latestBodyComposition: {
      id: 'bc_hist_1',
      date: '2026-02-20',
      timestamp: Date.parse('2026-02-20T08:00:00.000Z'),
      gender: 'male',
      weightKg: 74,
      heightCm: 175,
      age: 26,
      method: 'practical_circumference',
      metrics: {
        bodyFatPercent: 15.5,
        fatFreeMassKg: 62.5,
        fatMassKg: 11.5,
        bmi: 24.2,
        bmiCategory: 'Normal',
        methodUsed: 'practical_circumference',
        methodLabel: 'US Navy',
        scientificReference: 'Hodgdon & Beckett',
        formulaDetails: 'US Navy Circumference',
        isAdolescent: false,
        limitations: [],
        fitnessInsights: [],
      },
    },
  };
  StorageService.saveCurrentUser(baseUser);
  return StorageService.updateAssessmentAndProgram(assessment, programId) || baseUser;
}

describe('STARTSET Physical Goal & AI Workout Program Integration (18 Scenarios)', () => {
  it('1. Strictly supports exact 4 Physical Goals (no 5th maintenance goal)', () => {
    assert.deepEqual([...PHYSICAL_GOAL_IDS], ['bulking', 'lean_gain', 'cutting', 'body_recomposition']);
    assert.equal(Object.keys(PHYSICAL_GOAL_DEFINITIONS).length, 4);
    assert.equal(normalizePhysicalGoal('maintenance' as any), 'body_recomposition');
    assert.equal(normalizePhysicalGoal('cutting'), 'cutting');
  });

  it('2. Onboarding saves activePhysicalGoal, metadata, history, and AI recommendations cleanly', () => {
    const assessment = createSampleAssessment({ muscleStrategy: 'bulking', targetWeightKg: 82 });
    const user = seedLoggedInUser(assessment, 'split_upper_lower');

    assert.equal(user.activePhysicalGoal, 'bulking');
    assert.equal(user.assessment?.muscleStrategy, 'bulking');
    assert.ok(user.physicalGoalUpdatedAt);
    assert.ok(user.aiRecommendedGoal);
    assert.ok(user.aiRecommendedProgram);
    assert.ok((user.physicalGoalHistory || []).length >= 1);
    assert.equal(user.physicalGoalHistory?.[0].newGoal, 'bulking');
  });

  it('3. AI goal recommendation marks provisional estimate when BF% is absent without fabricating BF%', () => {
    const noBfUser: UserProfile = {
      id: 'no_bf_user',
      name: 'No BF',
      email: 'nobf@test.local',
      createdAt: new Date().toISOString(),
      assessment: createSampleAssessment({
        weightKg: 70,
        targetWeightKg: 73,
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const validMetrics = extractValidBodyCompMetrics(noBfUser);
    assert.equal(validMetrics.bodyFatPercent, undefined);

    const rec = evaluateAiRecommendedPhysicalGoal(noBfUser, 'id');
    assert.equal(rec.isProvisional, true);
    assert.equal(rec.confidence, 'provisional');
    assert.ok(rec.provisionalReason && rec.provisionalReason.length > 15);
  });

  it('4. User can preview non-mutating goal change impact & switch goal anytime via Profile', () => {
    const user = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'lean_gain' }));

    const preview = previewPhysicalGoalChangeImpact(user, 'cutting', 'id');
    assert.ok(preview.calorieDiff < -200);
    assert.equal(StorageService.getCurrentUser()?.activePhysicalGoal, 'lean_gain');

    const updated = StorageService.changePhysicalGoal({
      nextGoal: 'cutting',
      source: 'profile_edit',
    });
    assert.ok(updated);
    assert.equal(updated.activePhysicalGoal, 'cutting');
    assert.equal(updated.assessment?.muscleStrategy, 'cutting');
    assert.equal(updated.physicalGoalSource, 'user');
    assert.ok((updated.physicalGoalHistory?.length || 0) >= 2);
  });

  it('5. Nutrition targets are individualized & mathematically conserved (P*4 + C*4 + F*9 = Calories)', () => {
    const lightCutUser: UserProfile = {
      id: 'light_user',
      name: 'Light Cut',
      email: 'light@test.local',
      createdAt: new Date().toISOString(),
      assessment: createSampleAssessment({
        gender: 'female',
        weightKg: 48,
        heightCm: 158,
        age: 23,
        daysPerWeek: 3,
        activityLevel: 'lightly_active',
        muscleStrategy: 'cutting',
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const heavyBulkUser: UserProfile = {
      ...lightCutUser,
      id: 'heavy_user',
      assessment: createSampleAssessment({
        gender: 'male',
        weightKg: 88,
        heightCm: 184,
        age: 27,
        daysPerWeek: 5,
        activityLevel: 'very_active',
        muscleStrategy: 'cutting',
      }),
    };

    const lightCut = computeUserNutritionTargets(lightCutUser, 'cutting', 'id').targets;
    const heavyCut = computeUserNutritionTargets(heavyBulkUser, 'cutting', 'id').targets;

    // Individualized deficit: lighter/lower-TDEE female should NOT receive blind -450 kcal
    assert.notEqual(lightCut.caloricDelta, -450);
    assert.ok(Math.abs(lightCut.caloricDelta) < Math.abs(heavyCut.caloricDelta));

    for (const goal of PHYSICAL_GOAL_IDS) {
      const t = computeUserNutritionTargets(heavyBulkUser, goal, 'id').targets;
      assert.equal(
        t.proteinCalories + t.carbCalories + t.fatCalories,
        t.dailyCalories,
        `Energy conservation failed for ${goal}`
      );
      assert.equal(
        t.proteinPercentage + t.carbPercentage + t.fatPercentage,
        100,
        `Macro percentage sum != 100 for ${goal}`
      );
      assert.ok(t.proteinGrams >= Math.floor(88 * 1.6));
      assert.ok(t.fatGrams >= Math.floor(88 * 0.75));
    }
  });

  it('6. Workout program adaptation adapts volume/sets/rest/notes per active goal', () => {
    const baseUser = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'bulking' }));
    const rawProg = getProgramById('split_upper_lower')!;

    const bulkAdapt = adaptProgramToUser(rawProg, { ...baseUser, activePhysicalGoal: 'bulking' });
    const cutAdapt = adaptProgramToUser(rawProg, { ...baseUser, activePhysicalGoal: 'cutting' });

    assert.ok(bulkAdapt.insights.physicalGoalAdaptation);
    assert.ok(cutAdapt.insights.physicalGoalAdaptation);
    assert.notEqual(bulkAdapt.insights.physicalGoalAdaptation, cutAdapt.insights.physicalGoalAdaptation);

    const bulkTrainingSets = bulkAdapt.adaptedProgram.schedule
      .filter((d) => !d.isRestDay)
      .flatMap((d) => d.exercises)
      .reduce((sum, e) => sum + e.sets, 0);
    const cutTrainingSets = cutAdapt.adaptedProgram.schedule
      .filter((d) => !d.isRestDay)
      .flatMap((d) => d.exercises)
      .reduce((sum, e) => sum + e.sets, 0);

    assert.ok(bulkTrainingSets >= cutTrainingSets);
  });

  it('7. Meal Tracker suggestions adapt dynamically to remaining macros & active Physical Goal', () => {
    const user = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'cutting' }));
    const cutTargets = computeUserNutritionTargets(user, 'cutting', 'id').targets;
    const bulkTargets = computeUserNutritionTargets(user, 'bulking', 'id').targets;

    const cutSug = getRemainingMacroFoodRecommendations({
      goal: 'cutting',
      targets: cutTargets,
      mealLog: user.mealLogs?.['2026-03-02'],
      lang: 'id',
      limit: 3,
    });
    const bulkSug = getRemainingMacroFoodRecommendations({
      goal: 'bulking',
      targets: bulkTargets,
      mealLog: user.mealLogs?.['2026-03-02'],
      lang: 'id',
      limit: 3,
    });

    assert.equal(cutSug.suggestions.length, 3);
    assert.equal(bulkSug.suggestions.length, 3);
    assert.ok(cutSug.remainingCalories < bulkSug.remainingCalories);
  });

  it('8. Win Rate nutrition targets stay 100% synced with active Physical Goal', () => {
    const user = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'bulking' }));
    const activeProgram = getProgramById('split_upper_lower')!;
    const winBulk = buildNutritionTargets(user, activeProgram, 'id');
    const serviceBulk = computeUserNutritionTargets(user, 'bulking', 'id').targets;
    assert.equal(winBulk.targetCalories, serviceBulk.dailyCalories);
    assert.equal(winBulk.targetProtein, serviceBulk.proteinGrams);
    assert.equal(winBulk.targetCarbs, serviceBulk.carbGrams);
    assert.equal(winBulk.targetFat, serviceBulk.fatGrams);

    const changed = StorageService.changePhysicalGoal({ nextGoal: 'cutting' })!;
    const winCut = buildNutritionTargets(changed, activeProgram, 'id');
    const serviceCut = computeUserNutritionTargets(changed, 'cutting', 'id').targets;
    assert.equal(winCut.targetCalories, serviceCut.dailyCalories);
    assert.equal(winCut.targetProtein, serviceCut.proteinGrams);
    assert.ok(winCut.targetCalories < winBulk.targetCalories);
  });

  it('9. Changing goal preserves completedWorkouts, PO logs, mealLogs, hydrationLogs, bodyComp, streaks & activeProgramId', () => {
    const initial = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'lean_gain' }), 'split_upper_lower');
    const initialProgramId = initial.activeProgramId;

    const changed = StorageService.changePhysicalGoal({
      nextGoal: 'cutting',
      applyRecommendedProgram: false,
      stageProgramProposalIfNeeded: true,
    })!;

    assert.equal(changed.activeProgramId, initialProgramId);
    assert.ok(changed.completedWorkouts['2026-03-01_split_upper_lower_day1']);
    assert.equal(changed.exercisePerformanceLogs?.barbell_bench_press?.length, 1);
    assert.equal(changed.mealLogs?.['2026-03-02']?.totalCalories, 620);
    assert.equal(changed.hydrationLogs?.['2026-03-02'], 1500);
    assert.equal(changed.streakDays, 5);
    assert.equal(changed.bodyCompositionHistory?.length, 1);
    assert.ok(changed.pendingGoalProgramAdjustment);
  });

  it('10. Updating biometrics via updateBasicProfile never silently overwrites selected activePhysicalGoal', () => {
    const user = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'bulking', weightKg: 74, targetWeightKg: 82 }));
    StorageService.changePhysicalGoal({ nextGoal: 'cutting' });

    const afterBasicEdit = StorageService.updateBasicProfile({
      weightKg: 76,
      targetWeightKg: 84,
      daysPerWeek: 5,
    })!;

    assert.equal(afterBasicEdit.activePhysicalGoal, 'cutting');
    assert.equal(afterBasicEdit.assessment?.muscleStrategy, 'cutting');
    assert.ok(afterBasicEdit.aiRecommendedGoal);
    assert.ok(afterBasicEdit.aiRecommendedProgram);
  });

  it('11. Firestore mergeUserProfiles syncs activePhysicalGoal, history, AI recommendations & preserves newer selection', () => {
    const localOlder = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'lean_gain' }));
    localOlder.activePhysicalGoal = 'lean_gain';
    localOlder.physicalGoalUpdatedAt = '2026-03-01T10:00:00.000Z';
    localOlder.physicalGoalHistory = [
      {
        id: 'hist_1',
        newGoal: 'lean_gain',
        source: 'onboarding',
        changedAt: '2026-03-01T10:00:00.000Z',
      },
    ];

    const remoteNewer: UserProfile = {
      ...localOlder,
      activePhysicalGoal: 'cutting',
      physicalGoalUpdatedAt: '2026-03-05T12:00:00.000Z',
      physicalGoalSource: 'user',
      physicalGoalHistory: [
        {
          id: 'hist_2',
          previousGoal: 'lean_gain',
          newGoal: 'cutting',
          source: 'profile_edit',
          changedAt: '2026-03-05T12:00:00.000Z',
        },
      ],
      assessment: {
        ...localOlder.assessment!,
        muscleStrategy: 'cutting',
      },
    };

    const merged = mergeUserProfiles(localOlder, remoteNewer);
    assert.equal(merged.activePhysicalGoal, 'cutting');
    assert.equal(merged.assessment?.muscleStrategy, 'cutting');
    assert.equal(merged.physicalGoalHistory?.length, 2);
  });

  it('12. 65-exercise official catalog stays 65 & all Physical Goal adaptations remain 100% inside catalog', () => {
    assert.equal(ALL_CAPABILITY_EXERCISES.length, 65);
    const officialIds = new Set(ALL_CAPABILITY_EXERCISES.map((ex) => ex.id));
    const user = seedLoggedInUser(createSampleAssessment());
    const progIds = ['split_full_body', 'split_upper_lower', 'split_ppl', 'split_body_part'];

    for (const pId of progIds) {
      const prog = getProgramById(pId)!;
      for (const goal of PHYSICAL_GOAL_IDS) {
        const adapted = adaptProgramToUser(prog, { ...user, activePhysicalGoal: goal });
        for (const day of adapted.adaptedProgram.schedule) {
          for (const ex of day.exercises) {
            assert.ok(
              officialIds.has(ex.capabilityExerciseId || ''),
              `Out-of-catalog exercise ${ex.id} (${ex.capabilityExerciseId}) under ${pId} / ${goal}`
            );
          }
        }
      }
    }
  });

  it('13. (12.F-1) AI Workout Program Recommendation considers goal, capabilities, frequency, duration, equipment & complaints', () => {
    const beginnerComplaintUser: UserProfile = {
      id: 'ai_prog_1',
      name: 'Beginner Safe',
      email: 'b@test.local',
      createdAt: new Date().toISOString(),
      assessment: createSampleAssessment({
        level: 'beginner',
        trainingExperience: 'beginner_under_6m',
        daysPerWeek: 3,
        preferredDuration: '20_30_min',
        equipment: 'home_dumbbells',
        complaints: [
          {
            location: 'lutut',
            complaintType: 'nyeri',
            severityLevel: 'berat',
            side: 'kedua_sisi',
            recoveryStatus: 'aktif',
          },
        ],
        hasNoComplaints: false,
      }),
      activePhysicalGoal: 'body_recomposition',
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = recommendWorkoutProgramForUser(beginnerComplaintUser, 'body_recomposition', 'id');
    assert.equal(rec.recommendedSplit, 'full_body');
    assert.equal(rec.weeklyFrequency, 3);
    assert.ok(rec.muscleGroupDistribution.length === 7);
    assert.ok(rec.volumeProfile.length > 10);
    assert.ok(rec.estimatedMinutesPerSession.includes('22'));
    assert.ok(rec.progressiveOverloadApproach.length > 10);
    assert.ok(rec.rationale.length > 20);
  });

  it('14. (12.F-2) User has full control over split preference without being forced into AI split', () => {
    seedLoggedInUser(createSampleAssessment({ daysPerWeek: 4, muscleStrategy: 'lean_gain' }));

    const customized = StorageService.applyCustomWorkoutSchedule({
      daysPerWeek: 4,
      preferredDuration: '30_45_min',
      selectedSplit: 'ppl',
    })!;

    assert.equal(customized.activeProgramId, 'split_ppl');
    assert.equal(customized.customWorkoutSchedule?.selectedSplit, 'ppl');
    assert.equal(customized.assessment?.selectedSplit, 'ppl');
  });

  it('15. (12.F-3) Custom training vs rest day indices map accurately onto 7-day adapted schedule', () => {
    const user = seedLoggedInUser(createSampleAssessment({ daysPerWeek: 3 }));
    const customized = StorageService.applyCustomWorkoutSchedule({
      daysPerWeek: 3,
      preferredDuration: '45_60_min',
      selectedSplit: 'upper_lower',
      trainingDayIndices: [1, 3, 5],
    })!;

    const rawProg = getProgramById(customized.activeProgramId!)!;
    const { adaptedProgram } = adaptProgramToUser(rawProg, customized);

    assert.equal(adaptedProgram.schedule[0].isRestDay, false); // Day 1: Train
    assert.equal(adaptedProgram.schedule[1].isRestDay, true);  // Day 2: Rest
    assert.equal(adaptedProgram.schedule[2].isRestDay, false); // Day 3: Train
    assert.equal(adaptedProgram.schedule[3].isRestDay, true);  // Day 4: Rest
    assert.equal(adaptedProgram.schedule[4].isRestDay, false); // Day 5: Train
    assert.equal(adaptedProgram.schedule[5].isRestDay, true);  // Day 6: Rest
    assert.equal(adaptedProgram.schedule[6].isRestDay, true);  // Day 7: Rest
  });

  it('16. (12.F-4) Pending Physical Goal program adjustment supports explicit Keep Current or Apply AI Program', () => {
    const user = seedLoggedInUser(createSampleAssessment({ muscleStrategy: 'lean_gain', daysPerWeek: 4 }), 'split_upper_lower');

    // Switch goal without applying program -> pending proposal staged, program untouched
    const withPending = StorageService.changePhysicalGoal({
      nextGoal: 'cutting',
      applyRecommendedProgram: false,
      stageProgramProposalIfNeeded: true,
    })!;
    assert.ok(withPending.pendingGoalProgramAdjustment);
    assert.equal(withPending.activeProgramId, 'split_upper_lower');

    // User chooses to dismiss ("Pertahankan Program Saat Ini")
    const afterDismiss = StorageService.dismissPendingGoalProgramAdjustment()!;
    assert.equal(afterDismiss.pendingGoalProgramAdjustment, undefined);
    assert.equal(afterDismiss.activeProgramId, 'split_upper_lower');

    // Stage again and explicitly apply ("Terapkan Program AI")
    StorageService.changePhysicalGoal({
      nextGoal: 'bulking',
      applyRecommendedProgram: false,
      stageProgramProposalIfNeeded: true,
    });
    const afterApply = StorageService.applyPendingGoalProgramAdjustment()!;
    assert.equal(afterApply.pendingGoalProgramAdjustment, undefined);
    assert.ok(afterApply.activeProgramId);
  });

  it('17. (12.F-5) Customizing schedule & split preserves completedWorkouts, PO logs, and capabilities', () => {
    const user = seedLoggedInUser(createSampleAssessment({ daysPerWeek: 3 }));
    const customized = StorageService.applyCustomWorkoutSchedule({
      daysPerWeek: 5,
      preferredDuration: '45_60_min',
      selectedSplit: 'body_part',
      trainingDayIndices: [1, 2, 3, 5, 6],
    })!;

    assert.ok(customized.completedWorkouts['2026-03-01_split_upper_lower_day1']);
    assert.equal(customized.exercisePerformanceLogs?.barbell_bench_press?.length, 1);
    assert.equal(customized.streakDays, 5);
  });

  it('18. (12.F-6) Firestore mergeUserProfiles keeps newer customWorkoutSchedule across devices', () => {
    const base = seedLoggedInUser(createSampleAssessment());
    const deviceA: UserProfile = {
      ...base,
      customWorkoutSchedule: {
        daysPerWeek: 3,
        preferredDuration: '30_45_min',
        selectedSplit: 'full_body',
        activeProgramId: 'split_full_body',
        trainingDayIndices: [1, 3, 5],
        updatedAt: '2026-03-01T08:00:00.000Z',
      },
    };
    const deviceB: UserProfile = {
      ...base,
      customWorkoutSchedule: {
        daysPerWeek: 4,
        preferredDuration: '45_60_min',
        selectedSplit: 'upper_lower',
        activeProgramId: 'split_upper_lower',
        trainingDayIndices: [1, 2, 4, 5],
        updatedAt: '2026-03-06T09:30:00.000Z',
      },
    };

    const merged = mergeUserProfiles(deviceA, deviceB);
    assert.equal(merged.customWorkoutSchedule?.selectedSplit, 'upper_lower');
    assert.deepEqual(merged.customWorkoutSchedule?.trainingDayIndices, [1, 2, 4, 5]);
  });
});

describe('AI Recommended Physical Goal — Multi-Factor Audit & 10 Mandatory Scenarios', () => {
  it('REGRESSION: Female 18yo, 48 kg, 158 cm, target 53 kg, gym 3x/wk recommends Bulk or Lean Gain (NEVER Cutting)', () => {
    const regressionUser: UserProfile = {
      id: 'reg_female_18_48kg',
      name: 'Nadia Putri',
      email: 'nadia@startset.test',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'female',
        age: 18,
        weightKg: 48,
        heightCm: 158,
        targetWeightKg: 53,
        daysPerWeek: 3,
        equipment: 'full_gym',
        level: 'beginner',
        trainingExperience: 'beginner_under_6m',
        recentConsistency: 'moderate_2_3',
        goal: 'muscle_building',
        muscleStrategy: 'lean_gain',
      }),
      activePhysicalGoal: 'lean_gain',
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(regressionUser, 'id');
    assert.notEqual(rec.recommendedGoal, 'cutting');
    assert.ok(
      rec.recommendedGoal === 'bulking' || rec.recommendedGoal === 'lean_gain',
      `Expected bulking or lean_gain, got ${rec.recommendedGoal}`
    );

    // Even if user temporarily selected 'cutting', AI still blocks cutting and NEVER auto-overwrites activePhysicalGoal
    const conflictUser: UserProfile = {
      ...regressionUser,
      activePhysicalGoal: 'cutting',
      assessment: { ...regressionUser.assessment!, muscleStrategy: 'cutting' },
    };
    const conflictRec = evaluateAiRecommendedPhysicalGoal(conflictUser, 'id');
    assert.notEqual(conflictRec.recommendedGoal, 'cutting');
    assert.equal(resolveActivePhysicalGoal(conflictUser), 'cutting');
  });

  it('Scenario 1: Target weight higher -> considers Bulk or Lean Gain and never auto-recommends Cutting', () => {
    const user: UserProfile = {
      id: 's1_weight_gain',
      name: 'Gain Target',
      email: 's1@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 24,
        weightKg: 66,
        heightCm: 176,
        targetWeightKg: 73,
        daysPerWeek: 4,
        goal: 'muscle_building',
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(user, 'id');
    assert.notEqual(rec.recommendedGoal, 'cutting');
    assert.ok(rec.recommendedGoal === 'bulking' || rec.recommendedGoal === 'lean_gain');
  });

  it('Scenario 2: Target weight lower -> recommends Cutting when appropriate, blocks Cutting when target BMI < 18.5 or already very lean', () => {
    const validCutUser: UserProfile = {
      id: 's2_valid_cut',
      name: 'Valid Cut',
      email: 's2a@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 28,
        weightKg: 86,
        heightCm: 175,
        targetWeightKg: 75,
        goal: 'fat_loss',
        daysPerWeek: 4,
      }),
      latestBodyComposition: {
        id: 'bc_s2a',
        date: '2026-03-01',
        timestamp: Date.now() - 2 * 86400000,
        gender: 'male',
        weightKg: 86,
        heightCm: 175,
        age: 28,
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 25.5,
          fatFreeMassKg: 64.1,
          fatMassKg: 21.9,
          bmi: 28.1,
          bmiCategory: 'Overweight',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon',
          formulaDetails: 'Navy',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const recCut = evaluateAiRecommendedPhysicalGoal(validCutUser, 'id');
    assert.equal(recCut.recommendedGoal, 'cutting');

    // Already lean / target BMI < 18.5 -> Cutting must NOT be recommended even though targetWeight < weightKg
    const unsafeCutUser: UserProfile = {
      ...validCutUser,
      id: 's2_unsafe_cut',
      assessment: createSampleAssessment({
        gender: 'female',
        age: 23,
        weightKg: 51,
        heightCm: 165,
        targetWeightKg: 47, // Target BMI 17.3 (<18.5)
        goal: 'fat_loss',
      }),
      latestBodyComposition: undefined,
    };

    const recUnsafe = evaluateAiRecommendedPhysicalGoal(unsafeCutUser, 'id');
    assert.notEqual(recUnsafe.recommendedGoal, 'cutting');
  });

  it('Scenario 3: Build muscle without excessive weight gain -> recommends Lean Gain or Body Recomposition', () => {
    const cleanMuscleUser: UserProfile = {
      id: 's3_lean_muscle',
      name: 'Clean Muscle',
      email: 's3@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 25,
        weightKg: 70,
        heightCm: 175,
        targetWeightKg: 71.5, // Modest +1.5 kg gain
        goal: 'muscle_building',
        level: 'intermediate',
        trainingExperience: '1_to_2y',
        daysPerWeek: 4,
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(cleanMuscleUser, 'id');
    assert.ok(
      rec.recommendedGoal === 'lean_gain' || rec.recommendedGoal === 'body_recomposition',
      `Expected lean_gain or body_recomposition, got ${rec.recommendedGoal}`
    );
  });

  it('Scenario 4: Underweight (BMI < 18.5) -> never recommends Cutting and supports healthy gain', () => {
    const underweightUser: UserProfile = {
      id: 's4_underweight',
      name: 'Underweight User',
      email: 's4@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 21,
        weightKg: 52,
        heightCm: 176, // BMI 16.8
        targetWeightKg: 50, // Even if user mistakenly enters lower target
        goal: 'fat_loss',
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(underweightUser, 'id');
    assert.notEqual(rec.recommendedGoal, 'cutting');
    assert.ok(rec.recommendedGoal === 'bulking' || rec.recommendedGoal === 'lean_gain');
  });

  it('Scenario 5: Overweight & Obesity -> recommends safe Cut or Recomposition with Safety Guard gradual deficit caps', () => {
    const obeseUser: UserProfile = {
      id: 's5_obese',
      name: 'Obese Guard',
      email: 's5@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 34,
        weightKg: 108,
        heightCm: 174, // BMI 35.7
        targetWeightKg: 88,
        goal: 'fat_loss',
        daysPerWeek: 3,
        activityLevel: 'lightly_active',
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(obeseUser, 'id');
    assert.notEqual(rec.recommendedGoal, 'bulking');
    assert.ok(rec.recommendedGoal === 'cutting' || rec.recommendedGoal === 'body_recomposition');

    const nut = computeUserNutritionTargets(obeseUser, rec.recommendedGoal, 'id');
    assert.equal(nut.safetyGuard.isObese, true);
    assert.ok(
      nut.safetyGuard.warnings.some((w) => w.code === 'OBESITY_GRADUAL_GUARD'),
      'Expected OBESITY_GRADUAL_GUARD advisory'
    );
    // Gradual deficit cap: never more than ~20% below TDEE
    assert.ok(nut.targets.dailyCalories >= Math.round(nut.tdee.estimatedTdee * 0.78));
  });

  it('Scenario 6: Normal BMI -> multi-factor context changes AI recommendation (not BMI alone)', () => {
    const now = Date.now();
    // Same exact height/weight (Normal BMI 22.8), but User A has elevated BF% 25% + mild loss target;
    // User B has athletic BF% 13.5% + lean mass target + high baseline strength
    const userElevatedBf: UserProfile = {
      id: 's6_normal_elevated',
      name: 'Skinny-Fat Profile',
      email: 's6a@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 27,
        weightKg: 70,
        heightCm: 175, // BMI 22.9
        targetWeightKg: 66,
        goal: 'fat_loss',
        level: 'beginner',
        trainingExperience: 'beginner_under_6m',
      }),
      latestBodyComposition: {
        id: 'bc_s6a',
        date: '2026-03-01',
        timestamp: now - 3 * 86400000,
        gender: 'male',
        weightKg: 70,
        heightCm: 175,
        age: 27,
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 25.2,
          fatFreeMassKg: 52.4,
          fatMassKg: 17.6,
          bmi: 22.9,
          bmiCategory: 'Normal',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon',
          formulaDetails: 'Navy',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const userAthleticBf: UserProfile = {
      ...userElevatedBf,
      id: 's6_normal_athletic',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 27,
        weightKg: 70,
        heightCm: 175, // Identical BMI 22.9
        targetWeightKg: 73,
        goal: 'muscle_building',
        level: 'intermediate',
        trainingExperience: '1_to_2y',
        daysPerWeek: 4,
      }),
      latestBodyComposition: {
        ...userElevatedBf.latestBodyComposition!,
        id: 'bc_s6b',
        metrics: {
          ...userElevatedBf.latestBodyComposition!.metrics,
          bodyFatPercent: 13.5,
          fatFreeMassKg: 60.5,
          fatMassKg: 9.5,
        },
      },
      initialBaselineAssessment: {
        id: 'baseline_s6b',
        date: '2026-02-15',
        entryType: 'manual_entry',
        tests: [
          { id: 'push_up', name: 'Push Up', category: 'upper_body', capabilityExerciseId: 'push_up', reps: 36, status: 'completed', measuredDate: '2026-02-15' },
          { id: 'pull_up', name: 'Pull Up', category: 'pull', capabilityExerciseId: 'pull_up', reps: 14, status: 'completed', measuredDate: '2026-02-15' },
          { id: 'bodyweight_squat', name: 'Squat', category: 'lower_body', capabilityExerciseId: 'bodyweight_squat', reps: 40, status: 'completed', measuredDate: '2026-02-15' },
        ],
      },
    };

    const recA = evaluateAiRecommendedPhysicalGoal(userElevatedBf, 'id', now);
    const recB = evaluateAiRecommendedPhysicalGoal(userAthleticBf, 'id', now);
    assert.notEqual(recA.recommendedGoal, recB.recommendedGoal);
    assert.ok(recA.recommendedGoal === 'cutting' || recA.recommendedGoal === 'body_recomposition');
    assert.ok(recB.recommendedGoal === 'lean_gain' || recB.recommendedGoal === 'bulking');
  });

  it('Scenario 7: Under 18 years old -> Safety Guard blocks Cutting and avoids aggressive deficit/surplus', () => {
    const teenUser: UserProfile = {
      id: 's7_teen_16',
      name: 'Remaja 16',
      email: 's7@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'female',
        age: 16,
        weightKg: 58,
        heightCm: 162,
        targetWeightKg: 50,
        goal: 'fat_loss',
        daysPerWeek: 3,
      }),
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(teenUser, 'id');
    assert.notEqual(rec.recommendedGoal, 'cutting');
    assert.equal(rec.recommendedGoal, 'body_recomposition');

    const nut = computeUserNutritionTargets(teenUser, 'cutting', 'id');
    assert.equal(nut.safetyGuard.isUnder18, true);
    assert.equal(nut.safetyGuard.blockAiCuttingRecommendation, true);
    // Deficit or surplus clamped gently (no aggressive deficit/surplus)
    assert.ok(nut.targets.caloricDelta >= -150);
    assert.ok(nut.targets.caloricDelta <= 200);
  });

  it('Scenario 8: Expired body fat (> 90 days) -> rejected, provisional status, NO fabricated BF%', () => {
    const now = Date.now();
    const expiredDateMs = now - 110 * 86400000;
    const expiredBfUser: UserProfile = {
      id: 's8_expired_bf',
      name: 'Expired BF',
      email: 's8@test.local',
      createdAt: '2025-01-01T00:00:00.000Z',
      assessment: createSampleAssessment({
        gender: 'male',
        age: 26,
        weightKg: 74,
        heightCm: 175,
        targetWeightKg: 77,
      }),
      latestBodyComposition: {
        id: 'bc_old',
        date: '2025-09-01',
        timestamp: expiredDateMs,
        gender: 'male',
        weightKg: 74,
        heightCm: 175,
        age: 26,
        method: 'practical_circumference',
        metrics: {
          bodyFatPercent: 18,
          fatFreeMassKg: 60.7,
          fatMassKg: 13.3,
          bmi: 24.2,
          bmiCategory: 'Normal',
          methodUsed: 'practical_circumference',
          methodLabel: 'US Navy',
          scientificReference: 'Hodgdon',
          formulaDetails: 'Navy',
          isAdolescent: false,
          limitations: [],
          fitnessInsights: [],
        },
      },
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const validCheck = extractValidBodyCompMetrics(expiredBfUser, 74, now);
    assert.equal(validCheck.status, 'expired');
    assert.equal(validCheck.bodyFatPercent, undefined);

    const rec = evaluateAiRecommendedPhysicalGoal(expiredBfUser, 'id', now);
    assert.equal(rec.isProvisional, true);
    assert.equal(rec.confidence, 'provisional');
    assert.ok(rec.provisionalReason?.toLowerCase().includes('kedaluwarsa'));
  });

  it('Scenario 9: Incomplete biometric data -> provisional recommendation, NO fabricated 68kg/170cm, NO Cutting', () => {
    const incompleteUser: UserProfile = {
      id: 's9_incomplete',
      name: 'Incomplete User',
      email: 's9@test.local',
      createdAt: '2026-01-01T00:00:00.000Z',
      assessment: {
        ...createSampleAssessment({
          gender: 'female',
          age: 18,
          targetWeightKg: 53,
          daysPerWeek: 3,
        }),
        weightKg: undefined as any,
        heightCm: undefined as any,
      },
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-03-02',
      streakDays: 0,
      lastActiveDate: '2026-03-02',
    };

    const rec = evaluateAiRecommendedPhysicalGoal(incompleteUser, 'id');
    assert.equal(rec.isProvisional, true);
    assert.equal(rec.confidence, 'provisional');
    assert.notEqual(rec.recommendedGoal, 'cutting');
    assert.equal(rec.recommendedGoal, 'body_recomposition');
  });

  it('Scenario 10: AI Recommendation vs Active Physical Goal stay strictly separated until explicit user confirmation', () => {
    // User explicitly chose 'lean_gain', while biometrics strongly point to 'cutting'
    const seeded = seedLoggedInUser(
      createSampleAssessment({
        gender: 'male',
        age: 30,
        weightKg: 90,
        heightCm: 175,
        targetWeightKg: 78,
        goal: 'fat_loss',
        muscleStrategy: 'lean_gain',
      })
    );
    seeded.latestBodyComposition = {
      ...seeded.latestBodyComposition!,
      weightKg: 90,
      metrics: { ...seeded.latestBodyComposition!.metrics, bodyFatPercent: 27, bmi: 29.4 },
    };
    StorageService.saveCurrentUser(seeded);

    const aiRec = evaluateAiRecommendedPhysicalGoal(seeded, 'id');
    assert.equal(aiRec.recommendedGoal, 'cutting');
    // Active Physical Goal MUST remain user's 'lean_gain'
    assert.equal(resolveActivePhysicalGoal(seeded), 'lean_gain');

    const leanTargets = computeUserNutritionTargets(seeded, resolveActivePhysicalGoal(seeded), 'id').targets;
    const cutTargets = computeUserNutritionTargets(seeded, 'cutting', 'id').targets;
    assert.ok(leanTargets.dailyCalories > cutTargets.dailyCalories);

    // Updating biometrics without changing goal still keeps 'lean_gain' active & calories tied to active goal
    const afterBiometricEdit = StorageService.updateBasicProfile({ weightKg: 91, targetWeightKg: 77 })!;
    assert.equal(afterBiometricEdit.activePhysicalGoal, 'lean_gain');
    assert.equal(afterBiometricEdit.aiRecommendedGoal?.recommendedGoal, 'cutting');
    const afterTargets = computeUserNutritionTargets(afterBiometricEdit, resolveActivePhysicalGoal(afterBiometricEdit), 'id').targets;
    assert.ok(afterTargets.caloricDelta > 0);

    // User rejects AI recommendation and keeps/switches to 'body_recomposition' -> active stays 'body_recomposition'
    const userKeptChoice = StorageService.changePhysicalGoal({
      nextGoal: 'body_recomposition',
      source: 'profile_edit',
    })!;
    assert.equal(userKeptChoice.activePhysicalGoal, 'body_recomposition');
    assert.equal(userKeptChoice.physicalGoalSource, 'user');
    assert.equal(userKeptChoice.aiRecommendedGoal?.recommendedGoal, 'cutting');
  });
});

