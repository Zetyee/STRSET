import test from 'node:test';
import assert from 'node:assert/strict';
import {
  determineMuscleGrowthStrategy,
  determineAiRecommendedSplit,
  getSplitOptions,
  matchWorkoutProgram,
  getProgramById,
  adaptProgramToUser,
} from './programEngine';
import { UserAssessment, UserProfile } from '../types';

test('Konsultasi & Audit Personalisasi STARTSET - Muscle Growth Strategy & Split Integration', async (t) => {
  await t.test('1. AI Strategy Recommendation calculates correctly across 6 consultation factors', () => {
    // Novice with target weight gain +2 kg (optimal for recomp)
    const recompAssessment: UserAssessment = {
      goal: 'muscle_building',
      level: 'beginner',
      trainingExperience: 'beginner_under_6m',
      recentConsistency: 'moderate_2_3',
      equipment: 'home_dumbbells',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      weightKg: 68,
      targetWeightKg: 70,
      heightCm: 172,
      age: 25,
      gender: 'male',
      physicalLimitation: 'none',
      hasNoComplaints: true,
      complaints: [],
    };

    const recompStrat = determineMuscleGrowthStrategy(recompAssessment, 'id');
    assert.equal(recompStrat.strategy, 'body_recomposition');
    assert.ok(recompStrat.timeframeEstimate.includes('12 – 16'));
    assert.ok(recompStrat.caloricDelta.toLowerCase().includes('maintenance') || recompStrat.caloricDelta.toLowerCase().includes('pemeliharaan'));
    assert.ok(recompStrat.proteinTarget.includes('1.8–2.2'));
    assert.ok(recompStrat.reason.includes('Body Recomposition'));

    // Lean user wanting heavy gain (+8 kg)
    const bulkingAssessment: UserAssessment = {
      ...recompAssessment,
      level: 'intermediate',
      trainingExperience: '1_to_2y',
      recentConsistency: 'consistent_4_plus',
      weightKg: 65,
      targetWeightKg: 74, // +9 kg
    };

    const bulkingStrat = determineMuscleGrowthStrategy(bulkingAssessment, 'id');
    assert.equal(bulkingStrat.strategy, 'bulking');
    assert.ok(bulkingStrat.timeframeEstimate.includes('16 – 24'));
    assert.ok(bulkingStrat.caloricDelta.includes('+350') || bulkingStrat.caloricDelta.includes('+400') || bulkingStrat.caloricDelta.includes('Surplus'));
    assert.ok(bulkingStrat.reason.includes('Bulking'));

    // Experienced user with moderate gain (+3 kg)
    const leanGainAssessment: UserAssessment = {
      ...recompAssessment,
      level: 'intermediate',
      trainingExperience: '6_to_12m',
      recentConsistency: 'moderate_2_3',
      weightKg: 70,
      targetWeightKg: 73, // +3 kg
    };

    const leanGainStrat = determineMuscleGrowthStrategy(leanGainAssessment, 'id');
    assert.equal(leanGainStrat.strategy, 'lean_gain');
    assert.ok(leanGainStrat.timeframeEstimate.includes('12 – 20'));
    assert.ok(leanGainStrat.caloricDelta.includes('+200') || leanGainStrat.caloricDelta.includes('+250') || leanGainStrat.caloricDelta.includes('Bersih'));
    assert.ok(leanGainStrat.reason.includes('Lean Gain'));
  });

  await t.test('2. Split Recommendation adapts flexibly to user schedule commitments', () => {
    const base: UserAssessment = {
      goal: 'muscle_building',
      level: 'beginner',
      equipment: 'home_dumbbells',
      preferredDuration: '30_45_min',
      daysPerWeek: 2,
      physicalLimitation: 'none',
      hasNoComplaints: true,
      complaints: [],
    };

    // 2 days -> Full Body
    const rec2Days = determineAiRecommendedSplit({ ...base, daysPerWeek: 2 }, 'id');
    assert.equal(rec2Days.recommendedSplit, 'full_body');
    assert.equal(rec2Days.programId, 'split_full_body');

    // 3 days beginner -> Full Body
    const rec3Days = determineAiRecommendedSplit({ ...base, daysPerWeek: 3, level: 'beginner' }, 'id');
    assert.equal(rec3Days.recommendedSplit, 'full_body');

    // 3 days intermediate -> PPL or Full Body
    const rec3DaysInter = determineAiRecommendedSplit({ ...base, daysPerWeek: 3, level: 'intermediate', trainingExperience: '1_to_2y' }, 'id');
    assert.equal(rec3DaysInter.recommendedSplit, 'ppl');

    // 4 days -> Upper/Lower
    const rec4Days = determineAiRecommendedSplit({ ...base, daysPerWeek: 4 }, 'id');
    assert.equal(rec4Days.recommendedSplit, 'upper_lower');
    assert.equal(rec4Days.programId, 'split_upper_lower');

    // 5 days intermediate -> Body Part Split
    const rec5Days = determineAiRecommendedSplit({ ...base, daysPerWeek: 5, level: 'intermediate', trainingExperience: '1_to_2y' }, 'id');
    assert.equal(rec5Days.recommendedSplit, 'body_part');
    assert.equal(rec5Days.programId, 'split_body_part');

    // 6 days -> PPL
    const rec6Days = determineAiRecommendedSplit({ ...base, daysPerWeek: 6 }, 'id');
    assert.equal(rec6Days.recommendedSplit, 'ppl');
    assert.equal(rec6Days.programId, 'split_ppl');
  });

  await t.test('3. Exactly 5 split options provided on consultation result', () => {
    const assessment: UserAssessment = {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'home_dumbbells',
      daysPerWeek: 4,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      hasNoComplaints: true,
      complaints: [],
    };

    const options = getSplitOptions(assessment, 'id');
    assert.equal(options.length, 5);

    const ids = options.map((o) => o.id);
    assert.ok(ids.includes('full_body'));
    assert.ok(ids.includes('upper_lower'));
    assert.ok(ids.includes('body_part'));
    assert.ok(ids.includes('ppl'));
    assert.ok(ids.includes('ai_recommended'));

    const aiOption = options.find((o) => o.id === 'ai_recommended');
    assert.ok(aiOption?.isAiRecommended);
    assert.equal(aiOption?.programId, 'split_upper_lower'); // 4 days -> upper_lower
  });

  await t.test('4. Selected split genuinely creates corresponding program and sessions', () => {
    const assessment: UserAssessment = {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'home_dumbbells',
      hasDumbbells: true,
      specificEquipment: ['bodyweight', 'dumbbells', 'mat'],
      daysPerWeek: 4,
      preferredDuration: '30_45_min',
      selectedSplit: 'upper_lower',
      physicalLimitation: 'none',
      hasNoComplaints: true,
      complaints: [],
    };

    const match = matchWorkoutProgram(assessment);
    assert.equal(match.primaryProgram.id, 'split_upper_lower');
    assert.equal(match.primaryProgram.splitType, 'upper_lower');

    // Verify program has 4 scheduled training sessions
    const scheduledDays = match.primaryProgram.schedule.filter((d) => !d.isRestDay);
    assert.equal(scheduledDays.length, 4);

    // Verify adaptProgramToUser adapts exercises while retaining Upper/Lower split structure
    const dummyUser: UserProfile = {
      id: 'usr_split_test',
      name: 'Split Tester',
      email: 'split@example.com',
      createdAt: '2026-10-25',
      isGuest: false,
      assessment,
      activeProgramId: match.primaryProgram.id,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-10-25',
      streakDays: 0,
      lastActiveDate: '2026-10-25',
    };

    const { adaptedProgram } = adaptProgramToUser(match.primaryProgram, dummyUser);
    assert.equal(adaptedProgram.id, 'split_upper_lower');
    assert.equal(adaptedProgram.schedule.filter((d) => !d.isRestDay).length, 4);

    // Day 1 must be Upper Body
    const day1 = adaptedProgram.schedule.find((d) => d.dayNumber === 1);
    assert.ok(day1?.title.toLowerCase().includes('upper') || day1?.focus.toLowerCase().includes('dada') || day1?.focus.toLowerCase().includes('punggung'));

    // Day 2 must be Lower Body
    const day2 = adaptedProgram.schedule.find((d) => d.dayNumber === 2);
    assert.ok(day2?.title.toLowerCase().includes('lower') || day2?.focus.toLowerCase().includes('kaki') || day2?.focus.toLowerCase().includes('quads'));
  });
});
